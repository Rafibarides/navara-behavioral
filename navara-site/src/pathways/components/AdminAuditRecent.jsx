// Read-only, cross-learner view of recent console actions (owner + read_only via audit.read).
// Uses the admin_audit_recent RPC, which re-checks the role server-side. No actions here.
import React, { useEffect, useState } from 'react';
import { getClient } from '../lib/db';

const card = { background: '#fff', borderRadius: 16, padding: '20px 22px', boxShadow: 'var(--shadow-md)', marginBottom: 18 };
const td = { padding: '6px 8px', fontSize: 12.5, borderBottom: '1px solid rgba(15,31,51,.07)', verticalAlign: 'top' };
const th = { ...td, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--ink-2)', textAlign: 'left' };
export const short = (id) => (id ? String(id).slice(0, 8) : '-');

export default function AdminAuditRecent({ ctx }) {
  const allowed = (ctx?.permissions || []).includes('audit.read');
  const [rows, setRows] = useState(null), [err, setErr] = useState(''), [action, setAction] = useState(''), [limit, setLimit] = useState(50);
  useEffect(() => {
    if (!allowed) return;
    (async () => {
      setErr('');
      const sb = await getClient();
      const { data, error } = await sb.rpc('admin_audit_recent', { p_limit: limit, p_action: action || null });
      if (error) setErr(error.message); else setRows(data || []);
    })();
  }, [allowed, action, limit]);
  if (!allowed) return null;
  const actions = rows ? [...new Set(rows.map((r) => r.action))].sort() : [];
  return (<div style={card}>
    <h3 style={{ fontSize: 18, marginBottom: 6 }}>Recent console activity</h3>
    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 8 }}>Every console change, newest first. Read-only.</div>
    <div style={{ display: 'flex', gap: 8, marginBottom: 8, fontSize: 13 }}>
      <select aria-label="Filter by action" value={action} onChange={(e) => setAction(e.target.value)}><option value="">All actions</option>{[...new Set([...actions, action].filter(Boolean))].map((a) => <option key={a} value={a}>{a}</option>)}</select>
      <select aria-label="How many" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{[50, 100, 250, 500].map((n) => <option key={n} value={n}>{n}</option>)}</select>
    </div>
    {err && <div style={{ color: '#b3261e', fontSize: 13 }}>{err}</div>}
    {rows && (rows.length ? <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr><th style={th}>When</th><th style={th}>Action</th><th style={th}>By</th><th style={th}>Learner</th><th style={th}>Why</th><th style={th}>Env</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}>
        <td style={td}>{new Date(r.created_at).toLocaleString()}</td><td style={td}>{r.action}</td>
        <td style={td} title={r.actor}>{r.actor_role || 'owner (before roles)'} · {short(r.actor)}</td>
        <td style={td} title={r.target || ''}>{r.target ? short(r.target) : '—'}</td>
        <td style={td}>{r.reason}</td><td style={td}>{r.environment || '—'}</td>
      </tr>)}</tbody></table></div> : <p style={{ fontSize: 13 }}>No console activity yet.</p>)}
  </div>);
}
