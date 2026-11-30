// Always-visible environment boundary. Comes from the SERVER (PATHWAYS_ENVIRONMENT + key prefixes).
import React from 'react';

export function bannerStyle(env) {
  if (!env) return { bg: '#6b7280', fg: '#fff' };
  if (!env.consistent) return { bg: '#b3261e', fg: '#fff' };
  return env.live ? { bg: '#7a1f00', fg: '#fff' } : { bg: '#f5b400', fg: '#1a1a1a' };
}

export default function ConsoleEnvBanner({ ctx }) {
  const env = ctx?.environment; const s = bannerStyle(env);
  return (<div role="status" data-testid="env-banner" style={{ background: s.bg, color: s.fg, borderRadius: 12, padding: '10px 16px', marginBottom: 18, fontWeight: 700, fontSize: 14, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
    <span>{env ? env.label : 'Environment unknown - console actions unavailable'}</span>
    {ctx && <span style={{ fontWeight: 500 }}>Signed in as console role: <b>{ctx.role}</b>{env && !env.consistent ? ' · Offer changes are blocked until this is fixed' : ''}</span>}
  </div>);
}
