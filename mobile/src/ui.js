import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, TYPE_ICON, TYPE_LABEL, dateTime, dayLabel, money } from './theme';

export function Screen({ children, scroll = true, style, pad = true }) {
  const Body = scroll ? ScrollView : View;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom']}>
      <Body style={!scroll && [{ flex: 1 }, pad && { padding: 18 }, style]} contentContainerStyle={scroll && [pad && { padding: 18, paddingBottom: 40 }, style]} keyboardShouldPersistTaps="handled">
        {children}
      </Body>
    </SafeAreaView>
  );
}

export function H1({ children, style }) { return <Text style={[st.h1, style]}>{children}</Text>; }
export function Muted({ children, style }) { return <Text style={[st.muted, style]}>{children}</Text>; }
export function Err({ children }) { return children ? <Text style={st.err}>{children}</Text> : null; }

export function Card({ children, style }) { return <View style={[st.card, style]}>{children}</View>; }

export function Btn({ title, onPress, kind = 'primary', disabled, loading, style, small }) {
  const k = { primary: [C.navy, '#fff'], gold: [C.gold, C.navy], ghost: ['#fff', C.ink], outline: ['transparent', '#fff'], danger: ['#FDECEC', C.bad] }[kind];
  return (
    <Pressable onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [st.btn, small && st.btnSm, { backgroundColor: k[0] }, kind === 'ghost' && { borderWidth: 1.5, borderColor: C.line }, kind === 'outline' && { borderWidth: 1.5, borderColor: 'rgba(255,255,255,.3)' }, (disabled || loading) && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.98 }] }, style]}>
      {loading ? <ActivityIndicator color={k[1]} /> : <Text style={[st.btnTxt, small && { fontSize: 13 }, { color: k[1] }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, hint, style, ...props }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={st.label}>{label}</Text>}
      <TextInput placeholderTextColor="#A0A7B8" style={[st.input, props.multiline && { height: 90, textAlignVertical: 'top' }, style]} {...props} />
      {!!hint && <Text style={st.hint}>{hint}</Text>}
    </View>
  );
}

export function AmountInput({ value, onChange, currency = 'PKR', autoFocus }) {
  return (
    <View style={st.amt}>
      <Text style={st.amtCur}>{currency === 'USD' ? '$' : 'Rs.'}</Text>
      <TextInput autoFocus={autoFocus} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#C3C8D4" value={value}
        onChangeText={(t) => onChange(t.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))} style={st.amtIn} />
    </View>
  );
}

export function Chips({ items, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8, flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
      {items.map(([v, l]) => (
        <Pressable key={l} onPress={() => onChange(v)} style={[st.chip, value === v && st.chipOn]}>
          <Text style={[st.chipTxt, value === v && { color: '#fff' }]}>{l}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function Seg({ items, value, onChange }) {
  return (
    <View style={st.seg}>
      {items.map(([v, l]) => (
        <Pressable key={v} onPress={() => onChange(v)} style={[st.segI, value === v && st.segOn]}>
          <Text style={[st.segTxt, value === v && { color: C.ink }]}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Avatar({ name = '?', size = 42, style }) {
  return <View style={[st.av, { width: size, height: size, borderRadius: size / 2 }, style]}><Text style={[st.avTxt, { fontSize: size * 0.4 }]}>{name[0]}</Text></View>;
}

export function Empty({ icon = '✨', title, text }) {
  return <View style={st.empty}><Text style={{ fontSize: 34 }}>{icon}</Text><Text style={st.emptyT}>{title}</Text>{!!text && <Muted style={{ textAlign: 'center' }}>{text}</Muted>}</View>;
}

export function TxnRow({ t, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.txn, pressed && { backgroundColor: C.bg }]}>
      <View style={[st.ti, t.direction === 'in' && { backgroundColor: C.greenSoft }]}><Text style={{ fontSize: 16, color: t.direction === 'in' ? C.in : C.ink }}>{TYPE_ICON[t.type] || '•'}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={st.tTitle} numberOfLines={1}>{t.title}</Text>
        <Text style={st.tSub} numberOfLines={1}>{t.subtitle || TYPE_LABEL[t.type]}</Text>
      </View>
      <Text style={[st.tAmt, t.direction === 'in' && { color: C.in }]}>{money(t.amount, t.currency, t.direction)}</Text>
    </Pressable>
  );
}

export function TxnList({ items }) {
  const [sel, setSel] = useState(null);
  if (!items) return <ActivityIndicator style={{ margin: 20 }} color={C.navy} />;
  if (!items.length) return <Empty icon="🪙" title="No transactions yet" text="Money you send, receive and spend shows up here." />;
  let last = null;
  return (
    <View>
      {items.map((t) => {
        const d = dayLabel(t.created_at); const head = d !== last; last = d;
        return <View key={t.id}>{head && <Text style={st.day}>{d}</Text>}<TxnRow t={t} onPress={() => setSel(t)} /></View>;
      })}
      <Receipt t={sel} onClose={() => setSel(null)} />
    </View>
  );
}

export function Sheet({ visible, onClose, title, children }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(11,21,48,.45)' }} onPress={onClose} />
      <View style={st.sheet}>
        <View style={st.grab} />
        {!!title && <Text style={st.sheetT}>{title}</Text>}
        <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function Receipt({ t, onClose }) {
  if (!t) return null;
  const rows = [
    ['Type', TYPE_LABEL[t.type] || t.type], ['Status', t.status === 'completed' ? '✅ Completed' : t.status], ['Date', dateTime(t.created_at)],
    ['Reference', t.reference], ['Fee', t.fee ? money(t.fee, t.currency) : 'Free'],
    t.meta?.bankName && ['Bank', t.meta.bankName], t.meta?.account && ['Account', t.meta.account], t.meta?.note && ['Note', t.meta.note],
    t.meta?.consumerNo && ['Consumer no.', t.meta.consumerNo], t.meta?.toAmount && ['Received', money(t.meta.toAmount, t.meta.toCurrency)],
  ].filter(Boolean);
  return (
    <Sheet visible onClose={onClose}>
      <View style={{ alignItems: 'center' }}>
        <View style={[st.ti, { width: 60, height: 60, borderRadius: 20 }, t.direction === 'in' && { backgroundColor: C.greenSoft }]}><Text style={{ fontSize: 26 }}>{TYPE_ICON[t.type]}</Text></View>
        <Text style={[st.bigAmt, t.direction === 'in' && { color: C.in }]}>{money(t.amount, t.currency, t.direction)}</Text>
        <Text style={{ fontWeight: '700', fontSize: 16, color: C.ink }}>{t.title}</Text>
        <Muted>{t.subtitle}</Muted>
      </View>
      <DL rows={rows} />
      <Btn title="Close" kind="ghost" onPress={onClose} style={{ marginTop: 12 }} />
    </Sheet>
  );
}

export function DL({ rows, onCopy }) {
  return (
    <View style={{ marginTop: 14 }}>
      {rows.map(([k, v]) => (
        <Pressable key={k} onPress={onCopy ? () => onCopy(v) : undefined} style={st.dl}>
          <Text style={st.dt}>{k}</Text>
          <Text style={st.dd} selectable>{v}{onCopy ? '  ⧉' : ''}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Success({ title, amount, subtitle, onDone, children }) {
  return (
    <View style={st.success}>
      <View style={st.check}><Text style={{ color: '#fff', fontSize: 36, fontWeight: '800' }}>✓</Text></View>
      <Text style={[st.h1, { textAlign: 'center' }]}>{title}</Text>
      {!!amount && <Text style={st.bigAmt}>{amount}</Text>}
      {!!subtitle && <Muted style={{ textAlign: 'center' }}>{subtitle}</Muted>}
      <View style={{ height: 20 }} />
      {children}
      <Btn title="Done" onPress={onDone} style={{ alignSelf: 'stretch', marginTop: 10 }} />
    </View>
  );
}

export function Toggle({ title, sub, value, onChange }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={st.toggleRow}>
      <View style={{ flex: 1 }}><Text style={{ fontWeight: '700', color: C.ink }}>{title}</Text>{!!sub && <Muted style={{ fontSize: 13 }}>{sub}</Muted>}</View>
      <View style={[st.sw, value && { backgroundColor: C.in }]}><View style={[st.knob, value && { left: 23 }]} /></View>
    </Pressable>
  );
}

export const st = StyleSheet.create({
  h1: { fontSize: 26, fontWeight: '800', color: C.ink, letterSpacing: -0.5, marginBottom: 12 },
  muted: { color: C.muted, fontSize: 14, lineHeight: 20 },
  err: { color: C.bad, marginVertical: 8 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 18, marginBottom: 14, shadowColor: C.navy, shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  btn: { height: 54, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnSm: { height: 38, paddingHorizontal: 14 },
  btnTxt: { fontWeight: '800', fontSize: 16 },
  label: { fontSize: 13, fontWeight: '700', color: C.muted, marginBottom: 6 },
  input: { borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, height: 50, fontSize: 16, color: C.ink, backgroundColor: '#fff' },
  hint: { fontSize: 12, color: C.muted, marginTop: 6 },
  amt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 16 },
  amtCur: { fontSize: 22, fontWeight: '700', color: C.muted, marginRight: 6 },
  amtIn: { fontSize: 46, fontWeight: '800', color: C.ink, minWidth: 80, textAlign: 'center' },
  chip: { borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  chipTxt: { fontWeight: '700', fontSize: 13, color: C.ink },
  seg: { flexDirection: 'row', backgroundColor: '#E9EBF3', borderRadius: 999, padding: 4, marginBottom: 14 },
  segI: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: '#fff' },
  segTxt: { fontWeight: '700', color: C.muted },
  av: { backgroundColor: C.skySoft, alignItems: 'center', justifyContent: 'center' },
  avTxt: { color: C.sky, fontWeight: '800' },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  emptyT: { fontWeight: '800', fontSize: 16, color: C.ink },
  day: { fontSize: 11, color: C.muted, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginTop: 14, marginBottom: 4 },
  txn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderRadius: 12 },
  ti: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#EEF0F5', alignItems: 'center', justifyContent: 'center' },
  tTitle: { fontWeight: '700', fontSize: 15, color: C.ink },
  tSub: { color: C.muted, fontSize: 13 },
  tAmt: { fontWeight: '800', color: C.ink },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 38 },
  grab: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center', marginBottom: 12 },
  sheetT: { fontSize: 20, fontWeight: '800', color: C.ink, marginBottom: 10 },
  bigAmt: { fontSize: 32, fontWeight: '800', color: C.ink, marginVertical: 8 },
  dl: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line, gap: 12 },
  dt: { color: C.muted },
  dd: { fontWeight: '700', color: C.ink, flexShrink: 1, textAlign: 'right' },
  success: { alignItems: 'center', backgroundColor: '#fff', borderRadius: 24, padding: 28, marginTop: 20 },
  check: { width: 76, height: 76, borderRadius: 38, backgroundColor: C.in, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line, gap: 12 },
  sw: { width: 48, height: 28, borderRadius: 14, backgroundColor: '#D5D9E4', justifyContent: 'center' },
  knob: { position: 'absolute', left: 3, width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
});
