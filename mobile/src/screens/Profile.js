import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, del, post } from '../api';
import { biometricPinEnabled, biometricsAvailable, disableBiometricPin, enableBiometricPin, useAuth, useUi } from '../context';
import { C, phoneLocal } from '../theme';
import { Avatar, Btn, Card, Err, Field, Muted, Screen, Sheet, Toggle } from '../ui';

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
    try {
      await post('/auth/login', { phone: user.phone, pin }); // verify passcode before storing it in the secure enclave
      await enableBiometricPin(pin); setBioOn(true); toast('Biometrics enabled 👆');
    } catch (e) { toast(e.message, 'bad'); }
  };

  return (
    <Screen>
      <Card style={s.head}>
        <Avatar name={user.fullName} size={64} style={{ backgroundColor: C.navy }} />
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{user.fullName}</Text>
          {!!user.businessName && <Muted>{user.businessName}</Muted>}
          <Muted>{phoneLocal(user.phone)}</Muted>
          <Text style={[s.badge, user.kycStatus === 'verified' ? { color: C.in } : { color: '#A66B00' }]}>{user.kycStatus === 'verified' ? '✓ Verified' : `KYC: ${user.kycStatus}`}</Text>
        </View>
      </Card>
      {user.kycStatus !== 'verified' && <Btn kind="gold" title="Verify identity" onPress={() => navigation.navigate('Kyc')} style={{ marginBottom: 14 }} />}

      <Card>
        <Text style={s.h}>Security</Text>
        {bioOk && <Toggle title="Fingerprint / Face ID" sub="Unlock the app and approve payments" value={bioOn} onChange={toggleBio} />}
        <Pressable style={s.row} onPress={() => setSheet(true)}><Text style={s.rowT}>Change passcode</Text><Text style={s.chev}>›</Text></Pressable>
        <Muted style={{ fontSize: 12, marginTop: 10 }}>⚠ PayZeus will never ask for your passcode, OTP or card PIN by phone, SMS or WhatsApp.</Muted>
      </Card>

      <Card>
        <Text style={s.h}>Saved accounts</Text>
        {!benes.length && <Muted>Accounts you save while sending appear here.</Muted>}
        {benes.map((b) => (
          <View key={b.id} style={s.row}>
            <View style={{ flex: 1 }}><Text style={s.rowT}>{b.name}</Text><Muted style={{ fontSize: 12 }}>{b.kind === 'bank' ? `${b.bank_code} • ${b.iban}` : phoneLocal(b.phone)}</Muted></View>
            <Pressable onPress={async () => { await del(`/beneficiaries/${b.id}`); setBenes(benes.filter((x) => x.id !== b.id)); }}><Text style={{ color: C.bad, fontWeight: '700' }}>Remove</Text></Pressable>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={s.h}>Help</Text>
        <Pressable style={s.row} onPress={() => Linking.openURL('tel:+923336004072')}><Text style={s.rowT}>Call support</Text><Text style={s.chev}>›</Text></Pressable>
        <Pressable style={s.row} onPress={() => Linking.openURL('mailto:info@grouperlogic.com')}><Text style={s.rowT}>Email us</Text><Text style={s.chev}>›</Text></Pressable>
      </Card>

      {typeof global.PayZeusDemoReset === 'function' && (
        <Btn kind="ghost" title="Reset demo data" style={{ marginBottom: 10 }} onPress={() => Alert.alert('Reset demo data?', 'All demo accounts and transactions go back to the start.', [
          { text: 'Cancel' }, { text: 'Reset', style: 'destructive', onPress: async () => { await global.PayZeusDemoReset(); await signOut(); } },
        ])} />
      )}
      <Btn kind="danger" title="Sign out" onPress={signOut} />
      <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 16 }}>PayZeus v1.0 · Developed by Grouper Logic</Muted>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Change passcode">
        <Field label="Current passcode" secureTextEntry keyboardType="number-pad" maxLength={4} value={pins.currentPin} onChangeText={(v) => setPins({ ...pins, currentPin: v })} />
        <Field label="New passcode" secureTextEntry keyboardType="number-pad" maxLength={4} value={pins.newPin} onChangeText={(v) => setPins({ ...pins, newPin: v })} />
        <Err>{err}</Err>
        <Btn title="Save" disabled={pins.currentPin.length < 4 || pins.newPin.length < 4} onPress={async () => {
          setErr('');
          try { await post('/auth/change-pin', pins); if (bioOn) await enableBiometricPin(pins.newPin); toast('Passcode changed'); setSheet(false); setPins({ currentPin: '', newPin: '' }); } catch (e) { setErr(e.message); }
        }} />
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: { fontSize: 20, fontWeight: '800', color: C.ink },
  badge: { fontWeight: '800', fontSize: 12, marginTop: 4 },
  h: { fontSize: 17, fontWeight: '800', color: C.ink, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  rowT: { flex: 1, fontWeight: '700', color: C.ink },
  chev: { fontSize: 22, color: C.muted },
});
