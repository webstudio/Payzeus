import { useEffect, useState } from 'react';
import { api, post } from '../api';
import { useAuth, useUi } from '../auth';
import { dateTime, money } from '../format';
import { AmountInput, Empty, Field } from '../components/ui';

export default function Requests() {
  const { refresh } = useAuth();
  const { askPin, toast } = useUi();
  const [list, setList] = useState([]);
  const [box, setBox] = useState('received');
  const [f, setF] = useState({ phone: '', amount: '', note: '' });
  const [err, setErr] = useState('');
  const load = () => api('/requests').then((d) => setList(d.requests));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault(); setErr('');
    try { await post('/requests', f); toast('Request sent'); setF({ phone: '', amount: '', note: '' }); setBox('sent'); load(); }
    catch (e2) { setErr(e2.message); }
  };
  const act = async (r, action) => {
    try {
      if (action === 'pay') {
        const pin = await askPin(`Pay ${money(r.amount)}`, `to ${r.requester_name}`); if (!pin) return;
        await post(`/requests/${r.id}/pay`, { pin }); refresh(); toast('Paid');
      } else { await post(`/requests/${r.id}/${action}`); toast(action === 'decline' ? 'Declined' : 'Cancelled'); }
      load();
    } catch (e2) { toast(e2.message, 'bad'); }
  };
  const items = list.filter((r) => r.box === box);

  return (
    <div className="grid2 wide-l">
      <section>
        <h1>Requests</h1>
        <div className="seg"><button className={box === 'received' ? 'on' : ''} onClick={() => setBox('received')}>To pay</button><button className={box === 'sent' ? 'on' : ''} onClick={() => setBox('sent')}>Sent by me</button></div>
        <div className="card">
          {!items.length && <Empty icon="🤝" title="No requests">Payment requests will appear here.</Empty>}
          {items.map((r) => (
            <div key={r.id} className="req">
              <span className="av">{(box === 'sent' ? r.payer_name : r.requester_name)[0]}</span>
              <div className="req-m"><b>{box === 'sent' ? r.payer_name : r.requester_name}</b><small>{r.note || 'No note'} · {dateTime(r.created_at)}</small></div>
              <div className="req-r">
                <b>{money(r.amount)}</b>
                {r.status === 'pending' ? (box === 'received'
                  ? <span className="row"><button className="btn sm ghost" onClick={() => act(r, 'decline')}>Decline</button><button className="btn sm primary" onClick={() => act(r, 'pay')}>Pay</button></span>
                  : <button className="btn sm ghost" onClick={() => act(r, 'cancel')}>Cancel</button>)
                  : <span className={`status ${r.status}`}>{r.status}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>
      <form className="card" onSubmit={create}>
        <h3>Request money</h3>
        <p className="muted">They'll get a notification and can pay you in one tap.</p>
        <Field label="From (mobile number)"><input placeholder="03XX XXXXXXX" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} />
        <Field label="Note"><input maxLength={140} placeholder="e.g. Dinner split" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        {err && <p className="err">{err}</p>}
        <button className="btn primary block" disabled={!f.phone || !f.amount}>Send request</button>
        <p className="fine">You can also share your number or QR code (on Home) to get paid directly.</p>
      </form>
    </div>
  );
}
