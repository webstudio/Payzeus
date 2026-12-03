import { useEffect, useState } from 'react';
import { api, put } from '../../api';
import { useUi } from '../../auth';
import { dateTime } from '../../format';
import { Field } from '../../components/ui';

// Values in the API are paisa; the form shows rupees.
const FIELDS = {
  fx: [['usdPkr', 'USD → PKR mid-market rate', 1], ['spreadPct', 'FX spread (%)', 1]],
  fees: [['bankTransfer', 'Bank transfer fee (Rs.)', 100], ['physicalCard', 'Physical card fee (Rs.)', 100], ['atmWithdrawal', 'ATM withdrawal fee (Rs.)', 100], ['intlCardPct', 'International card fee (%)', 1]],
  limits: [['personalDailyOut', 'Personal daily outgoing limit (Rs.)', 100], ['businessDailyOut', 'Business daily outgoing limit (Rs.)', 100]],
};

export default function AdminSettings() {
  const { toast } = useUi();
  const [s, setS] = useState(null);
  const [audit, setAudit] = useState([]);
  const load = () => { api('/admin/settings').then((d) => setS(d.settings)); api('/admin/audit').then((d) => setAudit(d.audit)); };
  useEffect(load, []);
  if (!s) return <p className="muted">Loading…</p>;

  const save = async (key, e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = Object.fromEntries(FIELDS[key].map(([k, , mul]) => [k, Math.round(parseFloat(fd.get(k) || 0) * mul * 10000) / 10000]));
    try { await put(`/admin/settings/${key}`, body); toast('Saved'); load(); } catch (err) { toast(err.message, 'bad'); }
  };

  return (
    <div>
      <h1>Rates, fees & limits</h1>
      <div className="grid3">
        {Object.entries(FIELDS).map(([key, fields]) => (
          <form key={key} className="card" onSubmit={(e) => save(key, e)}>
            <h3>{{ fx: 'Exchange rate', fees: 'Fees', limits: 'Limits' }[key]}</h3>
            {fields.map(([k, label, mul]) => <Field key={k} label={label}><input name={k} inputMode="decimal" defaultValue={(s[key]?.[k] ?? 0) / mul} /></Field>)}
            {key === 'fx' && s.fx?.updatedAt && <p className="fine">Updated {dateTime(s.fx.updatedAt)}</p>}
            <button className="btn primary">Save</button>
          </form>
        ))}
      </div>
      <div className="card"><h3>Audit log</h3>
        <table className="tbl stack"><tbody>{audit.map((a) => <tr key={a.id}><td className="g12 r">{dateTime(a.created_at)}</td><td className="g21">{a.actor}</td><td className="g11"><code>{a.action}</code></td><td className="g31"><small style={{ wordBreak: 'break-all' }}>{JSON.stringify(a.details)}</small></td></tr>)}</tbody></table>
        {!audit.length && <p className="muted">No admin changes yet.</p>}
      </div>
    </div>
  );
}
