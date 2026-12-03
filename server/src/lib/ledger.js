const crypto = require('crypto');
const { ApiError, bad, reference } = require('./util');

/**
 * System accounts (allow_negative = true for external settlement accounts).
 * SETTLEMENT_* represents money entering/leaving the platform (banks, card networks, remitters).
 */
const SYSTEM_ACCOUNTS = [
  { code: 'SETTLEMENT_PKR', currency: 'PKR', allowNegative: true },
  { code: 'SETTLEMENT_USD', currency: 'USD', allowNegative: true },
  { code: 'FX_POOL_PKR', currency: 'PKR', allowNegative: true },
  { code: 'FX_POOL_USD', currency: 'USD', allowNegative: true },
  { code: 'BILLERS_PKR', currency: 'PKR', allowNegative: false },
  { code: 'TELCO_PKR', currency: 'PKR', allowNegative: false },
  { code: 'CARD_NETWORK_PKR', currency: 'PKR', allowNegative: false },
  { code: 'FEES_PKR', currency: 'PKR', allowNegative: false },
];

async function systemAccount(client, code) {
  const { rows } = await client.query('SELECT id FROM accounts WHERE code = $1', [code]);
  if (!rows[0]) throw new Error(`System account ${code} missing - run npm run migrate`);
  return rows[0].id;
}

async function userAccount(client, userId, currency = 'PKR') {
  const { rows } = await client.query('SELECT * FROM accounts WHERE user_id = $1 AND currency = $2', [userId, currency]);
  if (!rows[0]) throw bad(`No ${currency} account found`);
  return rows[0];
}

/**
 * Post a balanced double-entry group. entries: [{ accountId, amount (+credit / -debit), memo }]
 * Locks rows in deterministic order to avoid deadlocks; rejects overdrafts.
 */
async function post(client, entries) {
  const ids = [...new Set(entries.map((e) => e.accountId))].sort();
  const { rows } = await client.query(
    'SELECT id, currency, balance, allow_negative FROM accounts WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE',
    [ids]
  );
  const accts = Object.fromEntries(rows.map((r) => [r.id, r]));
  const sums = {};
  for (const e of entries) {
    const a = accts[e.accountId];
    if (!a) throw new Error('Unknown account in ledger post');
    if (!Number.isInteger(e.amount) || e.amount === 0) throw new Error('Ledger amounts must be non-zero integers');
    sums[a.currency] = (sums[a.currency] || 0) + e.amount;
  }
  for (const [cur, s] of Object.entries(sums)) {
    if (s !== 0) throw new Error(`Unbalanced ledger post in ${cur}: ${s}`);
  }
  const groupId = crypto.randomUUID();
  const delta = {};
  for (const e of entries) delta[e.accountId] = (delta[e.accountId] || 0) + e.amount;
  for (const [id, d] of Object.entries(delta)) {
    const a = accts[id];
    if (!a.allow_negative && a.balance + d < 0) {
      throw new ApiError(400, 'Insufficient balance', 'insufficient_funds');
    }
  }
  for (const e of entries) {
    await client.query(
      'INSERT INTO ledger_entries (group_id, account_id, amount, currency, memo) VALUES ($1,$2,$3,$4,$5)',
      [groupId, e.accountId, e.amount, accts[e.accountId].currency, e.memo || null]
    );
  }
  for (const [id, d] of Object.entries(delta)) {
    await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [d, id]);
  }
  return groupId;
}

/** User-facing history row. */
async function record(client, t) {
  const { rows } = await client.query(
    `INSERT INTO transactions (user_id, group_id, type, direction, status, amount, currency, fee, title, subtitle, reference, meta)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [t.userId, t.groupId, t.type, t.direction, t.status || 'completed', t.amount, t.currency || 'PKR', t.fee || 0,
     t.title, t.subtitle || null, t.reference || reference(), JSON.stringify(t.meta || {})]
  );
  return rows[0];
}

async function notify(client, userId, title, body) {
  await client.query('INSERT INTO notifications (user_id, title, body) VALUES ($1,$2,$3)', [userId, title, body || null]);
}

async function getSetting(client, key, fallback) {
  const { rows } = await client.query('SELECT value FROM settings WHERE key = $1', [key]);
  return rows[0] ? rows[0].value : fallback;
}

/** Enforce the daily outgoing PKR limit (sum of today's outgoing PKR, Asia/Karachi day). */
async function checkDailyLimit(client, user, amount) {
  const limits = await getSetting(client, 'limits', {});
  const cap = user.account_type === 'business' ? limits.businessDailyOut : limits.personalDailyOut;
  if (!cap) return;
  const { rows } = await client.query(
    `SELECT COALESCE(SUM(amount + fee),0) AS total FROM transactions
     WHERE user_id = $1 AND direction = 'out' AND currency = 'PKR' AND type <> 'fx'
       AND created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Karachi') AT TIME ZONE 'Asia/Karachi'`,
    [user.id]
  );
  if (Number(rows[0].total) + amount > cap) {
    throw new ApiError(400, `Daily limit of Rs. ${(cap / 100).toLocaleString()} reached`, 'limit_exceeded');
  }
}

module.exports = { SYSTEM_ACCOUNTS, systemAccount, userAccount, post, record, notify, getSetting, checkDailyLimit };
