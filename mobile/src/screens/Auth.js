import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from '../storage';
import { post } from '../api';
import { Dots, Keypad, biometricPin, biometricPinEnabled, useAuth } from '../context';
import { C, F, GRAD, phoneLocal, useR } from '../theme';
import { Avatar, Btn, CodeBoxes, Err, Field, Icon, Muted, Screen, Seg, T } from '../ui';

function Logo({ size = 44 }) {
  return <LinearGradient colors={GRAD.gold} style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: 'center', justifyContent: 'center' }}><Icon name="flash" size={size * 0.55} color={C.navy} /></LinearGradient>;
}
function Brand({ light }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Logo size={40} />
      <T v="h2" color={light ? '#fff' : C.ink} style={{ fontFamily: F.sb }}>Pay<T v="h2" color={light ? C.gold : C.gold2} style={{ fontFamily: F.xb }}>Zeus</T></T>
    </View>
  );
}

/** Stacked card illustration for the welcome screen. */
function HeroCards({ w }) {
  const cw = Math.min(w * 0.7, 300); const ch = cw / 1.586;
  return (
    <View style={{ height: ch * 1.5, alignItems: 'center', justifyContent: 'center' }}>
      <LinearGradient colors={['#2B4597', '#16224D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[s.heroCard, { width: cw, height: ch, transform: [{ translateX: -cw * 0.08 }, { translateY: -ch * 0.2 }, { rotate: '-10deg' }] }]}>
        <T v="bodyB" color="#fff">PayZeus</T>
        <View style={s.chip} />
        <T v="smB" color="#C6D0EE" style={{ letterSpacing: 2 }}>••••  ••••  ••••  7731</T>
      </LinearGradient>
      <LinearGradient colors={GRAD.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[s.heroCard, { position: 'absolute', width: cw, height: ch, transform: [{ translateX: cw * 0.08 }, { translateY: ch * 0.2 }, { rotate: '6deg' }] }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="bodyB" color={C.navy}>PayZeus</T><T v="xs" color={C.navy}>VIRTUAL</T></View>
        <Icon name="wifi" size={22} color={C.navy} style={{ transform: [{ rotate: '90deg' }], alignSelf: 'flex-end' }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <T v="smB" color={C.navy} style={{ letterSpacing: 2 }}>••••  4821</T>
          <View style={{ flexDirection: 'row' }}><View style={[s.mc, { backgroundColor: '#EB001B' }]} /><View style={[s.mc, { backgroundColor: '#F79E1B', marginLeft: -10, opacity: 0.9 }]} /></View>
        </View>
      </LinearGradient>
      <View style={[s.float, { left: 0, top: ch * 0.02 }]}><Icon name="checkmark-circle" size={16} color={C.in} /><T v="xs">Rs. 5,000 sent · free</T></View>
      <View style={[s.float, { right: 0, bottom: 0 }]}><Icon name="snow" size={16} color={C.sky} /><T v="xs">Card frozen</T></View>
    </View>
  );
}

export function Welcome({ navigation }) {
  const { width, height, pad, maxW } = useR();
  const compact = height < 700;
  const big = compact ? 34 : 40;
  return (
    <LinearGradient colors={GRAD.navy} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, width: '100%', maxWidth: maxW, alignSelf: 'center', padding: pad + 6, justifyContent: 'space-between' }}>
          <Brand light />
          {!compact && <HeroCards w={Math.min(width, maxW)} />}
          <View>
            <T v="display" color="#fff" style={{ fontSize: big, lineHeight: big * 1.15, letterSpacing: -1 }}>Money,{'\n'}made <T v="display" color={C.gold} style={{ fontSize: big, lineHeight: big * 1.15 }}>simple.</T></T>
            <T v="body" color="#AEB8D9" style={{ marginTop: 12 }}>Free transfers, a free virtual card, bills, top-ups and a USD account for freelancers.</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
              {[['shield-checkmark', 'Secure'], ['flash', 'Instant'], ['pricetag', 'Zero fees']].map(([i, l]) => (
                <View key={l} style={s.tag}><Icon name={i} size={14} color={C.gold} /><T v="xs" color="#fff">{l}</T></View>
              ))}
            </View>
          </View>
          <View style={{ gap: 12, marginTop: 16 }}>
            <Btn title="Open free account" kind="gold" iconRight="arrow-forward" onPress={() => navigation.navigate('Signup')} />
            <Btn title="I already have an account" kind="outline" onPress={() => navigation.navigate('Login')} />
            <T v="xs" color="#6B7AA6" center>Developed by Grouper Logic</T>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const DemoHint = () => (
  <View style={s.demo}>
    <Icon name="information-circle" size={18} color={C.sky} />
    <View style={{ flex: 1 }}>
      <T v="smB">Demo accounts</T>
      <Muted>Personal 03001234567 · 1111{'\n'}Business 03111234567 · 2222</Muted>
    </View>
  </View>
);

export function Login({ navigation }) {
  const { signIn } = useAuth();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState('login');
  const [otp, setOtp] = useState('');
  const [dev, setDev] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { SecureStore.getItem('pz_phone').then((p) => p && setPhone(phoneLocal(p))).catch(() => {}); }, []);
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const login = (p = pin) => run(async () => { const d = await post('/auth/login', { phone, pin: p }); await signIn(d.token, d.user.phone); });

  return (
    <Screen bg="#fff">
      <View style={s.headIcon}><Icon name={mode === 'login' ? 'log-in-outline' : 'key-outline'} size={26} color={C.navy} /></View>
      <T v="h1">{mode === 'login' ? 'Welcome back' : 'Reset passcode'}</T>
      <Muted style={{ marginTop: 6, marginBottom: 24 }}>{mode === 'login' ? 'Sign in with your mobile number and 4-digit passcode.' : 'We’ll send a 6-digit code to your number.'}</Muted>
      <Field label="Mobile number" icon="call-outline" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoComplete="tel" />
      {mode === 'login' && <>
        <T v="smB" color={C.ink2} style={{ marginBottom: 10 }}>Passcode</T>
        <CodeBoxes value={pin} onChange={(v) => { setPin(v); if (v.length === 4 && phone.length >= 10) login(v); }} />
      </>}
      {mode === 'reset' && <>
        <T v="smB" color={C.ink2} style={{ marginBottom: 10 }}>6-digit code</T>
        <CodeBoxes value={otp} onChange={setOtp} length={6} secure={false} autoFocus />
        {!!dev && <Muted style={{ textAlign: 'center', marginTop: -6, marginBottom: 14 }}>Demo code: {dev}</Muted>}
        <T v="smB" color={C.ink2} style={{ marginBottom: 10 }}>New passcode</T>
        <CodeBoxes value={pin} onChange={setPin} />
      </>}
      <Err>{err}</Err>
      {mode === 'login' && <Btn title="Sign in" loading={busy} disabled={pin.length < 4 || phone.length < 10} onPress={() => login()} />}
      {mode === 'forgot' && <Btn title="Send code" loading={busy} disabled={phone.length < 10} onPress={() => run(async () => { const d = await post('/auth/otp/request', { phone }); setDev(d.devCode || ''); setMode('reset'); })} />}
      {mode === 'reset' && <Btn title="Reset & sign in" loading={busy} disabled={otp.length < 6 || pin.length < 4}
        onPress={() => run(async () => { await post('/auth/reset-pin', { phone, otp, pin }); const d = await post('/auth/login', { phone, pin }); await signIn(d.token, d.user.phone); })} />}
      <Pressable onPress={() => { setErr(''); setPin(''); setMode(mode === 'login' ? 'forgot' : 'login'); }} style={{ padding: 14 }}><T v="bodyB" color={C.sky} center>{mode === 'login' ? 'Forgot passcode?' : 'Back to sign in'}</T></Pressable>
      <DemoHint />
      <Pressable onPress={() => navigation.replace('Signup')} style={{ padding: 16 }}><T v="body" color={C.muted} center>New to PayZeus? <T v="bodyB" color={C.sky}>Open an account</T></T></Pressable>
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
  const STEPS = [
    ['call-outline', 'Your mobile number', 'We’ll text you a code to confirm it’s yours.'],
    ['chatbubble-ellipses-outline', 'Enter the code', `Sent to ${f.phone}`],
    ['person-outline', 'About you', 'Use your name exactly as on your CNIC.'],
    ['lock-closed-outline', 'Create a passcode', 'You’ll use it to sign in and approve payments.'],
  ];
  const [ic, title, sub] = STEPS[step];

  return (
    <Screen bg="#fff">
      <View style={s.stepper}>{[0, 1, 2, 3].map((i) => <View key={i} style={[s.step, i <= step && { backgroundColor: C.gold2 }]} />)}</View>
      <View style={s.headIcon}><Icon name={ic} size={26} color={C.navy} /></View>
      <T v="h1">{title}</T>
      <Muted style={{ marginTop: 6, marginBottom: 22 }}>{sub}</Muted>

      {step === 0 && <>
        <Seg items={[['personal', 'Personal'], ['business', 'Business']]} value={f.accountType} onChange={set('accountType')} />
        <Field label="Mobile number" icon="call-outline" hint="Overseas? Use your international number (+44…, +971…)" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} autoFocus />
        <Err>{err}</Err>
        <Btn title="Send code" iconRight="arrow-forward" loading={busy} disabled={f.phone.length < 10} onPress={sendOtp} />
      </>}
      {step === 1 && <>
        <CodeBoxes value={f.otp} onChange={(v) => { set('otp')(v); if (v.length === 6) setStep(2); }} length={6} secure={false} autoFocus />
        {!!dev && <View style={s.devCode}><Icon name="flask-outline" size={16} color="#8A5A00" /><T v="smB" color="#8A5A00">Demo mode — your code is {dev}</T></View>}
        <Btn title="Continue" disabled={f.otp.length < 6} onPress={() => setStep(2)} />
        <Pressable onPress={sendOtp} style={{ padding: 14 }}><T v="bodyB" color={C.sky} center>Resend code</T></Pressable>
      </>}
      {step === 2 && <>
        <Field label="Full name (as on CNIC)" icon="person-outline" value={f.fullName} onChangeText={set('fullName')} autoFocus autoComplete="name" />
        <Field label="Email (optional)" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" value={f.email} onChangeText={set('email')} />
        {f.accountType === 'business' && <Field label="Business name" icon="storefront-outline" value={f.businessName} onChangeText={set('businessName')} />}
        <Btn title="Continue" iconRight="arrow-forward" disabled={f.fullName.trim().length < 3 || (f.accountType === 'business' && !f.businessName)} onPress={() => setStep(3)} />
      </>}
      {step === 3 && <>
        <T v="smB" color={C.ink2} style={{ marginBottom: 10 }}>Passcode</T>
        <CodeBoxes value={f.pin} onChange={set('pin')} autoFocus />
        <T v="smB" color={C.ink2} style={{ marginBottom: 10 }}>Confirm passcode</T>
        <CodeBoxes value={f.pin2} onChange={set('pin2')} />
        <Err>{err}</Err>
        <Btn title="Create account" loading={busy} disabled={f.pin.length < 4 || f.pin2.length < 4}
          onPress={() => run(async () => {
            if (f.pin !== f.pin2) throw new Error('Passcodes do not match');
            const d = await post('/auth/register', f);
            await signIn(d.token, d.user.phone);
          })} />
        <Muted style={{ textAlign: 'center', marginTop: 12 }}>By continuing you agree to the Terms & Privacy Policy.</Muted>
      </>}
      {step > 0 && <Pressable onPress={() => { setErr(''); setStep(step - 1); }} style={{ padding: 14 }}><T v="bodyB" color={C.muted} center>Back</T></Pressable>}
      {step === 0 && <Pressable onPress={() => navigation.replace('Login')} style={{ padding: 16 }}><T v="body" color={C.muted} center>Have an account? <T v="bodyB" color={C.sky}>Sign in</T></T></Pressable>}
    </Screen>
  );
}

/** Shown on cold start when a session exists: unlock with biometrics or passcode. */
export function Unlock() {
  const { user, signIn, signOut } = useAuth();
  const { maxW, height } = useR();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [bio, setBio] = useState(false);

  const submit = async (p) => {
    setErr('');
    try { const d = await post('/auth/login', { phone: user.phone, pin: p }); await signIn(d.token, d.user.phone); }
    catch (e) { setErr(e.message); setPin(''); }
  };
  const tryBio = async () => { const p = await biometricPin('Unlock PayZeus').catch(() => null); if (p) submit(p); };
  useEffect(() => { biometricPinEnabled().then((on) => { setBio(on); if (on) tryBio(); }).catch(() => {}); }, []);
  const press = (k) => { const n = k === 'del' ? pin.slice(0, -1) : (pin + k).slice(0, 4); setPin(n); if (n.length === 4) submit(n); };

  return (
    <LinearGradient colors={GRAD.navy} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, width: '100%', maxWidth: maxW, alignSelf: 'center', alignItems: 'center', justifyContent: 'space-evenly', padding: 20 }}>
          <View style={{ alignItems: 'center' }}>
            <Avatar name={user.fullName} size={height < 700 ? 64 : 76} style={{ borderWidth: 3, borderColor: 'rgba(255,255,255,.2)' }} />
            <T v="h2" color="#fff" style={{ marginTop: 14 }}>Hi, {user.fullName.split(' ')[0]}</T>
            <T v="sm" color="#AEB8D9" style={{ marginTop: 4 }}>Enter your passcode to unlock</T>
            <Dots n={pin.length} dark />
            {!!err && <T v="smB" color="#FF9A9A" center>{err}</T>}
          </View>
          <Keypad dark onPress={press} extra={bio ? { icon: 'finger-print', onPress: tryBio } : null} />
          <Pressable onPress={signOut} hitSlop={10}><T v="bodyB" color="#AEB8D9">Not you? Sign out</T></Pressable>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  heroCard: { borderRadius: 22, padding: 18, justifyContent: 'space-between', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
  chip: { width: 40, height: 30, borderRadius: 7, backgroundColor: '#E9C46A', opacity: 0.85 },
  mc: { width: 24, height: 24, borderRadius: 12 },
  float: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,.12)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  headIcon: { width: 56, height: 56, borderRadius: 20, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  stepper: { flexDirection: 'row', gap: 6, marginBottom: 22 },
  step: { flex: 1, height: 5, borderRadius: 3, backgroundColor: C.line },
  demo: { flexDirection: 'row', gap: 10, backgroundColor: C.skySoft, padding: 14, borderRadius: 16, marginTop: 6 },
  devCode: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFBEF', padding: 12, borderRadius: 14, marginBottom: 14 },
});
