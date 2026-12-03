import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context';
import { C } from '../theme';
import { Muted, Screen } from '../ui';

const ITEMS = [
  ['↗', 'Send to PayZeus user', 'Instant & free', 'Send', { tab: 'wallet' }],
  ['🏦', 'Send to bank or wallet', 'Any bank, JazzCash, Easypaisa', 'Send', { tab: 'bank' }],
  ['⌗', 'Scan QR to pay', 'Pay shops and friends', 'Scan'],
  ['↙', 'Request money', 'Split bills, collect payments', 'Requests'],
  ['🧾', 'Pay bills', 'Electricity, gas, internet, water', 'Bills'],
  ['📱', 'Mobile top-up', 'Jazz, Zong, Ufone, Telenor, Onic', 'Topup'],
  ['$', 'USD account', 'Receive & convert dollars', 'Usd'],
];

export default function Payments({ navigation }) {
  const { user } = useAuth();
  const go = (screen, params) => (user.kycStatus !== 'verified' && !['Usd', 'Requests'].includes(screen) ? navigation.navigate('Kyc') : navigation.navigate(screen, params));
  return (
    <Screen>
      {ITEMS.map(([i, t, d, screen, params]) => (
        <Pressable key={t} onPress={() => go(screen, params)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
          <View style={s.i}><Text style={{ fontSize: 20 }}>{i}</Text></View>
          <View style={{ flex: 1 }}><Text style={s.t}>{t}</Text><Muted style={{ fontSize: 13 }}>{d}</Muted></View>
          <Text style={{ fontSize: 22, color: C.muted }}>›</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: 18, padding: 16, marginBottom: 10 },
  i: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  t: { fontWeight: '800', color: C.ink, fontSize: 15 },
});
