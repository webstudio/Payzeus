import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, money } from '../theme';
import { Avatar, Btn, Card, DL, Err, Field, Muted, Screen, Success } from '../ui';

const ICON = { Electricity: '⚡', Gas: '🔥', 'Internet & Landline': '🌐', Water: '💧', 'Mobile Postpaid': '📞', Government: '🏛' };

export default function Bills({ navigation }) {
  const { refresh } = useAuth();
  const { askPin } = useUi();
  const [billers, setBillers] = useState([]);
  const [cat, setCat] = useState(null);
  const [biller, setBiller] = useState(null);
  const [no, setNo] = useState('');
  const [bill, setBill] = useState(null);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/billers').then((d) => setBillers(d.billers)); }, []);
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  if (done) return <Screen><Success title="Bill paid" amount={money(done.amount)} subtitle={`${done.title}\nRef ${done.reference}`} onDone={() => navigation.goBack()} /></Screen>;

  if (bill) return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Avatar name={ICON[bill.category]} size={50} /><View><Text style={s.t}>{bill.billerName}</Text><Muted>{bill.customerName}</Muted></View></View>
        <DL rows={[['Consumer no.', bill.consumerNo], ['Month', bill.billingMonth], ['Due date', bill.dueDate], ['After due date', money(bill.lateAmount)], ['Status', bill.status === 'paid' ? '✅ Paid' : 'Unpaid']]} />
        <Text style={s.amt}>{money(bill.amount)}</Text>
        <Err>{err}</Err>
        {bill.status === 'paid' ? <Btn kind="ghost" title="Back" onPress={() => setBill(null)} /> : <Btn title={`Pay ${money(bill.amount)}`} loading={busy} onPress={async () => {
          const pin = await askPin(`Pay ${money(bill.amount)}`, `${bill.billerName} bill`); if (!pin) return;
          run(async () => { const d = await post('/bills/pay', { billerId: biller.id, consumerNo: no, pin }); setDone(d.transaction); refresh(); });
        }} />}
      </Card>
    </Screen>
  );

  if (biller) return (
    <Screen>
      <Card>
        <Text style={s.t}>{biller.name}</Text>
        <Field label="Consumer / reference number" hint="Printed at the top of your bill" keyboardType="number-pad" value={no} onChangeText={setNo} autoFocus />
        <Err>{err}</Err>
        <Btn title="Fetch bill" loading={busy} disabled={no.length < 6} onPress={() => run(async () => setBill((await post('/bills/fetch', { billerId: biller.id, consumerNo: no })).bill))} />
        <Pressable onPress={() => { setBiller(null); setErr(''); }}><Text style={s.link}>← {cat}</Text></Pressable>
      </Card>
    </Screen>
  );

  if (cat) return (
    <Screen>
      <Card>
        <Text style={s.t}>{cat}</Text>
        {billers.filter((b) => b.category === cat).map((b) => (
          <Pressable key={b.id} style={s.item} onPress={() => setBiller(b)}><Avatar name={b.name} size={38} /><Text style={{ flex: 1, fontWeight: '700', color: C.ink }}>{b.name}</Text><Text style={{ color: C.muted, fontSize: 20 }}>›</Text></Pressable>
        ))}
        <Pressable onPress={() => setCat(null)}><Text style={s.link}>← All categories</Text></Pressable>
      </Card>
    </Screen>
  );

  return (
    <Screen>
      <View style={s.tiles}>
        {[...new Set(billers.map((b) => b.category))].map((c) => (
          <Pressable key={c} style={s.tile} onPress={() => setCat(c)}><Text style={{ fontSize: 28 }}>{ICON[c] || '🧾'}</Text><Text style={s.tileT}>{c}</Text></Pressable>
        ))}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  t: { fontSize: 18, fontWeight: '800', color: C.ink, marginBottom: 12 },
  amt: { fontSize: 34, fontWeight: '800', textAlign: 'center', marginVertical: 16, color: C.ink },
  link: { color: C.sky, fontWeight: '700', marginTop: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47.5%', backgroundColor: '#fff', borderRadius: 20, paddingVertical: 24, alignItems: 'center', gap: 8 },
  tileT: { fontWeight: '700', color: C.ink, textAlign: 'center' },
});
