import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, F, money, phoneLocal, useR } from '../theme';
import { AmountInput, Btn, Card, Err, Field, Screen, Success, T, tap } from '../ui';

const OP_COLORS = { jazz: ['#E31E24', '#FDECEC'], zong: ['#8DC63F', '#EFF8E3'], ufone: ['#F58220', '#FEF1E6'], telenor: ['#00A9E0', '#E6F6FB'], onic: ['#6D28D9', '#F1EAFE'] };

export default function Topup({ navigation }) {
  const { user, refresh } = useAuth();
  const { askPin } = useUi();
  const { width, maxW, pad, small } = useR();
  const [ops, setOps] = useState({ operators: [], amounts: [] });
  const [mobile, setMobile] = useState(user.phone.startsWith('+92') ? phoneLocal(user.phone) : '');
  const [op, setOp] = useState('');
  const [amount, setAmount] = useState('');
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/operators').then(setOps).catch(() => {}); }, []);
  const cols = small ? 3 : 5;
  const opW = (Math.min(width, maxW) - pad * 2 - 36 - (cols - 1) * 8) / cols;

  if (done) return <Screen><Success title="Top-up successful" amount={money(done.amount)} subtitle={`${done.title} · ${done.subtitle}`} onDone={() => navigation.goBack()} /></Screen>;

  return (
    <Screen>
      <Card>
        <Field label="Mobile number" icon="call-outline" keyboardType="phone-pad" value={mobile} onChangeText={setMobile} placeholder="03XX XXXXXXX" />
        <T v="smB" color={C.ink2} style={{ marginBottom: 8 }}>Network <T v="sm" color={C.muted}>· tap to choose, or we detect it</T></T>
        <View style={st.ops}>
          {ops.operators.map((o) => {
            const on = op === o.id; const [fg, bg] = OP_COLORS[o.id] || [C.ink, '#EEF0F6'];
            return (
              <Pressable key={o.id} onPress={() => { tap(); setOp(on ? '' : o.id); }} style={[st.op, { width: opW }, on && { borderColor: fg, backgroundColor: bg }]}>
                <View style={[st.opDot, { backgroundColor: fg }]}><T v="smB" color="#fff">{o.name[0]}</T></View>
                <T v="xs" color={on ? fg : C.ink2} numberOfLines={1} style={{ fontFamily: F.b }}>{o.name}</T>
              </Pressable>
            );
          })}
        </View>
        <AmountInput value={amount} onChange={setAmount} />
        <View style={st.amts}>
          {ops.amounts.map((a) => (
            <Pressable key={a} onPress={() => { tap(); setAmount(String(a)); }} style={[st.amtBtn, amount === String(a) && { backgroundColor: C.navy, borderColor: C.navy }]}>
              <T v="smB" color={amount === String(a) ? '#fff' : C.ink2}>Rs. {a}</T>
            </Pressable>
          ))}
        </View>
        <Err>{err}</Err>
        <Btn title="Top up" icon="flash" style={{ marginTop: 10 }} disabled={!amount || mobile.length < 11} onPress={async () => {
          setErr('');
          const pin = await askPin(`Top up Rs. ${Number(amount).toLocaleString()}`, mobile); if (!pin) return;
          try { const d = await post('/topups', { mobile, operatorId: op || undefined, amount, pin }); setDone(d.transaction); refresh(); } catch (e) { setErr(e.message); }
        }} />
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  ops: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  op: { alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff' },
  opDot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  amts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  amtBtn: { paddingHorizontal: 14, height: 38, borderRadius: 999, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
});
