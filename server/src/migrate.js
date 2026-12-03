const fs = require('fs');
const path = require('path');
const db = require('./lib/db');
const { SYSTEM_ACCOUNTS } = require('./lib/ledger');

const DEFAULT_SETTINGS = {
  fx: { usdPkr: 281.5, spreadPct: 0.75 },
  // all fees in paisa; intlCardPct in %
  fees: { bankTransfer: 0, physicalCard: 0, atmWithdrawal: 0, intlCardPct: 0 },
  // daily outgoing PKR limits in paisa
  limits: { personalDailyOut: 50000000, businessDailyOut: 500000000 },
};

/** Idempotent: safe to run on every start. */
async function migrate() {
  await db.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  for (const a of SYSTEM_ACCOUNTS) {
    await db.query('INSERT INTO accounts (code, currency, allow_negative) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING',
      [a.code, a.currency, a.allowNegative]);
  }
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await db.query('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING', [k, JSON.stringify(v)]);
  }
}

if (require.main === module) {
  migrate().then(() => { console.log('Database migrated'); process.exit(0); })
    .catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { migrate };
