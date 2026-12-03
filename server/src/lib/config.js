require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/payzeus',
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  jwtExpires: process.env.JWT_EXPIRES || '7d',
  // 32-byte hex key used to encrypt card numbers at rest (AES-256-GCM)
  cardKey: process.env.CARD_ENCRYPTION_KEY || '0'.repeat(64),
  // DEMO MODE: OTP codes are returned in API responses, KYC auto-approves,
  // "add money" and incoming-USD simulators are enabled.
  demoMode: (process.env.DEMO_MODE || 'true') === 'true',
  autoKyc: (process.env.AUTO_KYC || 'true') === 'true',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  bankPrefix: 'PZEU', // 4-letter bank code used in generated IBANs
};

if (!config.demoMode && config.jwtSecret === 'change-me-in-production') {
  throw new Error('Set JWT_SECRET before running with DEMO_MODE=false');
}

module.exports = config;
