import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useUi } from '../context';
import { C } from '../theme';
import { Btn } from '../ui';

/** Scans PayZeus QR codes: payzeus://pay?phone=+92...&name=...&amount=... */
export default function Scan({ navigation }) {
  const [perm, requestPerm] = useCameraPermissions();
  const { toast } = useUi();
  const handled = useRef(false);

  const onScan = ({ data }) => {
    if (handled.current) return;
    const m = /^payzeus:\/\/pay\?(.+)$/.exec(data || '');
    if (!m) { toast('Not a PayZeus QR code', 'bad'); handled.current = true; setTimeout(() => { handled.current = false; }, 2000); return; }
    handled.current = true;
    const p = Object.fromEntries(m[1].split('&').map((kv) => kv.split('=').map(decodeURIComponent)));
    navigation.replace('Send', { tab: 'wallet', phone: p.phone, amount: p.amount });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {perm?.granted ? (
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />
      ) : (
        <View style={s.center}>
          <Text style={s.t}>Camera access needed to scan QR codes</Text>
          <Btn title="Allow camera" kind="gold" onPress={requestPerm} style={{ marginTop: 16, alignSelf: 'stretch' }} />
        </View>
      )}
      <SafeAreaView style={s.overlay} pointerEvents="box-none">
        <Pressable onPress={() => navigation.goBack()} style={s.close}><Text style={{ color: '#fff', fontSize: 18 }}>✕</Text></Pressable>
        <View style={s.frame} pointerEvents="none" />
        <Text style={s.t}>Point at a PayZeus QR code</Text>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 30 },
  close: { alignSelf: 'flex-start', marginLeft: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.15)', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 250, height: 250, borderWidth: 4, borderColor: C.gold, borderRadius: 28 },
  t: { color: '#fff', fontWeight: '700', fontSize: 16, textAlign: 'center' },
});
