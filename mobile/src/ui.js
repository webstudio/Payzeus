import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { C, F, TYPE_ICON, TYPE_LABEL, avatarColors, dateTime, dayLabel, initials, money, useR } from './theme';

export const Icon = Ionicons;
export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };

/* ---------- Typography ---------- */
const V = {
  display: [F.xb, 32, 38], h1: [F.xb, 26, 32], h2: [F.b, 20, 26], h3: [F.b, 17, 22], body: [F.m, 15, 21],
  bodyB: [F.b, 15, 21], sm: [F.m, 13, 18], smB: [F.b, 13, 18], xs: [F.sb, 11, 14], num: [F.xb, 15, 20],
};
export function T({ v = 'body', color, center, style, children, ...p }) {
  const { s } = useR();
  const [fam, size, lh] = V[v];
  return <Text style={[{ fontFamily: fam, fontSize: s(size), lineHeight: s(lh), color: color || C.ink }, center && { textAlign: 'center' }, style]} {...p}>{children}</Text>;
}
export const Muted = ({ style, ...p }) => <T v="sm" color={C.muted} style={style} {...p} />;
export const Err = ({ children }) => (children ? (
  <View style={st.err}><Icon name="alert-circle" size={16} color={C.bad} /><T v="sm" color={C.bad} style={{ flex: 1 }}>{children}</T></View>
) : null);

/* ---------- Layout ---------- */
/** Scrollable page; content is centred and capped at 560px on tablets. */
export function Screen({ children, scroll = true, refreshing, onRefresh, edges = ['bottom'], bg = C.bg, contentStyle }) {
  const { pad, maxW } = useR();
  const inner = <View style={[{ width: '100%', maxWidth: maxW, alignSelf: 'center', padding: pad, paddingBottom: pad + 24 }, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={edges}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.navy} /> : undefined}>
            {inner}
          </ScrollView>
        ) : <View style={{ flex: 1 }}>{inner}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, style, pad = true }) { return <View style={[st.card, !pad && { padding: 0 }, style]}>{children}</View>; }

export function SectionHead({ title, action, onAction, style }) {
  return (
    <View style={[st.sectionHead, style]}>
      <T v="h3">{title}</T>
      {!!action && <Pressable hitSlop={10} onPress={onAction}><T v="smB" color={C.sky}>{action}</T></Pressable>}
    </View>
  );
}

/* ---------- Buttons ---------- */
const BTN = {
  primary: [C.navy, '#fff'], gold: [C.gold, C.navy], ghost: ['#fff', C.ink], soft: [C.skySoft, C.sky],
  outline: ['transparent', '#fff'], danger: [C.redSoft, C.bad], white: ['#fff', C.navy],
};
export function Btn({ title, onPress, kind = 'primary', disabled, loading, style, small, icon, iconRight }) {
  const [bg, fg] = BTN[kind];
  const { s } = useR();
  return (
    <Pressable onPress={(e) => { tap(); onPress?.(e); }} disabled={disabled || loading} accessibilityRole="button"
      style={({ pressed }) => [st.btn, { height: small ? s(40) : s(54), backgroundColor: bg },
        kind === 'ghost' && { borderWidth: 1.5, borderColor: C.line }, kind === 'outline' && { borderWidth: 1.5, borderColor: 'rgba(255,255,255,.35)' },
        (disabled || loading) && { opacity: 0.4 }, pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <View style={st.btnRow}>
          {!!icon && <Icon name={icon} size={small ? 16 : 19} color={fg} />}
          <T v={small ? 'smB' : 'bodyB'} color={fg} numberOfLines={1}>{title}</T>
          {!!iconRight && <Icon name={iconRight} size={18} color={fg} />}
        </View>
      )}
    </Pressable>
  );
}

/** Round icon button with a caption underneath (quick actions). */
export function ActionBtn({ icon, label, onPress, dark, size = 56, badge }) {
  const { s } = useR();
  const d = s(size);
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} style={({ pressed }) => [{ alignItems: 'center', gap: 7, flex: 1 }, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[{ width: d, height: d, borderRadius: d / 2.6, alignItems: 'center', justifyContent: 'center' },
        dark ? { backgroundColor: 'rgba(255,255,255,.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,.14)' } : { backgroundColor: C.goldSoft }]}>
        <Icon name={icon} size={s(23)} color={dark ? '#fff' : C.navy} />
        {!!badge && <View style={st.badge}><T v="xs" color="#fff">{badge}</T></View>}
      </View>
      <T v="xs" color={dark ? '#DCE3F7' : C.ink2} center numberOfLines={1} style={{ fontFamily: F.b }}>{label}</T>
    </Pressable>
  );
}

/* ---------- Inputs ---------- */
export function Field({ label, hint, icon, error, style, inputStyle, right, ...props }) {
  const [focus, setFocus] = useState(false);
  const { s } = useR();
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {!!label && <T v="smB" color={C.ink2} style={{ marginBottom: 7 }}>{label}</T>}
      <View style={[st.inputWrap, { minHeight: props.multiline ? 96 : s(54) }, focus && { borderColor: C.sky, backgroundColor: '#fff' }, !!error && { borderColor: C.bad }]}>
        {!!icon && <Icon name={icon} size={19} color={focus ? C.sky : C.faint} style={{ marginRight: 10 }} />}
        <TextInput placeholderTextColor={C.faint} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={[st.input, { fontSize: s(16) }, props.multiline && { height: 90, textAlignVertical: 'top', paddingTop: 14 }, inputStyle]} {...props} />
        {right}
      </View>
      {!!hint && !error && <T v="xs" color={C.muted} style={{ marginTop: 6, fontFamily: F.m }}>{hint}</T>}
      {!!error && <T v="xs" color={C.bad} style={{ marginTop: 6 }}>{error}</T>}
    </View>
  );
}

/** 4 (or 6) boxes over a hidden input — passcodes and OTPs. */
export function CodeBoxes({ value, onChange, length = 4, secure = true, autoFocus }) {
  const ref = useRef(null);
  const { s, contentW } = useR();
  const box = Math.min(s(length === 6 ? 50 : 62), (contentW - 60 - (length - 1) * 10) / length);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ marginBottom: 16 }}>
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
        {Array.from({ length }, (_, i) => {
          const ch = value[i]; const active = i === value.length;
          return (
            <View key={i} style={[st.codeBox, { width: box, height: box * 1.12 }, active && { borderColor: C.sky, backgroundColor: '#fff' }, ch && { borderColor: C.navy, backgroundColor: '#fff' }]}>
              {ch ? (secure ? <View style={st.codeDot} /> : <T v="h1">{ch}</T>) : null}
            </View>
          );
        })}
      </View>
      <TextInput ref={ref} value={value} autoFocus={autoFocus} keyboardType="number-pad" maxLength={length} caretHidden accessibilityLabel={secure ? 'Passcode' : 'Code'}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))} style={st.hiddenInput} textContentType="oneTimeCode" />
    </Pressable>
  );
}

export function AmountInput({ value, onChange, currency = 'PKR', autoFocus, caption }) {
  const { s } = useR();
  const len = (value || '0').length;
  const size = s(len > 9 ? 34 : len > 6 ? 42 : 50);
  return (
    <View style={{ alignItems: 'center', marginVertical: 14 }}>
      <View style={st.amt}>
        <T v="h2" color={C.faint} style={{ fontSize: size * 0.48, lineHeight: size * 0.6, marginRight: 6, marginTop: size * 0.12 }}>{currency === 'USD' ? '$' : 'Rs.'}</T>
        <TextInput autoFocus={autoFocus} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#C7CCD8" value={value} accessibilityLabel="Amount"
          onChangeText={(t) => onChange(t.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 12))}
          style={{ fontFamily: F.xb, fontSize: size, color: C.ink, width: Math.max(1, len) * size * 0.64 + 12, maxWidth: '85%', padding: 0, textAlign: 'center', outlineStyle: 'none' }} />
      </View>
      {!!caption && <Muted style={{ marginTop: 4 }}>{caption}</Muted>}
    </View>
  );
}

export function Chips({ items, value, onChange, wrap, style }) {
  const row = items.map(([v, l, icon]) => {
    const on = value === v;
    return (
      <Pressable key={String(v) + l} onPress={() => { tap(); onChange(v); }} style={[st.chip, on && st.chipOn]}>
        {!!icon && <Icon name={icon} size={14} color={on ? '#fff' : C.ink2} />}
        <T v="smB" color={on ? '#fff' : C.ink2}>{l}</T>
      </Pressable>
    );
  });
  if (wrap) return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 }, style]}>{row}</View>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ marginVertical: 8, flexGrow: 0 }, style]} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>{row}</ScrollView>;
}

export function Seg({ items, value, onChange, dark }) {
  return (
    <View style={[st.seg, dark && { backgroundColor: 'rgba(255,255,255,.1)' }]}>
      {items.map(([v, l]) => {
        const on = value === v;
        return (
          <Pressable key={v} onPress={() => { tap(); onChange(v); }} style={[st.segI, on && (dark ? { backgroundColor: '#fff' } : st.segOn)]}>
            <T v="smB" color={on ? C.ink : dark ? '#C3CCE6' : C.muted} numberOfLines={1}>{l}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Avatar({ name = '?', size = 44, style, dark }) {
  const [bg, fg] = dark ? [C.navy, C.gold] : avatarColors(name);
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Text style={{ fontFamily: F.xb, fontSize: size * 0.36, color: fg }}>{initials(name)}</Text>
    </View>
  );
}

export function IconTile({ name, color = C.ink, bg = '#EEF0F6', size = 44 }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={size * 0.48} color={color} /></View>;
}

export function ListItem({ icon, iconColor, iconBg, title, sub, right, onPress, last, avatar }) {
  return (
    <Pressable onPress={onPress ? () => { tap(); onPress(); } : undefined} style={({ pressed }) => [st.li, !last && st.liLine, pressed && onPress && { opacity: 0.6 }]}>
      {avatar ? <Avatar name={avatar} size={42} /> : !!icon && <IconTile name={icon} color={iconColor || C.navy} bg={iconBg || C.goldSoft} size={42} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="bodyB" numberOfLines={1}>{title}</T>
        {!!sub && <Muted numberOfLines={2}>{sub}</Muted>}
      </View>
      {right !== undefined ? right : onPress ? <Icon name="chevron-forward" size={18} color={C.faint} /> : null}
    </Pressable>
  );
}

export function Pill({ text, tone = 'muted', icon }) {
  const m = { ok: [C.greenSoft, C.in], warn: [C.goldSoft, '#A66B00'], bad: [C.redSoft, C.bad], muted: ['#EEF0F6', C.muted], info: [C.skySoft, C.sky] }[tone];
  return (
    <View style={[st.pill, { backgroundColor: m[0] }]}>
      {!!icon && <Icon name={icon} size={12} color={m[1]} />}
      <T v="xs" color={m[1]} style={{ textTransform: 'capitalize' }}>{text}</T>
    </View>
  );
}

export function Empty({ icon = 'sparkles-outline', title, text, children }) {
  return (
    <View style={st.empty}>
      <View style={st.emptyI}><Icon name={icon} size={30} color={C.navy} /></View>
      <T v="h3" center>{title}</T>
      {!!text && <Muted style={{ textAlign: 'center', maxWidth: 280 }}>{text}</Muted>}
      {children}
    </View>
  );
}

/* ---------- Transactions ---------- */
export function TxnRow({ t, onPress }) {
  const [ic, fg, bg] = TYPE_ICON[t.type] || ['ellipse', C.ink, '#EEF0F6'];
  const isIn = t.direction === 'in';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.txn, pressed && { opacity: 0.6 }]}>
      <IconTile name={ic} color={fg} bg={bg} size={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="bodyB" numberOfLines={1}>{t.title}</T>
        <Muted numberOfLines={1}>{t.subtitle || TYPE_LABEL[t.type]}</Muted>
      </View>
      <T v="num" color={isIn ? C.in : C.ink} numberOfLines={1} style={{ flexShrink: 0, maxWidth: '45%' }} adjustsFontSizeToFit>{money(t.amount, t.currency, t.direction)}</T>
    </Pressable>
  );
}

export function TxnList({ items, flat }) {
  const [sel, setSel] = useState(null);
  if (!items) return <ActivityIndicator style={{ margin: 24 }} color={C.navy} />;
  if (!items.length) return <Empty icon="receipt-outline" title="No transactions yet" text="Money you send, receive and spend shows up here." />;
  let last = null;
  return (
    <View>
      {items.map((t) => {
        const d = dayLabel(t.created_at); const head = !flat && d !== last; last = d;
        return <View key={t.id}>{head && <T v="xs" color={C.faint} style={st.day}>{d.toUpperCase()}</T>}<TxnRow t={t} onPress={() => setSel(t)} /></View>;
      })}
      <Receipt t={sel} onClose={() => setSel(null)} />
    </View>
  );
}

/* ---------- Sheets & dialogs ---------- */
export function Sheet({ visible, onClose, title, children, footer }) {
  const insets = useSafeAreaInsets();
  const { maxW, height } = useR();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={st.backdrop} onPress={onClose} />
        <View style={[st.sheet, { paddingBottom: 18 + insets.bottom, maxWidth: maxW + 40, maxHeight: height * 0.9 }]}>
          <View style={st.grab} />
          {!!title && (
            <View style={st.sheetHead}>
              <T v="h2" style={{ flex: 1 }}>{title}</T>
              <Pressable onPress={onClose} hitSlop={10} style={st.close} accessibilityLabel="Close"><Icon name="close" size={20} color={C.ink} /></Pressable>
            </View>
          )}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Receipt({ t, onClose }) {
  if (!t) return null;
  const [ic, fg, bg] = TYPE_ICON[t.type] || ['ellipse', C.ink, '#EEF0F6'];
  const rows = [
    ['Type', TYPE_LABEL[t.type] || t.type], ['Date', dateTime(t.created_at)], ['Reference', t.reference], ['Fee', t.fee ? money(t.fee, t.currency) : 'Free'],
    t.meta?.bankName && ['Bank', t.meta.bankName], t.meta?.account && ['Account', t.meta.account], t.meta?.note && ['Note', t.meta.note],
    t.meta?.consumerNo && ['Consumer no.', t.meta.consumerNo], t.meta?.toAmount && ['Received', money(t.meta.toAmount, t.meta.toCurrency)],
  ].filter(Boolean);
  return (
    <Sheet visible onClose={onClose}>
      <View style={{ alignItems: 'center', paddingTop: 4 }}>
        <IconTile name={ic} color={fg} bg={bg} size={64} />
        <T v="display" color={t.direction === 'in' ? C.in : C.ink} style={{ marginTop: 14 }} numberOfLines={1} adjustsFontSizeToFit>{money(t.amount, t.currency, t.direction)}</T>
        <T v="h3" center style={{ marginTop: 4 }}>{t.title}</T>
        {!!t.subtitle && <Muted style={{ textAlign: 'center' }}>{t.subtitle}</Muted>}
        <View style={{ marginTop: 10 }}><Pill tone="ok" icon="checkmark-circle" text={t.status} /></View>
      </View>
      <DL rows={rows} />
      <Btn title="Close" kind="ghost" onPress={onClose} style={{ marginTop: 16 }} />
    </Sheet>
  );
}

export function DL({ rows, onCopy }) {
  return (
    <View style={st.dl}>
      {rows.map(([k, v], i) => (
        <Pressable key={k} onPress={onCopy ? () => { tap(); onCopy(v); } : undefined} style={[st.dlRow, i === rows.length - 1 && { borderBottomWidth: 0 }]}>
          <Muted>{k}</Muted>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <T v="smB" style={{ textAlign: 'right', flexShrink: 1 }} selectable>{v}</T>
            {onCopy && <Icon name="copy-outline" size={15} color={C.sky} />}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function Success({ title, amount, subtitle, onDone, children }) {
  const sc = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); Animated.spring(sc, { toValue: 1, friction: 5, useNativeDriver: Platform.OS !== 'web' }).start(); }, []);
  return (
    <View style={st.success}>
      <Animated.View style={[st.check, { transform: [{ scale: sc }] }]}><Icon name="checkmark" size={44} color="#fff" /></Animated.View>
      <T v="h1" center>{title}</T>
      {!!amount && <T v="display" center style={{ marginTop: 6 }} numberOfLines={1} adjustsFontSizeToFit>{amount}</T>}
      {!!subtitle && <Muted style={{ textAlign: 'center', marginTop: 6 }}>{subtitle}</Muted>}
      <View style={{ height: 22 }} />
      {children}
      <Btn title="Done" onPress={onDone} style={{ alignSelf: 'stretch', marginTop: 8 }} />
    </View>
  );
}

export function Toggle({ title, sub, value, onChange, icon, last }) {
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.timing(x, { toValue: value ? 1 : 0, duration: 160, useNativeDriver: false }).start(); }, [value]);
  return (
    <Pressable onPress={() => { tap(); onChange(!value); }} style={[st.li, !last && st.liLine]} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      {!!icon && <IconTile name={icon} color={C.navy} bg={C.goldSoft} size={42} />}
      <View style={{ flex: 1, minWidth: 0 }}><T v="bodyB">{title}</T>{!!sub && <Muted>{sub}</Muted>}</View>
      <Animated.View style={[st.sw, { backgroundColor: x.interpolate({ inputRange: [0, 1], outputRange: ['#D5D9E4', C.in] }) }]}>
        <Animated.View style={[st.knob, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }]} />
      </Animated.View>
    </Pressable>
  );
}

export const DemoBox = ({ title, children }) => (
  <View style={st.demo}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
      <Icon name="flask" size={14} color="#8A5A00" /><T v="xs" color="#8A5A00">{title}</T>
    </View>
    {children}
  </View>
);

export const st = StyleSheet.create({
  err: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: C.redSoft, padding: 12, borderRadius: 12, marginVertical: 8 },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 18, marginBottom: 14, shadowColor: '#0B1530', shadowOpacity: 0.05, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  btn: { borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14, backgroundColor: '#F8F9FC' },
  input: { flex: 1, fontFamily: F.sb, color: C.ink, paddingVertical: 12, minWidth: 0, outlineStyle: 'none' },
  codeBox: { borderWidth: 1.5, borderColor: C.line, borderRadius: 16, backgroundColor: '#F8F9FC', alignItems: 'center', justifyContent: 'center' },
  codeDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.navy },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  amt: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', maxWidth: '100%' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: 14, height: 38, borderRadius: 999 },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  seg: { flexDirection: 'row', backgroundColor: '#E8EBF3', borderRadius: 999, padding: 4, marginBottom: 14 },
  segI: { flex: 1, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  li: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13 },
  liLine: { borderBottomWidth: 1, borderBottomColor: C.line },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  empty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 10, gap: 8 },
  emptyI: { width: 68, height: 68, borderRadius: 24, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  day: { letterSpacing: 1, marginTop: 16, marginBottom: 2 },
  txn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,21,48,.5)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 10, width: '100%', alignSelf: 'center' },
  grab: { width: 42, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center', marginBottom: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  dl: { marginTop: 18, backgroundColor: C.bg, borderRadius: 18, paddingHorizontal: 16 },
  dlRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.line, gap: 14 },
  success: { alignItems: 'center', backgroundColor: '#fff', borderRadius: 28, padding: 26, marginTop: 10 },
  check: { width: 88, height: 88, borderRadius: 44, backgroundColor: C.in, alignItems: 'center', justifyContent: 'center', marginBottom: 18, shadowColor: C.in, shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  sw: { width: 48, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  demo: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#F0C96A', backgroundColor: '#FFFBEF', borderRadius: 18, padding: 14, marginTop: 14 },
});
