import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, post } from '../api';
import { useAuth, useUi } from '../auth';
import { money, phoneLocal } from '../format';
import { AmountInput, Field, Success } from '../components/ui';

export default function Send() {
  const { accounts, refresh } = useAuth();
  const { askPin, toast } = useUi();
  const nav = useNavigate();
  const [tab, setTab] = useState('wallet');
  const [banks, setBanks] = useState([]);
  const [benes, setBenes] = useState([]);
  const [step, setStep] = useState('who'); // who | amount | done
  const [to, setTo] = useState({ phone: '', bankCode: '', account: '' });
  const [rcpt, setRcpt] = useState(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [save, setSave] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const bal = accounts.find((a) => a.currency === 'PKR')?.balance || 0;

  useEffect(() => {
    api('/banks').then((d) => setBanks(d.banks));
    api('/beneficiaries').then((d) => setBenes(d.beneficiaries));
  }, []);

  const reset = () => { setStep('who'); setRcpt(null); setAmount(''); setNote(''); setErr(''); setDone(null); };
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  const findRecipient = (e, preset) => { e?.preventDefault(); run(async () => {
    const t = preset || to;
    if (tab === 'wallet') {
      const d = await post('/transfers/lookup', { phone: t.phone });
      setRcpt({ kind: 'wallet', name: d.name, phone: d.phone, label: phoneLocal(d.phone) });
    } else {
      const d = await post('/transfers/bank/title-fetch', { bankCode: t.bankCode, account: t.account });
      setRcpt({ kind: 'bank', name: d.title, bankCode: t.bankCode, account: d.account, label: `${d.bank} • ${d.account}` });
    }
    setStep('amount');
  }); };

  const send = async (e) => {
    e.preventDefault();
    const minor = Math.round(parseFloat(amount) * 100);
    if (!minor || minor < 100) return setErr('Minimum amount is Rs. 1');
    if (minor > bal) return setErr('Insufficient balance');
    const pin = await askPin(`Send ${money(minor)}`, `to ${rcpt.name}`);
    if (!pin) return;
    run(async () => {
      const d = rcpt.kind === 'wallet'
        ? await post('/transfers/p2p', { phone: rcpt.phone, amount, note, pin })
        : await post('/transfers/bank', { bankCode: rcpt.bankCode, account: rcpt.account, title: rcpt.name, amount, note, pin, save });
      setDone(d.transaction); refresh(); toast('Money sent');
    });
  };

  if (done) return <div className="narrow"><Success title="Money sent!" amount={money(done.amount)} subtitle={`to ${done.title} · Ref ${done.reference}`} onDone={() => nav('/app')}>
    <button className="btn ghost" onClick={reset}>Send again</button></Success></div>;

  return (
    <div className="narrow">
      <h1>Send money</h1>
      <div className="seg">
        <button className={tab === 'wallet' ? 'on' : ''} onClick={() => { setTab('wallet'); reset(); }}>PayZeus user</button>
        <button className={tab === 'bank' ? 'on' : ''} onClick={() => { setTab('bank'); reset(); }}>Bank or wallet</button>
      </div>

      {step === 'who' && (
        <form className="card" onSubmit={findRecipient}>
          {tab === 'wallet' ? (
            <Field label="Mobile number" hint="Instant and always free between PayZeus accounts"><input autoFocus placeholder="03XX XXXXXXX" value={to.phone} onChange={(e) => setTo({ ...to, phone: e.target.value })} /></Field>
          ) : (<>
            <Field label="Bank / wallet">
              <select value={to.bankCode} onChange={(e) => setTo({ ...to, bankCode: e.target.value })}>
                <option value="">Select bank…</option>{banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="IBAN or account number"><input placeholder="PK36 HABB 0000 1234 5678 9012" value={to.account} onChange={(e) => setTo({ ...to, account: e.target.value })} /></Field>
          </>)}
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
          {tab === 'bank' && benes.filter((b) => b.kind === 'bank').length > 0 && (
            <div className="benes"><h5>Saved accounts</h5>
              {benes.filter((b) => b.kind === 'bank').map((b) => (
                <button type="button" key={b.id} className="bene" onClick={() => { const t = { ...to, bankCode: b.bank_code, account: b.iban }; setTo(t); findRecipient(null, t); }}>
                  <span className="av">{b.name[0]}</span><span><b>{b.nickname || b.name}</b><small>{b.bank_code} • {b.iban.slice(-4)}</small></span>
                </button>
              ))}
            </div>
          )}
        </form>
      )}

      {step === 'amount' && rcpt && (
        <form className="card" onSubmit={send}>
          <div className="rcpt"><span className="av lg">{rcpt.name[0]}</span><div><b>{rcpt.name}</b><small>{rcpt.label}</small></div><button type="button" className="link" onClick={() => setStep('who')}>Change</button></div>
          <AmountInput value={amount} onChange={setAmount} autoFocus />
          <p className="muted center">Available: {money(bal)} · Fee: <b>Free</b></p>
          <Field label="Note (optional)"><input maxLength={140} placeholder="What's it for?" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          {rcpt.kind === 'bank' && <label className="check"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /> Save this account for next time</label>}
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy || !amount}>{busy ? 'Sending…' : `Send ${amount ? 'Rs. ' + Number(amount).toLocaleString() : ''}`}</button>
        </form>
      )}
    </div>
  );
}
