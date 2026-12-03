import logo from '../logo.svg';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';
import { dateTime } from '../format';

const USER_NAV = [
  ['/app', '⌂', 'Home'], ['/app/send', '↗', 'Send money'], ['/app/requests', '↙', 'Requests'], ['/app/cards', '💳', 'Cards'],
  ['/app/bills', '🧾', 'Bills'], ['/app/topup', '📱', 'Mobile top-up'], ['/app/usd', '$', 'USD account'],
  ['/app/history', '☰', 'Transactions'], ['/app/insights', '📊', 'Insights'], ['/app/profile', '☺', 'Profile'],
];
const ADMIN_NAV = [['/admin', '◎', 'Overview'], ['/admin/users', '☺', 'Customers & KYC'], ['/admin/transactions', '☰', 'Transactions'], ['/admin/settings', '⚙', 'Rates, fees & limits']];

export default function Layout({ children }) {
  const { user, signOut, me, refresh } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(null);
  const items = user.role === 'admin' ? ADMIN_NAV : USER_NAV;

  const openNotes = async () => {
    if (notes) return setNotes(null);
    const d = await api('/auth/notifications'); setNotes(d.notifications); refresh();
  };

  return (
    <div className="shell">
      <aside className={`side ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <Link to="/" className="brand"><img src={logo} alt="" /> <span>Pay<b>Zeus</b></span></Link>
        {user.role === 'admin' && <span className="badge admin">Admin console</span>}
        {user.accountType === 'business' && <span className="badge biz">Business</span>}
        <nav>
          {items.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/app' || to === '/admin'}><span className="ni">{icon}</span>{label}</NavLink>
          ))}
        </nav>
        <button className="btn ghost signout" onClick={() => { signOut(); nav('/'); }}>Sign out</button>
        <p className="credit">Developed by <a href="https://grouperlogic.com" target="_blank" rel="noreferrer">Grouper Logic</a></p>
      </aside>
      <div className="main">
        <header className="top">
          <button className="hamb" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
          <div className="hello">Hi, <b>{(user.businessName || user.fullName).split(' ')[0]}</b></div>
          <div className="top-r">
            <button className="bell" onClick={openNotes} aria-label="Notifications">🔔{me?.unreadNotifications > 0 && <i>{me.unreadNotifications}</i>}</button>
            <Link to={user.role === 'admin' ? '/admin' : '/app/profile'} className="avatar">{user.fullName[0]}</Link>
          </div>
          {notes && (
            <div className="notes" onMouseLeave={() => setNotes(null)}>
              <h4>Notifications</h4>
              {notes.length === 0 && <p className="muted">Nothing yet</p>}
              {notes.map((n) => <div key={n.id} className="note"><b>{n.title}</b><span>{n.body}</span><small>{dateTime(n.created_at)}</small></div>)}
            </div>
          )}
        </header>
        {user.role !== 'admin' && user.kycStatus !== 'verified' && (
          <Link to="/app/verify" className={`kyc-banner ${user.kycStatus}`}>
            {user.kycStatus === 'submitted' ? '⏳ Your documents are under review.' : user.kycStatus === 'rejected'
              ? `⚠ Verification unsuccessful — ${user.kycNote || 'please resubmit'}. Tap to retry.`
              : '🪪 Verify your identity with your CNIC and a selfie to start sending money — takes 2 minutes →'}
          </Link>
        )}
        {user.frozen && <div className="kyc-banner rejected">Your account is frozen. Contact support.</div>}
        <main className="content">{children}</main>
        <nav className="bnav" aria-label="Main">
          {(user.role === 'admin'
            ? [['/admin', '◎', 'Overview'], ['/admin/users', '☺', 'Customers'], ['/admin/transactions', '☰', 'Activity'], ['/admin/settings', '⚙', 'Settings']]
            : [['/app', '⌂', 'Home'], ['/app/cards', '💳', 'Cards'], ['/app/send', '⚡', 'Send', 'fab'], ['/app/history', '☰', 'Activity']]
          ).map(([to, icon, label, cls]) => (
            <NavLink key={to} to={to} end={to === '/app' || to === '/admin'} className={cls}><span className="bi">{icon}</span>{label}</NavLink>
          ))}
          <button type="button" onClick={() => setOpen(true)}><span className="bi">⋯</span>More</button>
        </nav>
      </div>
    </div>
  );
}
