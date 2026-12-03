import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as SecureStore from './storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { api, loadToken, saveToken, setLogoutHandler } from './api';
import { C, F } from './theme';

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
  const insets = useSafeAreaInsets();
  const native = Platform.OS !== 'web';

  const showToast = (msg, kind = 'ok') => {
    setToast({ msg, kind });
    if (native) Haptics.notificationAsync(kind === 'bad' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success).catch(() => {});
    fade.setValue(0);
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: native }),
      Animated.delay(2400),
      Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: native }),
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
    if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = k === 'del' ? pin.slice(0, -1) : (pin + k).slice(0, 4);
    setPin(next);
    if (next.length === 4) setTimeout(() => close(next), 140);
  };

  return (
    <UiCtx.Provider value={{ askPin, toast: showToast }}>
      {children}
      <Modal visible={!!req} transparent animationType="slide" onRequestClose={() => close(null)} statusBarTranslucent>
        <Pressable style={s.back} onPress={() => close(null)} />
        <View style={[s.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={s.grab} />
          <View style={s.lockI}><Ionicons name="lock-closed" size={24} color={C.navy} /></View>
          <Text style={s.title}>{req?.title || 'Enter your passcode'}</Text>
          {!!req?.subtitle && <Text style={s.sub}>{req.subtitle}</Text>}
          <Dots n={pin.length} />
          <Keypad onPress={press} />
          <Pressable onPress={() => close(null)} hitSlop={10}><Text style={s.cancel}>Cancel</Text></Pressable>
        </View>
      </Modal>
      {toast && (
        <Animated.View pointerEvents="none" style={[s.toast, { bottom: 100 + insets.bottom, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }, toast.kind === 'bad' && { backgroundColor: C.bad }]}>
          <Ionicons name={toast.kind === 'bad' ? 'alert-circle' : 'checkmark-circle'} size={18} color={toast.kind === 'bad' ? '#fff' : C.gold} />
          <Text style={s.toastTxt} numberOfLines={2}>{toast.msg}</Text>
        </Animated.View>
      )}
    </UiCtx.Provider>
  );
}
export const useUi = () => useContext(UiCtx);

export function Dots({ n, dark }) {
  return (
    <View style={s.dots}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={[s.dot, dark && { borderColor: 'rgba(255,255,255,.5)' }, i < n && { backgroundColor: dark ? C.gold : C.navy, borderColor: dark ? C.gold : C.navy, transform: [{ scale: 1.1 }] }]} />
      ))}
    </View>
  );
}

/** Numeric keypad. extra: optional { icon, onPress } in the bottom-left slot (e.g. fingerprint). */
export function Keypad({ onPress, dark, extra }) {
  const { width } = useWindowDimensions();
  const gap = 20;
  const key = Math.floor(Math.min(76, (width - 48 - gap * 2) / 3));
  const padW = key * 3 + gap * 2;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'extra', '0', 'del'];
  return (
    <View style={[s.pad, { width: padW }]}>
      {keys.map((k) => {
        const empty = k === 'extra' && !extra;
        return (
          <Pressable key={k} disabled={empty} accessibilityLabel={k === 'del' ? 'Delete' : k === 'extra' ? 'Use biometrics' : k}
            onPress={() => (k === 'extra' ? extra.onPress() : onPress(k))}
            style={({ pressed }) => [s.key, { width: key, height: key, borderRadius: key / 2 }, (k === 'del' || k === 'extra') && { backgroundColor: 'transparent' },
              dark && k !== 'del' && k !== 'extra' && { backgroundColor: 'rgba(255,255,255,.08)' }, empty && { opacity: 0 }, pressed && { opacity: 0.55, transform: [{ scale: 0.94 }] }]}>
            {k === 'del' ? <Ionicons name="backspace-outline" size={26} color={dark ? '#fff' : C.ink} />
              : k === 'extra' ? (extra ? <Ionicons name={extra.icon || 'finger-print'} size={30} color={dark ? C.gold : C.navy} /> : null)
              : <Text style={[s.keyTxt, { fontSize: key * 0.36 }, dark && { color: '#fff' }]}>{k}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(11,21,48,.5)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 24, paddingTop: 10, alignItems: 'center' },
  grab: { width: 42, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 16 },
  lockI: { width: 56, height: 56, borderRadius: 20, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.xb, fontSize: 20, color: C.ink, marginTop: 12, textAlign: 'center' },
  sub: { fontFamily: F.m, fontSize: 14, color: C.muted, marginTop: 4, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 18, marginVertical: 24 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: C.line },
  pad: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 14 },
  key: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  keyTxt: { fontFamily: F.b, color: C.ink },
  cancel: { fontFamily: F.b, color: C.sky, marginTop: 18, fontSize: 16 },
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: '90%', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.navy, paddingHorizontal: 18, paddingVertical: 13, borderRadius: 999, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  toastTxt: { fontFamily: F.b, color: '#fff', fontSize: 14, flexShrink: 1 },
});
