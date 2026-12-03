const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../lib/db');
const config = require('../lib/config');
const { bad, ApiError, normalizePhone, makeIban, asyncH } = require('../lib/util');
const { sign, requireAuth, verifyPin, publicUser } = require('../lib/auth');
const { notify } = require('../lib/ledger');

const validPin = (p) => /^\d{4}$/.test(String(p || ''));

// Step 1: request an OTP. In production, send via SMS gateway (e.g. Twilio / local aggregator).
router.post('/otp/request', asyncH(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const code = String(crypto.randomInt(100000, 1000000));
  await db.query(
    `INSERT INTO otps (phone, code_hash, attempts, expires_at) VALUES ($1,$2,0, now() + interval '5 minutes')
     ON CONFLICT (phone) DO UPDATE SET code_hash = EXCLUDED.code_hash, attempts = 0, expires_at = EXCLUDED.expires_at`,
    [phone, await bcrypt.hash(code, 8)]
  );
  const { rows } = await db.query('SELECT 1 FROM users WHERE phone = $1', [phone]);
  // TODO production: await sms.send(phone, `Your PayZeus code is ${code}`)
  res.json({ phone, exists: !!rows[0], sent: true, ...(config.demoMode ? { devCode: code } : {}) });
}));

async function consumeOtp(phone, code) {
  const { rows } = await db.query('SELECT * FROM otps WHERE phone = $1', [phone]);
  const o = rows[0];
  if (!o || new Date(o.expires_at) < new Date()) throw bad('Code expired. Request a new one.', 'otp_expired');
  if (o.attempts >= 5) throw bad('Too many attempts. Request a new code.', 'otp_locked');
  if (!(await bcrypt.compare(String(code || ''), o.code_hash))) {
    await db.query('UPDATE otps SET attempts = attempts + 1 WHERE phone = $1', [phone]);
    throw bad('Incorrect code', 'otp_invalid');
  }
  await db.query('DELETE FROM otps WHERE phone = $1', [phone]);
}

// Step 2: verify OTP + create account (personal or business) with a 4-digit passcode.
router.post('/register', asyncH(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const { otp, fullName, email, pin, accountType = 'personal', businessName, businessCategory } = req.body;
  if (!fullName || String(fullName).trim().length < 3) throw bad('Enter your full name as on CNIC');
  if (!validPin(pin)) throw bad('Passcode must be 4 digits');
  if (!['personal', 'business'].includes(accountType)) throw bad('Invalid account type');
  if (accountType === 'business' && !businessName) throw bad('Business name is required');
  const exists = await db.query('SELECT 1 FROM users WHERE phone = $1', [phone]);
  if (exists.rows[0]) throw bad('An account with this number already exists. Sign in instead.', 'exists');
  await consumeOtp(phone, otp);

  const user = await db.tx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO users (phone, full_name, email, pin_hash, account_type, business_name, business_category, is_overseas)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [phone, String(fullName).trim(), email || null, await bcrypt.hash(String(pin), 10), accountType,
       businessName || null, businessCategory || null, !phone.startsWith('+92')]
    );
    const u = rows[0];
    await c.query('INSERT INTO accounts (user_id, currency, iban) VALUES ($1, $2, $3), ($1, $4, $5)',
      [u.id, 'PKR', makeIban(), 'USD', makeIban()]);
    await notify(c, u.id, 'Welcome to PayZeus 👋', 'Verify your CNIC to start sending money and get your free virtual card.');
    return u;
  });
  res.status(201).json({ token: sign(user), user: publicUser(user) });
}));

// Sign in: phone + 4-digit passcode (+ OTP on a new device in production).
router.post('/login', asyncH(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const { rows } = await db.query('SELECT * FROM users WHERE phone = $1', [phone]);
  if (!rows[0]) throw new ApiError(401, 'No account found for this number', 'not_found');
  await verifyPin(rows[0], req.body.pin);
  res.json({ token: sign(rows[0]), user: publicUser(rows[0]) });
}));

// Forgot passcode: OTP + new pin
router.post('/reset-pin', asyncH(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!validPin(req.body.pin)) throw bad('Passcode must be 4 digits');
  await consumeOtp(phone, req.body.otp);
  const { rowCount } = await db.query('UPDATE users SET pin_hash = $2, failed_pin = 0, locked_until = NULL WHERE phone = $1',
    [phone, await bcrypt.hash(String(req.body.pin), 10)]);
  if (!rowCount) throw bad('No account found');
  res.json({ ok: true });
}));

router.get('/me', requireAuth, asyncH(async (req, res) => {
  const accounts = await db.query('SELECT id, currency, iban, balance FROM accounts WHERE user_id = $1 ORDER BY currency DESC', [req.user.id]);
  const unread = await db.query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND NOT read', [req.user.id]);
  res.json({ user: publicUser(req.user), accounts: accounts.rows, unreadNotifications: unread.rows[0].n });
}));

router.patch('/me', requireAuth, asyncH(async (req, res) => {
  const { email, businessName, businessCategory } = req.body;
  const { rows } = await db.query(
    `UPDATE users SET email = COALESCE($2, email), business_name = COALESCE($3, business_name),
     business_category = COALESCE($4, business_category) WHERE id = $1 RETURNING *`,
    [req.user.id, email ?? null, businessName ?? null, businessCategory ?? null]);
  res.json({ user: publicUser(rows[0]) });
}));

router.post('/change-pin', requireAuth, asyncH(async (req, res) => {
  await verifyPin(req.user, req.body.currentPin);
  if (!validPin(req.body.newPin)) throw bad('New passcode must be 4 digits');
  await db.query('UPDATE users SET pin_hash = $2 WHERE id = $1', [req.user.id, await bcrypt.hash(String(req.body.newPin), 10)]);
  res.json({ ok: true });
}));

// KYC: CNIC number + CNIC front/back + selfie (base64 data URLs or storage URLs).
// Production: send to NADRA Verisys / liveness provider; store images in S3, not the DB.
router.post('/kyc', requireAuth, asyncH(async (req, res) => {
  const { cnic, cnicFront, cnicBack, selfie } = req.body;
  const clean = String(cnic || '').replace(/\D/g, '');
  if (clean.length !== 13) throw bad('CNIC / NICOP must be 13 digits');
  if (!selfie) throw bad('A selfie is required');
  if (!cnicFront) throw bad('A photo of the front of your CNIC is required');
  for (const img of [cnicFront, cnicBack, selfie]) if (img && img.length > 3_000_000) throw bad('Image too large (max ~2 MB)');
  if (req.user.kyc_status === 'verified') throw bad('You are already verified');
  const formatted = `${clean.slice(0, 5)}-${clean.slice(5, 12)}-${clean.slice(12)}`;
  const status = config.autoKyc ? 'verified' : 'submitted';
  const { rows } = await db.query(
    `UPDATE users SET cnic=$2, cnic_front=$3, cnic_back=$4, selfie=$5, kyc_status=$6, kyc_note=NULL WHERE id=$1 RETURNING *`,
    [req.user.id, formatted, cnicFront, cnicBack || null, selfie, status]);
  await notify(db, req.user.id, status === 'verified' ? 'You are verified ✅' : 'Verification submitted',
    status === 'verified' ? 'You can now send money, pay bills and order your card.' : 'We will review your documents shortly.');
  res.json({ user: publicUser(rows[0]) });
}));

router.get('/notifications', requireAuth, asyncH(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50', [req.user.id]);
  await db.query('UPDATE notifications SET read = TRUE WHERE user_id = $1 AND NOT read', [req.user.id]);
  res.json({ notifications: rows });
}));

module.exports = router;
