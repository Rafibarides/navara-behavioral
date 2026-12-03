// Session health for signed-in app pages and the owner console.
//
// Why: the database API trusts a token's signature until it expires (about an hour), but the auth
// server knows when a session has ended (signed out elsewhere, revoked). For that window the member
// side looks signed in while the console functions refuse the call. Seen in practice: a password
// reset in one tab ended the session another tab was still using (auth: 403 session_not_found). These helpers detect it,
// refresh once, and otherwise sign out THIS browser and ask for a new sign-in in plain words.
// A network problem or auth outage never signs anyone out.
import { getClient } from './db';
import { CFG, DEMO } from '../config';

export const SESSION_ENDED_MESSAGE = 'Your session on this browser has ended. This happens after a password change or reset, or a sign-out on another device. Please sign in again.';
const RECOVERABLE = new Set(['sign_in_required', 'session_ended']);

export class SessionEndedError extends Error {
  constructor() { super(SESSION_ENDED_MESSAGE); this.code = 'session_ended'; }
}

// Only same-site app paths may be used as the after-sign-in destination.
export function safeNext(path) {
  return typeof path === 'string' && /^\/pathways\/app\/[a-z0-9\-/]*$/i.test(path) ? path : null;
}

const defaults = () => ({
  getClient,
  fetch: (...a) => fetch(...a),
  now: () => Date.now(),
  storage: typeof localStorage !== 'undefined' ? localStorage : null,
  go: (url) => window.location.replace(url),
  here: () => (typeof window !== 'undefined' ? window.location.pathname : '/pathways/app/dashboard'),
});

// Sign out this browser only, clear any leftover token, and open the sign-in page with the message.
export async function endLocalSession(d = defaults()) {
  try { const sb = await d.getClient(); await sb.auth.signOut({ scope: 'local' }); } catch { /* clear below anyway */ }
  try {
    if (d.storage) for (let i = d.storage.length - 1; i >= 0; i--) { const k = d.storage.key(i); if (k && /^sb-.*-auth-token$/.test(k)) d.storage.removeItem(k); }
  } catch { /* storage unavailable */ }
  const next = safeNext(d.here());
  d.go('/pathways/login?mode=signin&reason=session_ended' + (next ? '&next=' + encodeURIComponent(next) : ''));
  throw new SessionEndedError();
}

// Is the stored session still live on the auth server? true = live, false = ended, null = could not tell.
async function liveOnServer(sb) {
  try {
    const { data, error } = await sb.auth.getUser();
    if (!error && data?.user) return true;
    const status = error?.status || 0;
    if (status === 0 || status >= 500 || status === 429) return null; // network or outage: unknown
    return false; // 401/403 (session_not_found, bad token) or no session
  } catch { return null; }
}

// Startup check for app pages. Memoised briefly so the nav and the page share one call.
let pending = null, pendingAt = 0;
export function ensureLiveSession(d = defaults()) {
  if (DEMO && d.getClient === getClient) return Promise.resolve(true);
  if (pending && d.now() - pendingAt < 30_000) return pending;
  pendingAt = d.now();
  pending = (async () => {
    const sb = await d.getClient();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return false; // signed out: pages already send people to sign in
    const live = await liveOnServer(sb);
    if (live !== false) return true; // live, or unknown (never sign out on an outage)
    const { data, error } = await sb.auth.refreshSession();
    if (!error && data?.session && (await liveOnServer(sb)) !== false) return true;
    return endLocalSession(d);
  })();
  pending.catch(() => {});
  return pending;
}
export function _resetForTests() { pending = null; pendingAt = 0; }

// Call an owner-console Edge Function (admin-actions, admin-stripe-stats) with recovery.
// Returns { ok, status, data }. Throws SessionEndedError after redirecting when the session is gone.
export async function consoleFetch(fn, body, d = defaults()) {
  const sb = await d.getClient();
  const send = async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return { status: 401, data: { error: 'sign_in_required' } };
    let res;
    try {
      res = await d.fetch(CFG.supabaseUrl + '/functions/v1/' + fn, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify(body ?? {}),
      });
    } catch { return { status: 0, data: { error: 'network_unavailable' } }; }
    const data = await res.json().catch(() => ({ error: 'bad_response_' + res.status }));
    return { status: res.status, data };
  };
  // Refresh first if the token is about to expire.
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (session?.expires_at && session.expires_at * 1000 - d.now() < 60_000) await sb.auth.refreshSession();
  } catch { /* the call below decides */ }
  let r = await send();
  if (r.status === 401 && RECOVERABLE.has(r.data?.error)) {
    let refreshed = false;
    try { const { data, error } = await sb.auth.refreshSession(); refreshed = !error && !!data?.session; } catch { refreshed = false; }
    if (!refreshed) return endLocalSession(d);
    r = await send();
    if (r.status === 401 && RECOVERABLE.has(r.data?.error)) return endLocalSession(d);
  }
  return { ok: r.status >= 200 && r.status < 300 && !r.data?.error, status: r.status, data: r.data };
}

export const SERVER_UNREACHABLE = "Couldn't reach the server. Try again.";
