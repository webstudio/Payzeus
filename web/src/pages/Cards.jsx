import { useEffect, useState } from 'react';
import { api, patch, post } from '../api';
import { useAuth, useUi } from '../auth';
import { money } from '../format';
import { Empty, Field, Modal } from '../components/ui';

export function CardVisual({ c, revealed }) {
  return (
    <div className={`pcard ${c.kind} ${c.status}`}>
      <div className="pc-top"><span className="pc-brand">Pay<b>Zeus</b></span><span className="pc-kind">{c.kind === 'virtual' ? 'VIRTUAL' : 'DEBIT'}</span></div>
      <div className="pc-chip">{c.kind === 'physical' ? '▦' : ''}</div>
      <div className="pc-num">{revealed ? revealed.number : `•••• •••• •••• ${c.last4}`}</div>
      <div className="pc-bot">
        <span>{c.nameOnCard}</span>
        <span>{revealed ? `${revealed.expiry} · CVV ${revealed.cvv}` : c.expiry}</span>
        <span className="pc-net"><i /><i /></span>
      </div>
      {c.status === 'frozen' && <div className="pc-overlay">❄ Frozen</div>}
      {['ordered', 'shipped'].includes(c.status) && <div className="pc-overlay">📦 On its way</div>}
    </div>
  );
}

export default function Cards() {
  const { user, refresh } = useAuth();
  const { askPin, toast } = useUi();
  const [cards, setCards] = useState(null);
  const [sel, setSel] = useState(0);
  const [revealed, setRevealed] = useState(null);
  const [modal, setModal] = useState(null);
  const [addr, setAddr] = useState('');
  const [act, setAct] = useState({ last4: '', cardPin: '' });
  const [test, setTest] = useState({ merchant: 'Daraz.pk', amount: '1500', currency: 'PKR', channel: 'online' });
  const [err, setErr] = useState('');

  const load = () => api('/cards').then((d) => setCards(d.cards));
  useEffect(() => { load(); }, []);
  const c = cards?.[sel];
  const verified = user.kycStatus === 'verified';
  const hasVirtual = cards?.some((x) => x.kind === 'virtual');
  const hasPhysical = cards?.some((x) => x.kind === 'physical');

  const wrap = async (fn, ok) => { setErr(''); try { await fn(); ok && toast(ok); load(); } catch (e) { setErr(e.message); toast(e.message, 'bad'); } };
  const update = (body, ok) => wrap(() => patch(`/cards/${c.id}`, body), ok);
  const reveal = async () => {
    if (revealed) return setRevealed(null);
    const pin = await askPin('Show card details'); if (!pin) return;
    wrap(async () => { setRevealed(await post(`/cards/${c.id}/reveal`, { pin })); setTimeout(() => setRevealed(null), 30000); });
  };
  const order = async (e) => {
    e.preventDefault(); const pin = await askPin('Order debit card'); if (!pin) return;
    wrap(async () => { await post('/cards/physical', { address: addr, pin }); setModal(null); refresh(); }, 'Card ordered — arriving in 5–7 days');
  };

  if (!cards) return <p className="muted">Loading…</p>;

  return (
    <div>
      <h1>Cards</h1>
      {!cards.length && (
        <div className="card center">
          <Empty icon="💳" title="Get your free virtual card">Use it instantly for online shopping, Netflix, Spotify and more.</Empty>
          <button className="btn primary" disabled={!verified} onClick={() => wrap(() => post('/cards/virtual'), 'Virtual card created')}>Create virtual card</button>
          {!verified && <p className="err">Verify your identity first.</p>}
        </div>
      )}
      {c && (
        <div className="grid2">
          <section>
            <div className="card-tabs">{cards.map((x, i) => <button key={x.id} className={i === sel ? 'on' : ''} onClick={() => { setSel(i); setRevealed(null); }}>{x.kind === 'virtual' ? 'Virtual' : 'Debit'} •{x.last4}</button>)}</div>
            <CardVisual c={c} revealed={revealed} />
            <div className="card-acts">
              <button onClick={reveal} disabled={c.status !== 'active' && c.status !== 'frozen'}><span>{revealed ? '🙈' : '👁'}</span>{revealed ? 'Hide' : 'Show details'}</button>
              {['active', 'frozen'].includes(c.status) && <button onClick={() => update({ frozen: c.status === 'active' }, c.status === 'active' ? 'Card frozen' : 'Card unfrozen')}><span>❄</span>{c.status === 'frozen' ? 'Unfreeze' : 'Freeze'}</button>}
              {revealed && <button onClick={() => { navigator.clipboard?.writeText(revealed.number.replace(/\s/g, '')); toast('Card number copied'); }}><span>⧉</span>Copy</button>}
              {['ordered', 'shipped'].includes(c.status) && <button onClick={() => setModal('activate')}><span>⚡</span>Activate</button>}
              {c.kind === 'physical' && c.status === 'active' && <button onClick={() => setModal('pin')}><span>#</span>Change PIN</button>}
            </div>
            {!hasVirtual && <button className="btn ghost block" onClick={() => wrap(() => post('/cards/virtual'), 'Virtual card created')}>＋ Create virtual card</button>}
            {!hasPhysical && verified && (
              <div className="card upsell"><b>Get the PayZeus debit card</b><p className="muted">Pay in shops, withdraw from ATMs and pay abroad. Free delivery.</p><button className="btn primary" onClick={() => setModal('order')}>Order card</button></div>
            )}
          </section>
          <section className="card">
            <h3>Card controls</h3>
            {[['onlineEnabled', 'Online payments', 'Shopping on websites and apps'], ['intlEnabled', 'International payments', 'Payments in foreign currencies'],
              ...(c.kind === 'physical' ? [['atmEnabled', 'ATM withdrawals', 'Cash from any ATM'], ['contactlessEnabled', 'Contactless', 'Tap to pay in shops']] : [])].map(([k, t, d]) => (
              <label className="toggle" key={k}><span><b>{t}</b><small>{d}</small></span>
                <input type="checkbox" checked={c[k]} onChange={(e) => update({ [k]: e.target.checked }, 'Updated')} /><i /></label>
            ))}
            <div className="limit">
              <span><b>Daily spending limit</b><small>{money(c.dailyLimit)}</small></span>
              <input type="range" min={1000} max={500000} step={1000} defaultValue={c.dailyLimit / 100} onMouseUp={(e) => update({ dailyLimit: e.target.value }, 'Limit updated')} onTouchEnd={(e) => update({ dailyLimit: e.target.value }, 'Limit updated')} />
            </div>
            <button className="link danger" onClick={() => { if (confirm('Block this card permanently? This cannot be undone.')) wrap(() => patch(`/cards/${c.id}`, { block: true }), 'Card blocked'); }}>Report lost / block card</button>

            <div className="demo-box">
              <b>Demo: test a card payment</b>
              <div className="row">
                <input value={test.merchant} onChange={(e) => setTest({ ...test, merchant: e.target.value })} />
                <input value={test.amount} inputMode="decimal" onChange={(e) => setTest({ ...test, amount: e.target.value })} />
              </div>
              <div className="row">
                <select value={test.currency} onChange={(e) => setTest({ ...test, currency: e.target.value })}><option>PKR</option><option>USD</option></select>
                <select value={test.channel} onChange={(e) => setTest({ ...test, channel: e.target.value })}><option value="online">Online</option><option value="pos">In shop</option><option value="atm">ATM</option></select>
              </div>
              <button className="btn ghost block" onClick={() => wrap(async () => { await post(`/cards/${c.id}/simulate-purchase`, test); refresh(); }, 'Payment approved ✓')}>Simulate payment</button>
              {err && <p className="err">{err}</p>}
            </div>
          </section>
        </div>
      )}
      {modal === 'order' && (
        <Modal title="Order your debit card" onClose={() => setModal(null)}>
          <form onSubmit={order}>
            <Field label="Delivery address"><textarea rows={3} value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="House, street, area, city" /></Field>
            <p className="muted">Name on card: <b>{(user.businessName || user.fullName).toUpperCase()}</b></p>
            {err && <p className="err">{err}</p>}
            <button className="btn primary block" disabled={addr.length < 10}>Confirm order</button>
          </form>
        </Modal>
      )}
      {modal === 'activate' && (
        <Modal title="Activate your card" onClose={() => setModal(null)}>
          <form onSubmit={(e) => { e.preventDefault(); wrap(async () => { await post(`/cards/${c.id}/activate`, act); setModal(null); }, 'Card activated'); }}>
            <Field label="Last 4 digits on the card" hint={`Demo: ${c.last4}`}><input maxLength={4} inputMode="numeric" value={act.last4} onChange={(e) => setAct({ ...act, last4: e.target.value })} /></Field>
            <Field label="Set a 4-digit card PIN"><input type="password" maxLength={4} inputMode="numeric" value={act.cardPin} onChange={(e) => setAct({ ...act, cardPin: e.target.value.replace(/\D/g, '') })} /></Field>
            {err && <p className="err">{err}</p>}
            <button className="btn primary block">Activate</button>
          </form>
        </Modal>
      )}
      {modal === 'pin' && (
        <Modal title="Change card PIN" onClose={() => setModal(null)}>
          <form onSubmit={async (e) => { e.preventDefault(); const pin = await askPin('Confirm with your app passcode'); if (!pin) return; wrap(async () => { await post(`/cards/${c.id}/pin`, { pin, cardPin: act.cardPin }); setModal(null); }, 'Card PIN changed'); }}>
            <Field label="New card PIN"><input type="password" maxLength={4} inputMode="numeric" value={act.cardPin} onChange={(e) => setAct({ ...act, cardPin: e.target.value.replace(/\D/g, '') })} /></Field>
            <button className="btn primary block" disabled={act.cardPin.length < 4}>Save PIN</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
