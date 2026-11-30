// One source of truth for how billing status is worded on the Account and Plans pages.
// Pure (no network) so it is unit-tested. `billing` is the row from member_billing_status()
// or null when it could not be read; `profilePlan` is profiles.plan (actual access).
// Rule: never imply paid access the member does not have. past_due/unpaid = access paused.
export const PAYMENT_ISSUE = new Set(['past_due', 'unpaid']);
export const LIVE = new Set(['active', 'trialing']);
const PLAN_NAME = { 'self-study': 'Self-Study', guided: 'Guided' };
const TRACK_NAME = { rbt: 'RBT', bcba: 'BCBA' };
const day = (t) => { try { return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch { return ''; } };

export function describeBilling(billing, profilePlan) {
  const paidProfile = profilePlan === 'self-study' || profilePlan === 'guided';
  const s = billing?.status || null;
  const what = billing?.track && billing?.plan ? `${TRACK_NAME[billing.track] || ''} ${PLAN_NAME[billing.plan] || ''}`.trim() : 'subscription';
  const canManage = !!billing?.has_billing_record;
  if (s && PAYMENT_ISSUE.has(s)) return {
    label: 'Payment issue', tone: 'warn', canManage, manageLabel: 'Update payment method', blocking: true,
    detail: `Your last payment for ${what} didn't go through, so paid access is paused. Update your payment method in billing - access returns once the outstanding payment goes through.`,
  };
  if (s && LIVE.has(s)) {
    if (billing.cancel_at_period_end) return {
      label: billing.current_period_end ? `Cancelled - access until ${day(billing.current_period_end)}` : 'Cancelled - access until period end', tone: 'ok', canManage, manageLabel: 'Manage billing', blocking: true,
      detail: `Your ${what} plan is cancelled and stays active until the end of the paid period. No further charges.`,
    };
    return { label: s === 'trialing' ? 'Trial' : 'Active', tone: 'ok', canManage, manageLabel: 'Manage billing (card, invoices, cancellation)', blocking: true, detail: null };
  }
  if (s === 'incomplete') return { label: 'Payment not completed', tone: 'warn', canManage, manageLabel: 'Manage billing', blocking: false, detail: 'Your checkout did not finish, so no paid access was started.' };
  // No live Stripe subscription: access, if any, is complimentary/granted (or none).
  if (paidProfile) return { label: 'Active', tone: 'ok', canManage, manageLabel: 'Manage billing', blocking: false, detail: null };
  return { label: billing ? 'No active subscription' : 'Sample', tone: 'muted', canManage, manageLabel: 'Manage billing', blocking: false, detail: null };
}
