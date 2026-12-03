import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, F, GRAD, iban, money, moneyParts, useR } from '../theme';
import { AmountInput, Btn, Card, Chips, DL, DemoBox, Err, Icon, Muted, SectionHead, Seg, T, TxnList, Screen, tap } from '../ui';

export default function Usd() {
  const { user, accounts, refresh } = useAuth();
  const { askPin, toast } = useUi();
  const { s } = useR();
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
  const p = moneyParts(usd.balance, 'USD');

  return (
    <Screen>
      <LinearGradient colors={GRAD.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.bal}>
        <Icon name="globe" size={150} color="rgba(11,21,48,.06)" style={{ position: 'absolute', right: -24, top: -16 }} />
        <T v="smB" color={C.navy} style={{ opacity: 0.75 }}>USD balance</T>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: C.navy, marginVertical: 6 }}>
          <Text style={{ fontFamily: F.b, fontSize: s(22) }}>$</Text>
          <Text style={{ fontFamily: F.xb, fontSize: s(38), letterSpacing: -1 }}>{p.whole}</Text>
          <Text style={{ fontFamily: F.b, fontSize: s(20) }}>.{p.dec}</Text>
        </Text>
        <View style={st.rate}><Icon name="trending-up" size={14} color={C.navy} /><T v="xs" color={C.navy}>1 USD = Rs. {rates?.sell.toFixed(2) || '—'}</T></View>
      </LinearGradient>

      <Card>
        <SectionHead title="Convert" />
        <Seg items={[['USD', 'USD → PKR'], ['PKR', 'PKR → USD']]} value={from} onChange={setFrom} />
        <AmountInput value={amount} onChange={setAmount} currency={from} caption={`Available ${money(from === 'USD' ? usd.balance : pkr.balance, from)}`} />
        <View style={st.out}>
          <View style={st.swap}><Icon name="swap-vertical" size={18} color={C.sky} /></View>
          <View style={{ flex: 1 }}><Muted>You get</Muted><T v="h2" numberOfLines={1} adjustsFontSizeToFit>{from === 'USD' ? 'Rs. ' : '$'}{get.toLocaleString('en-US', { maximumFractionDigits: 2 })}</T></View>
        </View>
        <Muted style={{ textAlign: 'center', marginBottom: 10 }}>Rate 1 USD = Rs. {rates ? (from === 'USD' ? rates.sell : rates.buy).toFixed(2) : '—'} · no transfer fee</Muted>
        <Err>{err}</Err>
        <Btn title="Convert" icon="swap-horizontal" disabled={!amount || user.kycStatus !== 'verified'} onPress={async () => {
          setErr('');
          const pin = await askPin(`Convert ${from === 'USD' ? '$' : 'Rs. '}${amount}`); if (!pin) return;
          try { await post('/fx/convert', { from, amount, pin }); toast('Converted'); setAmount(''); refresh(); load(); } catch (e) { setErr(e.message); }
        }} />
      </Card>

      <Card>
        <SectionHead title="Receive dollars" />
        <Muted>Share with Upwork, Fiverr, Payoneer, Wise or your clients. Tap a line to copy.</Muted>
        <DL onCopy={copy} rows={[['Account title', user.businessName || user.fullName], ['USD IBAN', iban(usd.iban)], ['SWIFT / BIC', 'PZEUPKKA'], ['Currency', 'USD']]} />
        <DemoBox title="DEMO — simulate an incoming $250 payment">
          <Chips items={sources.map((x) => [x, x])} value={src} onChange={setSrc} />
          <Btn kind="ghost" icon="download-outline" title={`Receive $250 from ${src}`} disabled={user.kycStatus !== 'verified'} onPress={async () => {
            try { await post('/usd/simulate-incoming', { source: src, amount: 250 }); toast(`$250 received from ${src}`); refresh(); load(); } catch (e) { toast(e.message, 'bad'); }
          }} />
        </DemoBox>
      </Card>

      <Card><SectionHead title="USD activity" /><TxnList items={txns} /></Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  bal: { borderRadius: 26, padding: 22, marginBottom: 14, overflow: 'hidden' },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,.45)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  out: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.bg, borderRadius: 18, padding: 14, marginVertical: 12 },
  swap: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.skySoft, alignItems: 'center', justifyContent: 'center' },
});
