/* PayZeus DEMO backend for the mobile app (enabled when EXPO_PUBLIC_DEMO=1).
 * Intercepts fetch() calls to /api/* and runs the same rules as the real server
 * (double-entry ledger, passcodes, KYC gating, limits, card controls, FX) on the phone.
 * Data is stored on the device with AsyncStorage. Remove for production builds. */
export function installDemoBackend(AsyncStorage) {
  const KEY = 'payzeus_demo_db_v1';
  let mem = null;
  const uid = () => 'id' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const now = () => new Date().toISOString();
  const rnd = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
  const ref = (p) => p + Date.now().toString(36).toUpperCase().slice(-6) + Math.random().toString(16).slice(2, 8).toUpperCase();

  function makeIban() {
    const bban = 'PZEU' + rnd(16);
    const num = (bban + 'PK00').replace(/[A-Z]/g, (c) => (c.charCodeAt(0) - 55).toString());
    let m = 0; for (const ch of num) m = (m * 10 + +ch) % 97;
    return 'PK' + String(98 - m).padStart(2, '0') + bban;
  }
  function makePan() {
    const d = ('5399' + rnd(11)).split('').map(Number); let s = 0;
    for (let i = d.length - 1, dbl = true; i >= 0; i--, dbl = !dbl) { let x = d[i]; if (dbl) { x *= 2; if (x > 9) x -= 9; } s += x; }
    return d.join('') + ((10 - (s % 10)) % 10);
  }
  const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

  const BANKS = [['HBL', 'Habib Bank Limited'], ['UBL', 'United Bank Limited'], ['MCB', 'MCB Bank'], ['ABL', 'Allied Bank'], ['MEZN', 'Meezan Bank'], ['BAHL', 'Bank AL Habib'], ['ALFH', 'Bank Alfalah'], ['NBP', 'National Bank of Pakistan'], ['FAYS', 'Faysal Bank'], ['ASCM', 'Askari Bank'], ['SCBL', 'Standard Chartered'], ['BKIP', 'BankIslami'], ['JSBL', 'JS Bank'], ['JCMA', 'JazzCash (Wallet)'], ['TMFB', 'Easypaisa (Wallet)'], ['NAYA', 'NayaPay (Wallet)']].map(([code, name]) => ({ code, name }));
  const BILLERS = [['iesco', 'IESCO', 'Electricity'], ['lesco', 'LESCO', 'Electricity'], ['kelectric', 'K-Electric', 'Electricity'], ['fesco', 'FESCO', 'Electricity'], ['mepco', 'MEPCO', 'Electricity'], ['sngpl', 'SNGPL', 'Gas'], ['ssgc', 'SSGC', 'Gas'], ['ptcl', 'PTCL', 'Internet & Landline'], ['nayatel', 'Nayatel', 'Internet & Landline'], ['stormfiber', 'StormFiber', 'Internet & Landline'], ['wasa-rwp', 'WASA Rawalpindi', 'Water'], ['kwsc', 'Karachi Water', 'Water'], ['jazz-post', 'Jazz Postpaid', 'Mobile Postpaid'], ['zong-post', 'Zong Postpaid', 'Mobile Postpaid'], ['fbr', 'FBR (PSID)', 'Government'], ['excise-pb', 'Punjab Excise', 'Government']].map(([id, name, category]) => ({ id, name, category }));
  const OPS = [['jazz', 'Jazz', '300 301 302 303 304 305 306 307 308 309 320 321 322 323 324 325'], ['zong', 'Zong', '310 311 312 313 314 315 316 317 318 319 370'], ['ufone', 'Ufone', '330 331 332 333 334 335 336 337'], ['telenor', 'Telenor', '340 341 342 343 344 345 346 347 348 349'], ['onic', 'Onic', '339']].map(([id, name, p]) => ({ id, name, prefixes: p.split(' ') }));
  const USD_SOURCES = ['Upwork', 'Fiverr', 'Payoneer', 'Skrill', 'Wise', 'Direct client (SWIFT)'];
  const SYS = [['SETTLEMENT_PKR', 'PKR', 1], ['SETTLEMENT_USD', 'USD', 1], ['FX_POOL_PKR', 'PKR', 1], ['FX_POOL_USD', 'USD', 1], ['BILLERS_PKR', 'PKR', 0], ['TELCO_PKR', 'PKR', 0], ['CARD_NETWORK_PKR', 'PKR', 0], ['FEES_PKR', 'PKR', 0]];

  class E extends Error { constructor(status, msg, code) { super(msg); this.status = status; this.code = code || 'bad_request'; } }
  const bad = (m, c) => new E(400, m, c);

  /* ---------- storage ---------- */
  function load() { return mem || seed(); }
  function save(db) {
    mem = db;
    AsyncStorage.setItem(KEY, JSON.stringify(db)).catch(() => {});
  }

  /* ---------- ledger ---------- */
  const acct = (db, userId, cur = 'PKR') => { const a = db.accounts.find((x) => x.user_id === userId && x.currency === cur); if (!a) throw bad('No account'); return a; };
  const sys = (db, code) => db.accounts.find((a) => a.code === code);
  function post(db, entries) {
    const sums = {}; const delta = {};
    for (const e of entries) { const a = db.accounts.find((x) => x.id === e.a); sums[a.currency] = (sums[a.currency] || 0) + e.amt; delta[a.id] = (delta[a.id] || 0) + e.amt; }
    for (const k in sums) if (sums[k] !== 0) throw new Error('Unbalanced ledger');
    for (const id in delta) { const a = db.accounts.find((x) => x.id === id); if (!a.allow_negative && a.balance + delta[id] < 0) throw new E(400, 'Insufficient balance', 'insufficient_funds'); }
    const g = uid();
    for (const e of entries) { const a = db.accounts.find((x) => x.id === e.a); db.ledger.push({ g, a: a.id, amt: e.amt, cur: a.currency }); }
    for (const id in delta) db.accounts.find((x) => x.id === id).balance += delta[id];
    return g;
  }
  function record(db, t) {
    const row = { id: uid(), user_id: t.userId, group_id: t.g, type: t.type, direction: t.direction, status: 'completed', amount: t.amount, currency: t.currency || 'PKR', fee: t.fee || 0, title: t.title, subtitle: t.subtitle || null, reference: t.reference || ref('GP'), meta: t.meta || {}, created_at: t.at || now() };
    db.txns.push(row); return row;
  }
  const notify = (db, userId, title, body) => db.notes.push({ id: db.notes.length + 1, user_id: userId, title, body: body || null, read: false, created_at: now() });
  const fmt = (m, c = 'PKR') => (c === 'USD' ? '$' : 'Rs. ') + (m / 100).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function checkLimit(db, u, amount) {
    const cap = u.account_type === 'business' ? db.settings.limits.businessDailyOut : db.settings.limits.personalDailyOut;
    if (!cap) return;
    const used = db.txns.filter((t) => t.user_id === u.id && t.direction === 'out' && t.currency === 'PKR' && t.type !== 'fx' && new Date(t.created_at).getTime() >= startOfDay()).reduce((s, t) => s + t.amount + t.fee, 0);
    if (used + amount > cap) throw bad(`Daily limit of Rs. ${(cap / 100).toLocaleString()} reached`, 'limit_exceeded');
  }

  /* ---------- helpers ---------- */
  function phone(input) {
    if (!input) throw bad('Phone number is required');
    let p = String(input).replace(/[^\d+]/g, '');
    if (p.startsWith('00')) p = '+' + p.slice(2);
    if (p.startsWith('03') && p.length === 11) p = '+92' + p.slice(1);
    if (p.startsWith('92') && p.length === 12) p = '+' + p;
    if (!/^\+\d{10,15}$/.test(p)) throw bad('Enter a valid phone number, e.g. 03001234567');
    return p;
  }
  function minor(v, min = 1, max = 1e10) {
    const n = typeof v === 'number' ? v : parseFloat(String(v || '').replace(/,/g, ''));
    if (!isFinite(n)) throw bad('Enter a valid amount');
    const m = Math.round(n * 100); if (m < min) throw bad('Amount is too small'); if (m > max) throw bad('Amount is too large'); return m;
  }
  function pub(u) {
    return { id: u.id, phone: u.phone, fullName: u.full_name, email: u.email, role: u.role, accountType: u.account_type, businessName: u.business_name, businessCategory: u.business_category, kycStatus: u.kyc_status, kycNote: u.kyc_note, cnic: u.cnic ? u.cnic.replace(/^(\d{5})-?\d{7}/, '$1-*******') : null, isOverseas: u.is_overseas, frozen: u.frozen, createdAt: u.created_at };
  }
  const card = (c) => ({ id: c.id, kind: c.kind, network: 'Mastercard', last4: c.last4, expiry: c.expiry, nameOnCard: c.name_on_card, status: c.status, onlineEnabled: c.online, intlEnabled: c.intl, atmEnabled: c.atm, contactlessEnabled: c.contactless, dailyLimit: c.daily_limit, hasPin: !!c.card_pin, deliveryAddress: c.address, createdAt: c.created_at });
  function verifyPin(db, u, pin) {
    if (u.locked_until && new Date(u.locked_until) > new Date()) throw new E(423, 'Too many wrong attempts. Try again in 15 minutes.', 'locked');
    if (String(pin || '') !== u.pin) {
      u.failed_pin = (u.failed_pin || 0) + 1;
      if (u.failed_pin >= 5) { u.failed_pin = 0; u.locked_until = new Date(Date.now() + 15 * 60000).toISOString(); save(db); throw new E(401, 'Too many wrong attempts. Locked for 15 minutes.', 'bad_pin'); }
      save(db); throw new E(401, 'Incorrect passcode', 'bad_pin');
    }
    u.failed_pin = 0;
  }
  const verified = (u) => { if (u.frozen) throw new E(403, 'Your account is frozen. Contact support.', 'frozen'); if (u.kyc_status !== 'verified') throw new E(403, 'Complete identity verification (CNIC + selfie) first', 'kyc_required'); };
  const newCard = (u, kind, status = 'active', address = null) => {
    const pan = makePan(); const d = new Date();
    return { id: uid(), user_id: u.id, kind, pan, cvv: String(100 + Math.floor(Math.random() * 900)), last4: pan.slice(-4), expiry: String(d.getMonth() + 1).padStart(2, '0') + '/' + String((d.getFullYear() + 5) % 100).padStart(2, '0'), name_on_card: (u.business_name || u.full_name).toUpperCase().slice(0, 26), status, online: true, intl: true, atm: true, contactless: true, daily_limit: 10000000, card_pin: null, address, created_at: now() };
  };
  function simBill(b, no) {
    const h = hash(b.id + no); const names = ['MUHAMMAD ASLAM', 'GHULAM RASOOL', 'NASREEN BIBI', 'TARIQ MAHMOOD', 'SHAHID IQBAL', 'RUBINA KAUSAR'];
    const base = { Electricity: 4500, Gas: 1800, 'Internet & Landline': 3500, Water: 900, 'Mobile Postpaid': 1500, Government: 6000 }[b.category] || 2000;
    const amount = (base + (h % (base * 2))) * 100; const n = new Date(); const due = new Date(n.getFullYear(), n.getMonth(), 20); if (due < n) due.setMonth(due.getMonth() + 1);
    const iso = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    return { billerId: b.id, billerName: b.name, category: b.category, consumerNo: no, customerName: names[(h >> 3) % names.length], amount, dueDate: iso, lateAmount: Math.round(amount * 1.1), billingMonth: n.toLocaleString('en', { month: 'long', year: 'numeric' }) };
  }

  /* ---------- seed ---------- */
  function seed() {
    const db = { users: [], accounts: [], txns: [], ledger: [], requests: [], cards: [], benes: [], notes: [], audit: [], otps: {},
      settings: { fx: { usdPkr: 281.5, spreadPct: 0.75 }, fees: { bankTransfer: 0, physicalCard: 0, atmWithdrawal: 0, intlCardPct: 0 }, limits: { personalDailyOut: 50000000, businessDailyOut: 500000000 } } };
    SYS.forEach(([code, currency, neg]) => db.accounts.push({ id: uid(), user_id: null, code, currency, balance: 0, allow_negative: !!neg }));
    const mk = (p, name, pin, extra = {}) => {
      const u = { id: uid(), phone: p, full_name: name, email: extra.email || null, pin, role: extra.role || 'user', account_type: extra.type || 'personal', business_name: extra.biz || null, business_category: extra.cat || null, kyc_status: 'verified', cnic: '61101-' + rnd(7) + '-' + rnd(1), cnic_front: null, cnic_back: null, selfie: null, kyc_note: null, is_overseas: false, frozen: false, failed_pin: 0, locked_until: null, created_at: new Date(Date.now() - 40 * 864e5).toISOString() };
      db.users.push(u);
      db.accounts.push({ id: uid(), user_id: u.id, currency: 'PKR', iban: makeIban(), balance: 0, allow_negative: false }, { id: uid(), user_id: u.id, currency: 'USD', iban: makeIban(), balance: 0, allow_negative: false });
      return u;
    };
    mk('+923000000000', 'PayZeus Admin', '1234', { role: 'admin' });
    const ali = mk('+923001234567', 'Ali Raza', '1111', { email: 'ali@example.com' });
    const sara = mk('+923111234567', 'Sara Ahmed', '2222', { type: 'business', biz: 'Sara Designs Studio', cat: 'Creative services', email: 'sara@example.com' });
    const ago = (d, h = 11) => { const x = new Date(Date.now() - d * 864e5); x.setHours(h, 15 + d, 0, 0); return x.toISOString(); };
    const inn = (u, cur, amt, title, sub, type, at) => { const g = post(db, [{ a: sys(db, 'SETTLEMENT_' + cur).id, amt: -amt }, { a: acct(db, u.id, cur).id, amt }]); record(db, { userId: u.id, g, type, direction: 'in', amount: amt, currency: cur, title, subtitle: sub, at }); };
    const out = (u, code, amt, title, sub, type, at, meta) => { const g = post(db, [{ a: acct(db, u.id).id, amt: -amt }, { a: sys(db, code).id, amt }]); record(db, { userId: u.id, g, type, direction: 'out', amount: amt, title, subtitle: sub, at, meta }); };
    const p2p = (a, b, amt, note, at) => { const g = post(db, [{ a: acct(db, a.id).id, amt: -amt }, { a: acct(db, b.id).id, amt }]); const r = ref('P2P'); record(db, { userId: a.id, g, type: 'p2p_out', direction: 'out', amount: amt, title: b.business_name || b.full_name, subtitle: note, reference: r, at }); record(db, { userId: b.id, g, type: 'p2p_in', direction: 'in', amount: amt, title: a.full_name, subtitle: note, reference: r, at }); };
    inn(ali, 'PKR', 9500000, 'Money added', 'Meezan Bank • Raast', 'bank_in', ago(12));
    inn(ali, 'USD', 125000, 'Upwork', 'Freelance payment', 'remittance_in', ago(9));
    inn(sara, 'PKR', 18000000, 'Money added', 'HBL • IBFT', 'bank_in', ago(13));
    inn(sara, 'USD', 340000, 'Direct client (SWIFT)', 'Logo & brand pack', 'remittance_in', ago(6));
    out(ali, 'BILLERS_PKR', 612000, 'IESCO bill', 'Electricity • 14125106789012', 'bill', ago(8), { category: 'Electricity' });
    out(ali, 'CARD_NETWORK_PKR', 349900, 'Daraz.pk', 'Virtual card online', 'card', ago(5, 20));
    out(ali, 'TELCO_PKR', 50000, 'Jazz top-up', '03001234567', 'topup', ago(4, 9));
    p2p(ali, sara, 1500000, 'Website design deposit', ago(3, 14));
    p2p(sara, ali, 250000, 'Lunch split', ago(1, 13));
    out(sara, 'SETTLEMENT_PKR', 4200000, 'USMAN TARIQ', 'Meezan Bank • rent', 'bank_out', ago(2, 10), { bankName: 'Meezan Bank' });
    inn(sara, 'PKR', 6500000, 'Ayesha Khan', 'Brand identity project', 'p2p_in', ago(0, 10));
    [ali, sara].forEach((u) => db.cards.push(newCard(u, 'virtual')));
    db.requests.push({ id: uid(), requester_id: sara.id, payer_id: ali.id, amount: 120000, note: 'Movie tickets 🎬', status: 'pending', created_at: ago(0, 9), updated_at: ago(0, 9) });
    notify(db, ali.id, 'Welcome to PayZeus ⚡', 'Your free virtual card is ready.');
    notify(db, ali.id, 'Sara Ahmed requested Rs. 1,200.00', 'Movie tickets 🎬');
    save(db); return db;
  }

  /* ---------- routes ---------- */
  const R = [];
  const on = (m, p, fn, opts = {}) => R.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, ...opts });
  const pub_ = { pub: true };

  on('GET', '/health', () => ({ ok: true, demoMode: true }), pub_);
  on('GET', '/public/fx', (db) => ({ mid: db.settings.fx.usdPkr, sell: +(db.settings.fx.usdPkr * (1 - db.settings.fx.spreadPct / 100)).toFixed(2) }), pub_);
  on('POST', '/auth/otp/request', (db, b) => { const p = phone(b.phone); const code = String(100000 + Math.floor(Math.random() * 900000)); db.otps[p] = { code, exp: Date.now() + 300000, tries: 0 }; return { phone: p, exists: db.users.some((u) => u.phone === p), sent: true, devCode: code }; }, pub_);
  const otp = (db, p, code) => { const o = db.otps[p]; if (!o || o.exp < Date.now()) throw bad('Code expired. Request a new one.'); if (o.tries >= 5) throw bad('Too many attempts. Request a new code.'); if (String(code) !== o.code) { o.tries++; save(db); throw bad('Incorrect code'); } delete db.otps[p]; };
  on('POST', '/auth/register', (db, b) => {
    const p = phone(b.phone);
    if (!b.fullName || b.fullName.trim().length < 3) throw bad('Enter your full name as on CNIC');
    if (!/^\d{4}$/.test(String(b.pin || ''))) throw bad('Passcode must be 4 digits');
    if (b.accountType === 'business' && !b.businessName) throw bad('Business name is required');
    if (db.users.some((u) => u.phone === p)) throw bad('An account with this number already exists. Sign in instead.');
    otp(db, p, b.otp);
    const u = { id: uid(), phone: p, full_name: b.fullName.trim(), email: b.email || null, pin: String(b.pin), role: 'user', account_type: b.accountType === 'business' ? 'business' : 'personal', business_name: b.businessName || null, business_category: b.businessCategory || null, kyc_status: 'none', cnic: null, kyc_note: null, is_overseas: !p.startsWith('+92'), frozen: false, failed_pin: 0, created_at: now() };
    db.users.push(u);
    db.accounts.push({ id: uid(), user_id: u.id, currency: 'PKR', iban: makeIban(), balance: 0, allow_negative: false }, { id: uid(), user_id: u.id, currency: 'USD', iban: makeIban(), balance: 0, allow_negative: false });
    notify(db, u.id, 'Welcome to PayZeus 👋', 'Verify your CNIC to start sending money and get your free virtual card.');
    return [201, { token: 'demo.' + u.id, user: pub(u) }];
  }, pub_);
  on('POST', '/auth/login', (db, b) => { const p = phone(b.phone); const u = db.users.find((x) => x.phone === p); if (!u) throw new E(401, 'No account found for this number', 'not_found'); verifyPin(db, u, b.pin); return { token: 'demo.' + u.id, user: pub(u) }; }, pub_);
  on('POST', '/auth/reset-pin', (db, b) => { const p = phone(b.phone); if (!/^\d{4}$/.test(String(b.pin || ''))) throw bad('Passcode must be 4 digits'); otp(db, p, b.otp); const u = db.users.find((x) => x.phone === p); if (!u) throw bad('No account found'); u.pin = String(b.pin); u.locked_until = null; return { ok: true }; }, pub_);
  on('GET', '/auth/me', (db, b, u) => ({ user: pub(u), accounts: db.accounts.filter((a) => a.user_id === u.id).sort((a) => (a.currency === 'PKR' ? -1 : 1)).map(({ id, currency, iban, balance }) => ({ id, currency, iban, balance })), unreadNotifications: db.notes.filter((n) => n.user_id === u.id && !n.read).length }));
  on('PATCH', '/auth/me', (db, b, u) => { if (b.email != null) u.email = b.email; if (b.businessName) u.business_name = b.businessName; return { user: pub(u) }; });
  on('POST', '/auth/change-pin', (db, b, u) => { verifyPin(db, u, b.currentPin); if (!/^\d{4}$/.test(String(b.newPin || ''))) throw bad('New passcode must be 4 digits'); u.pin = String(b.newPin); return { ok: true }; });
  on('POST', '/auth/kyc', (db, b, u) => {
    const c = String(b.cnic || '').replace(/\D/g, ''); if (c.length !== 13) throw bad('CNIC / NICOP must be 13 digits');
    if (!b.selfie) throw bad('A selfie is required'); if (!b.cnicFront) throw bad('A photo of the front of your CNIC is required');
    if (u.kyc_status === 'verified') throw bad('You are already verified');
    Object.assign(u, { cnic: `${c.slice(0, 5)}-${c.slice(5, 12)}-${c.slice(12)}`, cnic_front: 'captured', cnic_back: b.cnicBack ? 'captured' : null, selfie: 'captured', kyc_status: 'verified', kyc_note: null });
    notify(db, u.id, 'You are verified ✅', 'You can now send money, pay bills and order your card.');
    return { user: pub(u) };
  });
  on('GET', '/auth/notifications', (db, b, u) => { const n = db.notes.filter((x) => x.user_id === u.id).reverse().slice(0, 50).map((x) => ({ ...x })); db.notes.forEach((x) => { if (x.user_id === u.id) x.read = true; }); return { notifications: n }; });

  on('GET', '/transactions', (db, b, u, q) => {
    let t = db.txns.filter((x) => x.user_id === u.id);
    if (q.type) { const ts = q.type.split(','); t = t.filter((x) => ts.includes(x.type)); }
    if (q.currency) t = t.filter((x) => x.currency === q.currency);
    if (q.q) { const s = q.q.toLowerCase(); t = t.filter((x) => [x.title, x.subtitle, x.reference].some((v) => (v || '').toLowerCase().includes(s))); }
    t.sort((a, b2) => b2.created_at.localeCompare(a.created_at));
    const off = +q.offset || 0; return { transactions: t.slice(off, off + Math.min(+q.limit || 30, 200)) };
  });
  on('GET', '/transactions/export.csv', (db, b, u) => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = db.txns.filter((t) => t.user_id === u.id).map((t) => [t.created_at, t.reference, t.type, t.title, t.subtitle, t.direction, ((t.direction === 'out' ? -1 : 1) * t.amount / 100).toFixed(2), (t.fee / 100).toFixed(2), t.currency, t.status].map(esc).join(','));
    return { __text: ['Date,Reference,Type,Description,Details,Direction,Amount,Fee,Currency,Status', ...rows].join('\n') };
  });
  on('GET', '/transactions/:id', (db, b, u, q, p) => { const t = db.txns.find((x) => x.id === p.id && x.user_id === u.id); if (!t) throw new E(404, 'Transaction not found'); return { transaction: t }; });

  on('POST', '/transfers/lookup', (db, b, u) => { const p = phone(b.phone); const to = db.users.find((x) => x.phone === p); if (!to || to.kyc_status !== 'verified') throw new E(404, 'No verified PayZeus account on this number', 'not_found'); if (to.id === u.id) throw bad("You can't send money to yourself"); return { phone: p, name: to.business_name || to.full_name, accountType: to.account_type }; });
  on('POST', '/transfers/p2p', (db, b, u) => {
    verified(u); const p = phone(b.phone); const amt = minor(b.amount, 100); const note = (b.note || '').slice(0, 140);
    verifyPin(db, u, b.pin);
    const to = db.users.find((x) => x.phone === p);
    if (!to || to.kyc_status !== 'verified') throw new E(404, 'No verified PayZeus account on this number');
    if (to.id === u.id) throw bad("You can't send money to yourself");
    if (to.frozen) throw bad('Recipient account cannot receive money right now');
    checkLimit(db, u, amt);
    const g = post(db, [{ a: acct(db, u.id).id, amt: -amt }, { a: acct(db, to.id).id, amt }]); const r = ref('P2P');
    const o = record(db, { userId: u.id, g, type: 'p2p_out', direction: 'out', amount: amt, title: to.business_name || to.full_name, subtitle: note || `Sent to ${p}`, reference: r, meta: { phone: p, note } });
    record(db, { userId: to.id, g, type: 'p2p_in', direction: 'in', amount: amt, title: u.business_name || u.full_name, subtitle: note || `From ${u.phone}`, reference: r, meta: { phone: u.phone, note } });
    notify(db, to.id, `You received ${fmt(amt)}`, `From ${u.full_name}${note ? ` — "${note}"` : ''}`);
    return [201, { transaction: o }];
  });
  on('GET', '/banks', () => ({ banks: BANKS }));
  on('POST', '/transfers/bank/title-fetch', (db, b) => {
    const bank = BANKS.find((x) => x.code === b.bankCode); if (!bank) throw bad('Select a bank');
    const a = String(b.account || '').replace(/\s/g, '').toUpperCase();
    if (!/^PK\d{2}[A-Z]{4}\d{16}$/.test(a) && !/^\d{8,20}$/.test(a)) throw bad('Enter a valid IBAN or account number (e.g. 12345678901234)');
    const names = ['Muhammad Ali', 'Ayesha Khan', 'Bilal Ahmed', 'Fatima Raza', 'Usman Tariq', 'Sana Iqbal', 'Hamza Sheikh', 'Zainab Malik'];
    return { bank: bank.name, account: a, title: names[hash(a) % names.length].toUpperCase() };
  });
  on('POST', '/transfers/bank', (db, b, u) => {
    verified(u); const bank = BANKS.find((x) => x.code === b.bankCode); if (!bank) throw bad('Select a bank');
    const a = String(b.account || '').replace(/\s/g, '').toUpperCase(); if (!a || !b.title) throw bad('Fetch the account title first');
    const amt = minor(b.amount, 100); verifyPin(db, u, b.pin); const fee = db.settings.fees.bankTransfer || 0;
    checkLimit(db, u, amt + fee);
    const e = [{ a: acct(db, u.id).id, amt: -(amt + fee) }, { a: sys(db, 'SETTLEMENT_PKR').id, amt }]; if (fee) e.push({ a: sys(db, 'FEES_PKR').id, amt: fee });
    const g = post(db, e);
    if (b.save && !db.benes.some((x) => x.user_id === u.id && x.iban === a)) db.benes.push({ id: uid(), user_id: u.id, kind: 'bank', name: b.title, bank_code: bank.code, iban: a, created_at: now() });
    return [201, { transaction: record(db, { userId: u.id, g, type: 'bank_out', direction: 'out', amount: amt, fee, title: b.title, subtitle: `${bank.name} • ••••${a.slice(-4)}`, reference: ref('IBFT'), meta: { bank: bank.code, bankName: bank.name, account: a, note: b.note } }) }];
  });

  const reqView = (db, r, uId) => { const ru = db.users.find((x) => x.id === r.requester_id), pu = db.users.find((x) => x.id === r.payer_id); return { ...r, requester_name: ru.full_name, requester_phone: ru.phone, payer_name: pu.full_name, payer_phone: pu.phone, box: r.requester_id === uId ? 'sent' : 'received' }; };
  on('GET', '/requests', (db, b, u) => ({ requests: db.requests.filter((r) => r.requester_id === u.id || r.payer_id === u.id).sort((a, c) => c.created_at.localeCompare(a.created_at)).map((r) => reqView(db, r, u.id)) }));
  on('POST', '/requests', (db, b, u) => {
    if (u.kyc_status !== 'verified') throw new E(403, 'Verify your identity first', 'kyc_required');
    const p = phone(b.phone); const amt = minor(b.amount, 100); const to = db.users.find((x) => x.phone === p);
    if (!to) throw new E(404, 'No PayZeus account on this number'); if (to.id === u.id) throw bad("You can't request money from yourself");
    const r = { id: uid(), requester_id: u.id, payer_id: to.id, amount: amt, note: (b.note || '').slice(0, 140), status: 'pending', created_at: now(), updated_at: now() };
    db.requests.push(r); notify(db, to.id, `${u.full_name} requested ${fmt(amt)}`, b.note || 'Open Requests to pay or decline.');
    return [201, { request: r }];
  });
  on('POST', '/requests/:id/pay', (db, b, u, q, p) => {
    verified(u); verifyPin(db, u, b.pin);
    const r = db.requests.find((x) => x.id === p.id && x.payer_id === u.id); if (!r) throw new E(404, 'Request not found'); if (r.status !== 'pending') throw bad('This request is no longer pending');
    const to = db.users.find((x) => x.id === r.requester_id); checkLimit(db, u, r.amount);
    const g = post(db, [{ a: acct(db, u.id).id, amt: -r.amount }, { a: acct(db, to.id).id, amt: r.amount }]); const rf = ref('REQ');
    r.status = 'paid'; r.updated_at = now();
    const o = record(db, { userId: u.id, g, type: 'p2p_out', direction: 'out', amount: r.amount, title: to.full_name, subtitle: r.note || 'Paid request', reference: rf });
    record(db, { userId: to.id, g, type: 'p2p_in', direction: 'in', amount: r.amount, title: u.full_name, subtitle: r.note || 'Request paid', reference: rf });
    notify(db, to.id, `${u.full_name} paid your request`, fmt(r.amount)); return { transaction: o };
  });
  on('POST', '/requests/:id/:action', (db, b, u, q, p) => {
    const dec = p.action === 'decline'; if (!dec && p.action !== 'cancel') throw new E(404, 'Not found');
    const r = db.requests.find((x) => x.id === p.id && x.status === 'pending' && (dec ? x.payer_id : x.requester_id) === u.id); if (!r) throw new E(404, 'Pending request not found');
    r.status = dec ? 'declined' : 'cancelled'; return { request: r };
  });
  on('GET', '/beneficiaries', (db, b, u) => ({ beneficiaries: db.benes.filter((x) => x.user_id === u.id) }));
  on('POST', '/beneficiaries', (db, b, u) => { const x = { id: uid(), user_id: u.id, kind: b.kind, name: b.name, phone: b.phone || null, bank_code: b.bankCode || null, iban: b.iban || null, nickname: b.nickname || null }; db.benes.push(x); return [201, { beneficiary: x }]; });
  on('DELETE', '/beneficiaries/:id', (db, b, u, q, p) => { db.benes = db.benes.filter((x) => !(x.id === p.id && x.user_id === u.id)); return { ok: true }; });
  on('POST', '/wallet/load', (db, b, u) => {
    if (u.kyc_status !== 'verified') throw new E(403, 'Verify your identity first', 'kyc_required');
    const amt = minor(b.amount, 100, 50000000);
    const g = post(db, [{ a: sys(db, 'SETTLEMENT_PKR').id, amt: -amt }, { a: acct(db, u.id).id, amt }]);
    return [201, { transaction: record(db, { userId: u.id, g, type: 'bank_in', direction: 'in', amount: amt, title: 'Money added', subtitle: b.source || 'Bank transfer (Raast)', reference: ref('IN') }) }];
  });

  /* cards */
  const own = (db, id, u) => { const c = db.cards.find((x) => x.id === id && x.user_id === u.id); if (!c) throw new E(404, 'Card not found'); return c; };
  on('GET', '/cards', (db, b, u) => ({ cards: db.cards.filter((c) => c.user_id === u.id && c.status !== 'blocked').sort((a) => (a.kind === 'virtual' ? -1 : 1)).map(card) }));
  on('POST', '/cards/virtual', (db, b, u) => { verified(u); if (db.cards.some((c) => c.user_id === u.id && c.kind === 'virtual' && c.status !== 'blocked')) throw bad('You already have a virtual card'); const c = newCard(u, 'virtual'); db.cards.push(c); notify(db, u.id, 'Your virtual card is ready 💳', 'Use it for online shopping and subscriptions.'); return [201, { card: card(c) }]; });
  on('POST', '/cards/physical', (db, b, u) => {
    verified(u); if (String(b.address || '').trim().length < 10) throw bad('Enter your full delivery address'); verifyPin(db, u, b.pin);
    if (db.cards.some((c) => c.user_id === u.id && c.kind === 'physical' && c.status !== 'blocked')) throw bad('You already have a physical card');
    const c = newCard(u, 'physical', 'ordered', b.address); db.cards.push(c); notify(db, u.id, 'Card ordered 📦', 'Your card will arrive in 5–7 working days.'); return [201, { card: card(c) }];
  });
  on('POST', '/cards/:id/activate', (db, b, u, q, p) => { const c = own(db, p.id, u); if (!['ordered', 'shipped'].includes(c.status)) throw bad('Card is already active'); if (String(b.last4) !== c.last4) throw bad('Last 4 digits do not match the card'); if (!/^\d{4}$/.test(String(b.cardPin || ''))) throw bad('Set a 4-digit card PIN'); c.status = 'active'; c.card_pin = String(b.cardPin); return { card: card(c) }; });
  on('PATCH', '/cards/:id', (db, b, u, q, p) => {
    const c = own(db, p.id, u);
    if (b.frozen === true && c.status === 'active') c.status = 'frozen'; if (b.frozen === false && c.status === 'frozen') c.status = 'active'; if (b.block === true) c.status = 'blocked';
    if (b.onlineEnabled != null) c.online = b.onlineEnabled; if (b.intlEnabled != null) c.intl = b.intlEnabled; if (b.atmEnabled != null) c.atm = b.atmEnabled; if (b.contactlessEnabled != null) c.contactless = b.contactlessEnabled;
    if (b.dailyLimit != null) c.daily_limit = minor(b.dailyLimit, 100, 1e8); return { card: card(c) };
  });
  on('POST', '/cards/:id/reveal', (db, b, u, q, p) => { const c = own(db, p.id, u); verifyPin(db, u, b.pin); return { number: c.pan.replace(/(\d{4})(?=\d)/g, '$1 '), cvv: c.cvv, expiry: c.expiry, nameOnCard: c.name_on_card }; });
  on('POST', '/cards/:id/pin', (db, b, u, q, p) => { const c = own(db, p.id, u); verifyPin(db, u, b.pin); if (!/^\d{4}$/.test(String(b.cardPin || ''))) throw bad('Card PIN must be 4 digits'); c.card_pin = String(b.cardPin); return { ok: true }; });
  on('POST', '/cards/:id/simulate-purchase', (db, b, u, q, p) => {
    const c = own(db, p.id, u); const ch = ['online', 'pos', 'atm'].includes(b.channel) ? b.channel : 'online'; const cur = b.currency === 'USD' ? 'USD' : 'PKR';
    const orig = minor(b.amount); const no = (w) => { throw new E(402, `Declined: ${w}`, 'card_declined'); };
    if (c.status !== 'active') no(`card is ${c.status}`); if (c.kind === 'virtual' && ch !== 'online') no('virtual cards work online only');
    if (ch === 'online' && !c.online) no('online payments are turned off'); if (ch === 'atm' && !c.atm) no('ATM withdrawals are turned off'); if (cur === 'USD' && !c.intl) no('international payments are turned off');
    const amt = cur === 'USD' ? Math.round(orig * db.settings.fx.usdPkr) : orig;
    const spent = db.txns.filter((t) => t.type === 'card' && t.meta.cardId === c.id && new Date(t.created_at).getTime() >= startOfDay()).reduce((s, t) => s + t.amount, 0);
    if (spent + amt > c.daily_limit) no('card daily limit reached');
    let g; try { g = post(db, [{ a: acct(db, u.id).id, amt: -amt }, { a: sys(db, 'CARD_NETWORK_PKR').id, amt }]); } catch (e) { if (e.code === 'insufficient_funds') no('insufficient balance'); throw e; }
    const merchant = String(b.merchant || 'Online store').slice(0, 60);
    return [201, { transaction: record(db, { userId: u.id, g, type: 'card', direction: 'out', amount: amt, title: merchant, subtitle: `${c.kind === 'virtual' ? 'Virtual' : 'Debit'} card •${c.last4}${cur === 'USD' ? ` • $${(orig / 100).toFixed(2)}` : ''}`, reference: ref('CRD'), meta: { cardId: c.id, channel: ch } }) }];
  });

  /* bills, top-up, fx */
  on('GET', '/billers', () => ({ billers: BILLERS }));
  const billPaid = (db, bill) => db.txns.some((t) => t.type === 'bill' && t.meta.billerId === bill.billerId && t.meta.consumerNo === bill.consumerNo && t.meta.billingMonth === bill.billingMonth);
  on('POST', '/bills/fetch', (db, b) => { const bl = BILLERS.find((x) => x.id === b.billerId); if (!bl) throw bad('Select a company'); const no = String(b.consumerNo || '').replace(/\s/g, ''); if (!/^[A-Za-z0-9-]{6,24}$/.test(no)) throw bad('Enter a valid consumer / reference number'); const bill = simBill(bl, no); return { bill: { ...bill, status: billPaid(db, bill) ? 'paid' : 'unpaid' } }; });
  on('POST', '/bills/pay', (db, b, u) => {
    verified(u); const bl = BILLERS.find((x) => x.id === b.billerId); if (!bl) throw bad('Select a company'); const no = String(b.consumerNo || '').replace(/\s/g, ''); const bill = simBill(bl, no);
    verifyPin(db, u, b.pin); if (billPaid(db, bill)) throw bad('This bill has already been paid'); checkLimit(db, u, bill.amount);
    const g = post(db, [{ a: acct(db, u.id).id, amt: -bill.amount }, { a: sys(db, 'BILLERS_PKR').id, amt: bill.amount }]);
    return [201, { transaction: record(db, { userId: u.id, g, type: 'bill', direction: 'out', amount: bill.amount, title: `${bl.name} bill`, subtitle: `${bl.category} • ${no}`, reference: ref('BIL'), meta: { billerId: bl.id, consumerNo: no, billingMonth: bill.billingMonth, category: bl.category } }) }];
  });
  on('GET', '/operators', () => ({ operators: OPS.map(({ id, name }) => ({ id, name })), amounts: [100, 200, 500, 1000, 2000] }));
  on('POST', '/topups', (db, b, u) => {
    verified(u); const d = String(b.mobile || '').replace(/\D/g, '').replace(/^92/, '0'); if (!/^03\d{9}$/.test(d)) throw bad('Enter a valid Pakistani mobile number (03XXXXXXXXX)');
    const op = OPS.find((o) => o.id === b.operatorId) || OPS.find((o) => o.prefixes.includes(d.slice(1, 4))); if (!op) throw bad('Select the mobile network');
    const amt = minor(b.amount, 5000, 1000000); verifyPin(db, u, b.pin); checkLimit(db, u, amt);
    const g = post(db, [{ a: acct(db, u.id).id, amt: -amt }, { a: sys(db, 'TELCO_PKR').id, amt }]);
    return [201, { transaction: record(db, { userId: u.id, g, type: 'topup', direction: 'out', amount: amt, title: `${op.name} top-up`, subtitle: d, reference: ref('TOP'), meta: { operator: op.id, mobile: d } }) }];
  });
  on('GET', '/fx/rates', (db) => { const f = db.settings.fx; return { mid: f.usdPkr, buy: +(f.usdPkr * (1 + f.spreadPct / 100)).toFixed(4), sell: +(f.usdPkr * (1 - f.spreadPct / 100)).toFixed(4), spreadPct: f.spreadPct, updatedAt: f.updatedAt || null }; });
  on('POST', '/fx/convert', (db, b, u) => {
    verified(u); const from = b.from === 'PKR' ? 'PKR' : 'USD'; const to = from === 'USD' ? 'PKR' : 'USD'; const amt = minor(b.amount, 100); verifyPin(db, u, b.pin);
    const f = db.settings.fx; const rate = from === 'USD' ? f.usdPkr * (1 - f.spreadPct / 100) : 1 / (f.usdPkr * (1 + f.spreadPct / 100)); const got = Math.floor(amt * rate);
    if (got < 1) throw bad('Amount too small to convert');
    const g = post(db, [{ a: acct(db, u.id, from).id, amt: -amt }, { a: sys(db, 'FX_POOL_' + from).id, amt }, { a: sys(db, 'FX_POOL_' + to).id, amt: -got }, { a: acct(db, u.id, to).id, amt: got }]);
    const r = ref('FX'); const rt = from === 'USD' ? rate : 1 / rate; const meta = { rate: rt, fromAmount: amt, fromCurrency: from, toAmount: got, toCurrency: to }; const sub = `1 USD = Rs. ${rt.toFixed(2)}`;
    record(db, { userId: u.id, g, type: 'fx', direction: 'out', amount: amt, currency: from, title: `Converted to ${to}`, subtitle: sub, reference: r, meta });
    return [201, { transaction: record(db, { userId: u.id, g, type: 'fx', direction: 'in', amount: got, currency: to, title: `Converted from ${from}`, subtitle: sub, reference: r, meta }), received: got, rate }];
  });
  on('GET', '/usd/sources', () => ({ sources: USD_SOURCES }));
  on('POST', '/usd/simulate-incoming', (db, b, u) => {
    if (u.kyc_status !== 'verified') throw new E(403, 'Verify your identity first', 'kyc_required');
    const src = USD_SOURCES.includes(b.source) ? b.source : 'Upwork'; const amt = minor(b.amount, 100, 1000000);
    const g = post(db, [{ a: sys(db, 'SETTLEMENT_USD').id, amt: -amt }, { a: acct(db, u.id, 'USD').id, amt }]);
    notify(db, u.id, `You received $${(amt / 100).toFixed(2)}`, `From ${src}`);
    return [201, { transaction: record(db, { userId: u.id, g, type: 'remittance_in', direction: 'in', amount: amt, currency: 'USD', title: src, subtitle: b.payer || 'Freelance payment', reference: ref('USD') }) }];
  });
  on('GET', '/insights', (db, b, u, q) => {
    const days = Math.min(+q.days || 30, 365); const since = Date.now() - days * 864e5;
    const t = db.txns.filter((x) => x.user_id === u.id && x.type !== 'fx' && new Date(x.created_at).getTime() > since);
    const totals = []; ['in', 'out'].forEach((d) => ['PKR', 'USD'].forEach((c) => { const s = t.filter((x) => x.direction === d && x.currency === c); if (s.length) totals.push({ direction: d, currency: c, total: s.reduce((a, x) => a + x.amount, 0), count: s.length }); }));
    const byType = {}; t.filter((x) => x.direction === 'out' && x.currency === 'PKR').forEach((x) => { byType[x.type] = (byType[x.type] || 0) + x.amount; });
    const daily = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); const e = d.getTime() + 864e5; const dt = db.txns.filter((x) => x.user_id === u.id && x.currency === 'PKR' && x.type !== 'fx' && new Date(x.created_at).getTime() >= d.getTime() && new Date(x.created_at).getTime() < e); daily.push({ day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, income: dt.filter((x) => x.direction === 'in').reduce((a, x) => a + x.amount, 0), spend: dt.filter((x) => x.direction === 'out').reduce((a, x) => a + x.amount, 0) }); }
    const payers = {}; t.filter((x) => x.direction === 'in' && ['p2p_in', 'bank_in', 'remittance_in'].includes(x.type)).forEach((x) => { payers[x.title] = payers[x.title] || { name: x.title, total: 0, count: 0 }; payers[x.title].total += x.amount; payers[x.title].count++; });
    return { days, totals, spendByType: Object.entries(byType).map(([type, total]) => ({ type, total })).sort((a, c) => c.total - a.total), daily, topPayers: Object.values(payers).sort((a, c) => c.total - a.total).slice(0, 5) };
  });

  /* admin */
  const admin = { admin: true };
  const audit = (db, u, action, target, details) => db.audit.push({ id: db.audit.length + 1, actor: u.full_name, action, target, details, created_at: now() });
  on('GET', '/admin/stats', (db) => {
    const users = db.users.filter((u) => u.role === 'user'); const wk = Date.now() - 7 * 864e5; const m30 = Date.now() - 30 * 864e5;
    const kyc = {}; users.forEach((u) => { kyc[u.kyc_status] = (kyc[u.kyc_status] || 0) + 1; });
    const vol = ['PKR', 'USD'].map((c) => { const s = db.txns.filter((t) => t.direction === 'out' && t.currency === c && new Date(t.created_at).getTime() > m30); return { currency: c, count: s.length, volume: s.reduce((a, t) => a + t.amount, 0) }; });
    const ledgerSum = {}; db.ledger.forEach((l) => { ledgerSum[l.cur] = (ledgerSum[l.cur] || 0) + l.amt; });
    const cards = {}; db.cards.forEach((c) => { const k = c.kind + '|' + c.status; cards[k] = (cards[k] || 0) + 1; });
    const daily = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); const s = db.txns.filter((t) => t.direction === 'out' && t.currency === 'PKR' && new Date(t.created_at).getTime() >= d.getTime() && new Date(t.created_at).getTime() < d.getTime() + 864e5); daily.push({ day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, volume: s.reduce((a, t) => a + t.amount, 0), count: s.length }); }
    return { users: { total: users.length, business: users.filter((u) => u.account_type === 'business').length, new7d: users.filter((u) => new Date(u.created_at).getTime() > wk).length },
      kyc: Object.entries(kyc).map(([kyc_status, n]) => ({ kyc_status, n })), volume30d: vol,
      systemAccounts: db.accounts.filter((a) => a.code).map(({ code, currency, balance }) => ({ code, currency, balance })).sort((a, b) => a.code.localeCompare(b.code)),
      cards: Object.entries(cards).map(([k, n]) => ({ kind: k.split('|')[0], status: k.split('|')[1], n })),
      customerDeposits: ['PKR', 'USD'].map((c) => ({ currency: c, total: db.accounts.filter((a) => a.user_id && a.currency === c).reduce((s, a) => s + a.balance, 0) })),
      ledgerBalanced: Object.values(ledgerSum).every((v) => v === 0), daily };
  }, admin);
  const adminUser = (db, u) => ({ ...pub(u), cnic: u.cnic, pkrBalance: acct(db, u.id).balance, usdBalance: acct(db, u.id, 'USD').balance });
  on('GET', '/admin/users', (db, b, me, q) => {
    const s = (q.q || '').toLowerCase();
    return { users: db.users.filter((u) => (!s || [u.full_name, u.phone, u.cnic, u.business_name].some((v) => (v || '').toLowerCase().includes(s))) && (!q.kyc || u.kyc_status === q.kyc)).sort((a, b2) => b2.created_at.localeCompare(a.created_at)).map((u) => adminUser(db, u)) };
  }, admin);
  on('GET', '/admin/users/:id', (db, b, me, q, p) => {
    const u = db.users.find((x) => x.id === p.id); if (!u) throw new E(404, 'User not found');
    return { user: { ...pub(u), cnic: u.cnic, cnicFront: u.cnic_front, cnicBack: u.cnic_back, selfie: u.selfie }, accounts: db.accounts.filter((a) => a.user_id === u.id).map(({ currency, iban, balance }) => ({ currency, iban, balance })),
      transactions: db.txns.filter((t) => t.user_id === u.id).sort((a, c) => c.created_at.localeCompare(a.created_at)).slice(0, 50), cards: db.cards.filter((c) => c.user_id === u.id).map(({ id, kind, last4, status, expiry }) => ({ id, kind, last4, status, expiry })) };
  }, admin);
  on('PATCH', '/admin/users/:id', (db, b, me, q, p) => {
    const u = db.users.find((x) => x.id === p.id && x.role === 'user'); if (!u) throw new E(404, 'User not found');
    if (b.kycStatus) u.kyc_status = b.kycStatus; if (b.kycNote != null) u.kyc_note = b.kycNote; if (b.frozen != null) u.frozen = b.frozen;
    if (b.kycStatus === 'verified') notify(db, u.id, 'You are verified ✅', 'You can now send money, pay bills and order your card.');
    if (b.kycStatus === 'rejected') notify(db, u.id, 'Verification unsuccessful', b.kycNote || 'Please resubmit.');
    if (b.frozen != null) notify(db, u.id, b.frozen ? 'Account frozen' : 'Account unfrozen', b.frozen ? 'Contact support for help.' : 'Your account is active again.');
    audit(db, me, 'user.update', u.id, b); return { user: pub(u) };
  }, admin);
  on('POST', '/admin/users/:id/adjust', (db, b, me, q, p) => {
    const cur = b.currency === 'USD' ? 'USD' : 'PKR'; const amt = minor(Math.abs(+b.amount)); const cr = +b.amount > 0; const reason = String(b.reason || '').trim(); if (reason.length < 4) throw bad('A reason is required');
    const g = post(db, [{ a: acct(db, p.id, cur).id, amt: cr ? amt : -amt }, { a: sys(db, 'SETTLEMENT_' + cur).id, amt: cr ? -amt : amt }]);
    const t = record(db, { userId: p.id, g, type: cr ? 'remittance_in' : 'adjustment', direction: cr ? 'in' : 'out', amount: amt, currency: cur, title: cr ? 'Account credit' : 'Account adjustment', subtitle: reason, reference: ref('ADJ') });
    audit(db, me, 'balance.adjust', p.id, { currency: cur, amount: b.amount, reason }); return [201, { transaction: t }];
  }, admin);
  on('GET', '/admin/transactions', (db, b, me, q) => {
    const s = (q.q || '').toLowerCase();
    return { transactions: db.txns.map((t) => { const u = db.users.find((x) => x.id === t.user_id); return { ...t, full_name: u.full_name, phone: u.phone }; })
      .filter((t) => (!s || [t.reference, t.title, t.phone, t.full_name].some((v) => (v || '').toLowerCase().includes(s))) && (!q.type || t.type === q.type)).sort((a, c) => c.created_at.localeCompare(a.created_at)).slice(0, 300) };
  }, admin);
  on('GET', '/admin/settings', (db) => ({ settings: db.settings }), admin);
  on('PUT', '/admin/settings/:key', (db, b, me, q, p) => {
    if (!['fx', 'fees', 'limits'].includes(p.key)) throw bad('Unknown setting');
    for (const [k, v] of Object.entries(b)) if (typeof v !== 'number' || v < 0) throw bad(`${k} must be a non-negative number`);
    db.settings[p.key] = { ...b, ...(p.key === 'fx' ? { updatedAt: now() } : {}) }; audit(db, me, 'settings.update', p.key, b); return { key: p.key, value: db.settings[p.key] };
  }, admin);
  on('GET', '/admin/audit', (db) => ({ audit: db.audit.slice().reverse() }), admin);

  /* ---------- dispatcher ---------- */
  async function handle(method, path, query, headers, body) {
    const db = load();
    const r = R.find((x) => x.m === method && x.re.test(path));
    if (!r) return [404, { error: 'Not found', code: 'not_found' }];
    const params = path.match(r.re).groups || {};
    let user = null;
    if (!r.pub) {
      const tok = (headers.authorization || headers.Authorization || '').replace('Bearer ', '');
      user = db.users.find((u) => 'demo.' + u.id === tok);
      if (!user) return [401, { error: 'Please sign in', code: 'unauthenticated' }];
      if (r.admin && user.role !== 'admin') return [403, { error: 'Admins only', code: 'forbidden' }];
    }
    try {
      const out = r.fn(db, body || {}, user, query, params);
      save(db);
      return Array.isArray(out) ? out : [200, out];
    } catch (e) {
      if (e instanceof E) return [e.status, { error: e.message, code: e.code }];
      console.error(e); return [500, { error: 'Something went wrong. Please try again.', code: 'server_error' }];
    }
  }

  const realFetch = global.fetch;
  const ready = AsyncStorage.getItem(KEY).then((v) => { mem = v ? JSON.parse(v) : null; if (!mem) save(seed()); }).catch(() => { save(seed()); });
  global.fetch = async function (input, init = {}) {
    const url = typeof input === 'string' ? input : input.url;
    const i = url.indexOf('/api/');
    if (i === -1) return realFetch(input, init);
    await ready;
    const rest = url.slice(i + 4); const qi = rest.indexOf('?');
    const pathname = qi === -1 ? rest : rest.slice(0, qi);
    const query = {};
    if (qi !== -1) rest.slice(qi + 1).split('&').filter(Boolean).forEach((kv) => { const [k, v = ''] = kv.split('='); query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); });
    const hdrs = {}; const h = init.headers || {};
    Object.keys(h).forEach((k) => { hdrs[k.toLowerCase()] = h[k]; });
    let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = null; }
    await new Promise((r) => setTimeout(r, 150));
    const [status, data] = await handle((init.method || 'GET').toUpperCase(), pathname, query, hdrs, body);
    const text = data && data.__text != null ? data.__text : JSON.stringify(data);
    return { ok: status >= 200 && status < 300, status, headers: { get: () => 'application/json' }, json: async () => JSON.parse(text), text: async () => text };
  };
  global.PayZeusDemoReset = async () => { mem = null; await AsyncStorage.removeItem(KEY); save(seed()); };
}
