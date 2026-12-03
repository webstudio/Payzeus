import { View } from 'react-native';
import { useAuth } from '../context';
import { C } from '../theme';
import { Card, ListItem, Screen, T } from '../ui';

const GROUPS = [
  ['Transfer', [
    ['arrow-up', 'Send to PayZeus user', 'Instant and always free', 'Send', { tab: 'wallet' }, C.navy, C.goldSoft],
    ['business', 'Send to bank or wallet', 'Any bank, JazzCash, Easypaisa', 'Send', { tab: 'bank' }, C.sky, C.skySoft],
    ['scan', 'Scan QR to pay', 'Pay shops and friends', 'Scan', null, C.navy, '#EEF0F6'],
    ['arrow-down', 'Request money', 'Split bills, collect payments', 'Requests', null, C.in, C.greenSoft],
  ]],
  ['Pay', [
    ['receipt', 'Pay bills', 'Electricity, gas, internet, water', 'Bills', null, '#B7791F', C.goldSoft],
    ['phone-portrait', 'Mobile top-up', 'Jazz, Zong, Ufone, Telenor, Onic', 'Topup', null, '#7C3AED', '#F1EAFE'],
  ]],
  ['International', [
    ['globe', 'USD account', 'Receive dollars and convert to PKR', 'Usd', null, C.in, C.greenSoft],
  ]],
];

export default function Payments({ navigation }) {
  const { user } = useAuth();
  const go = (screen, params) => (user.kycStatus !== 'verified' && !['Usd', 'Requests'].includes(screen) ? navigation.navigate('Kyc') : navigation.navigate(screen, params));
  return (
    <Screen>
      {GROUPS.map(([title, items]) => (
        <View key={title}>
          <T v="xs" color={C.faint} style={{ letterSpacing: 1, marginBottom: 8, marginLeft: 4 }}>{title.toUpperCase()}</T>
          <Card style={{ paddingVertical: 4 }}>
            {items.map(([ic, t, sub, screen, params, fg, bg], i) => (
              <ListItem key={t} icon={ic} iconColor={fg} iconBg={bg} title={t} sub={sub} last={i === items.length - 1} onPress={() => go(screen, params)} />
            ))}
          </Card>
        </View>
      ))}
    </Screen>
  );
}
