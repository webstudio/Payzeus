import { useWindowDimensions } from 'react-native';

export const C = {
  navy: '#0B1530', navy2: '#14224D', navy3: '#1D2F66', gold: '#FFC531', gold2: '#FF9F0A',
  sky: '#3E6BFF', bg: '#F3F5FA', card: '#FFFFFF', ink: '#0B1530', ink2: '#2B3654', muted: '#6B7489', faint: '#9AA2B6',
  line: '#E8EBF2', in: '#0E9F6E', bad: '#E5484D', goldSoft: '#FFF5D9', skySoft: '#ECF0FF', greenSoft: '#E2F6EE', redSoft: '#FDECEC',
};

export const GRAD = {
  navy: ['#1F3478', '#0B1530'],
  gold: ['#FFD84D', '#FF9F0A'],
  card: ['#22397F', '#0B1530'],
};

// Plus Jakarta Sans weights (loaded in App.js). Android ignores fontWeight with custom fonts, so each weight is its own family.
export const F = { r: 'PJS-400', m: 'PJS-500', sb: 'PJS-600', b: 'PJS-700', xb: 'PJS-800' };

/** Responsive helpers: scale type/spacing to screen width, cap content width on tablets. */
export function useR() {
  const { width, height } = useWindowDimensions();
  const k = Math.min(1.12, Math.max(0.86, width / 390));
  const s = (n) => Math.round(n * k);
  const tablet = width >= 600;
  const small = width < 360;
  const maxW = 560;
  const contentW = Math.min(width, maxW);
  const pad = small ? 14 : tablet ? 24 : 18;
  return { width, height, s, k, tablet, small, maxW, contentW, pad };
}

export const money = (minor, cur = 'PKR', sign) => {
  const v = (Math.abs(minor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sg = sign ? (sign === 'out' ? '− ' : '+ ') : minor < 0 ? '− ' : '';
  return `${sg}${cur === 'USD' ? '$' : 'Rs. '}${v}`;
};
export const moneyParts = (minor, cur = 'PKR') => {
  const v = (Math.abs(minor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const [whole, dec] = v.split('.');
  return { sym: cur === 'USD' ? '$' : 'Rs.', whole, dec };
};
export const phoneLocal = (p) => (p || '').replace(/^\+92/, '0');
export const iban = (s) => (s || '').replace(/(.{4})/g, '$1 ').trim();
export const initials = (name = '?') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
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
export const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export const TYPE_LABEL = {
  p2p_in: 'Received', p2p_out: 'Sent', bank_out: 'Bank transfer', bank_in: 'Money added', bill: 'Bill payment', topup: 'Mobile top-up',
  card: 'Card payment', fx: 'Currency exchange', remittance_in: 'International', fee: 'Fee', adjustment: 'Adjustment',
};
// Ionicons name + tile colours per transaction type
export const TYPE_ICON = {
  p2p_in: ['arrow-down', C.in, C.greenSoft], p2p_out: ['arrow-up', C.ink, '#EEF0F6'], bank_out: ['business', C.sky, C.skySoft],
  bank_in: ['add', C.in, C.greenSoft], bill: ['receipt', '#B7791F', C.goldSoft], topup: ['phone-portrait', '#7C3AED', '#F1EAFE'],
  card: ['card', C.ink, '#EEF0F6'], fx: ['swap-horizontal', C.sky, C.skySoft], remittance_in: ['globe', C.in, C.greenSoft],
  fee: ['pricetag', C.muted, '#EEF0F6'], adjustment: ['settings', C.muted, '#EEF0F6'],
};
const AV = [['#ECF0FF', '#3E6BFF'], ['#E2F6EE', '#0E9F6E'], ['#FFF5D9', '#B7791F'], ['#F1EAFE', '#7C3AED'], ['#FDECEC', '#D93B40'], ['#E6F6FB', '#0B8AA8']];
export const avatarColors = (name = '') => AV[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
