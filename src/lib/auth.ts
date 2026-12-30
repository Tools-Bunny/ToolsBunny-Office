// Supabase email+password sign-in over plain fetch, plus a small API client.
// Same behaviour as the CRM. The session lives in sessionStorage (closes with the tab).
export type Cfg = { apiUrl?: string; supabaseUrl?: string; supabaseAnonKey?: string };
declare global { interface Window { TB_CONFIG?: Cfg; TB?: any } }

const SKEY = 'tbsess';
type Ses = { access: string; refresh: string; exp: number };
let ses: Ses | null = null;

export class AuthError extends Error { auth = true; constructor(m = 'Please sign in again.') { super(m); } }

export const cfg = (): Cfg => (typeof window !== 'undefined' && window.TB_CONFIG) || {};
const apiBase = () => String(cfg().apiUrl || '').replace(/\/$/, '');
export const configured = () => !!(apiBase() && cfg().supabaseUrl && cfg().supabaseAnonKey && !/YOUR-/.test(cfg().supabaseUrl || ''));

function save(x: Ses | null) {
  ses = x;
  try { x ? sessionStorage.setItem(SKEY, JSON.stringify(x)) : sessionStorage.removeItem(SKEY); } catch { /* private mode */ }
}
export function restore(): boolean {
  try { ses = JSON.parse(sessionStorage.getItem(SKEY) || 'null'); } catch { ses = null; }
  return !!ses;
}
export const signOut = () => save(null);

async function token(grant: string, body: object): Promise<boolean> {
  const c = cfg();
  const r = await fetch(`${c.supabaseUrl}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.supabaseAnonKey || '' }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) return false;
  save({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 });
  return true;
}
export async function signIn(email: string, password: string) {
  if (!(await token('password', { email, password }))) throw new Error('Wrong email or password.');
}
async function refresh() {
  if (!ses || !ses.refresh) return false;
  if (await token('refresh_token', { refresh_token: ses.refresh })) return true;
  save(null); return false;
}

export async function api<T = any>(path: string, o: { method?: string; body?: unknown } = {}, retry = true): Promise<T> {
  if (!ses) throw new AuthError();
  if (ses.exp - Date.now() < 30000 && !(await refresh())) throw new AuthError();
  const r = await fetch(apiBase() + path, {
    method: o.method || 'GET',
    headers: { Authorization: 'Bearer ' + ses!.access, ...(o.body ? { 'Content-Type': 'application/json' } : {}) },
    body: o.body ? JSON.stringify(o.body) : undefined,
  });
  if (r.status === 401) { if (retry && (await refresh())) return api(path, o, false); throw new AuthError(); }
  if (r.status === 204) return null as T;
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    throw new Error(
      r.status === 403 ? 'Your account is not allowed to do this.'
      : typeof j?.detail === 'string' ? j.detail
      : r.status === 422 ? 'Please check the fields and try again.' : 'Request failed.');
  }
  return j as T;
}

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
