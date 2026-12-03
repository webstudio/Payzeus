import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { TYPE_LABEL, money } from '../format';
import { Bars } from '../components/ui';

export default function Insights() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [days, setDays] = useState(30);
  useEffect(() => { api(`/insights?days=${days}`).then(setD); }, [days]);
  if (!d) return <p className="muted">Loading…</p>;
  const tot = (dir, cur = 'PKR') => d.totals.find((t) => t.direction === dir && t.currency === cur) || { total: 0, count: 0 };
  const inn = tot('in'), out = tot('out'), usdIn = tot('in', 'USD');
  const maxSpend = Math.max(1, ...d.spendByType.map((s) => s.total));
  const biz = user.accountType === 'business';

  return (
    <div>
      <div className="page-h"><h1>{biz ? 'Business insights' : 'Insights'}</h1>
        <div className="chips">{[7, 30, 90].map((n) => <button key={n} className={days === n ? 'on' : ''} onClick={() => setDays(n)}>{n} days</button>)}</div></div>
      <div className="stats">
        <div className="stat"><small>{biz ? 'Income' : 'Money in'}</small><b className="in">{money(inn.total)}</b><span>{inn.count} payments</span></div>
        <div className="stat"><small>{biz ? 'Payouts & spend' : 'Spent'}</small><b>{money(out.total)}</b><span>{out.count} payments</span></div>
        <div className="stat"><small>Net</small><b className={inn.total - out.total >= 0 ? 'in' : 'out'}>{money(inn.total - out.total)}</b><span>PKR</span></div>
        <div className="stat"><small>USD received</small><b>{money(usdIn.total, 'USD')}</b><span>{usdIn.count} payments</span></div>
      </div>
      <div className="grid2">
        <section className="card"><h3>Last 14 days</h3>
          <Bars data={d.daily.map((x) => ({ label: x.day.slice(8), a: x.income / 100, b: x.spend / 100 }))} aLabel="In" bLabel="Out" fmt={(v) => `Rs. ${v.toLocaleString()}`} /></section>
        <section className="card">
          <h3>{biz ? 'Top payers' : 'Where your money goes'}</h3>
          {(biz ? d.topPayers.map((p) => ({ k: p.name, v: p.total })) : d.spendByType.map((s) => ({ k: TYPE_LABEL[s.type] || s.type, v: s.total }))).map((r) => (
            <div className="hbar" key={r.k}><span>{r.k}</span><div><i style={{ width: `${(r.v / (biz ? Math.max(1, ...d.topPayers.map((p) => p.total)) : maxSpend)) * 100}%` }} /></div><b>{money(r.v)}</b></div>
          ))}
          {!(biz ? d.topPayers : d.spendByType).length && <p className="muted">No data for this period yet.</p>}
        </section>
      </div>
    </div>
  );
}
