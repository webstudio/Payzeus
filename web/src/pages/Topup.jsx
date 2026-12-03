import { useEffect, useState } from 'react';
import { api, post } from '../api';
import { useAuth, useUi } from '../auth';
import { money, phoneLocal } from '../format';
import { AmountInput, Field, Success } from '../components/ui';

export default function Topup() {
  const { user, refresh } = useAuth();
  const { askPin } = useUi();
  const [ops, setOps] = useState({ operators: [], amounts: [] });
  const [mobile, setMobile] = useState(user.phone.startsWith('+92') ? phoneLocal(user.phone) : '');
  const [op, setOp] = useState('');
  const [amount, setAmount] = useState('');
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/operators').then(setOps); }, []);

  const go = async (e) => {
    e.preventDefault(); setErr('');
    const pin = await askPin(`Top up Rs. ${Number(amount).toLocaleString()}`, mobile); if (!pin) return;
    try { const d = await post('/topups', { mobile, operatorId: op || undefined, amount, pin }); setDone(d.transaction); refresh(); }
    catch (e2) { setErr(e2.message); }
  };

  if (done) return <div className="narrow"><Success title="Top-up successful" amount={money(done.amount)} subtitle={`${done.title} · ${done.subtitle}`} onDone={() => { setDone(null); setAmount(''); }} /></div>;

  return (
    <div className="narrow">
      <h1>Mobile top-up</h1>
      <form className="card" onSubmit={go}>
        <Field label="Mobile number"><input value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="03XX XXXXXXX" /></Field>
        <div className="chips ops">
          <button type="button" className={!op ? 'on' : ''} onClick={() => setOp('')}>Auto-detect</button>
          {ops.operators.map((o) => <button type="button" key={o.id} className={op === o.id ? 'on' : ''} onClick={() => setOp(o.id)}>{o.name}</button>)}
        </div>
        <AmountInput value={amount} onChange={setAmount} />
        <div className="chips">{ops.amounts.map((a) => <button type="button" key={a} onClick={() => setAmount(String(a))}>Rs. {a}</button>)}</div>
        {err && <p className="err">{err}</p>}
        <button className="btn primary block" disabled={!amount || mobile.length < 11}>Top up</button>
      </form>
    </div>
  );
}
