import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, dateTime, money } from '../theme';
import { AmountInput, Avatar, Btn, Card, Empty, Err, Field, Muted, Pill, Screen, Seg, Sheet, T } from '../ui';

const TONE = { paid: 'ok', declined: 'bad', cancelled: 'muted', pending: 'warn' };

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
        await post(`/requests/${r.id}/pay`, { pin }); refresh(); toast('Paid');
      } else { await post(`/requests/${r.id}/${action}`); toast(action === 'decline' ? 'Declined' : 'Cancelled'); }
      load();
    } catch (e) { toast(e.message, 'bad'); }
  };
  const items = list.filter((r) => r.box === box);

  return (
    <Screen>
      <Btn title="Request money" icon="add" kind="gold" onPress={() => setOpen(true)} style={{ marginBottom: 16 }} />
      <Seg items={[['received', 'To pay'], ['sent', 'Sent by me']]} value={box} onChange={setBox} />
      <Card style={{ paddingVertical: items.length ? 6 : 18 }}>
        {!items.length && <Empty icon="people-outline" title="No requests" text={box === 'received' ? 'When someone requests money from you, it shows up here.' : 'Ask friends to pay you back in one tap.'} />}
        {items.map((r, i) => {
          const who = box === 'sent' ? r.payer_name : r.requester_name;
          return (
            <View key={r.id} style={[s.row, i === items.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={s.top}>
                <Avatar name={who} size={44} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="bodyB" numberOfLines={1}>{who}</T>
                  <Muted numberOfLines={1}>{r.note || 'No note'} · {dateTime(r.created_at)}</Muted>
                </View>
                <T v="num">{money(r.amount)}</T>
              </View>
              {r.status === 'pending' ? (box === 'received' ? (
                <View style={s.btns}>
                  <Btn small kind="ghost" title="Decline" style={{ flex: 1 }} onPress={() => act(r, 'decline')} />
                  <Btn small title="Pay now" style={{ flex: 1 }} onPress={() => act(r, 'pay')} />
                </View>
              ) : (
                <View style={s.btns}><Pill tone="warn" icon="time" text="Waiting" /><View style={{ flex: 1 }} /><Btn small kind="ghost" title="Cancel" onPress={() => act(r, 'cancel')} /></View>
              )) : <View style={{ marginLeft: 56, marginTop: 6 }}><Pill tone={TONE[r.status]} text={r.status} /></View>}
            </View>
          );
        })}
      </Card>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Request money">
        <Field label="From (mobile number)" icon="call-outline" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} />
        <AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} />
        <Field icon="chatbox-ellipses-outline" placeholder="What's it for? e.g. Dinner split" value={f.note} onChangeText={(v) => setF({ ...f, note: v })} />
        <Err>{err}</Err>
        <Btn title="Send request" icon="paper-plane" disabled={!f.phone || !f.amount} onPress={async () => {
          setErr('');
          try { await post('/requests', f); toast('Request sent'); setF({ phone: '', amount: '', note: '' }); setOpen(false); setBox('sent'); load(); } catch (e) { setErr(e.message); }
        }} />
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  btns: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, marginLeft: 56 },
});
