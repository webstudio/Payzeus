import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { C, F, GRAD, dateTime, greeting, iban, money, moneyParts, phoneLocal, useR } from '../theme';
import { ActionBtn, AmountInput, Avatar, Btn, Card, Chips, DL, DemoBox, Empty, Err, Icon, IconTile, Muted, SectionHead, Seg, Sheet, T, TxnList, tap } from '../ui';

export default function Home({ navigation }) {
  const { user, accounts, refresh, me } = useAuth();
  const { toast } = useUi();
  const insets = useSafeAreaInsets();
  const { s, pad, maxW, width, small } = useR();
  const [cur, setCur] = useState('PKR');
  const [txns, setTxns] = useState(null);
  const [pending, setPending] = useState([]);
  const [hide, setHide] = useState(false);
  const [sheet, setSheet] = useState(null); // add | details | qr | notes
  const [notes, setNotes] = useState([]);
  const [amt, setAmt] = useState('');
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const acct = accounts.find((a) => a.currency === cur) || {};
  const pkr = accounts.find((a) => a.currency === 'PKR') || {};
  const usd = accounts.find((a) => a.currency === 'USD') || {};
  const verified = user.kycStatus === 'verified';
  const name = (user.businessName || user.fullName).split(' ')[0];

  const load = useCallback(async () => {
    const [t, r] = await Promise.all([api('/transactions?limit=6'), api('/requests'), refresh()]);
    setTxns(t.transactions);
    setPending(r.requests.filter((x) => x.box === 'received' && x.status === 'pending'));
  }, [refresh]);
  useFocusEffect(useCallback(() => { load().catch(() => {}); }, [load]));

  const copy = async (v) => { await Clipboard.setStringAsync(String(v).replace(/\s/g, '')); toast('Copied'); };
  const gate = (screen, params) => (verified || ['Requests', 'Usd'].includes(screen) ? navigation.navigate(screen, params) : navigation.navigate('Kyc'));
  const p = moneyParts(acct.balance, cur);
  const cols = small ? 3 : 4;
  const tileW = (Math.min(width, maxW) - pad * 2 - 32) / cols;

  const services = [
    ['receipt', 'Bills', () => gate('Bills'), '#B7791F', C.goldSoft], ['phone-portrait', 'Top-up', () => gate('Topup'), '#7C3AED', '#F1EAFE'],
    ['business', 'To bank', () => gate('Send', { tab: 'bank' }), C.sky, C.skySoft], ['logo-usd', 'USD', () => navigation.navigate('Usd'), C.in, C.greenSoft],
    ['card', 'Cards', () => navigation.navigate('Cards'), C.navy, '#EEF0F6'], ['people', 'Requests', () => gate('Requests'), '#0B8AA8', '#E6F6FB'],
    ['qr-code', 'My QR', () => setSheet('qr'), C.navy, C.goldSoft], ['document-text', 'Details', () => setSheet('details'), '#D93B40', C.redSoft],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor="#fff" progressViewOffset={insets.top} onRefresh={async () => { setRefreshing(true); await load().catch(() => {}); setRefreshing(false); }} />}>
        <LinearGradient colors={GRAD.navy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s_.hero, { paddingTop: insets.top + 12 }]}>
          <Icon name="flash" size={260} color="rgba(255,255,255,.035)" style={s_.bolt} />
          <View style={{ width: '100%', maxWidth: maxW, alignSelf: 'center', paddingHorizontal: pad }}>
            <View style={s_.top}>
              <Pressable onPress={() => navigation.navigate('Profile')}><Avatar name={user.fullName} size={44} style={{ borderWidth: 2, borderColor: 'rgba(255,255,255,.25)' }} /></Pressable>
              <View style={{ flex: 1 }}>
                <T v="xs" color="#9FB0DA">{greeting()}</T>
                <T v="h3" color="#fff" numberOfLines={1}>{name} 👋</T>
              </View>
              <Pressable style={s_.roundBtn} onPress={() => setHide(!hide)} accessibilityLabel={hide ? 'Show balance' : 'Hide balance'}><Icon name={hide ? 'eye-off-outline' : 'eye-outline'} size={20} color="#fff" /></Pressable>
              <Pressable style={s_.roundBtn} accessibilityLabel="Notifications" onPress={async () => { tap(); const d = await api('/auth/notifications'); setNotes(d.notifications); setSheet('notes'); refresh(); }}>
                <Icon name="notifications-outline" size={20} color="#fff" />
                {me?.unreadNotifications > 0 && <View style={s_.dot}><Text style={s_.dotT}>{me.unreadNotifications}</Text></View>}
              </Pressable>
            </View>

            <View style={{ alignItems: 'center', marginTop: s(18) }}>
              <View style={{ width: 170 }}><Seg dark items={[['PKR', 'PKR'], ['USD', 'USD']]} value={cur} onChange={setCur} /></View>
              <T v="xs" color="#9FB0DA">Available balance</T>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 6, color: '#fff', maxWidth: '100%' }}>
                <Text style={{ fontFamily: F.b, fontSize: s(20), color: '#C7D2F0' }}>{p.sym} </Text>
                <Text style={{ fontFamily: F.xb, fontSize: s(40), letterSpacing: -1 }}>{hide ? '••••••' : p.whole}</Text>
                {!hide && <Text style={{ fontFamily: F.b, fontSize: s(20), color: '#C7D2F0' }}>.{p.dec}</Text>}
              </Text>
              <Pressable style={s_.ibanChip} onPress={() => setSheet('details')}>
                <Icon name="copy-outline" size={13} color="#C7D2F0" />
                <T v="xs" color="#C7D2F0" numberOfLines={1}>IBAN {iban(acct.iban).slice(0, 19)}…</T>
              </Pressable>
            </View>

            <View style={s_.actions}>
              <ActionBtn dark icon="add" label="Add money" onPress={() => setSheet('add')} />
              <ActionBtn dark icon="arrow-up" label="Send" onPress={() => gate('Send')} />
              <ActionBtn dark icon="arrow-down" label="Request" onPress={() => gate('Requests')} />
              <ActionBtn dark icon="scan" label="Scan" onPress={() => gate('Scan')} />
            </View>
          </View>
        </LinearGradient>

        <View style={{ width: '100%', maxWidth: maxW, alignSelf: 'center', paddingHorizontal: pad, marginTop: -44 }}>
          <Card style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {services.map(([ic, label, fn, fg, bg]) => (
                <Pressable key={label} onPress={() => { tap(); fn(); }} style={({ pressed }) => [{ width: tileW, alignItems: 'center', paddingVertical: 10, gap: 7 }, pressed && { opacity: 0.6 }]}>
                  <IconTile name={ic} color={fg} bg={bg} size={s(46)} />
                  <T v="xs" color={C.ink2} numberOfLines={1} style={{ fontFamily: F.b }}>{label}</T>
                </Pressable>
              ))}
            </View>
          </Card>

          {!verified && (
            <Pressable onPress={() => navigation.navigate('Kyc')}>
              <LinearGradient colors={user.kycStatus === 'rejected' ? ['#FDECEC', '#FDECEC'] : GRAD.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s_.kyc}>
                <IconTile name={user.kycStatus === 'submitted' ? 'time' : 'id-card'} color={C.navy} bg="rgba(255,255,255,.55)" size={44} />
                <View style={{ flex: 1 }}>
                  <T v="bodyB">{user.kycStatus === 'submitted' ? 'Verification in review' : 'Verify your identity'}</T>
                  <T v="sm" color={C.ink2}>{user.kycStatus === 'submitted' ? 'We’ll notify you soon.' : 'CNIC + selfie unlocks transfers and your free card.'}</T>
                </View>
                <Icon name="chevron-forward" size={20} color={C.navy} />
              </LinearGradient>
            </Pressable>
          )}

          {pending.length > 0 && (
            <Pressable onPress={() => navigation.navigate('Requests')}>
              <Card style={s_.req}>
                <Avatar name={pending[0].requester_name} size={44} />
                <View style={{ flex: 1 }}>
                  <T v="bodyB" numberOfLines={1}>{pending[0].requester_name} requested {money(pending[0].amount)}</T>
                  <Muted numberOfLines={1}>{pending.length > 1 ? `+${pending.length - 1} more waiting` : pending[0].note || 'Tap to pay or decline'}</Muted>
                </View>
                <View style={s_.payNow}><T v="smB" color="#fff">Pay</T></View>
              </Card>
            </Pressable>
          )}

          <Card>
            <SectionHead title="Recent activity" action="See all" onAction={() => navigation.navigate('History')} />
            <TxnList items={txns} />
          </Card>
        </View>
      </ScrollView>

      <Sheet visible={sheet === 'details'} onClose={() => setSheet(null)} title="Account details">
        <Muted>Tap any line to copy. Share these to receive money from any bank in Pakistan or from abroad.</Muted>
        <DL onCopy={copy} rows={[['Account title', user.businessName || user.fullName], ['Bank', 'PayZeus'], ['PKR IBAN', iban(pkr.iban)], ['USD IBAN', iban(usd.iban)], ['Raast ID', phoneLocal(user.phone)]]} />
      </Sheet>

      <Sheet visible={sheet === 'qr'} onClose={() => setSheet(null)} title={user.accountType === 'business' ? 'Your payment QR' : 'Get paid'}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Muted style={{ textAlign: 'center' }}>Anyone on PayZeus can scan this to pay you instantly.</Muted>
          <View style={s_.qr}><QRCode value={`payzeus://pay?phone=${encodeURIComponent(user.phone)}&name=${encodeURIComponent(user.businessName || user.fullName)}`} size={Math.min(220, width - 120)} color={C.navy} /></View>
          <T v="h3">{user.businessName || user.fullName}</T>
          <Muted>{phoneLocal(user.phone)}</Muted>
          <Btn title="Copy number" icon="copy-outline" kind="ghost" small onPress={() => copy(phoneLocal(user.phone))} style={{ marginTop: 8 }} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'add'} onClose={() => { setSheet(null); setErr(''); }} title="Add money">
        <Muted>Transfer from any bank app to your IBAN, or use Raast with your mobile number. It arrives instantly.</Muted>
        <DL onCopy={copy} rows={[['PKR IBAN', iban(pkr.iban)], ['Raast ID', phoneLocal(user.phone)]]} />
        <DemoBox title="DEMO — simulate an incoming bank transfer">
          <AmountInput value={amt} onChange={setAmt} />
          <Chips wrap items={[['1000', 'Rs. 1,000'], ['5000', 'Rs. 5,000'], ['20000', 'Rs. 20,000']]} value={amt} onChange={setAmt} style={{ justifyContent: 'center' }} />
          {!verified && <Err>Verify your identity first.</Err>}
          <Err>{err}</Err>
          <Btn title="Add money" icon="add" disabled={!amt || !verified} style={{ marginTop: 8 }} onPress={async () => {
            setErr('');
            try { await post('/wallet/load', { amount: amt }); toast(`Rs. ${Number(amt).toLocaleString()} added`); setAmt(''); setSheet(null); load(); } catch (e) { setErr(e.message); }
          }} />
        </DemoBox>
      </Sheet>

      <Sheet visible={sheet === 'notes'} onClose={() => setSheet(null)} title="Notifications">
        {!notes.length && <Empty icon="notifications-outline" title="You're all caught up" />}
        {notes.map((n, i) => (
          <View key={n.id} style={[s_.note, i === notes.length - 1 && { borderBottomWidth: 0 }]}>
            <IconTile name="notifications" color={C.navy} bg={C.goldSoft} size={38} />
            <View style={{ flex: 1 }}>
              <T v="bodyB">{n.title}</T>
              {!!n.body && <Muted>{n.body}</Muted>}
              <T v="xs" color={C.faint} style={{ marginTop: 2 }}>{dateTime(n.created_at)}</T>
            </View>
          </View>
        ))}
      </Sheet>
    </View>
  );
}

const s_ = StyleSheet.create({
  hero: { paddingBottom: 64, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  bolt: { position: 'absolute', right: -60, top: 30 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  roundBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,.1)', alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: -2, right: -2, backgroundColor: C.bad, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: C.navy2 },
  dotT: { fontFamily: F.xb, color: '#fff', fontSize: 9 },
  ibanChip: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: 'rgba(255,255,255,.08)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, maxWidth: '90%' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, gap: 6 },
  kyc: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, marginBottom: 14 },
  req: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.skySoft },
  payNow: { backgroundColor: C.navy, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  qr: { padding: 18, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.line, borderRadius: 24, marginVertical: 12 },
  note: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
});
