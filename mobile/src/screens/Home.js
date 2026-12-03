import { useCallback, useState } from 'react';
import { Dimensions, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, dateTime, iban, money, phoneLocal } from '../theme';
import { AmountInput, Btn, Card, DL, Err, Muted, Sheet, TxnList } from '../ui';

const W = Dimensions.get('window').width;

export default function Home({ navigation }) {
  const { user, accounts, refresh, me } = useAuth();
  const { toast } = useUi();
  const [txns, setTxns] = useState(null);
  const [pending, setPending] = useState([]);
  const [hide, setHide] = useState(false);
  const [sheet, setSheet] = useState(null); // add | details | qr | notes
  const [notes, setNotes] = useState([]);
  const [amt, setAmt] = useState('');
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const pkr = accounts.find((a) => a.currency === 'PKR') || {};
  const usd = accounts.find((a) => a.currency === 'USD') || {};
  const verified = user.kycStatus === 'verified';

  const load = useCallback(async () => {
    const [t, r] = await Promise.all([api('/transactions?limit=10'), api('/requests'), refresh()]);
    setTxns(t.transactions);
    setPending(r.requests.filter((x) => x.box === 'received' && x.status === 'pending'));
  }, [refresh]);
  useFocusEffect(useCallback(() => { load().catch(() => {}); }, [load]));

  const copy = async (v) => { await Clipboard.setStringAsync(String(v).replace(/\s/g, '')); toast('Copied'); };
  const show = (m, c) => (hide ? '••••••' : money(m, c));
  const gate = (screen) => (verified || ['Requests', 'Usd'].includes(screen) ? navigation.navigate(screen) : navigation.navigate('Kyc'));

  const actions = [['↗', 'Send', () => gate('Send')], ['↙', 'Request', () => gate('Requests')], ['⌗', 'Scan', () => gate('Scan')], ['＋', 'Add money', () => setSheet('add')],
    ['🧾', 'Bills', () => gate('Bills')], ['📱', 'Top-up', () => gate('Topup')], ['$', 'USD', () => navigation.navigate('Usd')], ['▦', 'My QR', () => setSheet('qr')]];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load().catch(() => {}); setRefreshing(false); }} />}>
        <View style={s.top}>
          <Pressable onPress={() => navigation.navigate('Profile')} style={s.me}><Text style={s.meTxt}>{user.fullName[0]}</Text></Pressable>
          <View style={{ flex: 1 }}><Muted style={{ fontSize: 13 }}>Good to see you</Muted><Text style={s.hi}>{(user.businessName || user.fullName).split(' ')[0]}</Text></View>
          <Pressable style={s.bell} onPress={async () => { const d = await api('/auth/notifications'); setNotes(d.notifications); setSheet('notes'); refresh(); }}>
            <Text style={{ fontSize: 18 }}>🔔</Text>{me?.unreadNotifications > 0 && <View style={s.badge}><Text style={s.badgeT}>{me.unreadNotifications}</Text></View>}
          </Pressable>
        </View>

        {!verified && (
          <Pressable style={[s.banner, user.kycStatus === 'rejected' && { backgroundColor: '#FDECEC' }]} onPress={() => navigation.navigate('Kyc')}>
            <Text style={s.bannerT}>{user.kycStatus === 'submitted' ? '⏳ Your documents are under review' : '🪪 Verify your CNIC to start sending money →'}</Text>
          </Pressable>
        )}

        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} snapToInterval={W - 28} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}>
          <View style={[s.bal, { width: W - 38 }]}>
            <View style={s.balH}><Text style={s.balL}>PKR balance</Text><Pressable onPress={() => setHide(!hide)}><Text style={s.eye}>{hide ? '👁 Show' : '🙈 Hide'}</Text></Pressable></View>
            <Text style={s.balA}>{show(pkr.balance, 'PKR')}</Text>
            <Pressable onPress={() => setSheet('details')}><Text style={s.iban}>IBAN {iban(pkr.iban).slice(0, 14)}…  ›</Text></Pressable>
            <Text style={s.bolt}>⚡</Text>
          </View>
          <Pressable onPress={() => navigation.navigate('Usd')} style={[s.bal, s.balUsd, { width: W - 38 }]}>
            <Text style={[s.balL, { color: C.navy }]}>USD balance</Text>
            <Text style={[s.balA, { color: C.navy }]}>{show(usd.balance, 'USD')}</Text>
            <Text style={[s.iban, { color: C.navy }]}>Get paid from Upwork, Fiverr & clients ›</Text>
          </Pressable>
        </ScrollView>

        <View style={s.grid}>
          {actions.map(([i, l, fn]) => (
            <Pressable key={l} onPress={fn} style={({ pressed }) => [s.act, pressed && { opacity: 0.7 }]}>
              <View style={s.actI}><Text style={{ fontSize: 20 }}>{i}</Text></View><Text style={s.actT}>{l}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ paddingHorizontal: 18 }}>
          {pending.length > 0 && (
            <Pressable onPress={() => navigation.navigate('Requests')}>
              <Card style={{ backgroundColor: C.skySoft }}>
                <Text style={{ fontWeight: '800', color: C.ink }}>{pending.length} payment request{pending.length > 1 ? 's' : ''} waiting</Text>
                <Muted>{pending[0].requester_name} requested {money(pending[0].amount)} ›</Muted>
              </Card>
            </Pressable>
          )}
          <Card>
            <View style={s.cardH}><Text style={s.cardT}>Recent activity</Text><Pressable onPress={() => navigation.navigate('History')}><Text style={s.link}>See all</Text></Pressable></View>
            <TxnList items={txns} />
          </Card>
        </View>
      </ScrollView>

      <Sheet visible={sheet === 'details'} onClose={() => setSheet(null)} title="Account details">
        <Muted>Tap any line to copy. Share to receive money from any bank or from abroad.</Muted>
        <DL onCopy={copy} rows={[['Account title', user.businessName || user.fullName], ['Bank', 'PayZeus'], ['PKR IBAN', iban(pkr.iban)], ['USD IBAN', iban(usd.iban)], ['Raast ID', phoneLocal(user.phone)]]} />
      </Sheet>

      <Sheet visible={sheet === 'qr'} onClose={() => setSheet(null)} title={user.accountType === 'business' ? 'Your payment QR' : 'Get paid'}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Muted style={{ textAlign: 'center' }}>Anyone on PayZeus can scan this to pay you instantly.</Muted>
          <View style={s.qr}><QRCode value={`payzeus://pay?phone=${encodeURIComponent(user.phone)}&name=${encodeURIComponent(user.businessName || user.fullName)}`} size={200} color={C.navy} /></View>
          <Text style={{ fontWeight: '800', fontSize: 17, color: C.ink }}>{user.businessName || user.fullName}</Text>
          <Muted>{phoneLocal(user.phone)}</Muted>
          <Btn title="Copy number" kind="ghost" small onPress={() => copy(phoneLocal(user.phone))} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'add'} onClose={() => { setSheet(null); setErr(''); }} title="Add money">
        <Muted>Transfer from any bank app to your IBAN or Raast ID ({phoneLocal(user.phone)}). It arrives instantly.</Muted>
        <Pressable onPress={() => copy(pkr.iban)}><Text style={[s.link, { marginVertical: 10 }]}>{iban(pkr.iban)}  ⧉</Text></Pressable>
        <View style={s.demo}>
          <Text style={s.demoT}>DEMO — simulate an incoming bank transfer</Text>
          <AmountInput value={amt} onChange={setAmt} />
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', marginBottom: 10 }}>
            {[1000, 5000, 20000].map((v) => <Btn key={v} small kind="ghost" title={`Rs. ${v.toLocaleString()}`} onPress={() => setAmt(String(v))} />)}
          </View>
          {!verified && <Err>Verify your identity first.</Err>}
          <Err>{err}</Err>
          <Btn title="Add money" disabled={!amt || !verified} onPress={async () => {
            setErr('');
            try { await post('/wallet/load', { amount: amt }); toast(`Rs. ${Number(amt).toLocaleString()} added`); setAmt(''); setSheet(null); load(); } catch (e) { setErr(e.message); }
          }} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'notes'} onClose={() => setSheet(null)} title="Notifications">
        {!notes.length && <Muted>Nothing yet</Muted>}
        {notes.map((n) => (
          <View key={n.id} style={s.note}><Text style={{ fontWeight: '700', color: C.ink }}>{n.title}</Text>{!!n.body && <Muted>{n.body}</Muted>}<Text style={{ fontSize: 11, color: C.muted }}>{dateTime(n.created_at)}</Text></View>
        ))}
      </Sheet>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, paddingBottom: 12 },
  me: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' },
  meTxt: { color: C.gold, fontWeight: '800', fontSize: 18 },
  hi: { fontSize: 20, fontWeight: '800', color: C.ink },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, backgroundColor: C.bad, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  badgeT: { color: '#fff', fontSize: 10, fontWeight: '800' },
  banner: { marginHorizontal: 18, marginBottom: 12, backgroundColor: C.gold, borderRadius: 14, padding: 14 },
  bannerT: { fontWeight: '700', color: C.navy },
  bal: { backgroundColor: C.navy, borderRadius: 24, padding: 22, height: 170, overflow: 'hidden', justifyContent: 'space-between' },
  balUsd: { backgroundColor: C.gold },
  balH: { flexDirection: 'row', justifyContent: 'space-between' },
  balL: { color: '#AEB8D9', fontWeight: '700' },
  eye: { color: '#fff', fontSize: 12, backgroundColor: 'rgba(255,255,255,.12)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  balA: { color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  iban: { color: '#AEB8D9', fontSize: 13, fontWeight: '600' },
  bolt: { position: 'absolute', right: -6, bottom: -40, fontSize: 150, opacity: 0.07 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, marginVertical: 14 },
  act: { width: '25%', alignItems: 'center', paddingVertical: 10 },
  actI: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  actT: { fontSize: 12, fontWeight: '700', color: C.ink },
  cardH: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardT: { fontSize: 17, fontWeight: '800', color: C.ink },
  link: { color: C.sky, fontWeight: '700' },
  qr: { padding: 16, borderWidth: 1.5, borderColor: C.line, borderRadius: 20, marginVertical: 12 },
  demo: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#F0C96A', backgroundColor: '#FFFBEF', borderRadius: 16, padding: 14, marginTop: 6 },
  demoT: { fontSize: 11, fontWeight: '800', color: '#8A5A00', letterSpacing: 0.5 },
  note: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line, gap: 2 },
});
