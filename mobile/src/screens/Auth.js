import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from '../storage';
import { post } from '../api';
import { Dots, Keypad, biometricPin, biometricPinEnabled, useAuth } from '../context';
import { C, phoneLocal } from '../theme';
import { Btn, Err, Field, H1, Muted, Screen, Seg } from '../ui';

export function Welcome({ navigation }) {
  return (
    <View style={s.welcome}>
      <SafeAreaView style={{ flex: 1, padding: 26, justifyContent: 'space-between' }}>
        <View style={s.brandRow}><View style={s.logo}><Text style={{ fontSize: 22 }}>⚡</Text></View><Text style={s.brand}>Pay<Text style={{ color: C.gold }}>Zeus</Text></Text></View>
        <View>
          <Text style={s.hero}>Money,{'\n'}made <Text style={{ color: C.gold }}>simple.</Text></Text>
          <Text style={s.heroSub}>Free transfers, a free virtual card, bills, top-ups and a USD account for freelancers.</Text>
          {['Open an account in 2 minutes', 'Free transfers to any bank', 'Freeze your card in one tap'].map((t) => (
            <Text key={t} style={s.tick}>✓  {t}</Text>
          ))}
        </View>
        <View style={{ gap: 12 }}>
          <Btn title="Open free account" kind="gold" onPress={() => navigation.navigate('Signup')} />
          <Btn title="I already have an account" kind="outline" onPress={() => navigation.navigate('Login')} />
          <Text style={s.credit}>Developed by Grouper Logic</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

export function Login({ navigation }) {
  const { signIn } = useAuth();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState('login');
  const [otp, setOtp] = useState('');
  const [dev, setDev] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { SecureStore.getItem('pz_phone').then((p) => p && setPhone(phoneLocal(p))); }, []);
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  return (
    <Screen>
      <H1>{mode === 'login' ? 'Welcome back' : 'Reset passcode'}</H1>
      <Muted style={{ marginBottom: 20 }}>{mode === 'login' ? 'Sign in with your mobile number and passcode.' : 'We’ll send a code to your number.'}</Muted>
      <Field label="Mobile number" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      {mode === 'login' && <Field label="Passcode" secureTextEntry keyboardType="number-pad" maxLength={4} value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ''))} style={s.pinIn} />}
      {mode === 'reset' && <>
        <Field label="6-digit code" hint={dev && `Demo mode code: ${dev}`} keyboardType="number-pad" maxLength={6} value={otp} onChangeText={setOtp} />
        <Field label="New passcode" secureTextEntry keyboardType="number-pad" maxLength={4} value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ''))} style={s.pinIn} />
      </>}
      <Err>{err}</Err>
      {mode === 'login' && <Btn title="Sign in" loading={busy} disabled={pin.length < 4 || phone.length < 10}
        onPress={() => run(async () => { const d = await post('/auth/login', { phone, pin }); await signIn(d.token, d.user.phone); })} />}
      {mode === 'forgot' && <Btn title="Send code" loading={busy} onPress={() => run(async () => { const d = await post('/auth/otp/request', { phone }); setDev(d.devCode || ''); setMode('reset'); })} />}
      {mode === 'reset' && <Btn title="Reset & sign in" loading={busy} disabled={otp.length < 6 || pin.length < 4}
        onPress={() => run(async () => { await post('/auth/reset-pin', { phone, otp, pin }); const d = await post('/auth/login', { phone, pin }); await signIn(d.token, d.user.phone); })} />}
      <Pressable onPress={() => setMode(mode === 'login' ? 'forgot' : 'login')}><Text style={s.link}>{mode === 'login' ? 'Forgot passcode?' : 'Back to sign in'}</Text></Pressable>
      <Pressable onPress={() => navigation.replace('Signup')}><Text style={[s.link, { color: C.muted }]}>New here? <Text style={{ color: C.sky }}>Open an account</Text></Text></Pressable>
      <View style={s.demo}><Text style={s.demoTxt}>Demo: 03001234567 / 1111 · Business 03111234567 / 2222</Text></View>
    </Screen>
  );
}

export function Signup({ navigation }) {
  const { signIn } = useAuth();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ phone: '', otp: '', fullName: '', email: '', accountType: 'personal', businessName: '', pin: '', pin2: '' });
  const [dev, setDev] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const sendOtp = () => run(async () => {
    const d = await post('/auth/otp/request', { phone: f.phone });
    if (d.exists) throw new Error('This number already has an account. Please sign in.');
    setDev(d.devCode || ''); setStep(1);
  });
  const titles = ['Open your account', 'Enter the code', 'About you', 'Create a passcode'];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={s.stepper}>{[0, 1, 2, 3].map((i) => <View key={i} style={[s.step, i <= step && { backgroundColor: C.gold2 }]} />)}</View>
        <H1>{titles[step]}</H1>
        {step === 0 && <>
          <Seg items={[['personal', 'Personal'], ['business', 'Business']]} value={f.accountType} onChange={set('accountType')} />
          <Field label="Mobile number" hint="Overseas? Use your international number (+44…, +971…)" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} autoFocus />
          <Err>{err}</Err>
          <Btn title="Send code" loading={busy} disabled={f.phone.length < 10} onPress={sendOtp} />
        </>}
        {step === 1 && <>
          <Muted style={{ marginBottom: 16 }}>We sent a 6-digit code to {f.phone}.</Muted>
          <Field hint={dev && `Demo mode — your code is ${dev}`} keyboardType="number-pad" maxLength={6} value={f.otp} onChangeText={set('otp')} style={s.otp} autoFocus />
          <Btn title="Continue" disabled={f.otp.length < 6} onPress={() => setStep(2)} />
          <Pressable onPress={sendOtp}><Text style={s.link}>Resend code</Text></Pressable>
        </>}
        {step === 2 && <>
          <Field label="Full name (as on CNIC)" value={f.fullName} onChangeText={set('fullName')} autoFocus />
          <Field label="Email (optional)" keyboardType="email-address" autoCapitalize="none" value={f.email} onChangeText={set('email')} />
          {f.accountType === 'business' && <Field label="Business name" value={f.businessName} onChangeText={set('businessName')} />}
          <Btn title="Continue" disabled={f.fullName.trim().length < 3 || (f.accountType === 'business' && !f.businessName)} onPress={() => setStep(3)} />
        </>}
        {step === 3 && <>
          <Muted style={{ marginBottom: 16 }}>You’ll use this 4-digit passcode to sign in and approve payments.</Muted>
          <Field label="Passcode" secureTextEntry keyboardType="number-pad" maxLength={4} value={f.pin} onChangeText={(t) => set('pin')(t.replace(/\D/g, ''))} style={s.pinIn} />
          <Field label="Confirm passcode" secureTextEntry keyboardType="number-pad" maxLength={4} value={f.pin2} onChangeText={(t) => set('pin2')(t.replace(/\D/g, ''))} style={s.pinIn} />
          <Err>{err}</Err>
          <Btn title="Create account" loading={busy} disabled={f.pin.length < 4 || f.pin2.length < 4}
            onPress={() => run(async () => {
              if (f.pin !== f.pin2) throw new Error('Passcodes do not match');
              const d = await post('/auth/register', f);
              await signIn(d.token, d.user.phone);
            })} />
          <Muted style={{ fontSize: 12, marginTop: 10, textAlign: 'center' }}>By continuing you agree to the Terms & Privacy Policy.</Muted>
        </>}
        {step > 0 && <Pressable onPress={() => { setErr(''); setStep(step - 1); }}><Text style={s.link}>← Back</Text></Pressable>}
        {step === 0 && <Pressable onPress={() => navigation.replace('Login')}><Text style={[s.link, { color: C.muted }]}>Have an account? <Text style={{ color: C.sky }}>Sign in</Text></Text></Pressable>}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** Shown on cold start when a session exists: unlock with biometrics or passcode. */
export function Unlock() {
  const { user, signIn, signOut } = useAuth();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [bio, setBio] = useState(false);

  const tryBio = async () => { const p = await biometricPin('Unlock PayZeus').catch(() => null); if (p) submit(p); };
  useEffect(() => { biometricPinEnabled().then((on) => { setBio(on); if (on) tryBio(); }).catch(() => {}); }, []);

  const submit = async (p) => {
    setErr('');
    try { const d = await post('/auth/login', { phone: user.phone, pin: p }); await signIn(d.token, d.user.phone); }
    catch (e) { setErr(e.message); setPin(''); }
  };
  const press = (k) => { const n = k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, 4); setPin(n); if (n.length === 4) submit(n); };

  return (
    <View style={s.welcome}>
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View style={[s.logo, { width: 64, height: 64, borderRadius: 20 }]}><Text style={{ fontSize: 32 }}>⚡</Text></View>
        <Text style={[s.brand, { marginTop: 14 }]}>Hi, {user.fullName.split(' ')[0]}</Text>
        <Text style={{ color: '#AEB8D9', marginTop: 4 }}>Enter your passcode</Text>
        <Dots n={pin.length} dark />
        {!!err && <Text style={{ color: '#FF8A8A', marginBottom: 10 }}>{err}</Text>}
        <Keypad dark onPress={press} extra={bio ? { label: '👆', onPress: tryBio } : null} />
        <Pressable onPress={signOut}><Text style={[s.link, { color: '#AEB8D9' }]}>Not you? Sign out</Text></Pressable>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  welcome: { flex: 1, backgroundColor: C.navy },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.navy2, alignItems: 'center', justifyContent: 'center' },
  brand: { color: '#fff', fontSize: 24, fontWeight: '800' },
  hero: { color: '#fff', fontSize: 52, fontWeight: '800', letterSpacing: -1.5, lineHeight: 56 },
  heroSub: { color: '#AEB8D9', fontSize: 16, lineHeight: 24, marginTop: 14, marginBottom: 18 },
  tick: { color: '#fff', fontWeight: '600', marginVertical: 5 },
  credit: { color: '#6B7AA6', textAlign: 'center', fontSize: 12 },
  link: { color: C.sky, fontWeight: '700', textAlign: 'center', marginTop: 18, fontSize: 15 },
  pinIn: { fontSize: 26, letterSpacing: 14, textAlign: 'center', fontWeight: '800' },
  otp: { fontSize: 28, letterSpacing: 12, textAlign: 'center', fontWeight: '800', height: 62 },
  stepper: { flexDirection: 'row', gap: 6, marginBottom: 20 },
  step: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.line },
  demo: { marginTop: 24, padding: 12, backgroundColor: '#fff', borderRadius: 12 },
  demoTxt: { color: C.muted, fontSize: 12, textAlign: 'center' },
});
