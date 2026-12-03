import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, patch, post } from '../../api';
import { useUi } from '../../auth';
import { date, money, phoneLocal, iban } from '../../format';
import { Field, Modal, TxnList } from '../../components/ui';

export default function AdminUsers() {
  const { toast } = useUi();
  const [params, setParams] = useSearchParams();
  const kyc = params.get('kyc') || '';
  const [q, setQ] = useState('');
  const [users, setUsers] = useState([]);
  const [sel, setSel] = useState(null);
  const load = () => api(`/admin/users?${new URLSearchParams({ ...(q && { q }), ...(kyc && { kyc }) })}`).then((d) => setUsers(d.users));
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [q, kyc]);
  const open = async (id) => setSel(await api(`/admin/users/${id}`));

  return (
    <div>
      <h1>Customers & KYC</h1>
      <input className="search" placeholder="Search name, phone, CNIC, business…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">{[['', 'All'], ['submitted', 'Pending review'], ['verified', 'Verified'], ['rejected', 'Rejected'], ['none', 'Not started']].map(([v, l]) => (
        <button key={l} className={kyc === v ? 'on' : ''} onClick={() => setParams(v ? { kyc: v } : {})}>{l}</button>))}</div>
      <div className="card tbl-wrap">
        <table className="tbl stack">
          <thead><tr><th>Customer</th><th>Phone</th><th>Type</th><th>KYC</th><th className="r">PKR</th><th className="r">USD</th><th>Joined</th></tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id} onClick={() => open(u.id)} className="click">
              <td className="g11"><b>{u.fullName}</b>{u.businessName && <small> · {u.businessName}</small>}{u.frozen && <span className="status rejected"> frozen</span>}</td>
              <td className="g21">{phoneLocal(u.phone)}</td><td className="hide-sm">{u.accountType}</td><td className="g31"><span className={`status ${u.kycStatus}`}>{u.kycStatus}</span></td>
              <td className="r g12">{money(u.pkrBalance || 0)}</td><td className="r g22">{money(u.usdBalance || 0, 'USD')}</td><td className="r g32">{date(u.createdAt)}</td>
            </tr>))}</tbody>
        </table>
        {!users.length && <p className="muted center">No customers found</p>}
      </div>
      {sel && <UserDrawer d={sel} onClose={() => setSel(null)} onChange={async () => { await open(sel.user.id); load(); }} toast={toast} />}
    </div>
  );
}

function UserDrawer({ d, onClose, onChange, toast }) {
  const u = d.user;
  const [note, setNote] = useState('');
  const [adj, setAdj] = useState({ amount: '', currency: 'PKR', reason: '' });
  const act = async (body, ok) => { try { await patch(`/admin/users/${u.id}`, body); toast(ok); onChange(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <Modal title={u.fullName} onClose={onClose} wide>
      <div className="grid2">
        <div>
          <dl className="dl">{[['Phone', phoneLocal(u.phone)], ['Email', u.email || '—'], ['CNIC', u.cnic || '—'], ['Account', u.accountType + (u.businessName ? ` · ${u.businessName}` : '')],
            ['KYC', u.kycStatus], ['Overseas', u.isOverseas ? 'Yes' : 'No'], ...d.accounts.map((a) => [`${a.currency} · ${iban(a.iban)}`, money(a.balance, a.currency)])].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <h4>KYC documents</h4>
          <div className="kyc-docs">{[['CNIC front', u.cnicFront], ['CNIC back', u.cnicBack], ['Selfie', u.selfie]].map(([l, src]) => (
            <figure key={l}>{src && src.length > 50 ? <img src={src} alt={l} /> : <div className="noimg">No image</div>}<figcaption>{l}</figcaption></figure>))}</div>
          {u.kycStatus !== 'verified' && <div className="row">
            <button className="btn primary" onClick={() => act({ kycStatus: 'verified' }, 'Customer verified')}>Approve KYC</button>
            <input placeholder="Rejection reason" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn ghost" disabled={!note} onClick={() => act({ kycStatus: 'rejected', kycNote: note }, 'KYC rejected')}>Reject</button>
          </div>}
          <div className="row"><button className={`btn ${u.frozen ? 'primary' : 'danger'}`} onClick={() => act({ frozen: !u.frozen }, u.frozen ? 'Unfrozen' : 'Account frozen')}>{u.frozen ? 'Unfreeze account' : 'Freeze account'}</button></div>
          <div className="demo-box">
            <b>Balance adjustment (audited)</b>
            <div className="row">
              <input placeholder="+1000 or -500" value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
              <select value={adj.currency} onChange={(e) => setAdj({ ...adj, currency: e.target.value })}><option>PKR</option><option>USD</option></select>
            </div>
            <Field label=""><input placeholder="Reason (e.g. remittance ref 12345)" value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} /></Field>
            <button className="btn ghost block" disabled={!adj.amount || adj.reason.length < 4} onClick={async () => {
              try { await post(`/admin/users/${u.id}/adjust`, adj); toast('Adjustment posted'); setAdj({ amount: '', currency: 'PKR', reason: '' }); onChange(); } catch (e) { toast(e.message, 'bad'); }
            }}>Post adjustment</button>
          </div>
        </div>
        <div><h4>Recent transactions</h4><TxnList items={d.transactions} />
          <h4>Cards</h4>{d.cards.map((c) => <p key={c.id} className="muted">{c.kind} •{c.last4} · {c.status} · exp {c.expiry}</p>)}</div>
      </div>
    </Modal>
  );
}
