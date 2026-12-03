import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { post } from '../api';
import { useAuth, useUi } from '../context';
import { C, F, useR } from '../theme';
import { Btn, Card, Empty, Err, Field, Icon, Muted, Screen, T, tap } from '../ui';

async function capture(front) {
  const perm = await ImagePicker.requestCameraPermissionsAsync().catch(() => ({ granted: false }));
  const opts = { quality: 0.5, base64: true, allowsEditing: !front, aspect: [4, 3], cameraType: front ? ImagePicker.CameraType.front : ImagePicker.CameraType.back };
  const r = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled) return null;
  const a = r.assets[0];
  return { uri: a.uri, data: `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` };
}

function Shot({ label, icon, value, onPress, w }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={[s.shot, { width: w, height: w * 1.05 }, value && { borderColor: C.in, borderStyle: 'solid' }]}>
      {value ? (
        <>
          <Image source={{ uri: value.uri }} style={s.img} />
          <View style={s.ok}><Icon name="checkmark" size={14} color="#fff" /></View>
        </>
      ) : (
        <>
          <View style={s.shotI}><Icon name={icon} size={24} color={C.navy} /></View>
          <T v="xs" center style={{ fontFamily: F.b }}>{label}</T>
        </>
      )}
    </Pressable>
  );
}

export default function Kyc({ navigation }) {
  const { user, refresh } = useAuth();
  const { toast } = useUi();
  const { contentW, pad } = useR();
  const [cnic, setCnic] = useState('');
  const [front, setFront] = useState(null);
  const [back, setBack] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fmt = (v) => { const d = v.replace(/\D/g, '').slice(0, 13); return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-'); };
  const w = (contentW - pad * 2 - 36 - 20) / 3;

  if (user.kycStatus === 'verified') return <Screen><Card><Empty icon="shield-checkmark" title="You’re verified" text={`CNIC ${user.cnic}`} /></Card></Screen>;
  if (user.kycStatus === 'submitted') return <Screen><Card><Empty icon="time-outline" title="Under review" text="We’re checking your documents and will notify you soon." /></Card></Screen>;

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      const d = await post('/auth/kyc', { cnic, cnicFront: front.data, cnicBack: back?.data, selfie: selfie.data });
      await refresh();
      toast(d.user.kycStatus === 'verified' ? 'You’re verified!' : 'Submitted for review');
      navigation.goBack();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const steps = [['CNIC number', cnic.length >= 15], ['Photos of your CNIC', !!front], ['A selfie', !!selfie]];

  return (
    <Screen>
      <Card style={{ backgroundColor: C.skySoft }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Icon name="shield-checkmark" size={22} color={C.sky} />
          <View style={{ flex: 1 }}><T v="bodyB">Takes about 2 minutes</T><Muted>Required by the State Bank of Pakistan for every account.</Muted></View>
        </View>
        <View style={{ marginTop: 12, gap: 6 }}>
          {steps.map(([l, ok]) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={ok ? C.in : C.faint} /><T v="sm" color={ok ? C.ink : C.muted}>{l}</T>
            </View>
          ))}
        </View>
      </Card>
      {user.kycStatus === 'rejected' && <Err>Previous attempt: {user.kycNote || 'documents unclear'}. Please try again.</Err>}
      <Card>
        <Field label={user.isOverseas ? 'NICOP / POC number' : 'CNIC number'} icon="id-card-outline" placeholder="12345-1234567-1" keyboardType="number-pad" value={cnic} onChangeText={(t) => setCnic(fmt(t))} />
        <View style={s.row}>
          <Shot w={w} label="CNIC front" icon="id-card" value={front} onPress={async () => setFront((await capture(false)) || front)} />
          <Shot w={w} label="CNIC back" icon="card" value={back} onPress={async () => setBack((await capture(false)) || back)} />
          <Shot w={w} label="Selfie" icon="happy-outline" value={selfie} onPress={async () => setSelfie((await capture(true)) || selfie)} />
        </View>
        <Muted>Place the card on a dark surface with all 4 corners visible. For the selfie, face the camera in good light.</Muted>
        <Err>{err}</Err>
        <Btn title="Submit for verification" icon="shield-checkmark" style={{ marginTop: 16 }} loading={busy} disabled={cnic.length < 15 || !front || !selfie} onPress={submit} />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginVertical: 12, justifyContent: 'space-between' },
  shot: { borderWidth: 2, borderStyle: 'dashed', borderColor: C.line, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', gap: 8, padding: 6, backgroundColor: '#F8F9FC' },
  shotI: { width: 46, height: 46, borderRadius: 16, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', height: '100%', position: 'absolute' },
  ok: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.in, alignItems: 'center', justifyContent: 'center' },
});
