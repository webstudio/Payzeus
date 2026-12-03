import logo from '../logo.svg';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';

const FEATURES = [
  ['↗', 'Free transfers', 'Send money to any bank or wallet in Pakistan — instantly, with zero fees.'],
  ['💳', 'Free virtual card', 'Get a virtual Mastercard the moment you sign up. Shop online and pay for subscriptions.'],
  ['🪪', 'Debit card', 'A physical debit card for shops, ATMs and international payments. Freeze it in one tap.'],
  ['🧾', 'Pay 900+ bills', 'Electricity, gas, internet, water and government fees — all from one place.'],
  ['📱', 'Mobile top-ups', 'Recharge Jazz, Zong, Ufone, Telenor and Onic in seconds.'],
  ['↙', 'Request money', 'Split dinner or collect payments — send a request and get paid instantly.'],
];

export default function Landing() {
  const { me } = useAuth();
  const [fx, setFx] = useState(null);
  const [usd, setUsd] = useState('1000');
  const [tab, setTab] = useState('personal');
  useEffect(() => { api('/public/fx').then(setFx).catch(() => {}); }, []);
  // In-page section links (#features etc.) scroll smoothly and never change the route
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest('a[href^="#"]'); if (!a) return;
      const el = document.getElementById(a.getAttribute('href').slice(1)); if (!el) return;
      e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  const pkr = fx ? (parseFloat(usd || 0) * fx.sell) : 0;

  return (
    <div className="landing">
      <header className="lnav">
        <Link to="/" className="brand"><img src={logo} alt="" /> <span>Pay<b>Zeus</b></span></Link>
        <nav>
          {['personal', 'business', 'freelancers'].map((t) => (
            <a key={t} href={`#${t}`} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</a>
          ))}
          <a href="#security">Security</a>
        </nav>
        <div className="lnav-r">
          {me ? <Link className="btn primary" to={me.user.role === 'admin' ? '/admin' : '/app'}>Open app</Link> : <>
            <Link className="btn ghost" to="/login">Sign in</Link>
            <Link className="btn primary" to="/signup">Open free account</Link>
          </>}
        </div>
      </header>

      <section className="hero" id="personal">
        <div className="hero-txt">
          <span className="pill">🇵🇰 Built for Pakistan</span>
          <h1>Money, made<br /><em>simple.</em></h1>
          <p>Free transfers, a free virtual card, bills and top-ups — plus a USD account for freelancers. Open your account in 2 minutes with just your CNIC and a selfie.</p>
          <div className="hero-cta">
            <Link className="btn primary lg" to="/signup">Get started — it's free</Link>
            <a className="btn ghost lg" href="#features">See features</a>
          </div>
          <div className="stores">
            <span className="store">▶ Google Play</span><span className="store"> App Store</span>
          </div>
        </div>
        <div className="hero-art" aria-hidden>
          <div className="phone">
            <div className="phone-in">
              <small>Total balance</small>
              <h3>Rs. 84,250.00</h3>
              <div className="qa">{['Send', 'Request', 'Bills', 'Top-up'].map((x) => <span key={x}>{x}</span>)}</div>
              <div className="mini-card"><span>PayZeus</span><b>•••• 4821</b><i>VIRTUAL</i></div>
              {[['Ayesha K.', '+ Rs. 2,500'], ['IESCO bill', '− Rs. 6,120'], ['Upwork', '+ $350.00']].map(([a, b]) => (
                <div className="ptx" key={a}><span>{a}</span><b className={b[0] === '+' ? 'in' : ''}>{b}</b></div>
              ))}
            </div>
          </div>
          <div className="float f1">✓ Sent Rs. 5,000 — free</div>
          <div className="float f2">💳 Card frozen</div>
        </div>
      </section>

      <section className="features" id="features">
        <h2>Everything your bank does.<br />Without the queues.</h2>
        <div className="fgrid">
          {FEATURES.map(([i, t, d]) => <div className="fcard" key={t}><span>{i}</span><h3>{t}</h3><p>{d}</p></div>)}
        </div>
      </section>

      <section className="split" id="freelancers">
        <div>
          <span className="pill">For freelancers</span>
          <h2>Get paid in dollars.<br />Bring it home at great rates.</h2>
          <p>Receive USD from Upwork, Fiverr, Payoneer, Skrill and direct clients into your own USD account with a personal IBAN. Convert to rupees whenever you like.</p>
          <ul className="ticks"><li>Personal IBAN for international payments</li><li>Transparent exchange rate, no hidden fees</li><li>Keep dollars or convert in one tap</li></ul>
        </div>
        <div className="calc">
          <h4>Exchange calculator</h4>
          <label>You receive<div className="calc-in"><input inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value.replace(/[^\d.]/g, ''))} /><b>USD</b></div></label>
          <div className="calc-mid">1 USD = Rs. {fx ? fx.sell.toFixed(2) : '—'} <span className="pill sm">No fee</span></div>
          <label>You get<div className="calc-in out"><span>{pkr.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span><b>PKR</b></div></label>
        </div>
      </section>

      <section className="split rev" id="business">
        <div className="biz-art">
          <div className="biz-card"><small>This month</small><h3>Rs. 1,284,500</h3><div className="spark">{[30, 45, 38, 60, 52, 75, 68, 90].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div></div>
        </div>
        <div>
          <span className="pill">PayZeus Business</span>
          <h2>Collect payments.<br />Pay vendors. Grow.</h2>
          <p>A business account for shops, startups and agencies. Accept payments by phone number or QR code, pay suppliers to any bank, and track income with built-in insights.</p>
          <Link className="btn primary" to="/signup?type=business">Open a business account</Link>
        </div>
      </section>

      <section className="steps">
        <h2>Open your account in 3 steps</h2>
        <div className="sgrid">
          {[['1', 'Enter your number', 'We send a one-time code to verify it.'], ['2', 'Scan your CNIC', 'Overseas? Use your NICOP or POC.'], ['3', 'Take a selfie', 'And you’re in — with a free virtual card.']].map(([n, t, d]) => (
            <div key={n}><b>{n}</b><h3>{t}</h3><p>{d}</p></div>
          ))}
        </div>
      </section>

      <section className="security" id="security">
        <h2>Your money, protected</h2>
        <div className="fgrid three">
          <div className="fcard dark"><span>🔐</span><h3>Encrypted</h3><p>Your data and card details are encrypted in transit and at rest.</p></div>
          <div className="fcard dark"><span>👆</span><h3>Biometric login</h3><p>Unlock with fingerprint or Face ID. Every payment needs your passcode.</p></div>
          <div className="fcard dark"><span>❄</span><h3>Instant card controls</h3><p>Freeze your card, turn off online or international payments, and set limits.</p></div>
        </div>
        <p className="scam">⚠ We will never ask for your passcode, OTP or card PIN by phone, SMS or WhatsApp.</p>
      </section>

      <footer className="lfoot">
        <div><Link to="/" className="brand light"><img src={logo} alt="" /> <span>Pay<b>Zeus</b></span></Link><p>Office No. 02, 2nd Floor, Hong Kong Plaza, 5th Road, Commercial Market, Rawalpindi</p></div>
        <div><h5>Product</h5><a href="#personal">Personal</a><a href="#business">Business</a><a href="#freelancers">Freelancers</a></div>
        <div><h5>Company</h5><a href="https://grouperlogic.com" target="_blank" rel="noreferrer">About</a><a href="mailto:info@grouperlogic.com">Contact</a><a href="#security">Security</a></div>
        <div><h5>Legal</h5><a href="#">Terms & Conditions</a><a href="#">Privacy Policy</a><a href="#">Schedule of Charges</a><a href="#">Complaints</a></div>
        <p className="copy">© {new Date().getFullYear()} PayZeus. Developed by <a href="https://grouperlogic.com" target="_blank" rel="noreferrer">Grouper Logic</a>.</p>
      </footer>
    </div>
  );
}
