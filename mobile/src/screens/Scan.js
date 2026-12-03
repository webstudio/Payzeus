import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useUi } from '../context';
import { C, useR } from '../theme';
import { Btn, Icon, T } from '../ui';

/** Scans PayZeus QR codes: payzeus://pay?phone=+92...&name=...&amount=... */
export default function Scan({ navigation }) {
  const [perm, requestPerm] = useCameraPermissions();
  const { toast } = useUi();
  const { width } = useR();
  const handled = useRef(false);
  const box = Math.min(260, width - 100);

  const onScan = ({ data }) => {
    if (handled.current) return;
    const m = /^payzeus:\/\/pay\?(.+)$/.exec(data || '');
    handled.current = true;
    if (!m) { toast('Not a PayZeus QR code', 'bad'); setTimeout(() => { handled.current = false; }, 2000); return; }
    const p = Object.fromEntries(m[1].split('&').map((kv) => kv.split('=').map(decodeURIComponent)));
    navigation.replace('Send', { tab: 'wallet', phone: p.phone, amount: p.amount });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar style="light" />
      {perm?.granted && <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />}
      <SafeAreaView style={s.overlay}>
        <View style={s.top}>
          <Pressable onPress={() => navigation.goBack()} style={s.close} accessibilityLabel="Close"><Icon name="close" size={22} color="#fff" /></Pressable>
          <T v="h3" color="#fff">Scan to pay</T>
          <View style={{ width: 44 }} />
        </View>
        {perm?.granted ? (
          <View style={{ width: box, height: box }}>
            {[['top', 'left'], ['top', 'right'], ['bottom', 'left'], ['bottom', 'right']].map(([v, h]) => (
              <View key={v + h} style={[s.corner, { [v]: 0, [h]: 0, [`border${v[0].toUpperCase() + v.slice(1)}Width`]: 5, [`border${h[0].toUpperCase() + h.slice(1)}Width`]: 5 }]} />
            ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingHorizontal: 30 }}>
            <View style={s.camI}><Icon name="camera" size={34} color={C.navy} /></View>
            <T v="h3" color="#fff" center>Allow camera access</T>
            <T v="sm" color="#AEB8D9" center style={{ marginTop: 6 }}>We use the camera only to scan payment QR codes.</T>
            <Btn title="Allow camera" kind="gold" onPress={requestPerm} style={{ marginTop: 18, alignSelf: 'stretch' }} />
          </View>
        )}
        <T v="smB" color="#fff" center style={{ paddingHorizontal: 30 }}>Point your camera at a PayZeus QR code</T>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingHorizontal: 20 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.15)', alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: 46, height: 46, borderColor: C.gold, borderRadius: 6 },
  camI: { width: 72, height: 72, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
});
