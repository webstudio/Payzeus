const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const config = require('./config');
const db = require('./db');
const { ApiError } = require('./util');

const sign = (user) => jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpires });

async function requireAuth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) throw new ApiError(401, 'Please sign in', 'unauthenticated');
    let payload;
    try { payload = jwt.verify(token, config.jwtSecret); } catch { throw new ApiError(401, 'Session expired, please sign in again', 'unauthenticated'); }
    const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [payload.sub]);
    if (!rows[0]) throw new ApiError(401, 'Account not found', 'unauthenticated');
    req.user = rows[0];
    next();
  } catch (e) { next(e); }
}

const requireAdmin = (req, res, next) =>
  req.user && req.user.role === 'admin' ? next() : next(new ApiError(403, 'Admins only', 'forbidden'));

/** Money can only move out of a verified, unfrozen account. */
const requireVerified = (req, res, next) => {
  if (req.user.frozen) return next(new ApiError(403, 'Your account is frozen. Contact support.', 'frozen'));
  if (req.user.kyc_status !== 'verified') return next(new ApiError(403, 'Complete identity verification (CNIC + selfie) first', 'kyc_required'));
  next();
};

/** Confirm the 4-digit passcode for sensitive actions; locks for 15 min after 5 wrong tries. */
async function verifyPin(user, pin) {
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new ApiError(423, 'Too many wrong attempts. Try again in 15 minutes.', 'locked');
  }
  const ok = pin && (await bcrypt.compare(String(pin), user.pin_hash));
  if (!ok) {
    const fails = user.failed_pin + 1;
    await db.query(
      `UPDATE users SET failed_pin = $2, locked_until = CASE WHEN $2 >= 5 THEN now() + interval '15 minutes' ELSE NULL END WHERE id = $1`,
      [user.id, fails >= 5 ? 0 : fails]
    );
    throw new ApiError(401, fails >= 5 ? 'Too many wrong attempts. Locked for 15 minutes.' : 'Incorrect passcode', 'bad_pin');
  }
  if (user.failed_pin) await db.query('UPDATE users SET failed_pin = 0 WHERE id = $1', [user.id]);
}

function publicUser(u) {
  return {
    id: u.id, phone: u.phone, fullName: u.full_name, email: u.email, role: u.role,
    accountType: u.account_type, businessName: u.business_name, businessCategory: u.business_category,
    kycStatus: u.kyc_status, kycNote: u.kyc_note, cnic: u.cnic ? u.cnic.replace(/^(\d{5})-?\d{7}/, '$1-*******') : null,
    isOverseas: u.is_overseas, frozen: u.frozen, createdAt: u.created_at,
  };
}

module.exports = { sign, requireAuth, requireAdmin, requireVerified, verifyPin, publicUser };
