import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, money, phoneLocal } from '../theme';
import { AmountInput, Avatar, Btn, Card, Chips, Err, Field, Icon, ListItem, Muted, Pill, Screen, Seg, Sheet, Success, T, Toggle } from '../ui';

export default function Send({ navigation, route }) {
  const { accounts, refresh } = useAuth();
  const { askPin } = useUi();
  const preset = route.params || {};
  const [tab, setTab] = useState(preset.tab || 'wallet');
  const [banks, setBanks] = useState([]);
  const [benes, setBenes] = useState([]);
  const [phone, setPhone] = useState(preset.phone ? phoneLocal(preset.phone) : '');
  const [bank, setBank] = useState(null);
  const [bankQ, setBankQ] = useState('');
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
    api('/banks').then((d) => setBanks(d.banks)).catch(() => {});
    api('/beneficiaries').then((d) => setBenes(d.beneficiaries.filter((b) => b.kind === 'bank'))).catch(() => {});
    if (preset.phone) lookup(preset.phone);
  }, []);

  const lookup = (p = phone) => run(async () => { const d = await post('/transfers/lookup', { phone: p }); setRcpt({ kind: 'wallet', name: d.name, phone: d.phone, label: phoneLocal(d.phone) }); });
  const titleFetch = (b = bank, a = account) => run(async () => {
    const d = await post('/transfers/bank/title-fetch', { bankCode: b?.code, account: a });
    setRcpt({ kind: 'bank', name: d.title, bankCode: b.code, account: d.account, label: `${d.bank} • ${d.account.slice(-4).padStart(8, '•')}` });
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

  if (done) return <Screen><Success title="Money sent!" amount={money(done.amount)} subtitle={`to ${done.title} · Free\nRef ${done.reference}`} onDone={() => navigation.goBack()} /></Screen>;

  if (rcpt) {
    const quick = ['500', '1000', '2500', '5000'];
    return (
      <Screen>
        <Card>
          <View style={s.rcpt}>
            <Avatar name={rcpt.name} size={52} />
            <View style={{ flex: 1, minWidth: 0 }}><T v="h3" numberOfLines={1}>{rcpt.name}</T><Muted numberOfLines={1}>{rcpt.label}</Muted></View>
            <Pressable onPress={() => setRcpt(null)} hitSlop={10}><T v="smB" color={C.sky}>Change</T></Pressable>
          </View>
          <AmountInput value={amount} onChange={setAmount} autoFocus caption={`Available ${money(bal)}`} />
          <Chips wrap items={quick.map((q) => [q, `Rs. ${Number(q).toLocaleString()}`])} value={amount} onChange={setAmount} style={{ justifyContent: 'center', marginBottom: 14 }} />
          <Field icon="chatbox-ellipses-outline" placeholder="Add a note (optional)" value={note} onChangeText={setNote} maxLength={140} />
          {rcpt.kind === 'bank' && <Toggle title="Save this account" sub="Find it faster next time" value={save} onChange={setSave} last />}
          <View style={s.feeRow}><Muted>Transfer fee</Muted><Pill tone="ok" text="Free" /></View>
          <Err>{err}</Err>
          <Btn title={`Send${amount ? ` Rs. ${Number(amount).toLocaleString()}` : ''}`} icon="paper-plane" loading={busy} disabled={!amount} onPress={send} />
        </Card>
      </Screen>
    );
  }

  const filtered = banks.filter((b) => b.name.toLowerCase().includes(bankQ.toLowerCase()));
  return (
    <Screen>
      <Seg items={[['wallet', 'PayZeus user'], ['bank', 'Bank / wallet']]} value={tab} onChange={(v) => { setTab(v); setErr(''); }} />
      {tab === 'wallet' ? (
        <Card>
          <Field label="Mobile number" icon="call-outline" hint="Instant and always free between PayZeus accounts" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoFocus />
          <Err>{err}</Err>
          <Btn title="Continue" iconRight="arrow-forward" loading={busy} disabled={phone.length < 10} onPress={() => lookup()} />
          <Btn title="Scan QR code" icon="scan" kind="ghost" style={{ marginTop: 10 }} onPress={() => navigation.replace('Scan')} />
        </Card>
      ) : (
        <>
          <Card>
            <T v="smB" color={C.ink2} style={{ marginBottom: 7 }}>Bank or wallet</T>
            <Pressable style={s.select} onPress={() => setPickBank(true)}>
              <Icon name="business-outline" size={19} color={C.faint} />
              <T v="body" color={bank ? C.ink : C.faint} style={{ flex: 1 }} numberOfLines={1}>{bank?.name || 'Select bank…'}</T>
              <Icon name="chevron-down" size={18} color={C.muted} />
            </Pressable>
            <Field label="IBAN or account number" icon="keypad-outline" placeholder="PK36 HABB 0000 1234 5678 9012" autoCapitalize="characters" value={account} onChangeText={setAccount} />
            <Err>{err}</Err>
            <Btn title="Continue" iconRight="arrow-forward" loading={busy} disabled={!bank || account.length < 8} onPress={() => titleFetch()} />
          </Card>
          {benes.length > 0 && (
            <Card style={{ paddingVertical: 4 }}>
              <T v="xs" color={C.faint} style={{ letterSpacing: 1, marginTop: 12 }}>SAVED ACCOUNTS</T>
              {benes.map((b, i) => (
                <ListItem key={b.id} avatar={b.name} title={b.nickname || b.name} sub={`${b.bank_code} • ${b.iban.slice(-4)}`} last={i === benes.length - 1}
                  onPress={() => { const bk = banks.find((x) => x.code === b.bank_code); setBank(bk); setAccount(b.iban); titleFetch(bk, b.iban); }} />
              ))}
            </Card>
          )}
        </>
      )}
      <Sheet visible={pickBank} onClose={() => setPickBank(false)} title="Select bank">
        <Field icon="search" placeholder="Search banks" value={bankQ} onChangeText={setBankQ} />
        {filtered.map((b, i) => (
          <ListItem key={b.code} avatar={b.name} title={b.name} last={i === filtered.length - 1}
            right={bank?.code === b.code ? <Icon name="checkmark-circle" size={22} color={C.in} /> : null}
            onPress={() => { setBank(b); setPickBank(false); setBankQ(''); }} />
        ))}
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  rcpt: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#F8F9FC', borderRadius: 16, minHeight: 54, paddingHorizontal: 14, marginBottom: 14 },
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
});
