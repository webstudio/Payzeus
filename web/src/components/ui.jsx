import { useState } from 'react';
import { TYPE_ICON, TYPE_LABEL, dayLabel, money, dateTime } from '../format';

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-h"><h3>{title}</h3><button className="x" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function AmountInput({ value, onChange, currency = 'PKR', autoFocus }) {
  return (
    <div className="amount-in">
      <span>{currency === 'USD' ? '$' : 'Rs.'}</span>
      <input autoFocus={autoFocus} inputMode="decimal" placeholder="0" value={value} aria-label="Amount"
        style={{ width: `${Math.max(1, String(value || '').length) + 0.6}ch` }}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))} />
    </div>
  );
}

export function Empty({ icon = '✨', title, children }) {
  return <div className="empty"><div>{icon}</div><b>{title}</b>{children && <p>{children}</p>}</div>;
}

export function TxnRow({ t, onClick }) {
  return (
    <button className="txn" onClick={onClick}>
      <span className={`ti ${t.direction}`}>{TYPE_ICON[t.type] || '•'}</span>
      <span className="tm"><b>{t.title}</b><small>{t.subtitle || TYPE_LABEL[t.type]}</small></span>
      <span className={`ta ${t.direction}`}>{money(t.amount, t.currency, { sign: t.direction })}</span>
    </button>
  );
}

export function TxnList({ items }) {
  const [sel, setSel] = useState(null);
  if (!items?.length) return <Empty icon="🪙" title="No transactions yet">Money you send, receive and spend will show up here.</Empty>;
  const groups = [];
  for (const t of items) {
    const k = dayLabel(t.created_at);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, items: [] });
    groups[groups.length - 1].items.push(t);
  }
  return (
    <div className="txns">
      {groups.map((g) => (
        <div key={g.k}><h5 className="day">{g.k}</h5>{g.items.map((t) => <TxnRow key={t.id} t={t} onClick={() => setSel(t)} />)}</div>
      ))}
      {sel && <Receipt t={sel} onClose={() => setSel(null)} />}
    </div>
  );
}

export function Receipt({ t, onClose }) {
  const rows = [
    ['Type', TYPE_LABEL[t.type] || t.type], ['Status', t.status === 'completed' ? '✅ Completed' : t.status],
    ['Date', dateTime(t.created_at)], ['Reference', t.reference],
    t.fee ? ['Fee', money(t.fee, t.currency)] : ['Fee', 'Free'],
    t.meta?.bankName && ['Bank', t.meta.bankName], t.meta?.account && ['Account', t.meta.account],
    t.meta?.phone && ['Phone', t.meta.phone.replace('+92', '0')], t.meta?.note && ['Note', t.meta.note],
    t.meta?.consumerNo && ['Consumer no.', t.meta.consumerNo], t.meta?.toAmount && ['Received', money(t.meta.toAmount, t.meta.toCurrency)],
  ].filter(Boolean);
  return (
    <Modal title="Transaction details" onClose={onClose}>
      <div className="receipt">
        <span className={`ti big ${t.direction}`}>{TYPE_ICON[t.type]}</span>
        <h2 className={t.direction}>{money(t.amount, t.currency, { sign: t.direction })}</h2>
        <p><b>{t.title}</b><br /><span className="muted">{t.subtitle}</span></p>
        <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <button className="btn ghost" onClick={() => window.print()}>Print / save receipt</button>
      </div>
    </Modal>
  );
}

export function Success({ title, amount, subtitle, onDone, children }) {
  return (
    <div className="success">
      <div className="check">✓</div>
      <h2>{title}</h2>
      {amount && <div className="big-amt">{amount}</div>}
      {subtitle && <p className="muted">{subtitle}</p>}
      {children}
      <button className="btn primary" onClick={onDone}>Done</button>
    </div>
  );
}

/** Tiny dependency-free bar chart. series: [{label, a, b}] */
export function Bars({ data, aLabel = 'In', bLabel = 'Out', fmt = (v) => v }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b || 0]));
  return (
    <div className="bars">
      <div className="bars-legend"><span className="la">{aLabel}</span>{data[0]?.b !== undefined && <span className="lb">{bLabel}</span>}</div>
      <div className="bars-row">
        {data.map((d) => (
          <div key={d.label} className="bar-col" title={`${d.label}\n${aLabel}: ${fmt(d.a)}${d.b !== undefined ? `\n${bLabel}: ${fmt(d.b)}` : ''}`}>
            <div className="bar-pair">
              <i className="a" style={{ height: `${(d.a / max) * 100}%` }} />
              {d.b !== undefined && <i className="b" style={{ height: `${(d.b / max) * 100}%` }} />}
            </div>
            <small>{d.label}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
