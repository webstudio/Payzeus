import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api, post } from '../api';
import { useAuth, useUi } from '../auth';
import { iban, money, phoneLocal } from '../format';
import { AmountInput, Modal, TxnList } from '../components/ui';

const ACTIONS = [['/app/send', '↗', 'Send'], ['/app/requests', '↙', 'Request'], ['/app/bills', '🧾', 'Bills'], ['/app/topup', '📱', 'Top-up'], ['/app/cards', '💳', 'Cards'], ['/app/usd', '$', 'USD']];

export default function Home() {
  const { user, accounts, refresh } = useAuth();
  const { toast } = useUi();
  const [txns, setTxns] = useState(null);
  const [pending, setPending] = useState([]);
  const [hide, setHide] = useState(localStorage.getItem('pz_hide') === '1');
  const [add, setAdd] = useState(false);
  const [details, setDetails] = useState(false);
  const pkr = accounts.find((a) => a.currency === 'PKR') || {};
  const usd = accounts.find((a) => a.currency === 'USD') || {};

  const load = () => {
    api('/transactions?limit=8').then((d) => setTxns(d.transactions));
    api('/requests').then((d) => setPending(d.requests.filter((r) => r.box === 'received' && r.status === 'pending')));
  };
  useEffect(load, []);

  const toggleHide = () => { setHide(!hide); localStorage.setItem('pz_hide', hide ? '0' : '1'); };
  const copy = (t) => { navigator.clipboard?.writeText(t); toast('Copied'); };
  const show = (m, c) => (hide ? '••••••' : money(m, c));

  return (
    <div className="home">
      <div className="balances">
        <div className="bal main">
          <div className="bal-h"><span>PKR balance</span><button className="eye" onClick={toggleHide}>{hide ? '👁 Show' : '🙈 Hide'}</button></div>
          <h2>{show(pkr.balance || 0, 'PKR')}</h2>
          <button className="iban" onClick={() => setDetails(true)}>IBAN {iban(pkr.iban).slice(0, 14)}… · Account details</button>
          <div className="bal-cta">
            <button className="btn light" onClick={() => setAdd(true)}>＋ Add money</button>
            <Link className="btn outline-light" to="/app/send">↗ Send</Link>
          </div>
        </div>
        <Link to="/app/usd" className="bal usd">
          <span>USD balance</span>
          <h2>{show(usd.balance || 0, 'USD')}</h2>
          <small>Receive from Upwork, Fiverr & clients →</small>
        </Link>
      </div>

      <div className="actions">{ACTIONS.map(([to, i, l]) => <Link key={to} to={to}><span>{i}</span>{l}</Link>)}</div>

      {pending.length > 0 && (
        <Link to="/app/requests" className="card req-alert">
          <b>{pending.length} payment request{pending.length > 1 ? 's' : ''} waiting</b>
          <span>{pending[0].requester_name} requested {money(pending[0].amount)} →</span>
        </Link>
      )}

      <div className="grid2">
        <section className="card">
          <div className="card-h"><h3>Recent activity</h3><Link to="/app/history">See all</Link></div>
          {txns ? <TxnList items={txns} /> : <p className="muted">Loading…</p>}
        </section>
        <section className="card qr-card">
          <h3>{user.accountType === 'business' ? 'Your payment QR' : 'Get paid'}</h3>
          <p className="muted">Anyone on PayZeus can scan this to pay you instantly.</p>
          <div className="qr"><QRCodeSVG value={`payzeus://pay?phone=${encodeURIComponent(user.phone)}&name=${encodeURIComponent(user.businessName || user.fullName)}`} size={168} fgColor="#0B1530" /></div>
          <b>{user.businessName || user.fullName}</b>
          <span className="muted">{phoneLocal(user.phone)}</span>
          <button className="btn ghost sm" onClick={() => copy(phoneLocal(user.phone))}>Copy number</button>
        </section>
      </div>

      {details && (
        <Modal title="Account details" onClose={() => setDetails(false)}>
          <p className="muted">Share these to receive money from any bank in Pakistan or from abroad.</p>
          <dl className="dl">
            {[['Account title', user.businessName || user.fullName], ['Bank', 'PayZeus'], ['PKR IBAN', iban(pkr.iban)], ['USD IBAN', iban(usd.iban)], ['Raast ID', phoneLocal(user.phone)]].map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v} <button className="link sm" onClick={() => copy(v.replace(/\s/g, ''))}>Copy</button></dd></div>
            ))}
          </dl>
        </Modal>
      )}
      {add && <AddMoney onClose={() => setAdd(false)} onDone={() => { setAdd(false); refresh(); load(); }} verified={user.kycStatus === 'verified'} pkrIban={pkr.iban} />}
    </div>
  );
}

function AddMoney({ onClose, onDone, verified, pkrIban }) {
  const { toast } = useUi();
  const [amt, setAmt] = useState('');
  const [err, setErr] = useState('');
  const go = async () => {
    setErr('');
    try { await post('/wallet/load', { amount: amt, source: 'Bank transfer (Raast)' }); toast(`${money(Math.round(amt * 100))} added`); onDone(); }
    catch (e) { setErr(e.message); }
  };
  return (
    <Modal title="Add money" onClose={onClose}>
      <p className="muted">Transfer from any bank app to your IBAN <b>{iban(pkrIban)}</b> or use your Raast ID (mobile number). It arrives instantly.</p>
      <div className="demo-box">
        <b>Demo mode</b> — simulate an incoming bank transfer:
        <AmountInput value={amt} onChange={setAmt} autoFocus />
        <div className="chips">{[1000, 5000, 10000, 50000].map((v) => <button key={v} onClick={() => setAmt(String(v))}>Rs. {v.toLocaleString()}</button>)}</div>
        {!verified && <p className="err">Verify your identity first.</p>}
        {err && <p className="err">{err}</p>}
        <button className="btn primary block" disabled={!amt || !verified} onClick={go}>Add {amt ? `Rs. ${Number(amt).toLocaleString()}` : 'money'}</button>
      </div>
    </Modal>
  );
}
