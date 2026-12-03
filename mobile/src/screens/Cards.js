import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { api, patch, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, F, GRAD, money, useR } from '../theme';
import { ActionBtn, Btn, Card, Chips, DemoBox, Empty, Err, Field, Icon, Muted, Screen, Sheet, T, Toggle } from '../ui';

export function CardVisual({ c, revealed }) {
  const { contentW, pad, s } = useR();
  const w = Math.min(contentW - pad * 2, 400);
  const v = c.kind === 'virtual';
  const fg = v ? C.navy : '#fff';
  return (
    <LinearGradient colors={v ? GRAD.gold : GRAD.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.card, { width: w, height: w / 1.586, alignSelf: 'center' }]}>
      <Icon name="flash" size={w * 0.55} color={v ? 'rgba(11,21,48,.06)' : 'rgba(255,255,255,.05)'} style={st.bolt} />
      <View style={st.row}>
        <T v="h3" color={fg} style={{ fontFamily: F.sb }}>Pay<T v="h3" color={fg} style={{ fontFamily: F.xb }}>Zeus</T></T>
        <T v="xs" color={fg} style={{ letterSpacing: 2, opacity: 0.75 }}>{v ? 'VIRTUAL' : 'DEBIT'}</T>
      </View>
      <View style={[st.row, { justifyContent: 'flex-start', gap: 12 }]}>
        <LinearGradient colors={['#F4D58D', '#C9A13B']} style={st.chip}><View style={st.chipLine} /><View style={[st.chipLine, { top: '60%' }]} /></LinearGradient>
        <Icon name="wifi" size={22} color={fg} style={{ transform: [{ rotate: '90deg' }], opacity: 0.8 }} />
      </View>
      <T v="h2" color={fg} style={{ letterSpacing: 2, fontSize: s(revealed ? 19 : 20) }} numberOfLines={1} adjustsFontSizeToFit selectable>
        {revealed ? revealed.number : `••••  ••••  ••••  ${c.last4}`}
      </T>
      <View style={st.row}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="xs" color={fg} style={{ opacity: 0.6 }}>CARD HOLDER</T>
          <T v="smB" color={fg} numberOfLines={1}>{c.nameOnCard}</T>
        </View>
        <View style={{ marginHorizontal: 12 }}>
          <T v="xs" color={fg} style={{ opacity: 0.6 }}>{revealed ? 'EXP · CVV' : 'EXPIRES'}</T>
          <T v="smB" color={fg}>{revealed ? `${revealed.expiry} · ${revealed.cvv}` : c.expiry}</T>
        </View>
        <View style={{ flexDirection: 'row' }}><View style={[st.mc, { backgroundColor: '#EB001B' }]} /><View style={[st.mc, { backgroundColor: '#F79E1B', marginLeft: -12, opacity: 0.9 }]} /></View>
      </View>
      {c.status !== 'active' && (
        <View style={st.overlay}>
          <Icon name={c.status === 'frozen' ? 'snow' : 'cube-outline'} size={34} color="#fff" />
          <T v="h3" color="#fff" style={{ marginTop: 6 }}>{c.status === 'frozen' ? 'Card frozen' : 'On its way'}</T>
        </View>
      )}
    </LinearGradient>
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
  const c = cards?.[Math.min(sel, (cards?.length || 1) - 1)];
  const verified = user.kycStatus === 'verified';
  const wrap = async (fn, ok) => { setErr(''); try { await fn(); ok && toast(ok); load(); return true; } catch (e) { setErr(e.message); toast(e.message, 'bad'); return false; } };
  const update = (body, ok) => wrap(() => patch(`/cards/${c.id}`, body), ok);
  const reveal = async () => {
    if (revealed) return setRevealed(null);
    const pin = await askPin('Show card details'); if (!pin) return;
    wrap(async () => { setRevealed(await post(`/cards/${c.id}/reveal`, { pin })); setTimeout(() => setRevealed(null), 30000); });
  };
  const block = () => {
    const go = () => update({ block: true }, 'Card blocked');
    if (Platform.OS === 'web') return go();
    Alert.alert('Block this card?', 'This permanently blocks the card. Use Freeze if you might find it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Block card', style: 'destructive', onPress: go }]);
  };

  if (!cards) return <Screen><Muted>Loading…</Muted></Screen>;
  if (!cards.length) return (
    <Screen>
      <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
        <Empty icon="card-outline" title="Get your free virtual card" text="Use it instantly for online shopping, Netflix, Spotify and more." />
        <Btn title="Create virtual card" icon="add" disabled={!verified} style={{ alignSelf: 'stretch', marginTop: 8 }} onPress={() => wrap(() => post('/cards/virtual'), 'Virtual card created')} />
        {!verified && <Err>Verify your identity first.</Err>}
      </Card>
    </Screen>
  );

  const LIMITS = [[1000000, 'Rs. 10k'], [5000000, 'Rs. 50k'], [10000000, 'Rs. 100k'], [25000000, 'Rs. 250k']];
  return (
    <Screen>
      {cards.length > 1 && <Chips items={cards.map((x, i) => [i, `${x.kind === 'virtual' ? 'Virtual' : 'Debit'} •${x.last4}`, x.kind === 'virtual' ? 'globe-outline' : 'card-outline'])} value={sel} onChange={(i) => { setSel(i); setRevealed(null); }} style={{ marginTop: 0, marginBottom: 14 }} />}
      <CardVisual c={c} revealed={revealed} />

      <View style={st.acts}>
        <ActionBtn icon={revealed ? 'eye-off' : 'eye'} label={revealed ? 'Hide' : 'Details'} onPress={reveal} />
        {['active', 'frozen'].includes(c.status)
          ? <ActionBtn icon="snow" label={c.status === 'frozen' ? 'Unfreeze' : 'Freeze'} onPress={() => update({ frozen: c.status === 'active' }, c.status === 'active' ? 'Card frozen' : 'Card unfrozen')} />
          : <ActionBtn icon="flash" label="Activate" onPress={() => setSheet('activate')} />}
        <ActionBtn icon="copy" label="Copy" onPress={async () => { if (!revealed) return toast('Tap Details first', 'bad'); await Clipboard.setStringAsync(revealed.number.replace(/\s/g, '')); toast('Card number copied'); }} />
        <ActionBtn icon="flask" label="Test pay" onPress={() => setSheet('test')} />
      </View>

      <Card style={{ paddingVertical: 4 }}>
        <Toggle icon="globe-outline" title="Online payments" sub="Websites and apps" value={c.onlineEnabled} onChange={(v) => update({ onlineEnabled: v })} />
        <Toggle icon="airplane-outline" title="International" sub="Payments in foreign currencies" value={c.intlEnabled} onChange={(v) => update({ intlEnabled: v })} last={c.kind !== 'physical'} />
        {c.kind === 'physical' && <>
          <Toggle icon="cash-outline" title="ATM withdrawals" value={c.atmEnabled} onChange={(v) => update({ atmEnabled: v })} />
          <Toggle icon="wifi" title="Contactless" sub="Tap to pay in shops" value={c.contactlessEnabled} onChange={(v) => update({ contactlessEnabled: v })} last />
        </>}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="bodyB">Daily spending limit</T>
          <T v="num" color={C.sky}>{money(c.dailyLimit)}</T>
        </View>
        <Chips wrap items={LIMITS} value={c.dailyLimit} onChange={(v) => update({ dailyLimit: v / 100 }, 'Limit updated')} />
        <Pressable onPress={block} style={st.block}><Icon name="ban" size={18} color={C.bad} /><T v="bodyB" color={C.bad}>Report lost / block card</T></Pressable>
      </Card>

      {!cards.some((x) => x.kind === 'physical') && verified && (
        <LinearGradient colors={GRAD.navy} style={st.upsell}>
          <View style={{ flex: 1 }}>
            <T v="h3" color="#fff">Get the debit card</T>
            <T v="sm" color="#AEB8D9" style={{ marginTop: 4 }}>Shops, ATMs and international payments. Free delivery.</T>
            <Btn title="Order card" kind="gold" small style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => setSheet('order')} />
          </View>
          <Icon name="card" size={64} color={C.gold} style={{ opacity: 0.9 }} />
        </LinearGradient>
      )}
      {!cards.some((x) => x.kind === 'virtual') && <Btn kind="ghost" icon="add" title="Create virtual card" onPress={() => wrap(() => post('/cards/virtual'), 'Virtual card created')} />}

      <Sheet visible={sheet === 'order'} onClose={() => setSheet(null)} title="Order debit card">
        <Field label="Delivery address" icon="location-outline" multiline value={addr} onChangeText={setAddr} placeholder="House, street, area, city" />
        <Muted>Name on card: {(user.businessName || user.fullName).toUpperCase()}</Muted>
        <Err>{err}</Err>
        <Btn title="Confirm order" style={{ marginTop: 14 }} disabled={addr.length < 10} onPress={async () => {
          const pin = await askPin('Order debit card'); if (!pin) return;
          if (await wrap(() => post('/cards/physical', { address: addr, pin }), 'Card ordered')) { setSheet(null); refresh(); }
        }} />
      </Sheet>
      <Sheet visible={sheet === 'activate'} onClose={() => setSheet(null)} title="Activate card">
        <Field label="Last 4 digits on the card" icon="card-outline" hint={`Demo: ${c.last4}`} keyboardType="number-pad" maxLength={4} value={act.last4} onChangeText={(v) => setAct({ ...act, last4: v })} />
        <Field label="Set a 4-digit card PIN" icon="keypad-outline" secureTextEntry keyboardType="number-pad" maxLength={4} value={act.cardPin} onChangeText={(v) => setAct({ ...act, cardPin: v.replace(/\D/g, '') })} />
        <Err>{err}</Err>
        <Btn title="Activate" icon="flash" onPress={async () => { if (await wrap(() => post(`/cards/${c.id}/activate`, act), 'Card activated')) setSheet(null); }} />
      </Sheet>
      <Sheet visible={sheet === 'test'} onClose={() => setSheet(null)} title="Test a card payment">
        <DemoBox title="DEMO — simulates a merchant charging this card">
          <Field label="Merchant" icon="storefront-outline" value={test.merchant} onChangeText={(v) => setTest({ ...test, merchant: v })} />
          <Field label="Amount" icon="cash-outline" keyboardType="decimal-pad" value={test.amount} onChangeText={(v) => setTest({ ...test, amount: v })} />
          <Chips wrap items={[['PKR', 'PKR'], ['USD', 'USD']]} value={test.currency} onChange={(v) => setTest({ ...test, currency: v })} />
          <Chips wrap items={[['online', 'Online', 'globe-outline'], ['pos', 'In shop', 'storefront-outline'], ['atm', 'ATM', 'cash-outline']]} value={test.channel} onChange={(v) => setTest({ ...test, channel: v })} />
          <Err>{err}</Err>
          <Btn title="Simulate payment" style={{ marginTop: 6 }} onPress={async () => { if (await wrap(() => post(`/cards/${c.id}/simulate-purchase`, test), 'Payment approved')) { refresh(); setSheet(null); } }} />
        </DemoBox>
      </Sheet>
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: 24, padding: 20, justifyContent: 'space-between', overflow: 'hidden', shadowColor: '#0B1530', shadowOpacity: 0.3, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 10 },
  bolt: { position: 'absolute', right: -20, bottom: -30 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: { width: 42, height: 32, borderRadius: 7, overflow: 'hidden' },
  chipLine: { position: 'absolute', left: 0, right: 0, top: '30%', height: 1, backgroundColor: 'rgba(0,0,0,.18)' },
  mc: { width: 28, height: 28, borderRadius: 14 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,21,48,.62)', alignItems: 'center', justifyContent: 'center' },
  acts: { flexDirection: 'row', marginVertical: 20, gap: 6 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.line },
  upsell: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 20, marginBottom: 14 },
});
