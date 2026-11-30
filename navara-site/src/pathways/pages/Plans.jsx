import StandaloneSessions from '../components/StandaloneSessions';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Nav, Footer, usePathwaysEffects } from '../components/Chrome';
import { startCheckout, startPortal, currentPlan, billingStatus } from '../lib/billing';
import { describeBilling, PAYMENT_ISSUE, LIVE } from '../lib/billingStatus';
import { GUIDED_PRODUCTION } from '../lib/guidedBooking';
import { joinWaitlist } from '../lib/db';
import { CHECKOUT_TEST_MODE, CFG } from '../config';
import { usePreview } from '../components/Showcase';

const LINKS = (<>
  <a href="/pathways/rbt">RBT Prep</a><a href="/pathways/bcba">BCBA Prep</a><a href="/pathways/sample-quiz">Sample Quizzes</a><a href="/pathways/plans">Plans</a>
  <a className="btn btn-ghost btn-sm" href="/pathways/login?mode=signin">Log in</a>
  <a className="btn btn-primary btn-sm" href="/pathways/login">Create account</a>
</>);

const priceNote = { fontSize: 14, fontWeight: 600, color: 'var(--ink-2)' };
const priceNoteFeatured = { fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,.7)' };

const PLAN_NAME = { 'self-study': 'Self-Study', guided: 'Guided' };
const TRACK_NAME = { rbt: 'RBT', bcba: 'BCBA' };

// Signed-in member with an active plan on THIS track: show it and a manage path
// instead of a fresh Join checkout (the server guard enforces the same thing).
// The live Customer Portal allows billing details + cancellation only (no plan switching),
// so nothing here promises a self-serve switch.
const PLAN_CHANGE_MAILTO = 'mailto:info@navarabehavioralgroup.com?subject=Pathways%20plan%20change';
// One paid subscription per member (all tracks): with a current plan, its own card manages it
// and every other card offers the email path instead of a second checkout.
function PlanButton({ track, plan, current, join, manage, className, disabled, label }) {
  if (current) {
    if (current.track === track && current.plan === plan) {
      const issue = PAYMENT_ISSUE.has(current.status);
      return <button className={className} disabled={disabled} style={{ justifyContent: 'center' }} onClick={manage}>{issue ? 'Update payment method' : 'Your plan - manage or cancel'}</button>;
    }
    return <a className={className} href={PLAN_CHANGE_MAILTO} style={{ justifyContent: 'center' }}>Email us to change plans</a>;
  }
  return <button className={className} disabled={disabled} style={{ justifyContent: 'center' }} onClick={() => join(track, plan)}>{label}</button>;
}

function PlanCards({ track, selfPrice, guidedPrice, bankLine, guidedLine, join, joinErr, preview, current, manage, manageNote }) {
  return (<>
    {current && PAYMENT_ISSUE.has(current.status) && (
      <div role="alert" style={{ textAlign: 'center', marginBottom: 22, fontSize: 14.5, fontWeight: 700, color: '#9b2c2c' }}>
        <p>{describeBilling({ status: current.status, track: current.track, plan: current.plan }, 'sample').detail}</p>
        <button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={manage}>Update payment method</button>
      </div>
    )}
    {current && !PAYMENT_ISSUE.has(current.status) && (
      <p style={{ textAlign: 'center', marginBottom: 22, fontSize: 14.5, fontWeight: 700, color: 'var(--navy)' }}>
        You're on {TRACK_NAME[current.track]} {PLAN_NAME[current.plan]}.{' '}
        <a href="#manage" onClick={(e) => { e.preventDefault(); manage(); }} style={{ fontWeight: 700, color: 'var(--teal-3)' }}>Manage billing or cancel &rarr;</a>
      </p>
    )}
    <div className="plans">
      <div className="plan rv">
        <h3>Self-Study</h3>
        <div className="p-price">{selfPrice}<span style={priceNote}> /month</span></div>
        <ul><li>{bankLine}</li><li>Untimed practice with answer explanations</li><li>Explanations for every answer</li><li>Progress tracking by topic</li></ul>
        <PlanButton track={track} plan="self-study" current={current} join={join} manage={manage} className="btn btn-navy" label={CHECKOUT_TEST_MODE ? 'Join the early-access list' : 'Join Self-Study'} />
      </div>
      {(!CFG.limitedLaunch || GUIDED_PRODUCTION) && <div className="plan featured rv rv-d1">
        <span className="most">Most complete</span>
        <h3>Guided</h3>
        <div className="p-price">{guidedPrice}<span style={priceNoteFeatured}> /month</span></div>
        {CFG.previewOnly ? <p>Guided sessions and booking are not available at launch.</p> : <ul><li>Everything in Self-Study</li><li>{guidedLine}</li><li>Session booking inside your account</li><li>Bring a study question and your reasoning; leave with a next-practice focus</li></ul>}
        <PlanButton track={track} plan="guided" current={current} join={join} manage={manage} className="btn btn-primary" disabled={CFG.previewOnly} label={CHECKOUT_TEST_MODE ? 'Join the early-access list' : 'Join Guided'} />
      </div>}
    </div>
    <div style={{ textAlign: 'center', marginTop: 26 }}>
      <a className="btn" href="/pathways/sample-quiz" style={{ justifyContent: 'center', minWidth: 260, background: 'transparent', color: 'var(--navy)', border: '1.5px solid var(--navy)' }}>Try ten questions free</a>
    </div>
    <p style={{ textAlign: 'center', marginTop: 30, fontSize: 13.5, fontWeight: 600, color: 'var(--ink-2)' }}>Sitting for the {track === 'rbt' ? 'BCBA' : 'RBT'} exam? <a href={track === 'rbt' ? '/pathways/plans/bcba' : '/pathways/plans/rbt'} style={{ fontWeight: 700, color: 'var(--teal-3)' }}>See {track === 'rbt' ? 'BCBA' : 'RBT'} plans instead &rarr;</a></p>
    {manageNote && <div role="status" style={{ textAlign: 'center', marginTop: 16, fontSize: 14, color: manageNote.issue ? '#9b2c2c' : 'var(--navy)', fontWeight: 700 }}>
      <p>{manageNote.text}{!manageNote.issue && <> Plan changes aren't self-serve yet - <a href={PLAN_CHANGE_MAILTO} style={{ fontWeight: 700, color: 'var(--teal-3)' }}>email us</a> and we'll switch you.</>}</p>
      {/* Opens a FRESH portal session on click (portal links expire), never the earlier URL. */}
      <button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={manage}>{manageNote.issue ? 'Update payment method' : 'Manage billing or cancel'}</button>
    </div>}
    {joinErr && <p style={{ textAlign: 'center', marginTop: 16, fontSize: 14, color: '#b3452e', fontWeight: 700 }}>{joinErr}</p>}
    <p style={{ textAlign: 'center', marginTop: 14, fontSize: 13.5, color: 'var(--ink-2)', fontWeight: 600 }}>Cancel anytime from your account - no refund for the current month.</p>
    {preview && <p style={{ textAlign: 'center', marginTop: 10, fontSize: 13, color: 'var(--ink-2)', fontWeight: 600 }}>Free sample questions on every track &middot; Secure checkout by Stripe &middot; Nothing charged until you subscribe</p>}
  </>);
}

const TRACKS = {
  rbt: {
    eyebrow: 'RBT track', heading: 'RBT exam prep.', selfPrice: '$49', guidedPrice: '$249',
    bankLine: 'Full RBT question bank',
    guidedLine: 'One included 45-minute 1:1 per paid monthly renewal period. No rollover',
  },
  bcba: {
    eyebrow: 'BCBA track', heading: 'BCBA exam prep.', selfPrice: '$129', guidedPrice: '$450',
    bankLine: 'Full BCBA question bank',
    guidedLine: 'One included 45-minute 1:1 per paid monthly renewal period. No rollover',
  },
};

export default function Plans({ track: trackProp = null }) {
  usePathwaysEffects();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initial = trackProp || (['rbt','bcba'].includes(searchParams.get('track')) ? searchParams.get('track') : null);
  const [track, setTrackState] = useState(initial);
  const setTrack = (t) => { setTrackState(t); navigate(t ? `/pathways/plans/${t}` : '/pathways/plans', { replace: true }); };
  const [modal, setModal] = useState(null); // {track, plan}
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [joinErr, setJoinErr] = useState('');
  const preview = usePreview();
  const [current, setCurrent] = useState(null); // { plan, track, status } for a signed-in member with a live/blocked plan
  const [manageNote, setManageNote] = useState(null); // { text, issue } when the server routes Join to manage
  useEffect(() => {
    let live = true;
    // Billing status first (it knows past_due/unpaid, which the profile shows as sample);
    // fall back to the profile plan for complimentary/granted access.
    Promise.all([billingStatus(), currentPlan()]).then(([b, c]) => {
      if (!live) return;
      if (b && (LIVE.has(b.status) || PAYMENT_ISSUE.has(b.status)) && b.track && b.plan) setCurrent({ track: b.track, plan: b.plan, status: b.status });
      else setCurrent(c);
    });
    return () => { live = false; };
  }, []);
  const manage = async () => {
    setJoinErr('');
    try { await startPortal(); }
    catch { setJoinErr('We could not open billing just now. Please try again in a moment, or email info@navarabehavioralgroup.com.'); }
  };
  const join = async (t, plan) => {
    setJoinErr(''); setManageNote(null);
    try {
      const res = await startCheckout(t, plan);
      if (res && res.testMode) { setModal({ track: t, plan }); setSent(false); setEmail(''); setErr(''); }
      if (res && res.manage) {
        const c = res.current || {};
        const issue = PAYMENT_ISSUE.has(c.status);
        if (c.track && c.plan) setCurrent({ track: c.track, plan: c.plan, status: c.status });
        const what = c.track && c.plan ? `${TRACK_NAME[c.track]} ${PLAN_NAME[c.plan]}` : '';
        setManageNote(issue
          ? { issue: true, text: `Nothing new was charged. Your ${what ? what + ' ' : ''}subscription has a payment issue, so paid access is paused. Update your payment method to restore it.` }
          : { issue: false, text: `You already have ${what ? 'an active ' + what + ' plan' : 'an active plan'}, so nothing new was charged.` });
      }
    } catch {
      setJoinErr('Checkout did not start. Check your connection and try again - if it keeps failing, email info@navarabehavioralgroup.com and we will get you enrolled.');
    }
  };
  const notify = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) { setErr('Enter a valid email address.'); return; }
    try {
      await joinWaitlist({ email, track: modal.track, plan: modal.plan });
      setSent(true);
    } catch { setErr('Something went wrong - try again.'); }
  };
  const t = track ? TRACKS[track] : null;
  return (<>
    <Nav links={LINKS} />
    <main className="pw-plans-clean">
      <header className="track-hero clean-plans-hero">
        <div className="orb orb-2"></div><div className="orb orb-3"></div>
        <div className="wrap">
          <span className="eyebrow rv in" style={{ justifyContent: 'center', display: 'inline-flex' }}>Plans</span>
          <h1>Find your study plan.</h1><p>Choose your exam, then compare your options.</p>
        </div>
      </header>
      {!track && (
        <section className="section clean-plans-selection">
          <div className="wrap">
            <div className="section-head rv"><span className="eyebrow" style={{ color: 'var(--teal-3)' }}>Choose your exam</span>
              <h2>Which exam are you preparing for?</h2>
            </div>
            <div className="tracks">
              <a className="track-card rv" href="#rbt" onClick={(e) => { e.preventDefault(); setTrack('rbt'); }}>
                <div className="glow" style={{ background: '#5F8D9C' }}></div>
                <span className="track-tag tag-teal">RBT track</span>
                <h3>RBT exam prep</h3>
                <p>For behavior technicians getting certified. Practice questions, explanations and set results. {GUIDED_PRODUCTION ? 'Guided adds one included 45-minute session per paid monthly renewal period.' : 'Guided sessions and booking are not available.'}</p>
                <span className="card-link">See RBT plans <span className="arr">&rarr;</span></span>
              </a>
              <a className="track-card rv rv-d1" href="#bcba" onClick={(e) => { e.preventDefault(); setTrack('bcba'); }}>
                <div className="glow" style={{ background: '#87aa99' }}></div>
                <span className="track-tag tag-navy">BCBA track</span>
                <h3>BCBA exam prep</h3>
                <p>For analysts sitting for the board exam. Scenario practice with answer explanations and set results. {GUIDED_PRODUCTION ? 'Guided adds one included 45-minute session per paid monthly renewal period.' : 'Guided sessions and booking are not available.'}</p>
                <span className="card-link">See BCBA plans <span className="arr">&rarr;</span></span>
              </a>
            </div>
          </div>
        </section>
      )}
      {track && (
        <section className="section clean-plans-selection">
          <div className="wrap">
            <span className="eyebrow rv in">{t.eyebrow}</span>
            <h2 data-rise style={{ marginBottom: 34 }}>{t.heading}</h2>
            <PlanCards track={track} selfPrice={t.selfPrice} guidedPrice={t.guidedPrice}
              bankLine={t.bankLine} guidedLine={t.guidedLine} join={join} joinErr={joinErr} preview={preview}
              current={current} manage={manage} manageNote={manageNote} />
          </div>
        </section>
      )}
      {modal && (
        <div className="modal-veil open" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Enrollment opens shortly</h3>
            {!sent ? (<>
              <p>Online checkout opens as soon as final compliance checks clear. Leave your email and we will tell you the moment {modal.plan === 'guided' ? 'Guided' : 'Self-Study'} enrollment opens for the {modal.track === 'bcba' ? 'BCBA' : 'RBT'} track. Nothing is charged today.</p>
              <div className="field" style={{ marginTop: 16 }}>
                <input type="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              {err && <p style={{ color: '#b3452e', fontSize: 13.5, fontWeight: 600, marginTop: 8 }}>{err}</p>}
              <button className="btn btn-navy" style={{ justifyContent: 'center', width: '100%', marginTop: 14 }} onClick={notify}>Notify me</button>
            </>) : (
              <p>You are on the list. We will email you the moment enrollment opens.</p>
            )}
            <button className="btn btn-ghost" style={{ justifyContent: 'center', width: '100%', marginTop: 10 }} onClick={() => setModal(null)}>Close</button>
          </div>
        </div>
      )}
    </main>
    <StandaloneSessions track={track} />
<Footer />
  </>);
}
