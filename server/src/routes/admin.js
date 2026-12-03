const router = require('express').Router();
const db = require('../lib/db');
const { bad, ApiError, toMinor, reference, asyncH } = require('../lib/util');
const { requireAuth, requireAdmin, publicUser } = require('../lib/auth');
const L = require('../lib/ledger');

router.use(requireAuth, requireAdmin);

const audit = (actor, action, target, details) =>
  db.query('INSERT INTO audit_log (actor_id, action, target, details) VALUES ($1,$2,$3,$4)', [actor, action, target, details ? JSON.stringify(details) : null]);

router.get('/stats', asyncH(async (req, res) => {
  const [users, kyc, vol, sys, cards, ledgerCheck, daily] = await Promise.all([
    db.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE account_type='business')::int AS business,
              COUNT(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS new7d FROM users WHERE role='user'`),
    db.query(`SELECT kyc_status, COUNT(*)::int AS n FROM users WHERE role='user' GROUP BY kyc_status`),
    db.query(`SELECT currency, COUNT(*)::int AS count, COALESCE(SUM(amount),0) AS volume FROM transactions
              WHERE direction='out' AND created_at > now() - interval '30 days' GROUP BY currency`),
    db.query(`SELECT code, currency, balance FROM accounts WHERE code IS NOT NULL ORDER BY code`),
    db.query(`SELECT kind, status, COUNT(*)::int AS n FROM cards GROUP BY kind, status`),
    db.query(`SELECT currency, SUM(amount) AS s FROM ledger_entries GROUP BY currency`),
    db.query(`SELECT to_char(d,'YYYY-MM-DD') AS day, COALESCE(SUM(t.amount),0) AS volume, COUNT(t.id)::int AS count
              FROM generate_series(current_date - 13, current_date, '1 day') d
              LEFT JOIN transactions t ON t.direction='out' AND t.currency='PKR' AND t.created_at::date = d GROUP BY d ORDER BY d`),
  ]);
  const deposits = await db.query(`SELECT currency, SUM(balance) AS total FROM accounts WHERE user_id IS NOT NULL GROUP BY currency`);
  res.json({ users: users.rows[0], kyc: kyc.rows, volume30d: vol.rows, systemAccounts: sys.rows, cards: cards.rows,
    customerDeposits: deposits.rows, ledgerBalanced: ledgerCheck.rows.every((r) => Number(r.s) === 0), daily: daily.rows });
}));

router.get('/users', asyncH(async (req, res) => {
  const q = req.query.q ? `%${req.query.q}%` : null;
  const { rows } = await db.query(
    `SELECT u.*, (SELECT balance FROM accounts WHERE user_id=u.id AND currency='PKR') AS pkr_balance,
            (SELECT balance FROM accounts WHERE user_id=u.id AND currency='USD') AS usd_balance
     FROM users u WHERE ($1::text IS NULL OR u.full_name ILIKE $1 OR u.phone ILIKE $1 OR u.cnic ILIKE $1 OR u.business_name ILIKE $1)
     AND ($2::text IS NULL OR u.kyc_status = $2) ORDER BY u.created_at DESC LIMIT 200`, [q, req.query.kyc || null]);
  res.json({ users: rows.map((u) => ({ ...publicUser(u), cnic: u.cnic, pkrBalance: u.pkr_balance, usdBalance: u.usd_balance })) });
}));

router.get('/users/:id', asyncH(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'User not found');
  const u = rows[0];
  const [accounts, txns, cards] = await Promise.all([
    db.query('SELECT currency, iban, balance FROM accounts WHERE user_id = $1', [u.id]),
    db.query('SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50', [u.id]),
    db.query('SELECT id, kind, last4, status, expiry FROM cards WHERE user_id = $1', [u.id]),
  ]);
  res.json({ user: { ...publicUser(u), cnic: u.cnic, cnicFront: u.cnic_front, cnicBack: u.cnic_back, selfie: u.selfie },
    accounts: accounts.rows, transactions: txns.rows, cards: cards.rows });
}));

router.patch('/users/:id', asyncH(async (req, res) => {
  const { kycStatus, kycNote, frozen } = req.body;
  if (kycStatus && !['none', 'submitted', 'verified', 'rejected'].includes(kycStatus)) throw bad('Invalid KYC status');
  const { rows } = await db.query(
    `UPDATE users SET kyc_status = COALESCE($2, kyc_status), kyc_note = COALESCE($3, kyc_note), frozen = COALESCE($4, frozen)
     WHERE id = $1 AND role = 'user' RETURNING *`, [req.params.id, kycStatus || null, kycNote ?? null, frozen ?? null]);
  if (!rows[0]) throw new ApiError(404, 'User not found');
  if (kycStatus === 'verified') await L.notify(db, rows[0].id, 'You are verified ✅', 'You can now send money, pay bills and order your card.');
  if (kycStatus === 'rejected') await L.notify(db, rows[0].id, 'Verification unsuccessful', kycNote || 'Please resubmit clear photos of your CNIC and selfie.');
  if (frozen != null) await L.notify(db, rows[0].id, frozen ? 'Account frozen' : 'Account unfrozen', frozen ? 'Contact support for help.' : 'Your account is active again.');
  await audit(req.user.id, 'user.update', rows[0].id, req.body);
  res.json({ user: publicUser(rows[0]) });
}));

/** Manual credit/adjustment (e.g. reconcile a remittance or a chargeback). Fully double-entry + audited. */
router.post('/users/:id/adjust', asyncH(async (req, res) => {
  const currency = req.body.currency === 'USD' ? 'USD' : 'PKR';
  const amount = toMinor(Math.abs(Number(req.body.amount)));
  const credit = Number(req.body.amount) > 0;
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 4) throw bad('A reason is required');
  const txn = await db.tx(async (c) => {
    const acct = await L.userAccount(c, req.params.id, currency);
    const sys = await L.systemAccount(c, `SETTLEMENT_${currency}`);
    const groupId = await L.post(c, [
      { accountId: acct.id, amount: credit ? amount : -amount, memo: `Admin: ${reason}`.slice(0, 120) },
      { accountId: sys, amount: credit ? -amount : amount, memo: 'Admin adjustment' },
    ]);
    return L.record(c, { userId: req.params.id, groupId, type: credit ? 'remittance_in' : 'adjustment', direction: credit ? 'in' : 'out',
      amount, currency, title: credit ? 'Account credit' : 'Account adjustment', subtitle: reason, reference: reference('ADJ'), meta: { by: req.user.id } });
  });
  await audit(req.user.id, 'balance.adjust', req.params.id, { currency, amount: req.body.amount, reason });
  res.status(201).json({ transaction: txn });
}));

router.get('/transactions', asyncH(async (req, res) => {
  const q = req.query.q ? `%${req.query.q}%` : null;
  const { rows } = await db.query(
    `SELECT t.*, u.full_name, u.phone FROM transactions t JOIN users u ON u.id = t.user_id
     WHERE ($1::text IS NULL OR t.reference ILIKE $1 OR t.title ILIKE $1 OR u.phone ILIKE $1 OR u.full_name ILIKE $1)
     AND ($2::text IS NULL OR t.type = $2) ORDER BY t.created_at DESC LIMIT 300`, [q, req.query.type || null]);
  res.json({ transactions: rows });
}));

router.get('/settings', asyncH(async (req, res) => {
  const { rows } = await db.query('SELECT key, value FROM settings');
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
}));

router.put('/settings/:key', asyncH(async (req, res) => {
  const allowed = ['fx', 'fees', 'limits'];
  if (!allowed.includes(req.params.key)) throw bad('Unknown setting');
  const value = { ...req.body, ...(req.params.key === 'fx' ? { updatedAt: new Date().toISOString() } : {}) };
  for (const [k, v] of Object.entries(req.body)) if (typeof v !== 'number' || v < 0) throw bad(`${k} must be a non-negative number`);
  await db.query('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [req.params.key, JSON.stringify(value)]);
  await audit(req.user.id, 'settings.update', req.params.key, value);
  res.json({ key: req.params.key, value });
}));

router.get('/audit', asyncH(async (req, res) => {
  const { rows } = await db.query('SELECT a.*, u.full_name AS actor FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 200');
  res.json({ audit: rows });
}));

module.exports = router;
