import { useEffect, useState } from 'react';
import { api } from '../api';
import { useUi } from '../auth';
import { TYPE_LABEL } from '../format';
import { TxnList } from '../components/ui';

const FILTERS = [['', 'All'], ['p2p_in,bank_in,remittance_in', 'Money in'], ['p2p_out,bank_out', 'Transfers'], ['card', 'Card'], ['bill,topup', 'Bills & top-ups'], ['fx', 'Exchange']];

export default function History() {
  const { toast } = useUi();
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [items, setItems] = useState(null);
  const [more, setMore] = useState(true);

  const load = async (offset = 0) => {
    const p = new URLSearchParams({ limit: 30, offset, ...(type && { type }), ...(q && { q }) });
    const d = await api(`/transactions?${p}`);
    setItems((prev) => (offset ? [...prev, ...d.transactions] : d.transactions));
    setMore(d.transactions.length === 30);
  };
  useEffect(() => { const t = setTimeout(() => load(0), 250); return () => clearTimeout(t); }, [type, q]);

  const exportCsv = async () => {
    try {
      const res = await api('/transactions/export.csv', { raw: true });
      const url = URL.createObjectURL(await res.blob());
      Object.assign(document.createElement('a'), { href: url, download: 'payzeus-statement.csv' }).click();
    } catch (e) { toast(e.message, 'bad'); }
  };

  return (
    <div>
      <div className="page-h"><h1>Transactions</h1><button className="btn ghost" onClick={exportCsv}>⬇ Download statement</button></div>
      <input className="search" placeholder="Search name, reference…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">{FILTERS.map(([v, l]) => <button key={l} className={type === v ? 'on' : ''} onClick={() => setType(v)}>{l}</button>)}</div>
      <div className="card">{items ? <TxnList items={items} /> : <p className="muted">Loading…</p>}
        {more && items?.length > 0 && <button className="btn ghost block" onClick={() => load(items.length)}>Load more</button>}
      </div>
      <p className="fine">Types: {Object.values(TYPE_LABEL).join(' · ')}</p>
    </div>
  );
}
