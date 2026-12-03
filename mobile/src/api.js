import * as SecureStore from './storage';
import Constants from 'expo-constants';

// Set EXPO_PUBLIC_API_URL (e.g. https://api.payzeus.pk/api) or edit "extra.apiUrl" in app.json.
// On a physical phone use your computer's LAN IP, not localhost.
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
export const API_URL = (DEMO ? '/api' : process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || 'http://localhost:4000/api').replace(/\/$/, '');

let token = null;
let onLogout = () => {};
export const setLogoutHandler = (fn) => { onLogout = fn; };

export async function loadToken() { token = await SecureStore.getItem('pz_token'); return token; }
export async function saveToken(t) {
  token = t;
  if (t) await SecureStore.setItem('pz_token', t); else await SecureStore.deleteItem('pz_token');
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.code = data.code; err.status = res.status;
    if (res.status === 401 && data.code === 'unauthenticated') { await saveToken(null); onLogout(); }
    throw err;
  }
  return data;
}
export const post = (p, body) => api(p, { method: 'POST', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p) => api(p, { method: 'DELETE' });
