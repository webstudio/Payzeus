import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { post } from '../api';
import { useAuth, useUi } from '../auth';
import { Field } from '../components/ui';

/** Downscale an image file to a JPEG data URL (keeps uploads small). */
export function fileToDataUrl(file, max = 1000) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function Shot({ label, value, onChange, capture }) {
  return (
    <label className={`shot ${value ? 'has' : ''}`}>
      {value ? <img src={value} alt={label} /> : <span>{capture === 'user' ? '🤳' : '🪪'}<b>{label}</b><small>Tap to upload or take a photo</small></span>}
      <input type="file" accept="image/*" capture={capture} hidden onChange={async (e) => e.target.files[0] && onChange(await fileToDataUrl(e.target.files[0]))} />
    </label>
  );
}

export default function Kyc() {
  const { user, refresh } = useAuth();
  const { toast } = useUi();
  const nav = useNavigate();
  const [cnic, setCnic] = useState('');
  const [front, setFront] = useState(null);
  const [back, setBack] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (user.kycStatus === 'verified') return <div className="card center"><h2>✅ You’re verified</h2><p className="muted">CNIC {user.cnic}</p></div>;
  if (user.kycStatus === 'submitted') return <div className="card center"><h2>⏳ Under review</h2><p className="muted">We’re checking your documents. You’ll get a notification soon.</p></div>;

  const fmtCnic = (v) => { const d = v.replace(/\D/g, '').slice(0, 13); return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-'); };

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const d = await post('/auth/kyc', { cnic, cnicFront: front, cnicBack: back, selfie });
      await refresh();
      toast(d.user.kycStatus === 'verified' ? 'You’re verified! Your free virtual card is waiting.' : 'Documents submitted for review');
      nav(d.user.kycStatus === 'verified' ? '/app/cards' : '/app');
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <div className="narrow">
      <h1>Verify your identity</h1>
      <p className="muted">Required by the State Bank of Pakistan for all accounts. Takes about 2 minutes.</p>
      {user.kycStatus === 'rejected' && <p className="err">Previous attempt: {user.kycNote || 'documents unclear'}. Please try again.</p>}
      <form className="card" onSubmit={submit}>
        <Field label={user.isOverseas ? 'NICOP / POC number' : 'CNIC number'}><input placeholder="12345-1234567-1" value={cnic} onChange={(e) => setCnic(fmtCnic(e.target.value))} /></Field>
        <div className="shots">
          <Shot label="CNIC front" value={front} onChange={setFront} capture="environment" />
          <Shot label="CNIC back" value={back} onChange={setBack} capture="environment" />
          <Shot label="Selfie" value={selfie} onChange={setSelfie} capture="user" />
        </div>
        <ul className="ticks sm"><li>Place your card on a dark surface, all 4 corners visible</li><li>For the selfie, face the camera in good light — no glasses or cap</li></ul>
        {err && <p className="err">{err}</p>}
        <button className="btn primary block" disabled={busy || cnic.length < 15 || !front || !selfie}>{busy ? 'Verifying…' : 'Submit for verification'}</button>
      </form>
    </div>
  );
}
