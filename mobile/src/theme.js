export const C = {
  navy: '#0B1530', navy2: '#16224A', gold: '#FFC531', gold2: '#FFA500', sky: '#4C7DFF',
  bg: '#F4F5FA', card: '#FFFFFF', ink: '#0B1530', muted: '#6B7489', line: '#E6E8F0',
  in: '#0F9D63', bad: '#E5484D', goldSoft: '#FFF6DA', skySoft: '#EEF1FF', greenSoft: '#E3F7EE',
};

export const money = (minor, cur = 'PKR', sign) => {
  const v = (Math.abs(minor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const s = sign ? (sign === 'out' ? '− ' : '+ ') : minor < 0 ? '− ' : '';
  return `${s}${cur === 'USD' ? '$' : 'Rs. '}${v}`;
};
export const phoneLocal = (p) => (p || '').replace(/^\+92/, '0');
export const iban = (s) => (s || '').replace(/(.{4})/g, '$1 ').trim();
export const dateTime = (d) => {
  const x = new Date(d);
  return `${x.getDate()} ${x.toLocaleString('en-US', { month: 'short' })}, ${x.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};
export const dayLabel = (d) => {
  const x = new Date(d), t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
  if (x.toDateString() === t.toDateString()) return 'Today';
  if (x.toDateString() === y.toDateString()) return 'Yesterday';
  return x.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
};
export const TYPE_LABEL = {
  p2p_in: 'Received', p2p_out: 'Sent', bank_out: 'Bank transfer', bank_in: 'Money added', bill: 'Bill payment', topup: 'Mobile top-up',
  card: 'Card payment', fx: 'Currency exchange', remittance_in: 'International', fee: 'Fee', adjustment: 'Adjustment',
};
export const TYPE_ICON = {
  p2p_in: '↙', p2p_out: '↗', bank_out: '🏦', bank_in: '＋', bill: '🧾', topup: '📱', card: '💳', fx: '⇄', remittance_in: '🌍', fee: '•', adjustment: '⚙',
};
