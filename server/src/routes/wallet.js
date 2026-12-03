const router = require('express').Router();
const crypto = require('crypto');
const db = require('../lib/db');
const config = require('../lib/config');
const { bad, ApiError, normalizePhone, toMinor, fmt, reference, isValidPkIban, asyncH } = require('../lib/util');
const { requireAuth, requireVerified, verifyPin } = require('../lib/auth');
const L = require('../lib/ledger');
const { BANKS } = require('../lib/catalog');

router.use(requireAuth);

// ---------- History ----------
router.get('/transactions', asyncH(async (req, res) => {
  const { type, currency, q } = req.query;
  const limit = Math.min(parseInt(req.query.limit || '30', 10), 200);
  const offset = parseInt(req.query.offset || '0', 10);
  const params = [req.user.id];
  let where = 'user_id = $1';
  if (type) { params.push(type.split(',')); where += ` AND type = ANY($${params.length})`; }
  if (currency) { params.push(currency); where += ` AND currency = $${params.length}`; }
  if (q) { params.push(`%${q}%`); where += ` AND (title ILIKE $${params.length} OR subtitle ILIKE $${params.length} OR reference ILIKE $${params.length})`; }
  params.push(limit, offset);
  const { rows } = await db.query(
    `SELECT * FROM transactions WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
  res.json({ transactions: rows });
}));

router.get('/transactions/export.csv', asyncH(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5000', [req.user.id]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = ['Date,Reference,Type,Description,Details,Direction,Amount,Fee,Currency,Status'];
  for (const t of rows) {
    lines.push([new Date(t.created_at).toISOString(), t.reference, t.type, t.title, t.subtitle, t.direction,
      ((t.direction === 'out' ? -1 : 1) * t.amount / 100).toFixed(2), (t.fee / 100).toFixed(2), t.currency, t.status].map(esc).join(','));
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="payzeus-statement.csv"');
  res.send(lines.join('\n'));
}));

router.get('/transactions/:id', asyncH(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM transactions WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (!rows[0]) throw new ApiError(404, 'Transaction not found');
  res.json({ transaction: rows[0] });
}));

// ---------- Send to another PayZeus user (free, instant) ----------
router.post('/transfers/lookup', asyncH(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const { rows } = await db.query('SELECT id, full_name, business_name, account_type, kyc_status FROM users WHERE phone = $1', [phone]);
  if (!rows[0] || rows[0].kyc_status !== 'verified') throw new ApiError(404, 'No verified PayZeus account on this number', 'not_found');
  if (rows[0].id === req.user.id) throw bad("You can't send money to yourself");
  res.json({ phone, name: rows[0].business_name || rows[0].full_name, accountType: rows[0].account_type });
}));

router.post('/transfers/p2p', requireVerified, asyncH(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const amount = toMinor(req.body.amount, { min: 100 });
  const note = (req.body.note || '').slice(0, 140);
  await verifyPin(req.user, req.body.pin);
  const result = await db.tx(async (c) => {
    const r = await c.query('SELECT * FROM users WHERE phone = $1', [phone]);
    const to = r.rows[0];
    if (!to || to.kyc_status !== 'verified') throw new ApiError(404, 'No verified PayZeus account on this number');
    if (to.id === req.user.id) throw bad("You can't send money to yourself");
    if (to.frozen) throw bad('Recipient account cannot receive money right now');
    await L.checkDailyLimit(c, req.user, amount);
    const from = await L.userAccount(c, req.user.id), dest = await L.userAccount(c, to.id);
    const groupId = await L.post(c, [
      { accountId: from.id, amount: -amount, memo: 'P2P out' },
      { accountId: dest.id, amount, memo: 'P2P in' },
    ]);
    const ref = reference('P2P');
    const toName = to.business_name || to.full_name;
    const out = await L.record(c, { userId: req.user.id, groupId, type: 'p2p_out', direction: 'out', amount, title: toName, subtitle: note || `Sent to ${phone}`, reference: ref, meta: { phone, note, counterpartyId: to.id } });
    await L.record(c, { userId: to.id, groupId, type: 'p2p_in', direction: 'in', amount, title: req.user.business_name || req.user.full_name, subtitle: note || `From ${req.user.phone}`, reference: ref, meta: { phone: req.user.phone, note, counterpartyId: req.user.id } });
    await L.notify(c, to.id, `You received ${fmt(amount)}`, `From ${req.user.full_name}${note ? ` — "${note}"` : ''}`);
    return out;
  });
  res.status(201).json({ transaction: result });
}));

// ---------- Send to any bank / wallet in Pakistan (IBFT / Raast) ----------
router.get('/banks', (req, res) => res.json({ banks: BANKS }));

/** Simulated title fetch. Production: 1LINK IBFT title-fetch or Raast alias lookup. */
router.post('/transfers/bank/title-fetch', asyncH(async (req, res) => {
  const bank = BANKS.find((b) => b.code === req.body.bankCode);
  if (!bank) throw bad('Select a bank');
  const acct = String(req.body.account || '').replace(/\s/g, '').toUpperCase();
  if (acct.startsWith('PK') ? !isValidPkIban(acct) : !/^\d{8,20}$/.test(acct)) throw bad('Enter a valid IBAN or account number');
  const names = ['Muhammad Ali', 'Ayesha Khan', 'Bilal Ahmed', 'Fatima Raza', 'Usman Tariq', 'Sana Iqbal', 'Hamza Sheikh', 'Zainab Malik'];
  const h = crypto.createHash('md5').update(acct).digest()[0];
  res.json({ bank: bank.name, account: acct, title: names[h % names.length].toUpperCase() });
}));

router.post('/transfers/bank', requireVerified, asyncH(async (req, res) => {
  const bank = BANKS.find((b) => b.code === req.body.bankCode);
  if (!bank) throw bad('Select a bank');
  const account = String(req.body.account || '').replace(/\s/g, '').toUpperCase();
  const title = String(req.body.title || '').slice(0, 120);
  if (!account || !title) throw bad('Fetch the account title first');
  const amount = toMinor(req.body.amount, { min: 100 });
  const note = (req.body.note || '').slice(0, 140);
  await verifyPin(req.user, req.body.pin);
  const fees = await L.getSetting(db, 'fees', {});
  const fee = fees.bankTransfer || 0;
  const txn = await db.tx(async (c) => {
    await L.checkDailyLimit(c, req.user, amount + fee);
    const from = await L.userAccount(c, req.user.id);
    const entries = [
      { accountId: from.id, amount: -(amount + fee), memo: 'IBFT out' },
      { accountId: await L.systemAccount(c, 'SETTLEMENT_PKR'), amount, memo: `IBFT to ${bank.code}` },
    ];
    if (fee) entries.push({ accountId: await L.systemAccount(c, 'FEES_PKR'), amount: fee, memo: 'IBFT fee' });
    const groupId = await L.post(c, entries);
    if (req.body.save) {
      await c.query(`INSERT INTO beneficiaries (user_id, kind, name, bank_code, iban) SELECT $1::uuid,'bank',$2::varchar,$3::varchar,$4::varchar
        WHERE NOT EXISTS (SELECT 1 FROM beneficiaries WHERE user_id=$1 AND iban=$4::varchar)`, [req.user.id, title, bank.code, account]);
    }
    return L.record(c, { userId: req.user.id, groupId, type: 'bank_out', direction: 'out', amount, fee, title, subtitle: `${bank.name} • ${account.slice(-4).padStart(account.length, '•').slice(-12)}`, reference: reference('IBFT'), meta: { bank: bank.code, bankName: bank.name, account, note } });
  });
  res.status(201).json({ transaction: txn });
}));

// ---------- Request money ----------
router.get('/requests', asyncH(async (req, res) => {
  const { rows } = await db.query(
    `SELECT r.*, ru.full_name AS requester_name, ru.phone AS requester_phone, pu.full_name AS payer_name, pu.phone AS payer_phone,
      CASE WHEN r.requester_id = $1 THEN 'sent' ELSE 'received' END AS box
     FROM money_requests r JOIN users ru ON ru.id = r.requester_id JOIN users pu ON pu.id = r.payer_id
     WHERE r.requester_id = $1 OR r.payer_id = $1 ORDER BY r.created_at DESC LIMIT 100`, [req.user.id]);
  res.json({ requests: rows });
}));

router.post('/requests', asyncH(async (req, res) => {
  if (req.user.kyc_status !== 'verified') throw new ApiError(403, 'Verify your identity first', 'kyc_required');
  const phone = normalizePhone(req.body.phone);
  const amount = toMinor(req.body.amount, { min: 100 });
  const { rows } = await db.query('SELECT id FROM users WHERE phone = $1', [phone]);
  if (!rows[0]) throw new ApiError(404, 'No PayZeus account on this number');
  if (rows[0].id === req.user.id) throw bad("You can't request money from yourself");
  const r = await db.query('INSERT INTO money_requests (requester_id, payer_id, amount, note) VALUES ($1,$2,$3,$4) RETURNING *',
    [req.user.id, rows[0].id, amount, (req.body.note || '').slice(0, 140)]);
  await L.notify(db, rows[0].id, `${req.user.full_name} requested ${fmt(amount)}`, req.body.note || 'Open Requests to pay or decline.');
  res.status(201).json({ request: r.rows[0] });
}));

router.post('/requests/:id/pay', requireVerified, asyncH(async (req, res) => {
  await verifyPin(req.user, req.body.pin);
  const txn = await db.tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM money_requests WHERE id = $1 AND payer_id = $2 FOR UPDATE', [req.params.id, req.user.id]);
    const r = rows[0];
    if (!r) throw new ApiError(404, 'Request not found');
    if (r.status !== 'pending') throw bad('This request is no longer pending');
    const to = (await c.query('SELECT * FROM users WHERE id = $1', [r.requester_id])).rows[0];
    await L.checkDailyLimit(c, req.user, r.amount);
    const groupId = await L.post(c, [
      { accountId: (await L.userAccount(c, req.user.id)).id, amount: -r.amount, memo: 'Request paid' },
      { accountId: (await L.userAccount(c, to.id)).id, amount: r.amount, memo: 'Request received' },
    ]);
    const ref = reference('REQ');
    await c.query("UPDATE money_requests SET status='paid', updated_at=now() WHERE id=$1", [r.id]);
    const out = await L.record(c, { userId: req.user.id, groupId, type: 'p2p_out', direction: 'out', amount: r.amount, title: to.full_name, subtitle: r.note || 'Paid request', reference: ref, meta: { requestId: r.id } });
    await L.record(c, { userId: to.id, groupId, type: 'p2p_in', direction: 'in', amount: r.amount, title: req.user.full_name, subtitle: r.note || 'Request paid', reference: ref, meta: { requestId: r.id } });
    await L.notify(c, to.id, `${req.user.full_name} paid your request`, fmt(r.amount));
    return out;
  });
  res.json({ transaction: txn });
}));

router.post('/requests/:id/:action', asyncH(async (req, res) => {
  if (!['decline', 'cancel'].includes(req.params.action)) throw new ApiError(404, 'Not found');
  const decline = req.params.action === 'decline';
  const { rows } = await db.query(
    `UPDATE money_requests SET status = $3, updated_at = now() WHERE id = $1 AND status = 'pending' AND ${decline ? 'payer_id' : 'requester_id'} = $2 RETURNING *`,
    [req.params.id, req.user.id, decline ? 'declined' : 'cancelled']);
  if (!rows[0]) throw new ApiError(404, 'Pending request not found');
  res.json({ request: rows[0] });
}));

// ---------- Beneficiaries ----------
router.get('/beneficiaries', asyncH(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM beneficiaries WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
  res.json({ beneficiaries: rows });
}));
router.post('/beneficiaries', asyncH(async (req, res) => {
  const { kind, name, phone, bankCode, iban, nickname } = req.body;
  if (!['wallet', 'bank'].includes(kind) || !name) throw bad('Name and type are required');
  const { rows } = await db.query(
    'INSERT INTO beneficiaries (user_id, kind, name, phone, bank_code, iban, nickname) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [req.user.id, kind, name, phone ? normalizePhone(phone) : null, bankCode || null, iban || null, nickname || null]);
  res.status(201).json({ beneficiary: rows[0] });
}));
router.delete('/beneficiaries/:id', asyncH(async (req, res) => {
  await db.query('DELETE FROM beneficiaries WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  res.json({ ok: true });
}));

// ---------- Add money (DEMO: simulates an inbound Raast/IBFT transfer to the user's IBAN) ----------
router.post('/wallet/load', asyncH(async (req, res) => {
  if (!config.demoMode) throw new ApiError(404, 'Not available');
  if (req.user.kyc_status !== 'verified') throw new ApiError(403, 'Verify your identity first', 'kyc_required');
  const amount = toMinor(req.body.amount, { min: 100, max: 50_000_000 });
  const source = String(req.body.source || 'Bank transfer (Raast)').slice(0, 60);
  const txn = await db.tx(async (c) => {
    const groupId = await L.post(c, [
      { accountId: await L.systemAccount(c, 'SETTLEMENT_PKR'), amount: -amount, memo: 'Inbound IBFT' },
      { accountId: (await L.userAccount(c, req.user.id)).id, amount, memo: 'Add money' },
    ]);
    return L.record(c, { userId: req.user.id, groupId, type: 'bank_in', direction: 'in', amount, title: 'Money added', subtitle: source, reference: reference('IN') });
  });
  res.status(201).json({ transaction: txn });
}));

module.exports = router;
