import React, { useEffect, useState } from 'react';
import { trackErrorMessage } from '../../lib/trackChange';
import AppNav from '../../components/AppNav';
import { usePathwaysEffects } from '../../components/Chrome';
import { useRequireUser } from '../../components/useRequireUser';
import { sessionCredits, fetchAreaProgressState, fetchMemberEvidenceState, DEMO_EVIDENCE } from '../../lib/db';

import { DEMO, CFG } from '../../config';

const pretty = (s) => { const t = String(s || '').replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };

const DEMO_PROGRESS = [['Data Collection and Graphing', 82], ['Behavior Assessment', 64], ['Behavior Acquisition', 71], ['Behavior Reduction', 48], ['Documentation & Reporting', 77], ['Professional Conduct', 90]];

export default function Dashboard() {
  const user = useRequireUser();
  const [credits, setCredits] = useState(null);
  const [progress, setProgress] = useState(null);
  const [evidence, setEvidence] = useState(null);
  const [progressState, setProgressState] = useState('loading');
  const [evidenceStatus, setEvidenceStatus] = useState('loading');
  useEffect(() => {
    if (!user) return;
    let active = true;
    setProgress(null); setEvidence(null); setProgressState('loading'); setEvidenceStatus('loading');
    sessionCredits().then((v) => { if (active) setCredits(v); }).catch(() => { if (active) setCredits(null); });
    if (DEMO || user.demo) { setProgressState('demo'); setEvidenceStatus('demo'); }
    else {
      fetchAreaProgressState(user).then((r) => { if (active) { setProgress(r.rows.length ? r.rows : null); setProgressState(r.status); } });
      fetchMemberEvidenceState(user).then((r) => { if (active) { setEvidence(r.rows.length ? r.rows : null); setEvidenceStatus(r.status); } });
    }
    return () => { active = false; };
  }, [user?.id, user?.track, user?.trackSet, user?.demo]);
  usePathwaysEffects([progress]);
  if (!user) return null;
  const displayTrack = user.trackSet !== false && ['rbt','bcba'].includes(user.track) ? user.track : null;
  const planLabel = (user.plan === 'guided' ? 'Guided' : user.plan === 'self-study' ? 'Self-Study' : 'Sample') + ' plan, ' + (displayTrack ? (displayTrack === 'bcba' ? 'BCBA' : 'RBT') + ' track' : 'choose your exam track') + (user.demo || DEMO ? ' (demo)' : '');
  const showDemo = DEMO || user.demo;
  const guidedJourney=import.meta.env.VITE_LEARNING_THREAD_CANDIDATE==='true'&&!user.demo&&user.plan==='guided'&&user.track==='rbt';
  const guidedLessons=import.meta.env.VITE_GUIDED_PATHWAY==='true'&&!user.demo&&user.plan==='guided'&&user.track==='rbt';
  // Link visibility only; the exercise routes enforce their own fresh plan+track check.
  const optionalPractice=import.meta.env.VITE_BCBA_GUIDED_QUALIFIED==='true'&&!user.demo&&user.plan==='guided'&&user.track==='bcba';
  const bars = progress ? progress.map((r) => [r.area, r.pct, r.n, r.c]) : (showDemo ? DEMO_PROGRESS : null);
  const cards = evidence || (showDemo ? DEMO_EVIDENCE : null);
  return (<>
    <AppNav active="dashboard" />
    <section className="section pw-clean-dashboard" style={{ minHeight: '100vh' }}>
      <div className="wrap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 34 }}>
          <div><span className="eyebrow" style={{ color: 'var(--teal-3)' }}>{planLabel}</span>
            <h2 style={{ marginBottom: 4 }}>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}{user.name && String(user.name).toLowerCase() !== String(user.email || '').split('@')[0].toLowerCase() ? ', ' + String(user.name).split(' ')[0].replace(/^./, c=>c.toUpperCase()) : ''}.</h2>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--ink-2)' }}>{displayTrack ? `Future ${displayTrack === 'bcba' ? 'BCBA' : 'RBT'} - you've got this.` : 'Choose your exam track to get started.'}</p></div>
          <a className="btn btn-primary" href={guidedLessons||(import.meta.env.VITE_BCBA_GUIDED_QUALIFIED==='true'&&!user.demo&&user.plan==='guided'&&user.track==='bcba')?"/pathways/app/pathway":guidedJourney?"/pathways/app/learning-thread":"/pathways/app/practice"}>{guidedLessons||(import.meta.env.VITE_BCBA_GUIDED_QUALIFIED==='true'&&!user.demo&&user.plan==='guided'&&user.track==='bcba')||guidedJourney?"Continue your Pathway":"Start practicing"}</a>
        </div>
        {!user.demo && user.trackSet === false && (
          <div className="panel rv in" style={{ marginBottom: 22, borderLeft: '4px solid var(--sage)' }}>
            <b style={{ fontSize: 15 }}>Which exam are you preparing for?</b>
            <p style={{ margin: '4px 0 12px', fontSize: 13.5, color: 'var(--ink-2)', fontWeight: 600 }}>Choose the exam track for your practice questions and recorded progress.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {['rbt', 'bcba'].map((t) => (
                <button key={t} className="btn btn-navy btn-sm" onClick={async () => {
                  try {
                    const { getClient } = await import('../../lib/db');
                    const sb = await getClient();
                    const { error } = await sb.rpc('learner_set_track', { p_track: t });
                    if (error) throw error;
                  } catch (e) { window.alert(trackErrorMessage(e, 'Could not select your track. Please try again or contact support.')); return; }
                  window.location.reload();
                }}>{t === 'rbt' ? 'RBT exam' : 'BCBA exam'}</button>
              ))}
            </div>
          </div>
        )}
        {guidedJourney&&<div className="clean-method-note"><span className="eyebrow">Your Pathway</span><p>Work through one distinction, practice with feedback, then return for the scheduled check. Your saved step is kept for your next visit.</p></div>}
        {optionalPractice&&<div className="panel rv in" style={{ marginBottom: 22 }}>
          <span className="eyebrow">Optional practice</span>
          <p style={{ margin: '4px 0 12px', fontSize: 13.5, color: 'var(--ink-2)', fontWeight: 600 }}>Self-check exercises. Not required and not counted in your progress.</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a className="btn btn-navy btn-sm" href="/pathways/app/practice/procedure-spec">Procedure specification (P2)</a>
            <a className="btn btn-navy btn-sm" href="/pathways/app/practice/unstipulated-decision">Data-based decision (P3)</a>
          </div>
        </div>}
        <div className="dash-grid">
          <div className="panel span-12 rv in">
            <h3>Progress by topic</h3><p className="progress-count-note">Counts different questions in your exam track, using only the first recorded response when it was graded. Repeated attempts do not change these counts.</p>
            {progressState === 'loading' ? <p role="status">Loading your progress...</p> : progressState === 'unavailable' ? <p role="alert">Progress is unavailable. Please try again later. No partial scores are shown.</p> : progressState === 'track_required' ? <p>Select your exam track to see progress.</p> : bars ? bars.map(([label, w, n, c]) => (
              <div className="prog" key={label}><div className="row"><span>{label}</span><span>{w}%{Number.isFinite(n) ? ` · ${Number.isFinite(c) ? c : Math.round(w*n/100)} of ${n} ${n === 1 ? 'question' : 'questions'} correct` : ''}</span></div><div className="bar"><i data-w={w}></i></div></div>
            )) : (
              <p style={{ fontSize: 15, color: 'var(--ink-2)', fontWeight: 600, margin: '10px 0 4px' }}>No practice data yet. Your scores by topic will appear here after your first practice set.</p>
            )}
            {bars && !progress && <p style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600, marginTop: 14 }}>Demo progress shown. Real tracking starts with your first practice set.</p>}
          </div>
          
          <div className="panel span-12 rv in">
            <details className="clean-details"><summary>Repeated misses by tag</summary>
            {evidenceStatus === 'loading' ? <p role="status">Loading recorded answers...</p> : evidenceStatus === 'unavailable' ? <p role="alert">Your recorded-answer summary could not be loaded. Your saved practice answers are unchanged.</p> : evidenceStatus === 'track_required' ? <p>Select your exam track to see recorded answers.</p> : cards ? (<>
              <p style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600, margin: '-4px 0 14px' }}>Your recorded incorrect answers, grouped by their assigned tags. Use these groups to revisit questions and explanations. A tag appears here only after your selected answers carried it on at least 2 different questions in the last 30 days.</p>
              {cards.slice(0, 4).map((c) => (
                <div className="score-row" key={c.tag}>
                  <span><span style={{ fontSize: 10.5, letterSpacing: '.12em', fontWeight: 800, color: 'var(--ink-2)' }}>ASSIGNED ANSWER TAG</span><br />
                    <b>&ldquo;{pretty(c.tag)}&rdquo;</b><br />
                    <span style={{ fontSize: 12.5, color: 'var(--ink-2)', fontWeight: 600 }}>
                      Your selected answers carried this tag on {c.misses} recorded {c.misses === 1 ? 'miss' : 'misses'} across {c.items} different questions over {c.days} {c.days === 1 ? 'day' : 'days'}{c.areas && c.areas.length ? ' - ' + c.areas.join(', ') : ''}.</span><br />
                    <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>Practice more questions with this assigned tag or review your recorded misses from Practice.</span></span>
                </div>
              ))}
              {showDemo && !evidence && <p style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600, marginTop: 14 }}>Demo entries shown. Real entries build from your first practice sets.</p>}
            </>) : (
              <p style={{ fontSize: 15, color: 'var(--ink-2)', fontWeight: 600, margin: '10px 0 4px' }}>Nothing to review yet. After a few practice sets, tags carried by your selected answers on more than one question will appear here - never from a single wrong answer.</p>
            )}</details>
          </div>
          <div className="panel span-12 rv in">
            <details className="clean-details"><summary>Test-taking tips</summary>
            {(() => {
              const personal = [];
              if (!showDemo && cards) cards.slice(0, 2).forEach((c) => personal.push({ text: `Your recorded misses repeat the tag "${pretty(c.tag)}" across ${c.items} different questions - before your next set, re-read the explanations on those misses in Practice.`, cat: 'From your practice' }));
              if (!showDemo && progress) {
                const eligible = progress.filter((r) => Number.isFinite(r.n) && r.n >= 5);
                if (eligible.length) {
                  const low = eligible.reduce((a, b) => (a.pct <= b.pct ? a : b));
                  if (low.pct < 70) personal.push({ text: `Your lowest first-try topic so far is ${low.area} (${low.pct}% over ${low.n} questions) - one short set focused there beats a mixed one.`, cat: 'From your practice' });
                }
              }
              const LIB = [
                ['One optional strategy: read the last line of the question first - it often tells you what is actually being asked.', 'Strategy'],
                ["The BCBA exam allows 4 hours for 185 questions - about 75 seconds each (bacb.com). In practice sets here, if you're stuck, take your best answer and move on; revisit the hard ones at the end.", 'Pacing'],
                ["For first/next questions, identify the required prerequisites and put the actions in order; for best-action questions, compare clinical appropriateness against the stated facts.", 'Elimination'],
                ["If the test you're taking has no penalty for wrong answers, a blank is always wrong and a guess is not - check your exam's policy, then never leave blanks.", 'Strategy'],
                ["Treat 'which is NOT', 'MOST', and 'LEAST' as different questions - underline the qualifier before you answer.", 'Strategy'],
                ['When a scenario names several behaviors, answer for the one the question actually asks about.', 'Strategy'],
                ['Eliminate options that add claims the scenario never stated.', 'Elimination'],
                ['Prefer the option that matches the definition exactly over the one that merely sounds clinical.', 'Elimination'],
                ["Change an answer on review only when you can say why the first choice was wrong - not just because you feel unsure.", 'Strategy'],
                ["If your test interface lets you flag questions, flag your guesses on the first pass so review time goes to them first.", 'Pacing'],
                ['Before exam day, do at least one full timed set in one sitting, so pacing is familiar rather than new.', 'Preparation'],
                ['Sleep and a quiet morning beat a last-minute cram - recall is what you bring to the room.', 'Preparation'],
              ];
              return (<>
                {personal.length > 0 && <>
                  <p style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600, margin: '-4px 0 10px' }}>Tips tied to your own recorded practice.</p>
                  {personal.map((t, i) => (
                    <div className="score-row" key={'p' + i}><span>{t.text}</span><span className="pill pill-sage">{t.cat}</span></div>
                  ))}
                </>}
                <p style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600, margin: (personal.length ? '14px' : '-4px') + ' 0 10px' }}>General tips{personal.length === 0 ? ' - as your practice history builds, tips tied to your own misses will appear above these.' : ''}</p>
                {LIB.map(([text, cat], i) => (
                  <div className="score-row" key={'g' + i}><span>{text}</span><span className={'pill ' + (i % 2 ? 'pill-sage' : 'pill-teal')}>{cat}</span></div>
                ))}
              </>);
            })()}</details>
          </div>
        </div>
      </div>
    </section>
  </>);
}
