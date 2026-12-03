const crypto = require('crypto');
const config = require('./config');

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || 'error';
  }
}
const bad = (msg, code) => new ApiError(400, msg, code || 'bad_request');

/** Normalise Pakistani / international phone to E.164-ish form: +923001234567 */
function normalizePhone(input) {
  if (!input) throw bad('Phone number is required');
  let p = String(input).replace(/[^\d+]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (p.startsWith('03') && p.length === 11) p = '+92' + p.slice(1);
  if (p.startsWith('92') && p.length === 12) p = '+' + p;
  if (!/^\+\d{10,15}$/.test(p)) throw bad('Enter a valid phone number, e.g. 03001234567');
  return p;
}

/** Convert a user-entered major amount ("1,250.50") to minor units (125050). */
function toMinor(value, { min = 1, max = 1_000_000_00 * 100 } = {}) {
  const n = typeof value === 'number' ? value : parseFloat(String(value || '').replace(/,/g, ''));
  if (!Number.isFinite(n)) throw bad('Enter a valid amount');
  const minor = Math.round(n * 100);
  if (minor < min) throw bad('Amount is too small');
  if (minor > max) throw bad('Amount is too large');
  return minor;
}

const fmt = (minor, cur = 'PKR') =>
  `${cur === 'USD' ? '$' : 'Rs. '}${(minor / 100).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function reference(prefix = 'GP') {
  return prefix + Date.now().toString(36).toUpperCase().slice(-6) + crypto.randomBytes(3).toString('hex').toUpperCase();
}

/** Pakistani-format IBAN: PK + 2 check digits + 4 bank letters + 16 digits (ISO 13616 mod-97). */
function makeIban(bankCode = config.bankPrefix) {
  const bban = bankCode + Array.from({ length: 16 }, () => crypto.randomInt(10)).join('');
  const rearranged = bban + 'PK00';
  const numeric = rearranged.replace(/[A-Z]/g, (c) => (c.charCodeAt(0) - 55).toString());
  let mod = 0;
  for (const ch of numeric) mod = (mod * 10 + Number(ch)) % 97;
  const check = String(98 - mod).padStart(2, '0');
  return 'PK' + check + bban;
}

function isValidPkIban(iban) {
  const s = String(iban || '').replace(/\s/g, '').toUpperCase();
  if (!/^PK\d{2}[A-Z]{4}\d{16}$/.test(s)) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (c) => (c.charCodeAt(0) - 55).toString());
  let mod = 0;
  for (const ch of numeric) mod = (mod * 10 + Number(ch)) % 97;
  return mod === 1;
}

/** Card PAN with a valid Luhn check digit. 5xxx = Mastercard-like test range. */
function makePan(prefix = '5399') {
  const digits = (prefix + Array.from({ length: 11 }, () => crypto.randomInt(10)).join('')).split('').map(Number);
  let sum = 0;
  for (let i = digits.length - 1, dbl = true; i >= 0; i--, dbl = !dbl) {
    let d = digits[i];
    if (dbl) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.join('') + ((10 - (sum % 10)) % 10);
}

const key = () => Buffer.from(config.cardKey, 'hex');
function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv.toString('hex'), c.getAuthTag().toString('hex'), enc.toString('hex')].join('.');
}
function decrypt(payload) {
  const [iv, tag, data] = payload.split('.');
  const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'hex'));
  d.setAuthTag(Buffer.from(tag, 'hex'));
  return Buffer.concat([d.update(Buffer.from(data, 'hex')), d.final()]).toString('utf8');
}

const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { ApiError, bad, normalizePhone, toMinor, fmt, reference, makeIban, isValidPkIban, makePan, encrypt, decrypt, asyncH };
