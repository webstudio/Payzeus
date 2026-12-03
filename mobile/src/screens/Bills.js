import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, F, money, useR } from '../theme';
import { Btn, Card, DL, Err, Field, Icon, IconTile, ListItem, Muted, Pill, Screen, Success, T, tap } from '../ui';

const CAT = {
  Electricity: ['flash', '#B7791F', C.goldSoft], Gas: ['flame', '#E5484D', C.redSoft], 'Internet & Landline': ['wifi', C.sky, C.skySoft],
  Water: ['water', '#0B8AA8', '#E6F6FB'], 'Mobile Postpaid': ['call', '#7C3AED', '#F1EAFE'], Government: ['business', C.in, C.greenSoft],
};

export default function Bills({ navigation }) {
  const { refresh } = useAuth();
  const { askPin } = useUi();
  const { width, maxW, pad, small } = useR();
  const [billers, setBillers] = useState([]);
  const [cat, setCat] = useState(null);
  const [biller, setBiller] = useState(null);
  const [no, setNo] = useState('');
  const [bill, setBill] = useState(null);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/billers').then((d) => setBillers(d.billers)).catch(() => {}); }, []);
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const cols = small ? 2 : 3;
  const tileW = (Math.min(width, maxW) - pad * 2 - (cols - 1) * 12) / cols;

  if (done) return <Screen><Success title="Bill paid" amount={money(done.amount)} subtitle={`${done.title}\nRef ${done.reference}`} onDone={() => navigation.goBack()} /></Screen>;

  if (bill) {
    const [ic, fg, bg] = CAT[bill.category] || ['receipt', C.ink, '#EEF0F6'];
    return (
      <Screen>
        <Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <IconTile name={ic} color={fg} bg={bg} size={52} />
            <View style={{ flex: 1 }}><T v="h3">{bill.billerName}</T><Muted>{bill.customerName}</Muted></View>
            <Pill tone={bill.status === 'paid' ? 'ok' : 'warn'} text={bill.status} />
          </View>
          <View style={st.amtBox}>
            <Muted>Amount due</Muted>
            <T v="display" numberOfLines={1} adjustsFontSizeToFit>{money(bill.amount)}</T>
            <Muted>Due {bill.dueDate}</Muted>
          </View>
          <DL rows={[['Consumer no.', bill.consumerNo], ['Billing month', bill.billingMonth], ['After due date', money(bill.lateAmount)]]} />
          <Err>{err}</Err>
          <View style={{ height: 14 }} />
          {bill.status === 'paid' ? <Btn kind="ghost" title="Back" onPress={() => setBill(null)} /> : <Btn title={`Pay ${money(bill.amount)}`} icon="lock-closed" loading={busy} onPress={async () => {
            const pin = await askPin(`Pay ${money(bill.amount)}`, `${bill.billerName} bill`); if (!pin) return;
            run(async () => { const d = await post('/bills/pay', { billerId: biller.id, consumerNo: no, pin }); setDone(d.transaction); refresh(); });
          }} />}
        </Card>
      </Screen>
    );
  }

  if (biller) {
    const [ic, fg, bg] = CAT[biller.category] || ['receipt', C.ink, '#EEF0F6'];
    return (
      <Screen>
        <Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 18 }}>
            <IconTile name={ic} color={fg} bg={bg} size={48} />
            <View><T v="h3">{biller.name}</T><Muted>{biller.category}</Muted></View>
          </View>
          <Field label="Consumer / reference number" icon="barcode-outline" hint="Printed at the top of your paper bill" keyboardType="number-pad" value={no} onChangeText={setNo} autoFocus />
          <Err>{err}</Err>
          <Btn title="Fetch bill" iconRight="arrow-forward" loading={busy} disabled={no.length < 6} onPress={() => run(async () => setBill((await post('/bills/fetch', { billerId: biller.id, consumerNo: no })).bill))} />
          <Pressable onPress={() => { setBiller(null); setErr(''); }} style={{ padding: 12 }}><T v="bodyB" color={C.muted} center>Choose another company</T></Pressable>
        </Card>
      </Screen>
    );
  }

  if (cat) {
    const [ic, fg, bg] = CAT[cat] || ['receipt', C.ink, '#EEF0F6'];
    const list = billers.filter((b) => b.category === cat);
    return (
      <Screen>
        <Pressable onPress={() => setCat(null)} style={st.back}><Icon name="chevron-back" size={18} color={C.sky} /><T v="smB" color={C.sky}>All categories</T></Pressable>
        <T v="h1" style={{ marginBottom: 12 }}>{cat}</T>
        <Card style={{ paddingVertical: 4 }}>
          {list.map((b, i) => <ListItem key={b.id} icon={ic} iconColor={fg} iconBg={bg} title={b.name} last={i === list.length - 1} onPress={() => setBiller(b)} />)}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Muted style={{ marginBottom: 14 }}>Choose a category. Bills are paid instantly and free of charge.</Muted>
      <View style={st.tiles}>
        {[...new Set(billers.map((b) => b.category))].map((c) => {
          const [ic, fg, bg] = CAT[c] || ['receipt', C.ink, '#EEF0F6'];
          return (
            <Pressable key={c} onPress={() => { tap(); setCat(c); }} style={({ pressed }) => [st.tile, { width: tileW }, pressed && { opacity: 0.7 }]}>
              <IconTile name={ic} color={fg} bg={bg} size={50} />
              <T v="smB" center numberOfLines={2} style={{ fontFamily: F.b }}>{c}</T>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  amtBox: { alignItems: 'center', backgroundColor: C.bg, borderRadius: 18, paddingVertical: 18, marginTop: 18, gap: 2 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: 6 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { backgroundColor: '#fff', borderRadius: 22, paddingVertical: 20, paddingHorizontal: 8, alignItems: 'center', gap: 10, shadowColor: '#0B1530', shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
});
