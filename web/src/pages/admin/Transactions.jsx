import { useEffect, useState } from 'react';
import { api } from '../../api';
import { TYPE_LABEL, dateTime, money, phoneLocal } from '../../format';
import { Receipt } from '../../components/ui';

export default function AdminTransactions() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [rows, setRows] = useState([]);
  const [sel, setSel] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => api(`/admin/transactions?${new URLSearchParams({ ...(q && { q }), ...(type && { type }) })}`).then((d) => setRows(d.transactions)), 250);
    return () => clearTimeout(t);
  }, [q, type]);

  return (
    <div>
      <h1>Transactions</h1>
      <div className="row">
        <input className="search" placeholder="Reference, name, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <div className="card tbl-wrap">
        <table className="tbl stack">
          <thead><tr><th>Date</th><th>Reference</th><th>Customer</th><th>Type</th><th>Description</th><th className="r">Amount</th></tr></thead>
          <tbody>{rows.map((t) => (
            <tr key={t.id} className="click" onClick={() => setSel(t)}>
              <td className="r g22">{dateTime(t.created_at)}</td><td className="g31"><code>{t.reference}</code></td><td className="g21">{t.full_name}<small className="hide-xs"> {phoneLocal(t.phone)}</small></td>
              <td className="g32 r">{TYPE_LABEL[t.type] || t.type}</td><td className="g11"><b>{t.title}</b><small> {t.subtitle}</small></td>
              <td className={`r ta g12 ${t.direction}`}>{money(t.amount, t.currency, { sign: t.direction })}</td>
            </tr>))}</tbody>
        </table>
      </div>
      {sel && <Receipt t={sel} onClose={() => setSel(null)} />}
    </div>
  );
}
