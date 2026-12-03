import { useEffect, useState } from 'react';
import { api, post } from '../api';
import { useAuth, useUi } from '../auth';
import { iban, money } from '../format';
import { AmountInput, Field, TxnList } from '../components/ui';

export default function Usd() {
  const { user, accounts, refresh } = useAuth();
  const { askPin, toast } = useUi();
  const [rates, setRates] = useState(null);
  const [from, setFrom] = useState('USD');
  const [amount, setAmount] = useState('');
  const [sources, setSources] = useState([]);
  const [sim, setSim] = useState({ source: 'Upwork', amount: '250' });
  const [txns, setTxns] = useState([]);
  const [err, setErr] = useState('');
  const usd = accounts.find((a) => a.currency === 'USD') || {};
  const pkr = accounts.find((a) => a.currency === 'PKR') || {};

  const load = () => {
    api('/fx/rates').then(setRates);
    api('/transactions?currency=USD&limit=20').then((d) => setTxns(d.transactions));
  };
  useEffect(() => { load(); api('/usd/sources').then((d) => setSources(d.sources)); }, []);

  const a = parseFloat(amount || 0);
  const get = rates ? (from === 'USD' ? a * rates.sell : a / rates.buy) : 0;

  const convert = async (e) => {
    e.preventDefault(); setErr('');
    const pin = await askPin(`Convert ${from === 'USD' ? '$' : 'Rs. '}${amount}`, `You get ${from === 'USD' ? 'Rs. ' : '$'}${get.toFixed(2)}`); if (!pin) return;
    try { await post('/fx/convert', { from, amount, pin }); toast('Converted'); setAmount(''); refresh(); load(); } catch (e2) { setErr(e2.message); }
  };
  const simulate = async () => {
    try { await post('/usd/simulate-incoming', sim); toast(`$${sim.amount} received from ${sim.source}`); refresh(); load(); } catch (e2) { toast(e2.message, 'bad'); }
  };

  return (
    <div>
      <h1>USD account</h1>
      <div className="grid2">
        <section>
          <div className="bal usd big">
            <span>USD balance</span><h2>{money(usd.balance || 0, 'USD')}</h2>
            <small>Today's rate: 1 USD = Rs. {rates?.sell.toFixed(2) || '—'}</small>
          </div>
          <div className="card">
            <h3>Receive dollars</h3>
            <p className="muted">Share these details with Upwork, Fiverr, Payoneer, Wise or your foreign clients.</p>
            <dl className="dl">
              {[['Account title', user.businessName || user.fullName], ['USD IBAN', iban(usd.iban)], ['Bank', 'PayZeus (via partner bank)'], ['SWIFT / BIC', 'PZEUPKKA'], ['Currency', 'USD']].map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v} <button className="link sm" onClick={() => { navigator.clipboard?.writeText(v.replace(/\s/g, '')); toast('Copied'); }}>Copy</button></dd></div>
              ))}
            </dl>
            <div className="demo-box">
              <b>Demo: simulate an incoming payment</b>
              <div className="row">
                <select value={sim.source} onChange={(e) => setSim({ ...sim, source: e.target.value })}>{sources.map((s) => <option key={s}>{s}</option>)}</select>
                <input inputMode="decimal" value={sim.amount} onChange={(e) => setSim({ ...sim, amount: e.target.value })} />
              </div>
              <button className="btn ghost block" disabled={user.kycStatus !== 'verified'} onClick={simulate}>Receive ${sim.amount}</button>
            </div>
          </div>
        </section>
        <section>
          <form className="card" onSubmit={convert}>
            <h3>Convert</h3>
            <div className="seg"><button type="button" className={from === 'USD' ? 'on' : ''} onClick={() => setFrom('USD')}>USD → PKR</button><button type="button" className={from === 'PKR' ? 'on' : ''} onClick={() => setFrom('PKR')}>PKR → USD</button></div>
            <AmountInput value={amount} onChange={setAmount} currency={from} />
            <p className="muted center">Available: {money(from === 'USD' ? usd.balance || 0 : pkr.balance || 0, from)}</p>
            <div className="fx-out"><span>You get</span><b>{from === 'USD' ? 'Rs. ' : '$'}{get.toLocaleString('en-PK', { maximumFractionDigits: 2 })}</b></div>
            <p className="fine center">Rate: 1 USD = Rs. {rates ? (from === 'USD' ? rates.sell : rates.buy).toFixed(2) : '—'} · No transfer fee</p>
            {err && <p className="err">{err}</p>}
            <Field label=""><button className="btn primary block" disabled={!amount}>Convert</button></Field>
          </form>
          <div className="card"><h3>USD activity</h3><TxnList items={txns} /></div>
        </section>
      </div>
    </div>
  );
}
