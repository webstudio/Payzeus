import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { api, patch, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, money } from '../theme';
import { Btn, Card, Chips, Empty, Err, Field, Muted, Screen, Sheet, Toggle } from '../ui';

export function CardVisual({ c, revealed }) {
  const v = c.kind === 'virtual';
  const fg = v ? C.navy : '#fff';
  return (
    <View style={[s.card, v && { backgroundColor: C.gold }]}>
      <Text style={s.bolt}>⚡</Text>
      <View style={s.row}><Text style={[s.brand, { color: fg }]}>Pay<Text style={{ fontWeight: '900' }}>Zeus</Text></Text><Text style={[s.kind, { color: fg }]}>{v ? 'VIRTUAL' : 'DEBIT'}</Text></View>
      <Text style={[s.num, { color: fg }]} selectable>{revealed ? revealed.number : `••••  ••••  ••••  ${c.last4}`}</Text>
      <View style={s.row}>
        <Text style={[s.small, { color: fg }]} numberOfLines={1}>{c.nameOnCard}</Text>
        <Text style={[s.small, { color: fg }]}>{revealed ? `${revealed.expiry}  CVV ${revealed.cvv}` : c.expiry}</Text>
        <View style={{ flexDirection: 'row' }}><View style={[s.mc, { backgroundColor: '#EB001B' }]} /><View style={[s.mc, { backgroundColor: '#F79E1B', marginLeft: -10 }]} /></View>
      </View>
      {c.status !== 'active' && <View style={s.overlay}><Text style={s.overlayT}>{c.status === 'frozen' ? '❄ Frozen' : '📦 On its way'}</Text></View>}
    </View>
  );
}

export default function Cards() {
  const { user, refresh } = useAuth();
  const { askPin, toast } = useUi();
  const [cards, setCards] = useState(null);
  const [sel, setSel] = useState(0);
  const [revealed, setRevealed] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [addr, setAddr] = useState('');
  const [act, setAct] = useState({ last4: '', cardPin: '' });
  const [test, setTest] = useState({ merchant: 'Daraz.pk', amount: '1500', currency: 'PKR', channel: 'online' });
  const [err, setErr] = useState('');

  const load = useCallback(() => { api('/cards').then((d) => setCards(d.cards)).catch(() => {}); }, []);
  useFocusEffect(load);
  const c = cards?.[sel];
  const verified = user.kycStatus === 'verified';
  const wrap = async (fn, ok) => { setErr(''); try { await fn(); ok && toast(ok); load(); return true; } catch (e) { setErr(e.message); toast(e.message, 'bad'); return false; } };
  const update = (body, ok) => wrap(() => patch(`/cards/${c.id}`, body), ok);

  const reveal = async () => {
    if (revealed) return setRevealed(null);
    const pin = await askPin('Show card details'); if (!pin) return;
    wrap(async () => { setRevealed(await post(`/cards/${c.id}/reveal`, { pin })); setTimeout(() => setRevealed(null), 30000); });
  };

  if (!cards) return <Screen><Muted>Loading…</Muted></Screen>;
  if (!cards.length) return (
    <Screen>
      <Card style={{ alignItems: 'center' }}>
        <Empty icon="💳" title="Get your free virtual card" text="Use it instantly for online shopping, Netflix, Spotify and more." />
        <Btn title="Create virtual card" disabled={!verified} style={{ alignSelf: 'stretch' }} onPress={() => wrap(() => post('/cards/virtual'), 'Virtual card created 🎉')} />
        {!verified && <Err>Verify your identity first.</Err>}
      </Card>
    </Screen>
  );

  return (
    <Screen>
      {cards.length > 1 && <Chips items={cards.map((x, i) => [i, `${x.kind === 'virtual' ? 'Virtual' : 'Debit'} •${x.last4}`])} value={sel} onChange={(i) => { setSel(i); setRevealed(null); }} />}
      <CardVisual c={c} revealed={revealed} />
      <View style={s.acts}>
        <Act icon={revealed ? '🙈' : '👁'} label={revealed ? 'Hide' : 'Details'} onPress={reveal} />
        {['active', 'frozen'].includes(c.status) && <Act icon="❄" label={c.status === 'frozen' ? 'Unfreeze' : 'Freeze'} onPress={() => update({ frozen: c.status === 'active' }, c.status === 'active' ? 'Card frozen' : 'Card unfrozen')} />}
        {revealed && <Act icon="⧉" label="Copy" onPress={async () => { await Clipboard.setStringAsync(revealed.number.replace(/\s/g, '')); toast('Copied'); }} />}
        {['ordered', 'shipped'].includes(c.status) && <Act icon="⚡" label="Activate" onPress={() => setSheet('activate')} />}
        <Act icon="🧪" label="Test pay" onPress={() => setSheet('test')} />
      </View>

      <Card>
        <Text style={s.h}>Controls</Text>
        <Toggle title="Online payments" sub="Websites and apps" value={c.onlineEnabled} onChange={(v) => update({ onlineEnabled: v })} />
        <Toggle title="International payments" sub="Foreign currency payments" value={c.intlEnabled} onChange={(v) => update({ intlEnabled: v })} />
        {c.kind === 'physical' && <>
          <Toggle title="ATM withdrawals" value={c.atmEnabled} onChange={(v) => update({ atmEnabled: v })} />
          <Toggle title="Contactless" value={c.contactlessEnabled} onChange={(v) => update({ contactlessEnabled: v })} />
        </>}
        <Text style={[s.h, { marginTop: 16, fontSize: 15 }]}>Daily limit: {money(c.dailyLimit)}</Text>
        <Chips items={[[1000000, 'Rs. 10k'], [5000000, 'Rs. 50k'], [10000000, 'Rs. 100k'], [25000000, 'Rs. 250k']]} value={c.dailyLimit} onChange={(v) => update({ dailyLimit: v / 100 }, 'Limit updated')} />
        <Pressable onPress={() => Alert.alert('Block card?', 'This permanently blocks the card. Use Freeze if you might find it.', [{ text: 'Cancel' }, { text: 'Block', style: 'destructive', onPress: () => update({ block: true }, 'Card blocked') }])}>
          <Text style={{ color: C.bad, fontWeight: '700', marginTop: 10 }}>Report lost / block card</Text>
        </Pressable>
      </Card>

      {!cards.some((x) => x.kind === 'physical') && verified && (
        <Card style={{ backgroundColor: C.skySoft }}>
          <Text style={s.h}>Get the PayZeus debit card</Text>
          <Muted>Shops, ATMs and international payments. Free delivery.</Muted>
          <Btn title="Order card" style={{ marginTop: 12 }} onPress={() => setSheet('order')} />
        </Card>
      )}
      {!cards.some((x) => x.kind === 'virtual') && <Btn kind="ghost" title="＋ Create virtual card" onPress={() => wrap(() => post('/cards/virtual'), 'Virtual card created')} />}

      <Sheet visible={sheet === 'order'} onClose={() => setSheet(null)} title="Order debit card">
        <Field label="Delivery address" multiline value={addr} onChangeText={setAddr} placeholder="House, street, area, city" />
        <Muted>Name on card: {(user.businessName || user.fullName).toUpperCase()}</Muted>
        <Err>{err}</Err>
        <Btn title="Confirm order" style={{ marginTop: 12 }} disabled={addr.length < 10} onPress={async () => {
          const pin = await askPin('Order debit card'); if (!pin) return;
          if (await wrap(() => post('/cards/physical', { address: addr, pin }), 'Card ordered 📦')) { setSheet(null); refresh(); }
        }} />
      </Sheet>
      <Sheet visible={sheet === 'activate'} onClose={() => setSheet(null)} title="Activate card">
        <Field label="Last 4 digits on the card" hint={`Demo: ${c.last4}`} keyboardType="number-pad" maxLength={4} value={act.last4} onChangeText={(v) => setAct({ ...act, last4: v })} />
        <Field label="Set a 4-digit card PIN" secureTextEntry keyboardType="number-pad" maxLength={4} value={act.cardPin} onChangeText={(v) => setAct({ ...act, cardPin: v.replace(/\D/g, '') })} />
        <Err>{err}</Err>
        <Btn title="Activate" onPress={async () => { if (await wrap(() => post(`/cards/${c.id}/activate`, act), 'Card activated ⚡')) setSheet(null); }} />
      </Sheet>
      <Sheet visible={sheet === 'test'} onClose={() => setSheet(null)} title="Demo: test a card payment">
        <Field label="Merchant" value={test.merchant} onChangeText={(v) => setTest({ ...test, merchant: v })} />
        <Field label="Amount" keyboardType="decimal-pad" value={test.amount} onChangeText={(v) => setTest({ ...test, amount: v })} />
        <Chips items={[['PKR', 'PKR'], ['USD', 'USD']]} value={test.currency} onChange={(v) => setTest({ ...test, currency: v })} />
        <Chips items={[['online', 'Online'], ['pos', 'In shop'], ['atm', 'ATM']]} value={test.channel} onChange={(v) => setTest({ ...test, channel: v })} />
        <Err>{err}</Err>
        <Btn title="Simulate payment" onPress={async () => { if (await wrap(() => post(`/cards/${c.id}/simulate-purchase`, test), 'Payment approved ✓')) { refresh(); setSheet(null); } }} />
      </Sheet>
    </Screen>
  );
}

function Act({ icon, label, onPress }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [s.act, pressed && { opacity: 0.6 }]}><Text style={{ fontSize: 20 }}>{icon}</Text><Text style={s.actT}>{label}</Text></Pressable>;
}

const s = StyleSheet.create({
  card: { aspectRatio: 1.586, borderRadius: 22, padding: 20, backgroundColor: C.navy, justifyContent: 'space-between', overflow: 'hidden' },
  bolt: { position: 'absolute', right: 10, top: 20, fontSize: 110, opacity: 0.08 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  brand: { fontSize: 18, fontWeight: '600' },
  kind: { fontSize: 11, fontWeight: '800', letterSpacing: 2, opacity: 0.7 },
  num: { fontSize: 20, fontWeight: '700', letterSpacing: 2, fontVariant: ['tabular-nums'] },
  small: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, flexShrink: 1 },
  mc: { width: 26, height: 26, borderRadius: 13, opacity: 0.9 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,21,48,.6)', alignItems: 'center', justifyContent: 'center' },
  overlayT: { color: '#fff', fontWeight: '800', fontSize: 20 },
  acts: { flexDirection: 'row', gap: 10, marginVertical: 16 },
  act: { flex: 1, backgroundColor: '#fff', borderRadius: 16, paddingVertical: 12, alignItems: 'center', gap: 4 },
  actT: { fontSize: 12, fontWeight: '700', color: C.ink },
  h: { fontSize: 17, fontWeight: '800', color: C.ink, marginBottom: 4 },
});
