import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, del, patch, post } from '../api';
import { useAuth, useUi } from '../auth';
import { date, phoneLocal } from '../format';
import { Field } from '../components/ui';

export default function Profile() {
  const { user, refresh } = useAuth();
  const { toast } = useUi();
  const [email, setEmail] = useState(user.email || '');
  const [biz, setBiz] = useState(user.businessName || '');
  const [pins, setPins] = useState({ currentPin: '', newPin: '' });
  const [benes, setBenes] = useState([]);
  const loadB = () => api('/beneficiaries').then((d) => setBenes(d.beneficiaries));
  useEffect(() => { loadB(); }, []);
  const wrap = async (fn, ok) => { try { await fn(); toast(ok); } catch (e) { toast(e.message, 'bad'); } };

  return (
    <div className="grid2">
      <section>
        <h1>Profile</h1>
        <div className="card profile-h">
          <span className="av xl">{user.fullName[0]}</span>
          <div><h3>{user.fullName}</h3><p className="muted">{phoneLocal(user.phone)} · member since {date(user.createdAt)}</p>
            <span className={`status ${user.kycStatus}`}>{user.kycStatus === 'verified' ? '✓ Verified' : user.kycStatus}</span>
            {user.kycStatus !== 'verified' && <Link to="/app/verify" className="link"> Verify now</Link>}</div>
        </div>
        <form className="card" onSubmit={(e) => { e.preventDefault(); wrap(async () => { await patch('/auth/me', { email, ...(user.accountType === 'business' && { businessName: biz }) }); refresh(); }, 'Profile saved'); }}>
          <h3>Details</h3>
          <Field label="CNIC"><input disabled value={user.cnic || 'Not verified'} /></Field>
          <Field label="Email"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {user.accountType === 'business' && <Field label="Business name"><input value={biz} onChange={(e) => setBiz(e.target.value)} /></Field>}
          <button className="btn primary">Save</button>
        </form>
      </section>
      <section>
        <form className="card" onSubmit={(e) => { e.preventDefault(); wrap(async () => { await post('/auth/change-pin', pins); setPins({ currentPin: '', newPin: '' }); }, 'Passcode changed'); }}>
          <h3>Security</h3>
          <Field label="Current passcode"><input type="password" inputMode="numeric" maxLength={4} value={pins.currentPin} onChange={(e) => setPins({ ...pins, currentPin: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="New passcode"><input type="password" inputMode="numeric" maxLength={4} value={pins.newPin} onChange={(e) => setPins({ ...pins, newPin: e.target.value.replace(/\D/g, '') })} /></Field>
          <button className="btn primary" disabled={pins.currentPin.length < 4 || pins.newPin.length < 4}>Change passcode</button>
          <p className="fine">⚠ PayZeus will never ask for your passcode, OTP or card PIN by phone, SMS or WhatsApp.</p>
        </form>
        <div className="card">
          <h3>Saved accounts</h3>
          {!benes.length && <p className="muted">Accounts you save while sending money appear here.</p>}
          {benes.map((b) => (
            <div className="bene" key={b.id}><span className="av">{b.name[0]}</span><span><b>{b.name}</b><small>{b.kind === 'bank' ? `${b.bank_code} • ${b.iban}` : phoneLocal(b.phone)}</small></span>
              <button className="link danger" onClick={() => wrap(async () => { await del(`/beneficiaries/${b.id}`); loadB(); }, 'Removed')}>Remove</button></div>
          ))}
        </div>
        <div className="card"><h3>Help</h3><p className="muted">Call <b>+92 333 6004072</b> or email <a href="mailto:info@grouperlogic.com">info@grouperlogic.com</a></p></div>
      </section>
    </div>
  );
}
