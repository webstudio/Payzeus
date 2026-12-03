const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../lib/db');
const config = require('../lib/config');
const { bad, ApiError, toMinor, fmt, reference, makePan, encrypt, decrypt, asyncH } = require('../lib/util');
const { requireAuth, requireVerified, verifyPin } = require('../lib/auth');
const L = require('../lib/ledger');
const { BILLERS, OPERATORS, USD_SOURCES } = require('../lib/catalog');

router.use(requireAuth);

// =====================================================================
// CARDS — virtual (free, instant) + physical Mastercard debit card
// Production: integrate a card issuer-processor (e.g. Paysys, Marqeta-like) for PAN issuance & authorisation.
// =====================================================================
const publicCard = (c) => ({
  id: c.id, kind: c.kind, network: c.network, last4: c.last4, expiry: c.expiry, nameOnCard: c.name_on_card,
  status: c.status, onlineEnabled: c.online_enabled, intlEnabled: c.intl_enabled, atmEnabled: c.atm_enabled,
  contactlessEnabled: c.contactless_enabled, dailyLimit: c.daily_limit, hasPin: !!c.pin_hash,
  deliveryAddress: c.delivery_address, createdAt: c.created_at,
});

async function issueCard(c, user, kind, extra = {}) {
  const pan = makePan();
  const d = new Date(); const exp = `${String(d.getMonth() + 1).padStart(2, '0')}/${String((d.getFullYear() + 5) % 100).padStart(2, '0')}`;
  const { rows } = await c.query(
    `INSERT INTO cards (user_id, kind, pan_enc, cvv_enc, last4, expiry, name_on_card, status, delivery_address)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [user.id, kind, encrypt(pan), encrypt(String(crypto.randomInt(100, 1000))), pan.slice(-4), exp,
     (user.business_name || user.full_name).toUpperCase().slice(0, 26), extra.status || 'active', extra.address || null]);
  return rows[0];
}

router.get('/cards', asyncH(async (req, res) => {
  const { rows } = await db.query("SELECT * FROM cards WHERE user_id = $1 AND status <> 'blocked' ORDER BY kind DESC, created_at", [req.user.id]);
  res.json({ cards: rows.map(publicCard) });
}));

router.post('/cards/virtual', requireVerified, asyncH(async (req, res) => {
  const card = await db.tx(async (c) => {
    const ex = await c.query("SELECT 1 FROM cards WHERE user_id=$1 AND kind='virtual' AND status <> 'blocked'", [req.user.id]);
    if (ex.rows[0]) throw bad('You already have a virtual card');
    const card = await issueCard(c, req.user, 'virtual');
    await L.notify(c, req.user.id, 'Your virtual card is ready 💳', 'Use it for online shopping and subscriptions.');
    return card;
  });
  res.status(201).json({ card: publicCard(card) });
}));

router.post('/cards/physical', requireVerified, asyncH(async (req, res) => {
  const address = String(req.body.address || '').trim();
  if (address.length < 10) throw bad('Enter your full delivery address');
  await verifyPin(req.user, req.body.pin);
  const fee = (await L.getSetting(db, 'fees', {})).physicalCard || 0;
  const card = await db.tx(async (c) => {
    const ex = await c.query("SELECT 1 FROM cards WHERE user_id=$1 AND kind='physical' AND status <> 'blocked'", [req.user.id]);
    if (ex.rows[0]) throw bad('You already have a physical card');
    if (fee) {
      const groupId = await L.post(c, [
        { accountId: (await L.userAccount(c, req.user.id)).id, amount: -fee, memo: 'Card issuance fee' },
        { accountId: await L.systemAccount(c, 'FEES_PKR'), amount: fee, memo: 'Card issuance fee' },
      ]);
      await L.record(c, { userId: req.user.id, groupId, type: 'fee', direction: 'out', amount: fee, title: 'Physical card fee', subtitle: 'Mastercard debit card', reference: reference('FEE') });
    }
    const card = await issueCard(c, req.user, 'physical', { status: 'ordered', address });
    await L.notify(c, req.user.id, 'Card ordered 📦', 'Your card will arrive in 5–7 working days.');
    return card;
  });
  res.status(201).json({ card: publicCard(card) });
}));

async function ownCard(id, userId) {
  const { rows } = await db.query('SELECT * FROM cards WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rows[0]) throw new ApiError(404, 'Card not found');
  return rows[0];
}

// Activate a delivered physical card by entering its last 4 digits
router.post('/cards/:id/activate', asyncH(async (req, res) => {
  const card = await ownCard(req.params.id, req.user.id);
  if (!['ordered', 'shipped'].includes(card.status)) throw bad('Card is already active');
  if (String(req.body.last4) !== card.last4) throw bad('Last 4 digits do not match the card');
  if (!/^\d{4}$/.test(String(req.body.cardPin || ''))) throw bad('Set a 4-digit card PIN');
  const { rows } = await db.query("UPDATE cards SET status='active', pin_hash=$2 WHERE id=$1 RETURNING *", [card.id, await bcrypt.hash(String(req.body.cardPin), 10)]);
  res.json({ card: publicCard(rows[0]) });
}));

router.patch('/cards/:id', asyncH(async (req, res) => {
  const card = await ownCard(req.params.id, req.user.id);
  const b = req.body;
  let status = card.status;
  if (b.frozen === true && card.status === 'active') status = 'frozen';
  if (b.frozen === false && card.status === 'frozen') status = 'active';
  if (b.block === true) status = 'blocked';
  const limit = b.dailyLimit != null ? toMinor(b.dailyLimit, { min: 100, max: 100_000_000 }) : card.daily_limit;
  const { rows } = await db.query(
    `UPDATE cards SET status=$2, online_enabled=$3, intl_enabled=$4, atm_enabled=$5, contactless_enabled=$6, daily_limit=$7 WHERE id=$1 RETURNING *`,
    [card.id, status, b.onlineEnabled ?? card.online_enabled, b.intlEnabled ?? card.intl_enabled,
     b.atmEnabled ?? card.atm_enabled, b.contactlessEnabled ?? card.contactless_enabled, limit]);
  res.json({ card: publicCard(rows[0]) });
}));

router.post('/cards/:id/reveal', asyncH(async (req, res) => {
  const card = await ownCard(req.params.id, req.user.id);
  await verifyPin(req.user, req.body.pin);
  const pan = decrypt(card.pan_enc);
  res.json({ number: pan.replace(/(\d{4})(?=\d)/g, '$1 '), cvv: decrypt(card.cvv_enc), expiry: card.expiry, nameOnCard: card.name_on_card });
}));

router.post('/cards/:id/pin', asyncH(async (req, res) => {
  const card = await ownCard(req.params.id, req.user.id);
  await verifyPin(req.user, req.body.pin);
  if (!/^\d{4}$/.test(String(req.body.cardPin || ''))) throw bad('Card PIN must be 4 digits');
  await db.query('UPDATE cards SET pin_hash=$2 WHERE id=$1', [card.id, await bcrypt.hash(String(req.body.cardPin), 10)]);
  res.json({ ok: true });
}));

/**
 * DEMO card authorisation. In production this logic runs in your issuer-processor's
 * real-time authorisation webhook (approve/decline within ~2s).
 */
router.post('/cards/:id/simulate-purchase', asyncH(async (req, res) => {
  if (!config.demoMode) throw new ApiError(404, 'Not available');
  const card = await ownCard(req.params.id, req.user.id);
  const merchant = String(req.body.merchant || 'Online store').slice(0, 60);
  const channel = ['online', 'pos', 'atm'].includes(req.body.channel) ? req.body.channel : 'online';
  const currency = req.body.currency === 'USD' ? 'USD' : 'PKR';
  const original = toMinor(req.body.amount);
  const decline = (why) => { throw new ApiError(402, `Declined: ${why}`, 'card_declined'); };
  if (card.status !== 'active') decline(`card is ${card.status}`);
  if (card.kind === 'virtual' && channel !== 'online') decline('virtual cards work online only');
  if (channel === 'online' && !card.online_enabled) decline('online payments are turned off');
  if (channel === 'atm' && !card.atm_enabled) decline('ATM withdrawals are turned off');
  if (currency === 'USD' && !card.intl_enabled) decline('international payments are turned off');
  const fx = await L.getSetting(db, 'fx', { usdPkr: 280, spreadPct: 1 });
  const fees = await L.getSetting(db, 'fees', {});
  const amount = currency === 'USD' ? Math.round(original * fx.usdPkr) : original;
  const fee = currency === 'USD' ? Math.round(amount * (fees.intlCardPct || 0) / 100) : (channel === 'atm' ? (fees.atmWithdrawal || 0) : 0);
  const txn = await db.tx(async (c) => {
    const spent = await c.query(
      `SELECT COALESCE(SUM(amount),0) AS s FROM transactions WHERE user_id=$1 AND type='card' AND meta->>'cardId' = $2
       AND created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Karachi') AT TIME ZONE 'Asia/Karachi'`, [req.user.id, card.id]);
    if (Number(spent.rows[0].s) + amount > card.daily_limit) decline('card daily limit reached');
    const entries = [
      { accountId: (await L.userAccount(c, req.user.id)).id, amount: -(amount + fee), memo: `Card ${card.last4}` },
      { accountId: await L.systemAccount(c, 'CARD_NETWORK_PKR'), amount, memo: merchant },
    ];
    if (fee) entries.push({ accountId: await L.systemAccount(c, 'FEES_PKR'), amount: fee, memo: 'Card fee' });
    const groupId = await L.post(c, entries).catch((e) => { if (e.code === 'insufficient_funds') decline('insufficient balance'); throw e; });
    return L.record(c, { userId: req.user.id, groupId, type: 'card', direction: 'out', amount, fee, title: merchant,
      subtitle: `${card.kind === 'virtual' ? 'Virtual' : 'Debit'} card •${card.last4}${currency === 'USD' ? ` • $${(original / 100).toFixed(2)}` : ''}`,
      reference: reference('CRD'), meta: { cardId: card.id, channel, originalAmount: original, originalCurrency: currency } });
  });
  res.status(201).json({ transaction: txn });
}));

// =====================================================================
// BILLS (Electricity, Gas, Internet, Water, Govt) — simulated aggregator
// =====================================================================
router.get('/billers', (req, res) => res.json({ billers: BILLERS }));

function simulatedBill(biller, consumerNo) {
  const h = crypto.createHash('sha1').update(biller.id + consumerNo).digest();
  const names = ['MUHAMMAD ASLAM', 'GHULAM RASOOL', 'NASREEN BIBI', 'TARIQ MAHMOOD', 'SHAHID IQBAL', 'RUBINA KAUSAR'];
  const base = { Electricity: 4500, Gas: 1800, 'Internet & Landline': 3500, Water: 900, 'Mobile Postpaid': 1500, Government: 6000 }[biller.category] || 2000;
  const amount = (base + h.readUInt16BE(0) % (base * 2)) * 100;
  const now = new Date(); const due = new Date(now.getFullYear(), now.getMonth(), 20);
  if (due < now) due.setMonth(due.getMonth() + 1);
  return { billerId: biller.id, billerName: biller.name, category: biller.category, consumerNo, customerName: names[h[2] % names.length],
    amount, dueDate: due.toISOString().slice(0, 10), lateAmount: Math.round(amount * 1.1), billingMonth: now.toLocaleString('en', { month: 'long', year: 'numeric' }) };
}

router.post('/bills/fetch', asyncH(async (req, res) => {
  const biller = BILLERS.find((b) => b.id === req.body.billerId);
  if (!biller) throw bad('Select a company');
  const consumerNo = String(req.body.consumerNo || '').replace(/\s/g, '');
  if (!/^[A-Za-z0-9-]{6,24}$/.test(consumerNo)) throw bad('Enter a valid consumer / reference number');
  const bill = simulatedBill(biller, consumerNo);
  const paid = await db.query(
    `SELECT 1 FROM transactions WHERE type='bill' AND meta->>'billerId'=$1 AND meta->>'consumerNo'=$2 AND meta->>'billingMonth'=$3 LIMIT 1`,
    [biller.id, consumerNo, bill.billingMonth]);
  res.json({ bill: { ...bill, status: paid.rows[0] ? 'paid' : 'unpaid' } });
}));

router.post('/bills/pay', requireVerified, asyncH(async (req, res) => {
  const biller = BILLERS.find((b) => b.id === req.body.billerId);
  if (!biller) throw bad('Select a company');
  const consumerNo = String(req.body.consumerNo || '').replace(/\s/g, '');
  const bill = simulatedBill(biller, consumerNo);
  await verifyPin(req.user, req.body.pin);
  const txn = await db.tx(async (c) => {
    const paid = await c.query(`SELECT 1 FROM transactions WHERE type='bill' AND meta->>'billerId'=$1 AND meta->>'consumerNo'=$2 AND meta->>'billingMonth'=$3 LIMIT 1`,
      [biller.id, consumerNo, bill.billingMonth]);
    if (paid.rows[0]) throw bad('This bill has already been paid');
    await L.checkDailyLimit(c, req.user, bill.amount);
    const groupId = await L.post(c, [
      { accountId: (await L.userAccount(c, req.user.id)).id, amount: -bill.amount, memo: `Bill ${biller.name}` },
      { accountId: await L.systemAccount(c, 'BILLERS_PKR'), amount: bill.amount, memo: `${biller.id}:${consumerNo}` },
    ]);
    return L.record(c, { userId: req.user.id, groupId, type: 'bill', direction: 'out', amount: bill.amount, title: `${biller.name} bill`,
      subtitle: `${bill.category} • ${consumerNo}`, reference: reference('BIL'), meta: { billerId: biller.id, consumerNo, billingMonth: bill.billingMonth, category: biller.category } });
  });
  res.status(201).json({ transaction: txn });
}));

// =====================================================================
// MOBILE TOP-UP
// =====================================================================
router.get('/operators', (req, res) => res.json({ operators: OPERATORS.map(({ id, name }) => ({ id, name })), amounts: [100, 200, 500, 1000, 2000] }));

router.post('/topups', requireVerified, asyncH(async (req, res) => {
  const digits = String(req.body.mobile || '').replace(/\D/g, '').replace(/^92/, '0');
  if (!/^03\d{9}$/.test(digits)) throw bad('Enter a valid Pakistani mobile number (03XXXXXXXXX)');
  const op = OPERATORS.find((o) => o.id === req.body.operatorId) || OPERATORS.find((o) => o.prefixes.includes(digits.slice(1, 4)));
  if (!op) throw bad('Select the mobile network');
  const amount = toMinor(req.body.amount, { min: 5000, max: 1_000_000 });
  await verifyPin(req.user, req.body.pin);
  const txn = await db.tx(async (c) => {
    await L.checkDailyLimit(c, req.user, amount);
    const groupId = await L.post(c, [
      { accountId: (await L.userAccount(c, req.user.id)).id, amount: -amount, memo: `Top-up ${op.name}` },
      { accountId: await L.systemAccount(c, 'TELCO_PKR'), amount, memo: digits },
    ]);
    return L.record(c, { userId: req.user.id, groupId, type: 'topup', direction: 'out', amount, title: `${op.name} top-up`, subtitle: digits, reference: reference('TOP'), meta: { operator: op.id, mobile: digits } });
  });
  res.status(201).json({ transaction: txn });
}));

// =====================================================================
// USD ACCOUNT + FX (freelancers: Upwork, Fiverr, Payoneer…)
// =====================================================================
router.get('/fx/rates', asyncH(async (req, res) => {
  const fx = await L.getSetting(db, 'fx', { usdPkr: 280, spreadPct: 1 });
  res.json({ mid: fx.usdPkr, buy: +(fx.usdPkr * (1 + fx.spreadPct / 100)).toFixed(4), sell: +(fx.usdPkr * (1 - fx.spreadPct / 100)).toFixed(4), spreadPct: fx.spreadPct, updatedAt: fx.updatedAt || null });
}));

router.post('/fx/convert', requireVerified, asyncH(async (req, res) => {
  const from = req.body.from === 'PKR' ? 'PKR' : 'USD';
  const to = from === 'USD' ? 'PKR' : 'USD';
  const amount = toMinor(req.body.amount, { min: 100 });
  await verifyPin(req.user, req.body.pin);
  const fx = await L.getSetting(db, 'fx', { usdPkr: 280, spreadPct: 1 });
  const rate = from === 'USD' ? fx.usdPkr * (1 - fx.spreadPct / 100) : 1 / (fx.usdPkr * (1 + fx.spreadPct / 100));
  const received = Math.floor(amount * rate);
  if (received < 1) throw bad('Amount too small to convert');
  const result = await db.tx(async (c) => {
    const src = await L.userAccount(c, req.user.id, from), dst = await L.userAccount(c, req.user.id, to);
    const groupId = await L.post(c, [
      { accountId: src.id, amount: -amount, memo: `FX ${from}->${to}` },
      { accountId: await L.systemAccount(c, `FX_POOL_${from}`), amount, memo: 'FX in' },
      { accountId: await L.systemAccount(c, `FX_POOL_${to}`), amount: -received, memo: 'FX out' },
      { accountId: dst.id, amount: received, memo: `FX ${from}->${to}` },
    ]);
    const ref = reference('FX');
    const meta = { rate: from === 'USD' ? rate : 1 / rate, fromAmount: amount, fromCurrency: from, toAmount: received, toCurrency: to };
    const rateTxt = `1 USD = Rs. ${(from === 'USD' ? rate : 1 / rate).toFixed(2)}`;
    await L.record(c, { userId: req.user.id, groupId, type: 'fx', direction: 'out', amount, currency: from, title: `Converted to ${to}`, subtitle: rateTxt, reference: ref, meta });
    return L.record(c, { userId: req.user.id, groupId, type: 'fx', direction: 'in', amount: received, currency: to, title: `Converted from ${from}`, subtitle: rateTxt, reference: ref, meta });
  });
  res.status(201).json({ transaction: result, received, rate });
}));

/** DEMO: simulate a USD payment arriving from a freelance platform / foreign client. */
router.post('/usd/simulate-incoming', asyncH(async (req, res) => {
  if (!config.demoMode) throw new ApiError(404, 'Not available');
  if (req.user.kyc_status !== 'verified') throw new ApiError(403, 'Verify your identity first', 'kyc_required');
  const source = USD_SOURCES.includes(req.body.source) ? req.body.source : 'Upwork';
  const amount = toMinor(req.body.amount, { min: 100, max: 1_000_000 });
  const txn = await db.tx(async (c) => {
    const groupId = await L.post(c, [
      { accountId: await L.systemAccount(c, 'SETTLEMENT_USD'), amount: -amount, memo: `Inbound ${source}` },
      { accountId: (await L.userAccount(c, req.user.id, 'USD')).id, amount, memo: source },
    ]);
    await L.notify(c, req.user.id, `You received $${(amount / 100).toFixed(2)}`, `From ${source}`);
    return L.record(c, { userId: req.user.id, groupId, type: 'remittance_in', direction: 'in', amount, currency: 'USD', title: source, subtitle: req.body.payer || 'Freelance payment', reference: reference('USD'), meta: { source } });
  });
  res.status(201).json({ transaction: txn });
}));

router.get('/usd/sources', (req, res) => res.json({ sources: USD_SOURCES }));

// =====================================================================
// INSIGHTS (personal spending + business income dashboard)
// =====================================================================
router.get('/insights', asyncH(async (req, res) => {
  const days = Math.min(parseInt(req.query.days || '30', 10), 365);
  const [totals, byType, daily, topPayers] = await Promise.all([
    db.query(`SELECT direction, currency, COALESCE(SUM(amount),0) AS total, COUNT(*)::int AS count FROM transactions
              WHERE user_id=$1 AND type <> 'fx' AND created_at > now() - ($2 || ' days')::interval GROUP BY direction, currency`, [req.user.id, days]),
    db.query(`SELECT type, COALESCE(SUM(amount),0) AS total FROM transactions WHERE user_id=$1 AND direction='out' AND currency='PKR'
              AND type <> 'fx' AND created_at > now() - ($2 || ' days')::interval GROUP BY type ORDER BY total DESC`, [req.user.id, days]),
    db.query(`SELECT to_char(d, 'YYYY-MM-DD') AS day,
                COALESCE(SUM(t.amount) FILTER (WHERE t.direction='in'),0) AS income,
                COALESCE(SUM(t.amount) FILTER (WHERE t.direction='out'),0) AS spend
              FROM generate_series((now() AT TIME ZONE 'Asia/Karachi')::date - 13, (now() AT TIME ZONE 'Asia/Karachi')::date, '1 day') d
              LEFT JOIN transactions t ON t.user_id=$1 AND t.currency='PKR' AND t.type <> 'fx'
                AND (t.created_at AT TIME ZONE 'Asia/Karachi')::date = d
              GROUP BY d ORDER BY d`, [req.user.id]),
    db.query(`SELECT title AS name, SUM(amount) AS total, COUNT(*)::int AS count FROM transactions WHERE user_id=$1 AND direction='in'
              AND type IN ('p2p_in','bank_in','remittance_in') AND created_at > now() - ($2 || ' days')::interval
              GROUP BY title ORDER BY total DESC LIMIT 5`, [req.user.id, days]),
  ]);
  res.json({ days, totals: totals.rows, spendByType: byType.rows, daily: daily.rows, topPayers: topPayers.rows });
}));

module.exports = router;
