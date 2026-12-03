/* Demo data: admin + two customers with balances, cards and history. Run: npm run seed */
const bcrypt = require('bcryptjs');
const db = require('./lib/db');
const L = require('./lib/ledger');
const { makeIban, makePan, encrypt, reference } = require('./lib/util');
const { migrate } = require('./migrate');

const USERS = [
  { phone: '+923000000000', name: 'PayZeus Admin', pin: '1234', role: 'admin' },
  { phone: '+923001234567', name: 'Ali Raza', pin: '1111', email: 'ali@example.com', pkr: 8500000, usd: 125000 },
  { phone: '+923111234567', name: 'Sara Ahmed', pin: '2222', email: 'sara@example.com', type: 'business', business: 'Sara Designs Studio', category: 'Creative services', pkr: 24000000, usd: 340000 },
];

async function credit(c, user, currency, amount, title, subtitle, type) {
  const groupId = await L.post(c, [
    { accountId: await L.systemAccount(c, `SETTLEMENT_${currency}`), amount: -amount, memo: 'Seed' },
    { accountId: (await L.userAccount(c, user.id, currency)).id, amount, memo: 'Seed' },
  ]);
  await L.record(c, { userId: user.id, groupId, type, direction: 'in', amount, currency, title, subtitle, reference: reference('IN') });
}

async function seed() {
  await migrate();
  for (const u of USERS) {
    const exists = await db.query('SELECT 1 FROM users WHERE phone=$1', [u.phone]);
    if (exists.rows[0]) { console.log('exists', u.phone); continue; }
    await db.tx(async (c) => {
      const { rows } = await c.query(
        `INSERT INTO users (phone, full_name, email, pin_hash, role, account_type, business_name, business_category, kyc_status, cnic)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'verified',$9) RETURNING *`,
        [u.phone, u.name, u.email || null, await bcrypt.hash(u.pin, 10), u.role || 'user', u.type || 'personal',
         u.business || null, u.category || null, '61101-' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0') + '-1']);
      const user = rows[0];
      await c.query('INSERT INTO accounts (user_id, currency, iban) VALUES ($1,$2,$3),($1,$4,$5)', [user.id, 'PKR', makeIban(), 'USD', makeIban()]);
      if (u.pkr) await credit(c, user, 'PKR', u.pkr, 'Money added', 'Meezan Bank • Raast', 'bank_in');
      if (u.usd) await credit(c, user, 'USD', u.usd, u.type === 'business' ? 'Direct client (SWIFT)' : 'Upwork', 'Freelance payment', 'remittance_in');
      if (u.role !== 'admin') {
        const pan = makePan();
        await c.query(`INSERT INTO cards (user_id, kind, pan_enc, cvv_enc, last4, expiry, name_on_card) VALUES ($1,'virtual',$2,$3,$4,'12/31',$5)`,
          [user.id, encrypt(pan), encrypt('123'), pan.slice(-4), (u.business || u.name).toUpperCase()]);
      }
    });
    console.log('created', u.phone, 'passcode', u.pin);
  }
  console.log('\nDemo logins:\n  Admin    03000000000 / 1234\n  Personal 03001234567 / 1111\n  Business 03111234567 / 2222');
}

seed().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
