// Single client entry to the admin-actions Edge Function. The browser holds no privilege and no
// Stripe or service key: it sends the signed-in user's own session token, and the server decides
// (role, permission, environment, reason, idempotency) for every action.
import { consoleFetch, SERVER_UNREACHABLE } from './session';

export const newKey = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

// Friendly text for the server's refusal codes; the raw code is kept in brackets for support.
const MESSAGES = {
  not_authorized: 'Your account has no console role.',
  not_permitted: 'Your console role does not allow this.',
  reason_required: 'A reason is required.',
  environment_mismatch: 'Blocked: the environment and the Stripe key mode do not match.',
  confirm_live_required: 'This is LIVE mode and needs explicit confirmation.',
  offers_not_configured: 'Offers are not set up in this environment yet (no offers key).',
  preview_changed: 'The offer changed after the preview. Preview it again.',
  confirm_permanent_required: 'A permanent discount needs the extra confirmation.',
  confirm_bulk_count_required: 'Type the exact number of codes to confirm.',
  code_already_exists: 'That code text is already in use.',
  guided_checkout_does_not_accept_codes: 'Guided checkout does not accept codes.',
  recently_sent: 'This email was sent to this learner in the last 15 minutes.',
  staff_hourly_email_limit: 'Hourly email limit reached for your account.',
  email_provider_rate_limited: 'The email provider is throttling sends. Try later.',
  already_confirmed: 'This learner has already confirmed their email.',
  learner_has_no_email: 'This learner has no email address on file.',
  stripe_permission_missing: 'The Stripe key on this environment is missing a permission.',
  stripe_key_invalid: 'The Stripe key on this environment was rejected.',
  stripe_unavailable: 'Stripe did not answer. Try again.',
};
export const explain = (code) => (MESSAGES[code] ? `${MESSAGES[code]} [${code}]` : code || 'action failed');

// Goes through consoleFetch: an ended session is refreshed once, otherwise this browser is signed
// out and sent to sign in with a plain message (never a dead "sign_in_required").
export async function callAction(body) {
  const r = await consoleFetch('admin-actions', body);
  const data = r.data || {};
  if (r.status === 0 || data.error === 'auth_unavailable') { const e = new Error(SERVER_UNREACHABLE); e.code = data.error || 'network_unavailable'; throw e; }
  if (!r.ok || data.sent === false) { const e = new Error(explain(data.error) + (data.needs ? ` Needed: ${data.needs}.` : '')); e.code = data.error; e.data = data; throw e; }
  return data;
}
export const consoleContext = () => callAction({ action: 'console_context' });
