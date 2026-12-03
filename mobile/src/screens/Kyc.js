import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { post } from '../api';
import { useAuth, useUi } from '../context';
import { C } from '../theme';
import { Btn, Card, Err, Field, H1, Muted, Screen } from '../ui';

async function capture(front) {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  const opts = { quality: 0.5, base64: true, allowsEditing: !front, aspect: [4, 3], cameraType: front ? ImagePicker.CameraType.front : ImagePicker.CameraType.back };
  const r = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled) return null;
  const a = r.assets[0];
  return { uri: a.uri, data: `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` };
}

function Shot({ label, icon, value, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.shot, value && { borderColor: C.in, borderStyle: 'solid' }]}>
      {value ? <Image source={{ uri: value.uri }} style={s.img} /> : <><Text style={{ fontSize: 28 }}>{icon}</Text><Text style={s.shotT}>{label}</Text></>}
    </Pressable>
  );
}

export default function Kyc({ navigation }) {
  const { user, refresh } = useAuth();
  const { toast } = useUi();
  const [cnic, setCnic] = useState('');
  const [front, setFront] = useState(null);
  const [back, setBack] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fmt = (v) => { const d = v.replace(/\D/g, '').slice(0, 13); return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-'); };

  if (user.kycStatus === 'verified') return <Screen><Card style={{ alignItems: 'center' }}><Text style={{ fontSize: 40 }}>✅</Text><H1>You’re verified</H1><Muted>CNIC {user.cnic}</Muted></Card></Screen>;
  if (user.kycStatus === 'submitted') return <Screen><Card style={{ alignItems: 'center' }}><Text style={{ fontSize: 40 }}>⏳</Text><H1>Under review</H1><Muted>We’ll notify you soon.</Muted></Card></Screen>;

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      const d = await post('/auth/kyc', { cnic, cnicFront: front.data, cnicBack: back?.data, selfie: selfie.data });
      await refresh();
      toast(d.user.kycStatus === 'verified' ? 'You’re verified! 🎉' : 'Submitted for review');
      navigation.goBack();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Muted style={{ marginBottom: 16 }}>Required by the State Bank of Pakistan. Takes about 2 minutes.</Muted>
      {user.kycStatus === 'rejected' && <Err>Previous attempt: {user.kycNote || 'documents unclear'}. Please try again.</Err>}
      <Card>
        <Field label={user.isOverseas ? 'NICOP / POC number' : 'CNIC number'} placeholder="12345-1234567-1" keyboardType="number-pad" value={cnic} onChangeText={(t) => setCnic(fmt(t))} />
        <View style={s.row}>
          <Shot label="CNIC front" icon="🪪" value={front} onPress={async () => setFront((await capture(false)) || front)} />
          <Shot label="CNIC back" icon="🪪" value={back} onPress={async () => setBack((await capture(false)) || back)} />
          <Shot label="Selfie" icon="🤳" value={selfie} onPress={async () => setSelfie((await capture(true)) || selfie)} />
        </View>
        <Muted style={{ fontSize: 13 }}>✓ All 4 corners of the card visible{'\n'}✓ Face the camera in good light, no glasses</Muted>
        <Err>{err}</Err>
        <Btn title="Submit for verification" style={{ marginTop: 14 }} loading={busy} disabled={cnic.length < 15 || !front || !selfie} onPress={submit} />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginVertical: 12 },
  shot: { flex: 1, aspectRatio: 1, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shotT: { fontSize: 12, fontWeight: '700', color: C.ink, marginTop: 4 },
  img: { width: '100%', height: '100%' },
});
