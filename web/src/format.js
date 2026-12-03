export const money = (minor, cur = 'PKR', { sign } = {}) => {
  const v = (Math.abs(minor) / 100).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const s = sign ? (sign === 'out' ? '− ' : '+ ') : minor < 0 ? '− ' : '';
  return `${s}${cur === 'USD' ? '$' : 'Rs. '}${v}`;
};
export const date = (d) => new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (d) => new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const dayLabel = (d) => {
  const x = new Date(d), t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  if (x.toDateString() === t.toDateString()) return 'Today';
  if (x.toDateString() === y.toDateString()) return 'Yesterday';
  return x.toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' });
};
export const phoneLocal = (p) => (p || '').replace(/^\+92/, '0');
export const iban = (s) => (s || '').replace(/(.{4})/g, '$1 ').trim();
export const TYPE_LABEL = {
  p2p_in: 'Received', p2p_out: 'Sent', bank_out: 'Bank transfer', bank_in: 'Money added', bill: 'Bill payment', topup: 'Mobile top-up',
  card: 'Card payment', fx: 'Currency exchange', remittance_in: 'International', fee: 'Fee', adjustment: 'Adjustment',
};
export const TYPE_ICON = {
  p2p_in: '↙', p2p_out: '↗', bank_out: '🏦', bank_in: '＋', bill: '🧾', topup: '📱', card: '💳', fx: '⇄', remittance_in: '🌍', fee: '•', adjustment: '⚙',
};
