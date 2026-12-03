import logo from '../logo.svg';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { post } from '../api';
import { useAuth } from '../auth';
import { Field } from '../components/ui';

function AuthShell({ title, subtitle, children, step, steps }) {
  return (
    <div className="auth">
      <div className="auth-art">
        <Link to="/" className="brand light"><img src={logo} alt="" /> <span>Pay<b>Zeus</b></span></Link>
        <h2>Free transfers. Free virtual card. Zero hassle.</h2>
        <p>Join thousands of Pakistanis managing money the simple way.</p>
      </div>
      <div className="auth-box">
        {steps && <div className="stepper">{Array.from({ length: steps }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>}
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

function PinBoxes({ value, onChange, autoFocus }) {
  return <input className="pin-input" type="password" inputMode="numeric" maxLength={4} autoFocus={autoFocus} placeholder="••••"
    value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} />;
}

export function Login() {
  const { signIn } = useAuth();
  const nav = useNavigate();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState('login'); // login | forgot | reset
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  const login = (e) => { e.preventDefault(); run(async () => { const d = await post('/auth/login', { phone, pin }); const me = await signIn(d.token); nav(me?.user.role === 'admin' ? '/admin' : '/app'); }); };
  const sendOtp = (e) => { e.preventDefault(); run(async () => { const d = await post('/auth/otp/request', { phone }); setDevCode(d.devCode || ''); setMode('reset'); }); };
  const reset = (e) => { e.preventDefault(); run(async () => { await post('/auth/reset-pin', { phone, otp, pin }); const d = await post('/auth/login', { phone, pin }); await signIn(d.token); nav('/app'); }); };

  return (
    <AuthShell title={mode === 'login' ? 'Welcome back' : 'Reset passcode'} subtitle={mode === 'login' ? 'Sign in with your mobile number and 4-digit passcode.' : 'We’ll send a code to your number.'}>
      {mode === 'login' && (
        <form onSubmit={login}>
          <Field label="Mobile number"><input autoFocus placeholder="03XX XXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label="Passcode"><PinBoxes value={pin} onChange={setPin} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy || pin.length < 4}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot passcode?</button>
          <p className="demo">Demo: <b>03001234567</b> / 1111 · Business <b>03111234567</b> / 2222 · Admin <b>03000000000</b> / 1234</p>
        </form>
      )}
      {mode === 'forgot' && (
        <form onSubmit={sendOtp}>
          <Field label="Mobile number"><input autoFocus placeholder="03XX XXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy}>Send code</button>
          <button type="button" className="link" onClick={() => setMode('login')}>Back to sign in</button>
        </form>
      )}
      {mode === 'reset' && (
        <form onSubmit={reset}>
          <Field label="6-digit code" hint={devCode && `Demo mode code: ${devCode}`}><input autoFocus inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} /></Field>
          <Field label="New passcode"><PinBoxes value={pin} onChange={setPin} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy || otp.length < 6 || pin.length < 4}>Reset & sign in</button>
        </form>
      )}
      <p className="switch">New here? <Link to="/signup">Open a free account</Link></p>
    </AuthShell>
  );
}

export function Signup() {
  const { signIn } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ phone: '', otp: '', fullName: '', email: '', accountType: params.get('type') === 'business' ? 'business' : 'personal', businessName: '', businessCategory: '', pin: '', pin2: '' });
  const [devCode, setDevCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: typeof e === 'string' ? e : e.target.value });
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  const sendOtp = (e) => { e?.preventDefault(); run(async () => {
    const d = await post('/auth/otp/request', { phone: f.phone });
    if (d.exists) throw new Error('This number already has an account. Please sign in.');
    setDevCode(d.devCode || ''); setStep(1);
  }); };

  const create = (e) => { e.preventDefault(); run(async () => {
    if (f.pin !== f.pin2) throw new Error('Passcodes do not match');
    const d = await post('/auth/register', f);
    await signIn(d.token); nav('/app/verify');
  }); };

  const titles = ['Open your free account', 'Enter the code', 'About you', 'Create a passcode'];
  const subs = ['Pakistani or international mobile number.', `We sent a 6-digit code to ${f.phone}.`, 'Use your name exactly as on your CNIC.', 'You’ll use this 4-digit passcode to sign in and approve payments.'];

  return (
    <AuthShell title={titles[step]} subtitle={subs[step]} step={step} steps={4}>
      {step === 0 && (
        <form onSubmit={sendOtp}>
          <div className="seg">{['personal', 'business'].map((t) => <button type="button" key={t} className={f.accountType === t ? 'on' : ''} onClick={() => set('accountType')(t)}>{t === 'personal' ? 'Personal' : 'Business'}</button>)}</div>
          <Field label="Mobile number" hint="Overseas Pakistanis can use an international number (+44…, +971…)"><input autoFocus placeholder="03XX XXXXXXX" value={f.phone} onChange={set('phone')} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy || f.phone.length < 10}>{busy ? 'Sending…' : 'Send code'}</button>
        </form>
      )}
      {step === 1 && (
        <form onSubmit={(e) => { e.preventDefault(); if (f.otp.length === 6) setStep(2); }}>
          <Field label="Verification code" hint={devCode && `Demo mode — your code is ${devCode}`}><input autoFocus className="otp" inputMode="numeric" maxLength={6} value={f.otp} onChange={(e) => setF({ ...f, otp: e.target.value.replace(/\D/g, '') })} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={f.otp.length < 6}>Continue</button>
          <button type="button" className="link" onClick={sendOtp}>Resend code</button>
        </form>
      )}
      {step === 2 && (
        <form onSubmit={(e) => { e.preventDefault(); setStep(3); }}>
          <Field label="Full name (as on CNIC)"><input autoFocus required minLength={3} value={f.fullName} onChange={set('fullName')} /></Field>
          <Field label="Email (optional)"><input type="email" value={f.email} onChange={set('email')} /></Field>
          {f.accountType === 'business' && <>
            <Field label="Business name"><input required value={f.businessName} onChange={set('businessName')} /></Field>
            <Field label="Business category">
              <select value={f.businessCategory} onChange={set('businessCategory')}>
                <option value="">Select…</option>
                {['Retail & shops', 'Food & restaurants', 'IT & software', 'Creative services', 'Agriculture', 'Education', 'Health', 'Other'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </>}
          <button className="btn primary block">Continue</button>
        </form>
      )}
      {step === 3 && (
        <form onSubmit={create}>
          <Field label="Passcode"><PinBoxes autoFocus value={f.pin} onChange={set('pin')} /></Field>
          <Field label="Confirm passcode"><PinBoxes value={f.pin2} onChange={set('pin2')} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy || f.pin.length < 4 || f.pin2.length < 4}>{busy ? 'Creating…' : 'Create account'}</button>
          <p className="fine">By continuing you agree to the Terms & Conditions and Privacy Policy.</p>
        </form>
      )}
      {step > 0 && <button className="link" onClick={() => { setErr(''); setStep(step - 1); }}>← Back</button>}
      <p className="switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthShell>
  );
}
