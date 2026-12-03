import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, dateTime, money } from '../theme';
import { AmountInput, Avatar, Btn, Card, Empty, Err, Field, Muted, Screen, Seg, Sheet } from '../ui';

export default function Requests() {
  const { refresh } = useAuth();
  const { askPin, toast } = useUi();
  const [list, setList] = useState([]);
  const [box, setBox] = useState('received');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ phone: '', amount: '', note: '' });
  const [err, setErr] = useState('');
  const load = useCallback(() => { api('/requests').then((d) => setList(d.requests)).catch(() => {}); }, []);
  useFocusEffect(load);

  const act = async (r, action) => {
    try {
      if (action === 'pay') {
        const pin = await askPin(`Pay ${money(r.amount)}`, `to ${r.requester_name}`); if (!pin) return;
        await post(`/requests/${r.id}/pay`, { pin }); refresh(); toast('Paid ✓');
      } else { await post(`/requests/${r.id}/${action}`); toast(action === 'decline' ? 'Declined' : 'Cancelled'); }
      load();
    } catch (e) { toast(e.message, 'bad'); }
  };
  const items = list.filter((r) => r.box === box);

  return (
    <Screen>
      <Btn title="＋  Request money" kind="gold" onPress={() => setOpen(true)} style={{ marginBottom: 16 }} />
      <Seg items={[['received', 'To pay'], ['sent', 'Sent by me']]} value={box} onChange={setBox} />
      <Card>
        {!items.length && <Empty icon="🤝" title="No requests" text="Payment requests appear here." />}
        {items.map((r) => {
          const who = box === 'sent' ? r.payer_name : r.requester_name;
          return (
            <View key={r.id} style={s.row}>
              <Avatar name={who} />
              <View style={{ flex: 1 }}><Text style={s.name}>{who}</Text><Muted style={{ fontSize: 12 }}>{r.note || 'No note'} · {dateTime(r.created_at)}</Muted></View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={s.amt}>{money(r.amount)}</Text>
                {r.status === 'pending' ? (box === 'received'
                  ? <View style={{ flexDirection: 'row', gap: 6 }}><Btn small kind="ghost" title="Decline" onPress={() => act(r, 'decline')} /><Btn small title="Pay" onPress={() => act(r, 'pay')} /></View>
                  : <Btn small kind="ghost" title="Cancel" onPress={() => act(r, 'cancel')} />)
                  : <Text style={[s.status, r.status === 'paid' && { color: C.in }]}>{r.status}</Text>}
              </View>
            </View>
          );
        })}
      </Card>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Request money">
        <Field label="From (mobile number)" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} />
        <AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} />
        <Field placeholder="Note, e.g. Dinner split" value={f.note} onChangeText={(v) => setF({ ...f, note: v })} />
        <Err>{err}</Err>
        <Btn title="Send request" disabled={!f.phone || !f.amount} onPress={async () => {
          setErr('');
          try { await post('/requests', f); toast('Request sent'); setF({ phone: '', amount: '', note: '' }); setOpen(false); setBox('sent'); load(); } catch (e) { setErr(e.message); }
        }} />
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  name: { fontWeight: '700', color: C.ink },
  amt: { fontWeight: '800', color: C.ink },
  status: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'capitalize' },
});
