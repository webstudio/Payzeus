/* End-to-end API test. Requires the API running (npm start) with DEMO_MODE=true and seed data. */
const BASE = process.env.API_URL || 'http://localhost:4000/api';
let pass = 0, fail = 0;
async function api(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, data: ct.includes('json') ? await r.json() : await r.text() };
}
function check(name, cond, extra) { if (cond) { pass++; console.log('  ✓', name); } else { fail++; console.log('  ✗', name, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); } }

(async () => {
  const phone = '030' + String(Date.now()).slice(-8);
  const CONS = String(Date.now()).slice(-12);
  console.log('Signup + KYC');
  let r = await api('/auth/otp/request', { method: 'POST', body: { phone } });
  check('otp issued', r.data.devCode, r.data);
  r = await api('/auth/register', { method: 'POST', body: { phone, otp: '000000', fullName: 'Test User', pin: '4321' } });
  check('wrong otp rejected', r.status === 400);
  r = await api('/auth/otp/request', { method: 'POST', body: { phone } });
  r = await api('/auth/register', { method: 'POST', body: { phone, otp: r.data.devCode, fullName: 'Test User', pin: '4321' } });
  check('registered', r.status === 201, r.data);
  const T = r.data.token;
  r = await api('/transfers/p2p', { method: 'POST', token: T, body: { phone: '03001234567', amount: 10, pin: '4321' } });
  check('unverified cannot send', r.status === 403 && r.data.code === 'kyc_required');
  r = await api('/auth/kyc', { method: 'POST', token: T, body: { cnic: '3740512345671', cnicFront: 'data:image/png;base64,AAA', selfie: 'data:image/png;base64,BBB' } });
  check('kyc verified', r.data.user?.kycStatus === 'verified', r.data);

  console.log('Money in / P2P');
  r = await api('/wallet/load', { method: 'POST', token: T, body: { amount: 50000 } });
  check('add money', r.status === 201);
  const ali = (await api('/auth/login', { method: 'POST', body: { phone: '03001234567', pin: '1111' } })).data.token;
  const aliBefore = (await api('/auth/me', { token: ali })).data.accounts.find((a) => a.currency === 'PKR').balance;
  r = await api('/transfers/lookup', { method: 'POST', token: T, body: { phone: '03001234567' } });
  check('lookup recipient', r.data.name === 'Ali Raza', r.data);
  r = await api('/transfers/p2p', { method: 'POST', token: T, body: { phone: '03001234567', amount: 1500.5, note: 'Lunch', pin: '9999' } });
  check('wrong pin rejected', r.status === 401);
  r = await api('/transfers/p2p', { method: 'POST', token: T, body: { phone: '03001234567', amount: 1500.5, note: 'Lunch', pin: '4321' } });
  check('p2p sent', r.status === 201, r.data);
  const aliAfter = (await api('/auth/me', { token: ali })).data.accounts.find((a) => a.currency === 'PKR').balance;
  check('recipient credited exactly', aliAfter - aliBefore === 150050, { aliBefore, aliAfter });
  r = await api('/transfers/p2p', { method: 'POST', token: T, body: { phone: '03001234567', amount: 49000, pin: '4321' } });
  check('insufficient funds blocked', r.status === 400 && r.data.code === 'insufficient_funds', r.data);

  console.log('Bank transfer');
  r = await api('/transfers/bank/title-fetch', { method: 'POST', token: T, body: { bankCode: 'HBL', account: '12345678901234' } });
  check('title fetch', r.data.title, r.data);
  r = await api('/transfers/bank', { method: 'POST', token: T, body: { bankCode: 'HBL', account: '12345678901234', title: r.data.title, amount: 2000, pin: '4321', save: true } });
  check('ibft sent', r.status === 201, r.data);
  r = await api('/beneficiaries', { token: T });
  check('beneficiary saved', r.data.beneficiaries.length === 1);

  console.log('Requests');
  r = await api('/requests', { method: 'POST', token: ali, body: { phone, amount: 300, note: 'Movie tickets' } });
  check('request created', r.status === 201, r.data);
  const reqId = r.data.request.id;
  r = await api(`/requests/${reqId}/pay`, { method: 'POST', token: T, body: { pin: '4321' } });
  check('request paid', r.status === 200, r.data);
  r = await api(`/requests/${reqId}/pay`, { method: 'POST', token: T, body: { pin: '4321' } });
  check('cannot pay twice', r.status === 400);

  console.log('Cards');
  r = await api('/cards/virtual', { method: 'POST', token: T });
  check('virtual card issued', r.status === 201, r.data);
  const vc = r.data.card.id;
  r = await api(`/cards/${vc}/reveal`, { method: 'POST', token: T, body: { pin: '4321' } });
  check('card reveal', /^\d{4} \d{4} \d{4} \d{4}$/.test(r.data.number), r.data);
  r = await api(`/cards/${vc}/simulate-purchase`, { method: 'POST', token: T, body: { merchant: 'Daraz', amount: 1200, channel: 'online' } });
  check('card purchase ok', r.status === 201, r.data);
  r = await api(`/cards/${vc}/simulate-purchase`, { method: 'POST', token: T, body: { merchant: 'Netflix', amount: 5, currency: 'USD' } });
  check('intl purchase ok', r.status === 201, r.data);
  await api(`/cards/${vc}`, { method: 'PATCH', token: T, body: { frozen: true } });
  r = await api(`/cards/${vc}/simulate-purchase`, { method: 'POST', token: T, body: { merchant: 'Daraz', amount: 100 } });
  check('frozen card declined', r.status === 402, r.data);
  r = await api('/cards/physical', { method: 'POST', token: T, body: { address: 'House 1, Street 2, Satellite Town, Rawalpindi', pin: '4321' } });
  check('physical card ordered', r.data.card?.status === 'ordered', r.data);
  r = await api(`/cards/${r.data.card.id}/activate`, { method: 'POST', token: T, body: { last4: r.data.card.last4, cardPin: '5555' } });
  check('physical card activated', r.data.card?.status === 'active', r.data);

  console.log('Bills / top-up');
  r = await api('/bills/fetch', { method: 'POST', token: ali, body: { billerId: 'iesco', consumerNo: CONS } });
  check('bill fetched', r.data.bill?.amount > 0, r.data);
  r = await api('/bills/pay', { method: 'POST', token: ali, body: { billerId: 'iesco', consumerNo: CONS, pin: '1111' } });
  check('bill paid', r.status === 201, r.data);
  r = await api('/bills/pay', { method: 'POST', token: ali, body: { billerId: 'iesco', consumerNo: CONS, pin: '1111' } });
  check('duplicate bill blocked', r.status === 400);
  r = await api('/topups', { method: 'POST', token: T, body: { mobile: '03331234567', amount: 100, pin: '4321' } });
  check('top-up (auto-detect Ufone)', r.data.transaction?.title === 'Ufone top-up', r.data);

  console.log('USD / FX');
  r = await api('/usd/simulate-incoming', { method: 'POST', token: T, body: { source: 'Fiverr', amount: 250 } });
  check('usd received', r.status === 201);
  r = await api('/fx/convert', { method: 'POST', token: T, body: { from: 'USD', amount: 100, pin: '4321' } });
  check('usd -> pkr', r.status === 201 && r.data.received > 2700000, r.data);
  r = await api('/fx/convert', { method: 'POST', token: T, body: { from: 'PKR', amount: 2830, pin: '4321' } });
  check('pkr -> usd', r.status === 201 && r.data.received > 900, r.data);

  console.log('History / insights / admin');
  r = await api('/transactions?limit=100', { token: T });
  check('history', r.data.transactions.length >= 10, r.data.transactions?.length);
  r = await api('/transactions/export.csv', { token: T });
  check('csv export', typeof r.data === 'string' && r.data.startsWith('Date,'));
  r = await api('/insights', { token: T });
  check('insights', r.data.daily.length === 14, r.data);
  r = await api('/admin/stats', { token: T });
  check('non-admin blocked', r.status === 403);
  const adm = (await api('/auth/login', { method: 'POST', body: { phone: '03000000000', pin: '1234' } })).data.token;
  r = await api('/admin/stats', { token: adm });
  check('admin stats + ledger balanced', r.data.ledgerBalanced === true, r.data);
  r = await api('/admin/settings/fx', { method: 'PUT', token: adm, body: { usdPkr: 282, spreadPct: 0.5 } });
  check('admin updates fx', r.data.value?.usdPkr === 282);
  r = await api('/admin/users?q=Test', { token: adm });
  const uid = r.data.users.find((u) => u.phone.endsWith(phone.slice(1)))?.id;
  r = await api(`/admin/users/${uid}`, { method: 'PATCH', token: adm, body: { frozen: true } });
  check('admin freezes user', r.data.user?.frozen === true);
  r = await api('/topups', { method: 'POST', token: T, body: { mobile: '03331234567', amount: 100, pin: '4321' } });
  check('frozen user blocked', r.status === 403 && r.data.code === 'frozen');

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
