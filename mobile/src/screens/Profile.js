import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { api, del, post } from '../api';
import { biometricPinEnabled, biometricsAvailable, disableBiometricPin, enableBiometricPin, useAuth, useUi } from '../context';
import { C, GRAD, phoneLocal } from '../theme';
import { Avatar, Btn, Card, CodeBoxes, Err, Icon, ListItem, Muted, Pill, Screen, Sheet, T, Toggle } from '../ui';

export default function Profile({ navigation }) {
  const { user, signOut } = useAuth();
  const { askPin, toast } = useUi();
  const [bioOk, setBioOk] = useState(false);
  const [bioOn, setBioOn] = useState(false);
  const [benes, setBenes] = useState([]);
  const [sheet, setSheet] = useState(false);
  const [pins, setPins] = useState({ currentPin: '', newPin: '' });
  const [err, setErr] = useState('');

  useEffect(() => { biometricsAvailable().then(setBioOk).catch(() => {}); biometricPinEnabled().then(setBioOn).catch(() => {}); }, []);
  useFocusEffect(useCallback(() => { api('/beneficiaries').then((d) => setBenes(d.beneficiaries)).catch(() => {}); }, []));

  const toggleBio = async (v) => {
    if (!v) { await disableBiometricPin(); setBioOn(false); return toast('Biometrics turned off'); }
    const pin = await askPin('Enter passcode to enable biometrics'); if (!pin) return;
    try { await post('/auth/login', { phone: user.phone, pin }); await enableBiometricPin(pin); setBioOn(true); toast('Biometrics enabled'); }
    catch (e) { toast(e.message, 'bad'); }
  };
  const confirm = (title, body, label, fn) => {
    if (Platform.OS === 'web') return fn();
    Alert.alert(title, body, [{ text: 'Cancel', style: 'cancel' }, { text: label, style: 'destructive', onPress: fn }]);
  };
  const verified = user.kycStatus === 'verified';

  return (
    <Screen>
      <LinearGradient colors={GRAD.navy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.head}>
        <Avatar name={user.fullName} size={64} style={{ borderWidth: 3, borderColor: 'rgba(255,255,255,.2)' }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="h2" color="#fff" numberOfLines={1}>{user.fullName}</T>
          {!!user.businessName && <T v="sm" color="#C7D2F0" numberOfLines={1}>{user.businessName}</T>}
          <T v="sm" color="#9FB0DA">{phoneLocal(user.phone)}</T>
          <View style={{ marginTop: 8 }}><Pill tone={verified ? 'ok' : 'warn'} icon={verified ? 'shield-checkmark' : 'time'} text={verified ? 'Verified' : `KYC ${user.kycStatus}`} /></View>
        </View>
      </LinearGradient>
      {!verified && <Btn kind="gold" icon="id-card" title="Verify identity" onPress={() => navigation.navigate('Kyc')} style={{ marginBottom: 14 }} />}

      <T v="xs" color={C.faint} style={s.label}>SECURITY</T>
      <Card style={{ paddingVertical: 4 }}>
        {bioOk && <Toggle icon="finger-print" title="Fingerprint / Face ID" sub="Unlock and approve payments" value={bioOn} onChange={toggleBio} />}
        <ListItem icon="keypad" title="Change passcode" onPress={() => setSheet(true)} />
        <ListItem icon="shield-checkmark" iconColor={C.in} iconBg={C.greenSoft} title="Stay safe" sub="We never ask for your passcode, OTP or card PIN." last />
      </Card>

      <T v="xs" color={C.faint} style={s.label}>SAVED ACCOUNTS</T>
      <Card style={{ paddingVertical: benes.length ? 4 : 16 }}>
        {!benes.length && <Muted>Accounts you save while sending money appear here.</Muted>}
        {benes.map((b, i) => (
          <ListItem key={b.id} avatar={b.name} title={b.name} sub={b.kind === 'bank' ? `${b.bank_code} • ${b.iban}` : phoneLocal(b.phone)} last={i === benes.length - 1}
            right={<Icon name="trash-outline" size={20} color={C.bad} onPress={async () => { await del(`/beneficiaries/${b.id}`); setBenes(benes.filter((x) => x.id !== b.id)); toast('Removed'); }} />} />
        ))}
      </Card>

      <T v="xs" color={C.faint} style={s.label}>HELP</T>
      <Card style={{ paddingVertical: 4 }}>
        <ListItem icon="call" iconColor={C.sky} iconBg={C.skySoft} title="Call support" sub="+92 333 6004072" onPress={() => Linking.openURL('tel:+923336004072')} />
        <ListItem icon="mail" iconColor={C.sky} iconBg={C.skySoft} title="Email us" sub="info@grouperlogic.com" onPress={() => Linking.openURL('mailto:info@grouperlogic.com')} last />
      </Card>

      {typeof global.PayZeusDemoReset === 'function' && (
        <Btn kind="ghost" icon="refresh" title="Reset demo data" style={{ marginBottom: 10 }}
          onPress={() => confirm('Reset demo data?', 'All demo accounts and transactions go back to the start.', 'Reset', async () => { await global.PayZeusDemoReset(); await signOut(); })} />
      )}
      <Btn kind="danger" icon="log-out-outline" title="Sign out" onPress={signOut} />
      <Muted style={{ textAlign: 'center', marginTop: 16 }}>PayZeus v1.0 · Developed by Grouper Logic</Muted>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Change passcode">
        <T v="smB" color={C.ink2} style={{ marginBottom: 10 }}>Current passcode</T>
        <CodeBoxes value={pins.currentPin} onChange={(v) => setPins({ ...pins, currentPin: v })} autoFocus />
        <T v="smB" color={C.ink2} style={{ marginBottom: 10 }}>New passcode</T>
        <CodeBoxes value={pins.newPin} onChange={(v) => setPins({ ...pins, newPin: v })} />
        <Err>{err}</Err>
        <Btn title="Save passcode" disabled={pins.currentPin.length < 4 || pins.newPin.length < 4} onPress={async () => {
          setErr('');
          try { await post('/auth/change-pin', pins); if (bioOn) await enableBiometricPin(pins.newPin); toast('Passcode changed'); setSheet(false); setPins({ currentPin: '', newPin: '' }); } catch (e) { setErr(e.message); }
        }} />
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 26, padding: 20, marginBottom: 14 },
  label: { letterSpacing: 1, marginBottom: 8, marginTop: 6, marginLeft: 4 },
});
