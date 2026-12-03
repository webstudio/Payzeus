import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from './storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { api, loadToken, saveToken, setLogoutHandler } from './api';
import { C } from './theme';

/* ---------------- Auth ---------------- */
const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [me, setMe] = useState(null);
  const [booting, setBooting] = useState(true);
  const [locked, setLocked] = useState(false);

  const refresh = useCallback(async () => {
    try { const d = await api('/auth/me'); setMe(d); return d; } catch { return null; }
  }, []);

  useEffect(() => {
    setLogoutHandler(() => setMe(null));
    (async () => {
      if (await loadToken()) {
        const d = await refresh();
        if (d) setLocked(true); // require biometrics / passcode on every cold start
      }
      setBooting(false);
    })();
  }, [refresh]);

  const signIn = async (t, phone) => {
    await saveToken(t);
    if (phone) await SecureStore.setItem('pz_phone', phone);
    setLocked(false);
    return refresh();
  };
  const signOut = async () => { await saveToken(null); await SecureStore.deleteItem('pz_bio_pin'); setMe(null); };

  return (
    <AuthCtx.Provider value={{ me, user: me?.user, accounts: me?.accounts || [], booting, locked, setLocked, refresh, signIn, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}
export const useAuth = () => useContext(AuthCtx);

/* ---------------- Biometrics ---------------- */
export async function biometricsAvailable() {
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}
export async function biometricPinEnabled() { return !!(await SecureStore.getItem('pz_bio_pin')); }
export async function enableBiometricPin(pin) { await SecureStore.setItem('pz_bio_pin', pin); }
export async function disableBiometricPin() { await SecureStore.deleteItem('pz_bio_pin'); }
export async function biometricPin(prompt = 'Confirm with biometrics') {
  const pin = await SecureStore.getItem('pz_bio_pin');
  if (!pin) return null;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: prompt, fallbackLabel: 'Use passcode' });
  return r.success ? pin : null;
}

/* ---------------- Passcode sheet + toasts ---------------- */
const UiCtx = createContext(null);

export function UiProvider({ children }) {
  const [req, setReq] = useState(null);
  const [pin, setPin] = useState('');
  const [toast, setToast] = useState(null);
  const resolver = useRef(null);
  const fade = useRef(new Animated.Value(0)).current;

  const showToast = (msg, kind = 'ok') => {
    setToast({ msg, kind });
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(2600),
      Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => setToast(null));
  };

  /** Resolve with the 4-digit passcode (via biometrics if enabled), or null if cancelled. */
  const askPin = async (title, subtitle) => {
    const bio = await biometricPin(title).catch(() => null);
    if (bio) return bio;
    return new Promise((resolve) => { resolver.current = resolve; setPin(''); setReq({ title, subtitle }); });
  };
  const close = (v) => { setReq(null); resolver.current?.(v); resolver.current = null; };
  const press = (k) => {
    const next = k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, 4);
    setPin(next);
    if (next.length === 4) setTimeout(() => close(next), 120);
  };

  return (
    <UiCtx.Provider value={{ askPin, toast: showToast }}>
      {children}
      <Modal visible={!!req} transparent animationType="slide" onRequestClose={() => close(null)}>
        <Pressable style={s.back} onPress={() => close(null)} />
        <View style={s.sheet}>
          <View style={s.grab} />
          <Text style={s.lock}>🔒</Text>
          <Text style={s.title}>{req?.title || 'Enter your passcode'}</Text>
          {!!req?.subtitle && <Text style={s.sub}>{req.subtitle}</Text>}
          <Dots n={pin.length} />
          <Keypad onPress={press} />
          <Pressable onPress={() => close(null)}><Text style={s.cancel}>Cancel</Text></Pressable>
        </View>
      </Modal>
      {toast && (
        <Animated.View pointerEvents="none" style={[s.toast, toast.kind === 'bad' && { backgroundColor: C.bad }, { opacity: fade }]}>
          <Text style={s.toastTxt}>{toast.msg}</Text>
        </Animated.View>
      )}
    </UiCtx.Provider>
  );
}
export const useUi = () => useContext(UiCtx);

export function Dots({ n, dark }) {
  return (
    <View style={s.dots}>
      {[0, 1, 2, 3].map((i) => <View key={i} style={[s.dot, dark && { borderColor: '#fff' }, i < n && { backgroundColor: dark ? '#fff' : C.navy }]} />)}
    </View>
  );
}

export function Keypad({ onPress, dark, extra }) {
  // extra: optional { label, onPress } shown bottom-left (e.g. Face ID button)
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', extra ? extra.label : '', '0', '⌫'];
  return (
    <View style={s.pad}>
      {keys.map((k, i) => (
        <Pressable key={i} disabled={!k} onPress={() => (i === 9 ? extra.onPress() : onPress(k))}
          style={({ pressed }) => [s.key, dark && { backgroundColor: 'rgba(255,255,255,.08)' }, !k && { opacity: 0 }, pressed && { opacity: 0.6 }]}>
          <Text style={[s.keyTxt, dark && { color: '#fff' }, i === 9 && { fontSize: 22 }]}>{k}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(11,21,48,.45)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36, alignItems: 'center' },
  grab: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 14 },
  lock: { fontSize: 28 },
  title: { fontSize: 19, fontWeight: '800', color: C.ink, marginTop: 8, textAlign: 'center' },
  sub: { color: C.muted, marginTop: 4, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 16, marginVertical: 22 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: C.navy },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 300, justifyContent: 'space-between', rowGap: 12 },
  key: { width: 92, height: 60, borderRadius: 18, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  keyTxt: { fontSize: 24, fontWeight: '700', color: C.ink },
  cancel: { color: C.sky, fontWeight: '700', marginTop: 16, fontSize: 16 },
  toast: { position: 'absolute', bottom: 100, alignSelf: 'center', backgroundColor: C.navy, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 999 },
  toastTxt: { color: '#fff', fontWeight: '700' },
});
