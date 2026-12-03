import { useEffect, useState } from 'react';
import { api, post } from '../api';
import { useAuth, useUi } from '../auth';
import { money } from '../format';
import { Field, Success } from '../components/ui';

const CAT_ICON = { Electricity: '⚡', Gas: '🔥', 'Internet & Landline': '🌐', Water: '💧', 'Mobile Postpaid': '📞', Government: '🏛' };

export default function Bills() {
  const { refresh } = useAuth();
  const { askPin } = useUi();
  const [billers, setBillers] = useState([]);
  const [cat, setCat] = useState(null);
  const [biller, setBiller] = useState(null);
  const [consumerNo, setConsumerNo] = useState('');
  const [bill, setBill] = useState(null);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/billers').then((d) => setBillers(d.billers)); }, []);
  const cats = [...new Set(billers.map((b) => b.category))];
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const reset = () => { setCat(null); setBiller(null); setBill(null); setConsumerNo(''); setDone(null); setErr(''); };

  const fetchBill = (e) => { e.preventDefault(); run(async () => setBill((await post('/bills/fetch', { billerId: biller.id, consumerNo })).bill)); };
  const pay = async () => {
    const pin = await askPin(`Pay ${money(bill.amount)}`, `${bill.billerName} bill`); if (!pin) return;
    run(async () => { const d = await post('/bills/pay', { billerId: biller.id, consumerNo, pin }); setDone(d.transaction); refresh(); });
  };

  if (done) return <div className="narrow"><Success title="Bill paid" amount={money(done.amount)} subtitle={`${done.title} · Ref ${done.reference}`} onDone={reset} /></div>;

  return (
    <div className="narrow">
      <h1>Pay bills</h1>
      {!cat && <div className="tiles">{cats.map((c) => <button key={c} onClick={() => setCat(c)}><span>{CAT_ICON[c] || '🧾'}</span>{c}</button>)}</div>}
      {cat && !biller && (
        <div className="card">
          <button className="link" onClick={() => setCat(null)}>← All categories</button>
          <h3>{cat}</h3>
          <div className="list">{billers.filter((b) => b.category === cat).map((b) => <button key={b.id} className="list-i" onClick={() => setBiller(b)}><span className="av">{b.name[0]}</span>{b.name}<i>›</i></button>)}</div>
        </div>
      )}
      {biller && !bill && (
        <form className="card" onSubmit={fetchBill}>
          <button type="button" className="link" onClick={() => setBiller(null)}>← {cat}</button>
          <h3>{biller.name}</h3>
          <Field label="Consumer / reference number" hint="Printed at the top of your paper bill"><input autoFocus value={consumerNo} onChange={(e) => setConsumerNo(e.target.value)} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy || consumerNo.length < 6}>{busy ? 'Fetching…' : 'Fetch bill'}</button>
        </form>
      )}
      {bill && (
        <div className="card">
          <div className="bill-h"><span className="av lg">{CAT_ICON[bill.category]}</span><div><b>{bill.billerName}</b><small>{bill.customerName}</small></div></div>
          <dl className="dl">
            {[['Consumer no.', bill.consumerNo], ['Billing month', bill.billingMonth], ['Due date', bill.dueDate], ['After due date', money(bill.lateAmount)], ['Status', bill.status === 'paid' ? '✅ Paid' : 'Unpaid']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <div className="bill-amt">{money(bill.amount)}</div>
          {err && <p className="err">{err}</p>}
          {bill.status === 'paid' ? <button className="btn ghost block" onClick={reset}>Pay another bill</button>
            : <button className="btn primary block" disabled={busy} onClick={pay}>Pay {money(bill.amount)}</button>}
          <button className="link" onClick={() => setBill(null)}>Change consumer number</button>
        </div>
      )}
    </div>
  );
}
