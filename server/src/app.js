const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./lib/config');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',') }));
app.use(express.json({ limit: '8mb' })); // KYC images arrive as base64

// Brute-force protection on auth endpoints
app.use('/api/auth/otp', rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }));
app.use('/api/auth/login', rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', (req, res) => res.json({ ok: true, name: 'PayZeus API', demoMode: config.demoMode }));
// Public FX rate for the website calculator
app.get('/api/public/fx', async (req, res, next) => {
  try {
    const fx = await require('./lib/ledger').getSetting(require('./lib/db'), 'fx', { usdPkr: 280, spreadPct: 1 });
    res.json({ mid: fx.usdPkr, sell: +(fx.usdPkr * (1 - fx.spreadPct / 100)).toFixed(2), updatedAt: fx.updatedAt || null });
  } catch (e) { next(e); }
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/wallet'));
app.use('/api', require('./routes/services'));
app.use('/api/admin', require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found', code: 'not_found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Upload too large', code: 'too_large' });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message, code: err.code });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.', code: 'server_error' });
});

module.exports = app;
