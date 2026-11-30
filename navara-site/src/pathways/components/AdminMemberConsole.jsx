// Member-support console. Shown inside the existing Admin page.
// The browser holds no privilege: reads go through admin_member_search/admin_member_detail
// (server checks the console role) and every action goes through the admin-actions Edge Function
// (server-side role + permission check, reason, audit log, idempotency). Buttons are hidden by
// role only for convenience - the server refuses regardless. No password, MFA or email-change
// control exists here by design.
import React, { useRef, useState } from 'react';
import { getClient } from '../lib/db';
import { callAction, newKey } from '../lib/adminApi';

const card = { background: '#fff', borderRadius: 16, padding: '20px 22px', boxShadow: 'var(--shadow-md)', marginBottom: 18 };
const td = { padding: '7px 9px', fontSize: 13, borderBottom: '1px solid rgba(15,31,51,.07)', verticalAlign: 'top' };
const th = { ...td, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--ink-2)', textAlign: 'left' };
const fld = { padding: '7px 9px', borderRadius: 8, border: '1px solid rgba(15,31,51,.2)', fontSize: 13 };
const day = (t) => (t ? new Date(t).toLocaleDateString() : '-');
// Human labels for alert kinds (raw kinds stay in the data and the audit history).
export const ALERT_LABELS = {
  entitlement_composition_review: 'Entitlement needs review',
  multiple_active_subscriptions: 'More than one active subscription',
};
export const alertLabel = (kind) => ALERT_LABELS[kind] || 'Needs review';
// One form = one idempotency key until it succeeds, so double-clicks and retries never duplicate.
function ActionForm({ title, fields, build, onDone, confirmText, compact = false }) {
  const [v, setV] = useState({});
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [confirming, setConfirming] = useState(false);
  const [open, setOpen] = useState(!compact);
  const key = useRef(newKey());
  const inFlight = useRef(false); // blocks a second click before React re-renders the disabled button
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value }); key.current = newKey(); };
  const run = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setMsg('');
    try { const r = await callAction({ ...build(v), idempotency_key: key.current }); setMsg(r.repeated ? 'Already done (no duplicate).' : 'Done.'); key.current = newKey(); setV({}); onDone(); }
    catch (e) { setMsg('Not done: ' + e.message); }
    finally { inFlight.current = false; setBusy(false); setConfirming(false); }
  };
  if (!open) return <button className="btn btn-ghost btn-sm" style={{ padding: '2px 10px', fontSize: 12 }} onClick={() => setOpen(true)}>{title}</button>;
  return (<div style={compact ? { marginTop: 6 } : { borderTop: '1px solid rgba(15,31,51,.08)', paddingTop: 12, marginTop: 12 }}>
    {!compact && <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>{title}</div>}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {fields.map(([k, label, type, opts]) => type === 'select'
        ? <select key={k} style={fld} value={v[k] || ''} onChange={set(k)} aria-label={label}><option value="">{label}</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>
        : <input key={k} style={{ ...fld, width: type === 'text' ? 260 : 150 }} type={type} placeholder={label} aria-label={label} value={v[k] || ''} onChange={set(k)} />)}
      <button className="btn btn-navy btn-sm" disabled={busy || !(v.reason || '').trim()} onClick={() => (confirmText ? setConfirming(true) : run())}>{busy ? 'Working...' : title}</button>
    </div>
    {confirming && (<div className="modal-veil open" onClick={() => setConfirming(false)}><div className="modal" onClick={(e) => e.stopPropagation()}>
      <h3>Please confirm</h3><p>{confirmText}</p>
      <button className="btn btn-navy" style={{ width: '100%', justifyContent: 'center' }} disabled={busy} onClick={run}>Yes, {title.toLowerCase()}</button>
      <button className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={() => setConfirming(false)}>Cancel</button>
    </div></div>)}
    {msg && <div style={{ fontSize: 13, marginTop: 6, color: msg.startsWith('Not') ? '#b3261e' : 'var(--teal-3)' }}>{msg}</div>}
  </div>);
}

export default function AdminMemberConsole({ ctx }) {
  const can = (perm) => (ctx?.permissions || []).includes(perm);
  const [q, setQ] = useState(''), [rows, setRows] = useState(null), [detail, setDetail] = useState(null), [pay, setPay] = useState(null), [err, setErr] = useState('');
  const search = async () => {
    setErr('');
    try { const sb = await getClient(); const { data, error } = await sb.rpc('admin_member_search', { p_query: q.trim(), p_limit: 50 }); if (error) throw error; setRows(data); }
    catch (e) { setErr(String(e.message || e)); }
  };
  const open = async (id) => {
    setErr(''); setPay(null);
    try { const sb = await getClient(); const { data, error } = await sb.rpc('admin_member_detail', { p_user: id }); if (error) throw error; setDetail(data); }
    catch (e) { setErr(String(e.message || e)); }
  };
  const p = detail?.profile, target = p?.id, refresh = () => open(target);
  const TR = ['rbt', 'bcba'], PL = ['self-study', 'guided'];
  const iso = (d) => (d ? new Date(d + 'T23:59:59').toISOString() : undefined);
  return (<div style={card}>
    <h3 style={{ fontSize: 18, marginBottom: 12 }}>Member support</h3>
    <div style={{ display: 'flex', gap: 8 }}>
      <input style={{ ...fld, flex: 1 }} placeholder="Search name, email, plan or track" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} />
      <button className="btn btn-navy btn-sm" onClick={search}>Search</button>
    </div>
    {err && <div style={{ color: '#b3261e', fontSize: 13, marginTop: 8 }}>{err}</div>}
    {rows && (<div style={{ overflowX: 'auto', marginTop: 12 }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr><th style={th}>Name</th><th style={th}>Email</th><th style={th}>Phone</th><th style={th}>Plan</th><th style={th}>Track</th><th style={th}>Signed up</th><th style={th}>Last sign-in</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => open(r.id)}>
        <td style={td}>{r.full_name || '-'}</td><td style={td}>{r.email}</td><td style={td}>{r.phone || 'not collected'}</td><td style={td}>{r.plan}</td><td style={td}>{r.track || '-'}</td><td style={td}>{day(r.created_at)}</td><td style={td}>{day(r.last_sign_in_at)}</td></tr>)}</tbody>
    </table>{!rows.length && <p style={{ fontSize: 13 }}>No matches.</p>}</div>)}

    {p && (<div style={{ marginTop: 18, borderTop: '2px solid rgba(15,31,51,.1)', paddingTop: 14 }}>
      <h4 style={{ fontSize: 16 }}>{p.full_name || p.email} <span style={{ fontWeight: 500, color: 'var(--ink-2)' }}>· {p.email}</span></h4>
      <p style={{ fontSize: 13 }}>Email {p.email_confirmed === false ? <b style={{ color: '#b3261e' }}>not confirmed</b> : 'confirmed'}</p>
      <p style={{ fontSize: 13 }}>Access now: <b>{p.plan}</b>{p.track ? ' · ' + p.track : ''} · Signed up {day(p.created_at)} · Last sign-in {day(p.last_sign_in_at)} · Stripe customer {p.stripe_customer_id || 'none'}</p>
      <div style={{ fontWeight: 700, fontSize: 13, marginTop: 10 }}>Stripe-derived access (subscriptions)</div>
      {detail.stripe_subscriptions.length ? detail.stripe_subscriptions.map((s) => <div key={s.stripe_subscription_id} style={{ fontSize: 13 }}>{s.track} {s.plan} · {s.status} · period ends {day(s.current_period_end)}</div>) : <div style={{ fontSize: 13 }}>None</div>}
      <div style={{ fontWeight: 700, fontSize: 13, marginTop: 10 }}>Externally-managed access (grants)</div>
      {detail.external_grants.length ? detail.external_grants.map((g) => <div key={g.id} style={{ fontSize: 13, padding: '4px 0', borderBottom: '1px solid rgba(15,31,51,.05)' }}>
        <span style={{ marginRight: 8 }}>{g.track} {g.plan} · {g.source} · {day(g.starts_at)} to {g.ends_at ? day(g.ends_at) : 'no end'} · {g.reason}{g.revoked_at ? ' · REVOKED ' + day(g.revoked_at) : ''}</span>
        {!g.revoked_at && can('access.revoke') && <ActionForm compact title="Revoke grant" confirmText={`This removes the ${g.track} ${g.plan} grant (${g.source}). If nothing else backs access, the member drops to sample. This does not touch billing.`}
          fields={[['reason', 'Reason (required)', 'text']]} build={(v) => ({ action: 'revoke_grant', target, grant_id: g.id, reason: v.reason })} onDone={refresh} />}
      </div>) : <div style={{ fontSize: 13 }}>None</div>}
      <div style={{ fontWeight: 700, fontSize: 13, marginTop: 10 }}>Coaching / consultation credits (entitle booking; not appointments)</div>
      {detail.coaching_credit_grants.length ? detail.coaching_credit_grants.map((c) => <div key={c.id} style={{ fontSize: 13 }}>{c.credits} × {c.kind} · {c.track} · expires {c.expires_at ? day(c.expires_at) : 'never'} · {c.reason}</div>) : <div style={{ fontSize: 13 }}>None</div>}
      {detail.open_alerts.length > 0 && <div style={{ fontSize: 13, color: '#b3261e', marginTop: 10 }}>Open alerts: {detail.open_alerts.map((a) => alertLabel(a.kind)).join(', ')}</div>}
      {can('learners.payments.read') && <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={async () => { try { setPay(await callAction({ action: 'member_payments', target })); } catch (e) { setErr(e.message); } }}>Load payment history</button>}
      {pay && pay.invoices.map((i) => <div key={i.id} style={{ fontSize: 13 }}>{new Date(i.created * 1000).toLocaleDateString()} · {i.number || i.id} · {i.status} · ${(i.amount_paid / 100).toFixed(2)}</div>)}

      {can('email.send') && (<div style={{ borderTop: '1px solid rgba(15,31,51,.08)', paddingTop: 12, marginTop: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>Account emails</div>
        <div style={{ fontSize: 12.5, color: 'var(--ink-2)', margin: '2px 0 4px' }}>Sent by the sign-in system to the learner's current address. You never see the link, and nothing about the password, MFA or email address changes here. Limited to one per learner per type every {ctx?.email_limits?.perLearnerPerActionMinutes ?? 15} minutes.</div>
        <ActionForm compact title="Send password-reset email" confirmText={`Send a password-reset email to ${p.email}? The learner chooses a new password themselves; nothing changes until they do.`}
          fields={[['reason', 'Reason (required)', 'text']]} build={(v) => ({ action: 'email_password_reset', target, reason: v.reason })} onDone={refresh} />
        {p.email_confirmed === false && <ActionForm compact title="Resend confirmation email" confirmText={`Resend the sign-up confirmation email to ${p.email}?`}
          fields={[['reason', 'Reason (required)', 'text']]} build={(v) => ({ action: 'email_resend_confirmation', target, reason: v.reason })} onDone={refresh} />}
      </div>)}

      {can('access.grant') && <>
      <ActionForm title="Grant or fix access" fields={[['track', 'Track', 'select', TR], ['plan', 'Plan', 'select', PL], ['starts', 'Start', 'date'], ['ends', 'End (optional)', 'date'], ['reason', 'Reason (required)', 'text']]}
        build={(v) => ({ action: 'grant_access', target, track: v.track, plan: v.plan, starts_at: v.starts ? new Date(v.starts).toISOString() : undefined, ends_at: iso(v.ends), reason: v.reason })} onDone={refresh} />
      <ActionForm title="Comp access (course only)" fields={[['track', 'Track', 'select', TR], ['plan', 'Plan', 'select', PL], ['ends', 'End (optional)', 'date'], ['reason', 'Reason (required)', 'text']]}
        build={(v) => ({ action: 'comp_access', target, track: v.track, plan: v.plan, ends_at: iso(v.ends), reason: v.reason })} onDone={refresh} />
      </>}
      {can('credits.grant') && <ActionForm title="Grant credits" fields={[['track', 'Track', 'select', TR], ['kind', 'Credit type', 'select', ['coaching_45', 'free_consultation']], ['credits', 'How many', 'number'], ['expires', 'Expires (optional)', 'date'], ['reason', 'Reason (required)', 'text']]}
        build={(v) => ({ action: 'grant_credits', target, track: v.track, kind: v.kind, credits: Number(v.credits), expires_at: iso(v.expires), reason: v.reason })} onDone={refresh} />}
      {can('access.extend') && <ActionForm title="Extend access" confirmText="Extends access to the new end date. No charge, invoice or subscription change is made."
        fields={[['track', 'Track', 'select', TR], ['plan', 'Plan', 'select', PL], ['ends', 'New end date', 'date'], ['reason', 'Reason (required)', 'text']]}
        build={(v) => ({ action: 'extend_access', target, track: v.track, plan: v.plan, ends_at: iso(v.ends), reason: v.reason })} onDone={refresh} />}

      <div style={{ fontWeight: 700, fontSize: 13, marginTop: 14 }}>History</div>
      {detail.audit.length ? detail.audit.map((a) => <div key={a.id} style={{ fontSize: 12.5 }}>{new Date(a.created_at).toLocaleString()} · {a.action} · {a.reason}{a.actor_role ? ' · by ' + a.actor_role : ''}{a.environment ? ' · ' + a.environment : ''}</div>) : <div style={{ fontSize: 13 }}>No console actions yet.</div>}
    </div>)}
  </div>);
}
