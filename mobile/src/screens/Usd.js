import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, iban, money } from '../theme';
import { AmountInput, Btn, Card, Chips, DL, Err, Muted, Screen, Seg, TxnList } from '../ui';

export default function Usd() {
  const { user, accounts, refresh } = useAuth();
  const { askPin, toast } = useUi();
  const [rates, setRates] = useState(null);
  const [from, setFrom] = useState('USD');
  const [amount, setAmount] = useState('');
  const [sources, setSources] = useState([]);
  const [src, setSrc] = useState('Upwork');
  const [txns, setTxns] = useState(null);
  const [err, setErr] = useState('');
  const usd = accounts.find((a) => a.currency === 'USD') || {};
  const pkr = accounts.find((a) => a.currency === 'PKR') || {};
  const load = useCallback(() => {
    api('/fx/rates').then(setRates).catch(() => {});
    api('/transactions?currency=USD&limit=20').then((d) => setTxns(d.transactions)).catch(() => {});
    api('/usd/sources').then((d) => setSources(d.sources)).catch(() => {});
  }, []);
  useFocusEffect(load);
  const a = parseFloat(amount || 0);
  const get = rates ? (from === 'USD' ? a * rates.sell : a / rates.buy) : 0;
  const copy = async (v) => { await Clipboard.setStringAsync(String(v).replace(/\s/g, '')); toast('Copied'); };

  return (
    <Screen>
      <View style={s.bal}><Text style={s.l}>USD balance</Text><Text style={s.a}>{money(usd.balance, 'USD')}</Text><Text style={s.r}>1 USD = Rs. {rates?.sell.toFixed(2) || '—'}</Text></View>
      <Card>
        <Text style={s.h}>Convert</Text>
        <Seg items={[['USD', 'USD → PKR'], ['PKR', 'PKR → USD']]} value={from} onChange={setFrom} />
        <AmountInput value={amount} onChange={setAmount} currency={from} />
        <Muted style={{ textAlign: 'center' }}>Available {money(from === 'USD' ? usd.balance : pkr.balance, from)}</Muted>
        <View style={s.out}><Muted>You get</Muted><Text style={s.outA}>{from === 'USD' ? 'Rs. ' : '$'}{get.toLocaleString('en-US', { maximumFractionDigits: 2 })}</Text></View>
        <Err>{err}</Err>
        <Btn title="Convert" disabled={!amount || user.kycStatus !== 'verified'} onPress={async () => {
          setErr('');
          const pin = await askPin(`Convert ${from === 'USD' ? '$' : 'Rs. '}${amount}`); if (!pin) return;
          try { await post('/fx/convert', { from, amount, pin }); toast('Converted ✓'); setAmount(''); refresh(); load(); } catch (e) { setErr(e.message); }
        }} />
      </Card>
      <Card>
        <Text style={s.h}>Receive dollars</Text>
        <Muted>Share with Upwork, Fiverr, Payoneer, Wise or clients. Tap to copy.</Muted>
        <DL onCopy={copy} rows={[['Account title', user.businessName || user.fullName], ['USD IBAN', iban(usd.iban)], ['SWIFT / BIC', 'PZEUPKKA'], ['Currency', 'USD']]} />
        <View style={s.demo}>
          <Text style={s.demoT}>DEMO — simulate an incoming $250 payment</Text>
          <Chips items={sources.map((x) => [x, x])} value={src} onChange={setSrc} />
          <Btn kind="ghost" title={`Receive $250 from ${src}`} disabled={user.kycStatus !== 'verified'} onPress={async () => {
            try { await post('/usd/simulate-incoming', { source: src, amount: 250 }); toast(`$250 received from ${src}`); refresh(); load(); } catch (e) { toast(e.message, 'bad'); }
          }} />
        </View>
      </Card>
      <Card><Text style={s.h}>USD activity</Text><TxnList items={txns} /></Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  bal: { backgroundColor: C.gold, borderRadius: 24, padding: 22, marginBottom: 14 },
  l: { fontWeight: '700', color: C.navy, opacity: 0.8 },
  a: { fontSize: 34, fontWeight: '800', color: C.navy, marginVertical: 6 },
  r: { fontWeight: '700', color: C.navy },
  h: { fontSize: 17, fontWeight: '800', color: C.ink, marginBottom: 10 },
  out: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.bg, borderRadius: 14, padding: 14, marginVertical: 12 },
  outA: { fontSize: 22, fontWeight: '800', color: C.ink },
  demo: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#F0C96A', backgroundColor: '#FFFBEF', borderRadius: 16, padding: 14, marginTop: 14 },
  demoT: { fontSize: 11, fontWeight: '800', color: '#8A5A00', letterSpacing: 0.5 },
});
