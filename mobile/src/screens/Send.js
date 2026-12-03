import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, money, phoneLocal } from '../theme';
import { AmountInput, Avatar, Btn, Card, Err, Field, Muted, Screen, Seg, Sheet, Success, Toggle } from '../ui';

export default function Send({ navigation, route }) {
  const { accounts, refresh } = useAuth();
  const { askPin } = useUi();
  const preset = route.params || {};
  const [tab, setTab] = useState(preset.tab || 'wallet');
  const [banks, setBanks] = useState([]);
  const [benes, setBenes] = useState([]);
  const [phone, setPhone] = useState(preset.phone ? phoneLocal(preset.phone) : '');
  const [bank, setBank] = useState(null);
  const [account, setAccount] = useState('');
  const [pickBank, setPickBank] = useState(false);
  const [rcpt, setRcpt] = useState(null);
  const [amount, setAmount] = useState(preset.amount || '');
  const [note, setNote] = useState('');
  const [save, setSave] = useState(true);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const bal = accounts.find((a) => a.currency === 'PKR')?.balance || 0;
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  useEffect(() => {
    api('/banks').then((d) => setBanks(d.banks));
    api('/beneficiaries').then((d) => setBenes(d.beneficiaries.filter((b) => b.kind === 'bank')));
    if (preset.phone) lookup(preset.phone);
  }, []);

  const lookup = (p = phone) => run(async () => { const d = await post('/transfers/lookup', { phone: p }); setRcpt({ kind: 'wallet', name: d.name, phone: d.phone, label: phoneLocal(d.phone) }); });
  const titleFetch = (b = bank, a = account) => run(async () => {
    const d = await post('/transfers/bank/title-fetch', { bankCode: b?.code, account: a });
    setRcpt({ kind: 'bank', name: d.title, bankCode: b.code, account: d.account, label: `${d.bank} • ${d.account}` });
  });

  const send = async () => {
    const minor = Math.round(parseFloat(amount) * 100);
    if (!minor || minor < 100) return setErr('Minimum amount is Rs. 1');
    if (minor > bal) return setErr('Insufficient balance');
    const pin = await askPin(`Send ${money(minor)}`, `to ${rcpt.name}`); if (!pin) return;
    run(async () => {
      const d = rcpt.kind === 'wallet'
        ? await post('/transfers/p2p', { phone: rcpt.phone, amount, note, pin })
        : await post('/transfers/bank', { bankCode: rcpt.bankCode, account: rcpt.account, title: rcpt.name, amount, note, pin, save });
      setDone(d.transaction); refresh();
    });
  };

  if (done) return <Screen><Success title="Money sent!" amount={money(done.amount)} subtitle={`to ${done.title}\nRef ${done.reference} · Free`} onDone={() => navigation.goBack()} /></Screen>;

  if (rcpt) return (
    <Screen>
      <Card>
        <View style={s.rcpt}><Avatar name={rcpt.name} size={50} /><View style={{ flex: 1 }}><Text style={s.name}>{rcpt.name}</Text><Muted>{rcpt.label}</Muted></View>
          <Pressable onPress={() => setRcpt(null)}><Text style={s.link}>Change</Text></Pressable></View>
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <Muted style={{ textAlign: 'center', marginBottom: 14 }}>Available {money(bal)} · Fee: Free</Muted>
        <Field placeholder="Add a note (optional)" value={note} onChangeText={setNote} maxLength={140} />
        {rcpt.kind === 'bank' && <Toggle title="Save this account" value={save} onChange={setSave} />}
        <Err>{err}</Err>
        <Btn title={`Send${amount ? ` Rs. ${Number(amount).toLocaleString()}` : ''}`} style={{ marginTop: 10 }} loading={busy} disabled={!amount} onPress={send} />
      </Card>
    </Screen>
  );

  return (
    <Screen>
      <Seg items={[['wallet', 'PayZeus user'], ['bank', 'Bank / wallet']]} value={tab} onChange={(v) => { setTab(v); setErr(''); }} />
      {tab === 'wallet' ? (
        <Card>
          <Field label="Mobile number" hint="Instant and always free between PayZeus accounts" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoFocus />
          <Err>{err}</Err>
          <Btn title="Continue" loading={busy} disabled={phone.length < 10} onPress={() => lookup()} />
          <Btn title="⌗  Scan QR code" kind="ghost" style={{ marginTop: 10 }} onPress={() => navigation.replace('Scan')} />
        </Card>
      ) : (
        <Card>
          <Text style={s.label}>Bank / wallet</Text>
          <Pressable style={s.select} onPress={() => setPickBank(true)}><Text style={{ color: bank ? C.ink : '#A0A7B8', fontSize: 16 }}>{bank?.name || 'Select bank…'}</Text><Text>▾</Text></Pressable>
          <Field label="IBAN or account number" placeholder="PK36 HABB 0000 1234 5678 9012" autoCapitalize="characters" value={account} onChangeText={setAccount} />
          <Err>{err}</Err>
          <Btn title="Continue" loading={busy} disabled={!bank || account.length < 8} onPress={() => titleFetch()} />
          {benes.length > 0 && <Text style={[s.label, { marginTop: 20 }]}>Saved accounts</Text>}
          {benes.map((b) => (
            <Pressable key={b.id} style={s.bene} onPress={() => { const bk = banks.find((x) => x.code === b.bank_code); setBank(bk); setAccount(b.iban); titleFetch(bk, b.iban); }}>
              <Avatar name={b.name} /><View><Text style={{ fontWeight: '700', color: C.ink }}>{b.nickname || b.name}</Text><Muted>{b.bank_code} • {b.iban.slice(-4)}</Muted></View>
            </Pressable>
          ))}
        </Card>
      )}
      <Sheet visible={pickBank} onClose={() => setPickBank(false)} title="Select bank">
        {banks.map((b) => (
          <Pressable key={b.code} style={s.bankI} onPress={() => { setBank(b); setPickBank(false); }}>
            <Avatar name={b.name} size={36} /><Text style={{ fontWeight: '600', color: C.ink, flex: 1 }}>{b.name}</Text>{bank?.code === b.code && <Text>✓</Text>}
          </Pressable>
        ))}
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  rcpt: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  name: { fontWeight: '800', fontSize: 17, color: C.ink },
  link: { color: C.sky, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '700', color: C.muted, marginBottom: 6 },
  select: { borderWidth: 1.5, borderColor: C.line, borderRadius: 14, height: 50, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  bene: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10 },
  bankI: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
});
