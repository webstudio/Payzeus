const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export function getToken() { return localStorage.getItem('pz_token'); }
export function setToken(t) { t ? localStorage.setItem('pz_token', t) : localStorage.removeItem('pz_token'); }

export async function api(path, { method = 'GET', body, raw } = {}) {
  const token = getToken();
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) { if (!res.ok) throw new Error('Download failed'); return res; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.code = data.code; err.status = res.status;
    if (res.status === 401 && data.code === 'unauthenticated') { setToken(null); window.dispatchEvent(new Event('pz:logout')); }
    throw err;
  }
  return data;
}

export const post = (p, body) => api(p, { method: 'POST', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const put = (p, body) => api(p, { method: 'PUT', body });
export const del = (p) => api(p, { method: 'DELETE' });
