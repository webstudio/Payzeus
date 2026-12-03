import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { money } from '../../format';
import { Bars } from '../../components/ui';

export default function AdminOverview() {
  const [s, setS] = useState(null);
  useEffect(() => { api('/admin/stats').then(setS); }, []);
  if (!s) return <p className="muted">Loading…</p>;
  const kyc = Object.fromEntries(s.kyc.map((k) => [k.kyc_status, k.n]));
  const vol = (c) => s.volume30d.find((v) => v.currency === c) || { volume: 0, count: 0 };
  const dep = (c) => s.customerDeposits.find((v) => v.currency === c)?.total || 0;

  return (
    <div>
      <div className="page-h"><h1>Overview</h1><span className={`status ${s.ledgerBalanced ? 'verified' : 'rejected'}`}>{s.ledgerBalanced ? '✓ Ledger balanced' : '⚠ Ledger imbalance'}</span></div>
      <div className="stats">
        <div className="stat"><small>Customers</small><b>{s.users.total}</b><span>{s.users.business} business · +{s.users.new7d} this week</span></div>
        <div className="stat"><small>KYC pending</small><b className={kyc.submitted ? 'out' : ''}>{kyc.submitted || 0}</b><Link to="/admin/users?kyc=submitted">Review →</Link></div>
        <div className="stat"><small>Customer deposits</small><b>{money(dep('PKR'))}</b><span>{money(dep('USD'), 'USD')}</span></div>
        <div className="stat"><small>Outflow volume (30d)</small><b>{money(vol('PKR').volume)}</b><span>{vol('PKR').count} transactions</span></div>
      </div>
      <div className="grid2">
        <section className="card"><h3>Daily outgoing volume (PKR)</h3>
          <Bars data={s.daily.map((d) => ({ label: d.day.slice(8), a: d.volume / 100 }))} aLabel="Volume" fmt={(v) => `Rs. ${v.toLocaleString()}`} /></section>
        <section className="card"><h3>System accounts</h3>
          <table className="tbl"><tbody>{s.systemAccounts.map((a) => <tr key={a.code}><td>{a.code}</td><td className="r">{money(a.balance, a.currency)}</td></tr>)}</tbody></table>
          <p className="fine">SETTLEMENT = net money in/out of the platform via partner bank. Must reconcile daily with bank statements.</p>
        </section>
      </div>
      <section className="card"><h3>Cards</h3>
        <div className="chips">{s.cards.map((c) => <span key={c.kind + c.status} className="chip">{c.kind} · {c.status}: <b>{c.n}</b></span>)}</div>
      </section>
    </div>
  );
}
