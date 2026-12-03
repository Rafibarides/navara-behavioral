import React, { useEffect, useState } from 'react';
import { trackErrorMessage, isTrackRefusal, TRACK_CHANGE_REFUSAL } from '../../lib/trackChange';
import { describeBilling } from '../../lib/billingStatus';
import AppNav from '../../components/AppNav';
import { useRequireUser } from '../../components/useRequireUser';
import { DEMO, CFG } from '../../config';
import { setPassword, signOutEverywhere } from '../../lib/auth';
import { startPortal, billingStatus } from '../../lib/billing';

export default function Account() {
  const user = useRequireUser();
  const [pw, setPw] = useState(''), [pwMsg, setPwMsg] = useState(''), [pwBusy, setPwBusy] = useState(false);
  const [allBusy, setAllBusy] = useState(false), [allMsg, setAllMsg] = useState('');
  const [name, setName] = useState(null);
  const [track, setTrack] = useState(null);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');
  const [billErr, setBillErr] = useState('');
  const [billBusy, setBillBusy] = useState(false);
  const [billing, setBilling] = useState(null); // member_billing_status() row, or null if unreadable
  useEffect(() => { let live = true; billingStatus().then((b) => { if (live) setBilling(b); }); return () => { live = false; }; }, []);
  if (!user) return null;
  const desc = describeBilling(billing, user.plan);
  const trackLocked = billing?.track_change_allowed === false; // server (learner_set_track) stays the authority
  const profileName = user.name && user.name.toLowerCase() !== (user.email || '').split('@')[0].toLowerCase() ? user.name : '';
  const curName = name === null ? profileName : name;
  const curTrack = track === null ? (user.track || 'rbt') : track;
  const dirty = (name !== null && name !== profileName) || (track !== null && track !== (user.track || 'rbt'));
  const save = async () => {
    setErr(''); setSaved(false);
    try {
      if (!user.demo) {
        const { getClient } = await import('../../lib/db');
        const sb = await getClient();
        // Track first, and only if it changed: a refused track change leaves NOTHING saved,
        // so the message can say exactly that (no half-saved form behind a vague error).
        if (curTrack !== (user.track || 'rbt')) {
          const { error: trackError } = await sb.rpc('learner_set_track', { p_track: curTrack });
          if (trackError) throw trackError;
        }
        const { error } = await sb.from('profiles').update({ full_name: curName.trim() || null }).eq('id', user.id);
        if (error) throw error;
      }
      setSaved(true);
      setTimeout(() => window.location.reload(), 700);
    } catch (e) {
      if (isTrackRefusal(e)) { setTrack(null); setErr(TRACK_CHANGE_REFUSAL + ' Nothing was changed.'); }
      else setErr(trackErrorMessage(e, 'Could not save. Try again.'));
    }
  };
  const plan = user.plan === 'guided' ? 'Guided' : user.plan === 'self-study' ? 'Self-Study' : 'Sample';
  return (<>
    <AppNav active="account" />
    <section className="section" style={{ paddingTop: 60, minHeight: '100vh' }}>
      <div className="wrap" style={{ maxWidth: 640 }}>
        <span className="eyebrow" style={{ color: 'var(--teal-3)' }}>Account</span>
        <h2>Your plan.</h2>
        <div className="panel" style={{ marginTop: 26 }}>
          <h3>Subscription</h3>
          <div className="score-row"><span>Plan</span><span className="pill pill-teal">{plan}{user.demo || DEMO ? ' (demo)' : ''}</span></div>
          <div className="score-row"><span>Track</span><span className="pill pill-sage">{user.track === 'bcba' ? 'BCBA' : 'RBT'}</span></div>
          <div className="score-row"><span>Status</span><span className={desc.tone === 'warn' ? 'pill' : 'pill pill-teal'} style={desc.tone === 'warn' ? { background: '#fdecea', color: '#9b2c2c' } : undefined} data-billing-status={billing?.status || 'unknown'}>{desc.label}</span></div>
          {desc.detail && <p role={desc.tone === 'warn' ? 'alert' : undefined} style={{ fontSize: 13.5, color: desc.tone === 'warn' ? '#9b2c2c' : 'var(--ink-2)', fontWeight: 600, marginTop: 12 }}>{desc.detail}</p>}
          {!CFG.previewOnly && !user.demo && !DEMO && (desc.canManage || user.plan !== 'sample')
            ? <button className="btn btn-navy" style={{ marginTop: 18, justifyContent: 'center' }} disabled={billBusy} onClick={async () => { setBillErr(''); setBillBusy(true); try { await startPortal(); } catch { setBillErr('We could not open billing just now. Please try again in a moment, or email support through the Contact page.'); setBillBusy(false); } }}>{billBusy ? 'Opening billing...' : desc.manageLabel}</button>
            : <p style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600, marginTop: 18 }}>Choose a Self-Study plan to start practicing.</p>}
          {billErr && <p role="alert" style={{ fontSize: 13.5, color: '#9b2c2c', fontWeight: 700, marginTop: 12 }}>{billErr}</p>}
        </div>
        <div className="panel" style={{ marginTop: 22 }}>
          <h3>Profile</h3>
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="acct-name">First name</label>
            <input id="acct-name" type="text" placeholder="Your first name" value={curName} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 6 }}>
            <label htmlFor="acct-track">Exam track</label>
            <select id="acct-track" value={curTrack} disabled={trackLocked} onChange={(e) => setTrack(e.target.value)}>
              <option value="rbt">RBT exam</option>
              <option value="bcba">BCBA exam</option>
            </select>
            {trackLocked && <p style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600, marginTop: 8 }}>{TRACK_CHANGE_REFUSAL}</p>}
          </div>
          <div className="score-row" style={{ marginTop: 10 }}><span>Email</span><span style={{ fontWeight: 700 }}>{user.email}</span></div>
          {dirty && <button className="btn btn-primary" style={{ marginTop: 16, justifyContent: 'center' }} onClick={save}>Save changes</button>}
          {saved && <p style={{ fontSize: 13, color: 'var(--teal-3)', fontWeight: 700, marginTop: 10 }}>Saved.</p>}
          {err && <p style={{ fontSize: 13, color: '#a33b41', fontWeight: 600, marginTop: 10 }}>{err}</p>}
        </div>
        <div className="panel" style={{ marginTop: 22 }}>
          <h3>Manage your password</h3><p>Set or update the password you use to sign in.</p>
          <form onSubmit={async e => { e.preventDefault(); if(pw.length<6 || pwBusy) return; setPwBusy(true); setPwMsg(''); try { await setPassword(pw); setPw(''); setPwMsg('Password updated.'); } catch { setPwMsg('Could not update your password. Please try again.'); } finally { setPwBusy(false); } }}>
            <p className="password-hint" id="password-hint">Use at least 6 characters.</p><div className="field" style={{marginTop:16}}><label htmlFor="account-password">New password</label><input id="account-password" aria-describedby="password-hint" type="password" autoComplete="new-password" minLength={6} required value={pw} onChange={e=>setPw(e.target.value)} /></div>
            <button className="btn btn-navy" type="submit" disabled={pw.length<6 || pwBusy} style={{ marginTop: 16 }}>{pwBusy ? 'Updating...' : 'Update password'}</button><p role="status">{pwMsg}</p>
          </form>
        </div>
        {!DEMO && <div className="panel" style={{ marginTop: 22 }}>
          <h3>Sign out of all devices</h3><p>Ends your sign-in on every phone, tablet and computer, including this one. Use it if you signed in somewhere you no longer use. Log out in the menu only signs out this browser.</p>
          <button className="btn btn-navy" type="button" disabled={allBusy} style={{ marginTop: 12 }} onClick={async () => { if (allBusy || !window.confirm('Sign out on every device, including this one?')) return; setAllBusy(true); setAllMsg(''); try { await signOutEverywhere(); window.location.replace('/pathways/login?mode=signin&signedout=all'); } catch { setAllMsg('Could not sign out everywhere. Check your connection and try again.'); setAllBusy(false); } }}>{allBusy ? 'Signing out...' : 'Sign out of all devices'}</button><p role="status">{allMsg}</p>
        </div>}

        <div className="panel" style={{ marginTop: 22 }}>
          <h3>Support</h3>
          <p style={{ fontSize: 14, color: 'var(--ink-2)', fontWeight: 600, margin: 0 }}>Questions about your account, billing, or practice? Email <a href="mailto:info@navarabehavioralgroup.com" style={{ color: 'var(--teal-3)', fontWeight: 700 }}>info@navarabehavioralgroup.com</a> - a human on the team replies.</p>
        </div>
      </div>
    </section>
  </>);
}
