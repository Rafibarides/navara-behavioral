// Offers (introductory discounts). Everything goes through admin-actions on the server: the browser
// never sees a Stripe key. The server re-checks role, environment, preview, permanent and bulk
// confirmations - the confirmations here are for the person, not the security boundary.
import React, { useEffect, useRef, useState } from 'react';
import { callAction, newKey } from '../lib/adminApi';

const card = { background: '#fff', borderRadius: 16, padding: '20px 22px', boxShadow: 'var(--shadow-md)', marginBottom: 18 };
const fld = { padding: '7px 9px', borderRadius: 8, border: '1px solid rgba(15,31,51,.2)', fontSize: 13 };
const td = { padding: '7px 9px', fontSize: 13, borderBottom: '1px solid rgba(15,31,51,.07)', verticalAlign: 'top' };
const th = { ...td, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--ink-2)', textAlign: 'left' };
export const CODE_PLANS = [['rbt:self-study', 'RBT Self-Study'], ['bcba:self-study', 'BCBA Self-Study']];
const day = (s) => (s ? new Date(s * 1000).toLocaleDateString() : 'never');

export function discountText(c) {
  const amt = c.percent_off != null ? `${c.percent_off}% off` : `$${(c.amount_off / 100).toFixed(2)} off`;
  const dur = c.duration === 'forever' ? 'forever' : c.duration === 'once' ? 'first invoice' : `${c.duration_in_months} months`;
  return `${amt} · ${dur}`;
}

// Form state -> the server's offer shape. Amounts are typed in dollars and sent as whole cents.
export function toOffer(f) {
  const o = { code: (f.code || '').trim().toUpperCase(), type: f.type || 'percent', plans: f.plans || [], duration: f.duration || 'once', first_time_only: !!f.first_time_only, active_now: !!f.active_now };
  o.value = o.type === 'amount' ? Math.round(Number(f.value) * 100) : Number(f.value);
  if (o.duration === 'repeating') o.duration_in_months = Number(f.months);
  if (f.expires) o.expires_at = new Date(f.expires + 'T23:59:59').toISOString();
  if (f.max) o.max_redemptions = Number(f.max);
  return o;
}

function Confirm({ title, children, onYes, onNo, busy, yesLabel, canYes = true }) {
  return (<div className="modal-veil open" onClick={onNo}><div className="modal" onClick={(e) => e.stopPropagation()}>
    <h3>{title}</h3>{children}
    <button className="btn btn-navy" style={{ width: '100%', justifyContent: 'center' }} disabled={busy || !canYes} onClick={onYes}>{yesLabel}</button>
    <button className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={onNo}>Cancel</button>
  </div></div>);
}

export function OfferCreate({ ctx, onCreated }) {
  const perms = ctx?.permissions || [], live = !!ctx?.environment?.live;
  const [f, setF] = useState({ type: 'percent', duration: 'once', plans: [] });
  const [pv, setPv] = useState(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false), [ackPermanent, setAckPermanent] = useState(false), [ackLive, setAckLive] = useState(false);
  const key = useRef(newKey()), inFlight = useRef(false);
  const set = (k, v) => { setF({ ...f, [k]: v }); setPv(null); setConfirm(false); key.current = newKey(); }; // any edit invalidates the preview
  const togglePlan = (p) => set('plans', f.plans.includes(p) ? f.plans.filter((x) => x !== p) : [...f.plans, p]);
  const forever = f.duration === 'forever';
  const preview = async () => {
    setMsg(''); setBusy(true);
    try { setPv((await callAction({ action: 'offer_preview', offer: toOffer(f) })).preview); } catch (e) { setMsg('Not previewed: ' + e.message); } finally { setBusy(false); }
  };
  const create = async () => {
    if (inFlight.current) return; inFlight.current = true; setBusy(true); setMsg('');
    try {
      const r = await callAction({ action: 'offer_create', offer: toOffer(f), preview_hash: pv.preview_hash, reason, idempotency_key: key.current,
        ...(forever ? { confirm_permanent: ackPermanent } : {}), ...(live ? { confirm_live: ackLive } : {}) });
      setMsg(`${r.repeated ? 'Already created (no duplicate)' : 'Created'}: ${r.code} - ${r.active ? 'ACTIVE' : 'inactive (activate it in the list when ready)'}.`);
      setF({ type: 'percent', duration: 'once', plans: [] }); setPv(null); setReason(''); setAckPermanent(false); setAckLive(false); key.current = newKey(); onCreated?.();
    } catch (e) { setMsg('Not created: ' + e.message); } finally { inFlight.current = false; setBusy(false); setConfirm(false); }
  };
  if (!perms.includes('offers.write')) return null;
  const permanentBlocked = forever && !perms.includes('offers.permanent');
  return (<div style={{ borderTop: '1px solid rgba(15,31,51,.08)', paddingTop: 12, marginTop: 12 }}>
    <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>New offer</div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <input style={{ ...fld, width: 160 }} aria-label="Code text" placeholder="Code text (e.g. WELCOME30)" value={f.code || ''} onChange={(e) => set('code', e.target.value.toUpperCase())} />
      <select style={fld} aria-label="Discount type" value={f.type} onChange={(e) => set('type', e.target.value)}><option value="percent">Percent off</option><option value="amount">Fixed amount off</option></select>
      <input style={{ ...fld, width: 110 }} aria-label="Discount value" type="number" min="0" step={f.type === 'amount' ? '0.01' : '0.01'} placeholder={f.type === 'amount' ? '$ off' : '% off'} value={f.value || ''} onChange={(e) => set('value', e.target.value)} />
      <select style={fld} aria-label="Duration" value={f.duration} onChange={(e) => set('duration', e.target.value)}>
        <option value="once">First invoice only</option><option value="repeating">For a number of months</option><option value="forever">Forever (permanent)</option></select>
      {f.duration === 'repeating' && <input style={{ ...fld, width: 90 }} aria-label="Months" type="number" min="1" placeholder="Months" value={f.months || ''} onChange={(e) => set('months', e.target.value)} />}
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', marginTop: 8, fontSize: 13 }}>
      <span>Eligible plans:</span>
      {CODE_PLANS.map(([k, n]) => <label key={k}><input type="checkbox" checked={f.plans.includes(k)} onChange={() => togglePlan(k)} /> {n}</label>)}
      <span style={{ color: 'var(--ink-2)' }}>(Guided checkout does not take codes)</span>
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 8, fontSize: 13 }}>
      <label>Code expires <input style={fld} aria-label="Expiry date" type="date" value={f.expires || ''} onChange={(e) => set('expires', e.target.value)} /></label>
      <input style={{ ...fld, width: 150 }} aria-label="Redemption limit" type="number" min="1" placeholder="Redemption limit (optional)" value={f.max || ''} onChange={(e) => set('max', e.target.value)} />
      <label><input type="checkbox" checked={!!f.first_time_only} onChange={(e) => set('first_time_only', e.target.checked)} /> First-time customers only</label>
      <label><input type="checkbox" checked={!!f.active_now} onChange={(e) => set('active_now', e.target.checked)} /> Make it active right away</label>
      <button className="btn btn-ghost btn-sm" disabled={busy || !f.code || !f.value || !f.plans.length} onClick={preview}>Preview</button>
    </div>
    {permanentBlocked && <div style={{ fontSize: 13, color: '#b3261e', marginTop: 6 }}>Only the owner can create a permanent discount.</div>}
    {pv && (<div data-testid="offer-preview" style={{ background: 'rgba(15,31,51,.04)', borderRadius: 10, padding: '10px 12px', marginTop: 10, fontSize: 13 }}>
      <div style={{ fontWeight: 700, marginBottom: 4 }}>What the customer sees and pays</div>
      {pv.lines.map((l) => <div key={l.plan}>{l.text}</div>)}
      {pv.warnings.map((w, i) => <div key={i} style={{ color: '#8a4b00', marginTop: 4 }}>⚠ {w}</div>)}
      <div style={{ color: 'var(--ink-2)', marginTop: 4 }}>{pv.limits.join(' ')}</div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input style={{ ...fld, flex: 1 }} aria-label="Reason for creating" placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button className="btn btn-navy btn-sm" disabled={busy || !reason.trim() || permanentBlocked} onClick={() => setConfirm(true)}>Create offer</button>
      </div>
    </div>)}
    {confirm && pv && (<Confirm title={forever ? 'Create a PERMANENT discount?' : 'Create this offer?'} busy={busy} onNo={() => setConfirm(false)} onYes={create}
      yesLabel={forever ? 'Yes, create permanent discount' : 'Yes, create offer'} canYes={(!forever || ackPermanent) && (!live || ackLive)}>
      {pv.lines.map((l) => <p key={l.plan} style={{ fontSize: 13 }}>{l.text}</p>)}
      <p style={{ fontSize: 13 }}>It will be created {f.active_now ? <b>ACTIVE</b> : 'inactive'}. No trial is added and renewal terms do not change.</p>
      {forever && <label style={{ display: 'block', fontSize: 13, marginBottom: 10 }}><input type="checkbox" checked={ackPermanent} onChange={(e) => setAckPermanent(e.target.checked)} /> I understand these customers never return to the normal price while subscribed.</label>}
      {live && <label style={{ display: 'block', fontSize: 13, marginBottom: 10, color: '#b3261e' }}><input type="checkbox" checked={ackLive} onChange={(e) => setAckLive(e.target.checked)} /> This is LIVE Stripe. Real customers can use this code.</label>}
    </Confirm>)}
    {msg && <div style={{ fontSize: 13, marginTop: 6, color: msg.startsWith('Not') ? '#b3261e' : 'var(--teal-3)' }}>{msg}</div>}
  </div>);
}

export default function AdminOffers({ ctx }) {
  const perms = ctx?.permissions || [], live = !!ctx?.environment?.live;
  const [rows, setRows] = useState(null), [acceptsCodes, setAcceptsCodes] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState('');
  const [sel, setSel] = useState([]), [pending, setPending] = useState(null), [reason, setReason] = useState(''), [typed, setTyped] = useState(''), [ackLive, setAckLive] = useState(false), [busy, setBusy] = useState(false);
  const key = useRef(newKey());
  const load = async () => {
    setErr('');
    try { const r = await callAction({ action: 'offers_list' }); setRows(r.offers); setAcceptsCodes(r.checkout_accepts_codes); setSel([]); } catch (e) { setErr(e.message); }
  };
  useEffect(() => { if (perms.includes('offers.read')) load(); }, [ctx]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!perms.includes('offers.read')) return null;
  const canWrite = perms.includes('offers.write'), canBulk = perms.includes('offers.bulk');
  const ask = (p) => { setPending(p); setReason(''); setTyped(''); setAckLive(false); key.current = newKey(); };
  const run = async () => {
    setBusy(true); setMsg('');
    try {
      const base = { reason, idempotency_key: key.current, ...(live ? { confirm_live: ackLive } : {}) };
      const r = pending.kind === 'bulk'
        ? await callAction({ action: 'offers_bulk_deactivate', promotion_code_ids: pending.ids, confirm_bulk: Number(typed), ...base })
        : await callAction({ action: 'offer_set_active', promotion_code_id: pending.id, active: pending.active, ...base });
      setMsg(pending.kind === 'bulk' ? `Deactivated ${r.deactivated} code(s).` : `${pending.code} is now ${r.active ? 'active' : 'inactive'}.`);
      setPending(null); await load();
    } catch (e) { setMsg('Not done: ' + e.message); } finally { setBusy(false); }
  };
  return (<div style={card}>
    <h3 style={{ fontSize: 18, marginBottom: 6 }}>Offers</h3>
    {acceptsCodes === false && <div data-testid="codes-off" style={{ fontSize: 13, background: 'rgba(245,180,0,.18)', borderRadius: 8, padding: '8px 10px', marginBottom: 8 }}>
      Checkout does not show a code box yet (CHECKOUT_PROMO_CODES is off in this environment). Codes can be prepared here, but customers cannot use them until that switch is turned on.</div>}
    {err && <div style={{ color: '#b3261e', fontSize: 13 }}>{err}</div>}
    {rows && (<div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr>{canBulk && <th style={th}></th>}<th style={th}>Code</th><th style={th}>Discount</th><th style={th}>Plans</th><th style={th}>Redeemed</th><th style={th}>Expires</th><th style={th}>Rules</th><th style={th}>Status</th>{canWrite && <th style={th}></th>}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}>
        {canBulk && <td style={td}>{r.active && <input type="checkbox" aria-label={'Select ' + r.code} checked={sel.includes(r.id)} onChange={() => setSel(sel.includes(r.id) ? sel.filter((x) => x !== r.id) : [...sel, r.id])} />}</td>}
        <td style={td}><b>{r.code}</b>{r.source === 'dashboard' && <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>made in Stripe</div>}</td>
        <td style={td}>{discountText(r.coupon)}</td>
        <td style={td}>{r.plans.join(', ')}</td>
        <td style={td}>{r.times_redeemed}{r.max_redemptions ? ` / ${r.max_redemptions}` : ''}</td>
        <td style={td}>{day(r.expires_at)}</td>
        <td style={td}>{r.first_time_only ? 'First-time only' : 'Anyone'}</td>
        <td style={td}>{r.active ? 'Active' : 'Inactive'}{!r.coupon.valid && ' (discount ended)'}</td>
        {canWrite && <td style={td}><button className="btn btn-ghost btn-sm" style={{ padding: '2px 10px', fontSize: 12 }} disabled={!r.active && !r.coupon.valid}
          onClick={() => ask({ kind: 'one', id: r.id, code: r.code, active: !r.active })}>{r.active ? 'Deactivate' : 'Activate'}</button></td>}
      </tr>)}</tbody>
    </table>{!rows.length && <p style={{ fontSize: 13 }}>No offers yet.</p>}</div>)}
    {canBulk && sel.length > 0 && <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => ask({ kind: 'bulk', ids: sel })}>Deactivate {sel.length} selected</button>}
    {msg && <div style={{ fontSize: 13, marginTop: 6, color: msg.startsWith('Not') ? '#b3261e' : 'var(--teal-3)' }}>{msg}</div>}
    {pending && (<Confirm title={pending.kind === 'bulk' ? `Deactivate ${pending.ids.length} codes?` : `${pending.active ? 'Activate' : 'Deactivate'} ${pending.code}?`} busy={busy} onNo={() => setPending(null)} onYes={run}
      yesLabel="Yes, do it" canYes={!!reason.trim() && (pending.kind !== 'bulk' || Number(typed) === pending.ids.length) && (!live || ackLive)}>
      <p style={{ fontSize: 13 }}>{pending.active ? 'Customers will be able to enter this code at checkout (if the code box is on).' : 'New customers can no longer use this code. Anyone already discounted keeps their discount for its original length.'}</p>
      {pending.kind === 'bulk' && <input style={{ ...fld, width: '100%', marginBottom: 8 }} aria-label="Type the number of codes" placeholder={`Type ${pending.ids.length} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} />}
      <input style={{ ...fld, width: '100%', marginBottom: 8 }} aria-label="Reason" placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
      {live && <label style={{ display: 'block', fontSize: 13, marginBottom: 10, color: '#b3261e' }}><input type="checkbox" checked={ackLive} onChange={(e) => setAckLive(e.target.checked)} /> This is LIVE Stripe.</label>}
    </Confirm>)}
    <OfferCreate ctx={ctx} onCreated={load} />
  </div>);
}
