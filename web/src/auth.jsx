import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  const refresh = useCallback(async () => {
    if (!getToken()) { setMe(null); setLoading(false); return null; }
    try { const d = await api('/auth/me'); setMe(d); return d; }
    catch { setMe(null); return null; }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    refresh();
    const out = () => setMe(null);
    window.addEventListener('gp:logout', out);
    return () => window.removeEventListener('gp:logout', out);
  }, [refresh]);

  const signIn = async (token) => { setToken(token); setLoading(true); return refresh(); };
  const signOut = () => { setToken(null); setMe(null); };

  return <AuthCtx.Provider value={{ me, user: me?.user, accounts: me?.accounts || [], loading, refresh, signIn, signOut }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

/* ---------- UI helpers: passcode prompt + toasts ---------- */
const UiCtx = createContext(null);

export function UiProvider({ children }) {
  const [pinReq, setPinReq] = useState(null);
  const [pin, setPin] = useState('');
  const [toasts, setToasts] = useState([]);
  const resolver = useRef(null);

  const askPin = (title, subtitle) => new Promise((resolve) => { resolver.current = resolve; setPin(''); setPinReq({ title, subtitle }); });
  const close = (value) => { setPinReq(null); resolver.current?.(value); };
  const toast = (msg, kind = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  };

  useEffect(() => { if (pin.length === 4) { const p = pin; setTimeout(() => close(p), 120); } }, [pin]);

  return (
    <UiCtx.Provider value={{ askPin, toast }}>
      {children}
      {pinReq && (
        <div className="modal-back" onClick={() => close(null)}>
          <div className="modal pin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pin-lock">🔒</div>
            <h3>{pinReq.title || 'Enter your passcode'}</h3>
            {pinReq.subtitle && <p className="muted">{pinReq.subtitle}</p>}
            <div className="pin-dots">{[0, 1, 2, 3].map((i) => <span key={i} className={i < pin.length ? 'on' : ''} />)}</div>
            <input autoFocus className="pin-hidden" inputMode="numeric" maxLength={4} value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} aria-label="Passcode" />
            <div className="keypad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) => (
                <button key={i} type="button" disabled={!k} onClick={() => setPin((p) => (k === '⌫' ? p.slice(0, -1) : (p + k).slice(0, 4)))}>{k}</button>
              ))}
            </div>
            <button className="btn ghost" onClick={() => close(null)}>Cancel</button>
          </div>
        </div>
      )}
      <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}</div>
    </UiCtx.Provider>
  );
}
export const useUi = () => useContext(UiCtx);
