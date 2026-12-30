import React, { useEffect, useRef, useState } from 'react';
import { getColors } from '../utils/colorsAndText';
import {
  AGREEMENT, AGREEMENT_VERSION, CONSULT_BOOKING_URL, CONSULT_STATES, SIGNED_STATEMENT, agreementAsText, signedCopyHtml,
} from '../utils/consultAgreement';
import './ConsultIntakeForm.css';

const FORM_ENDPOINT = 'https://formspree.io/f/mblyywzv';
const ELSEWHERE = 'Somewhere else';

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// Short form first, booking second: the booking link appears only after the form has been received.
const ConsultIntakeForm = ({ isDarkMode = false }) => {
  const colors = getColors(isDarkMode);
  const [state, setState] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | error | done
  const [receipt, setReceipt] = useState(null);
  const doneRef = useRef(null);

  useEffect(() => {
    if (status !== 'done' || !doneRef.current) return;
    doneRef.current.focus({ preventScroll: true });
    doneRef.current.scrollIntoView({ block: 'center' });
  }, [status]);

  useEffect(() => () => { if (receipt?.copyUrl) URL.revokeObjectURL(receipt.copyUrl); }, [receipt]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (status === 'sending' || state === ELSEWHERE) return;
    const field = Object.fromEntries([...new FormData(event.currentTarget)].map(([k, v]) => [k, String(v).trim()]));
    const signedAt = new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'long' });

    const record = new FormData();
    record.append('_subject', `Consultation form: ${field.parentName}`);
    record.append('_gotcha', field._gotcha || '');
    record.append('What they need help with', field.concern);
    record.append('Parent or guardian', field.parentName);
    record.append('email', field.email);
    record.append('Phone', field.phone);
    record.append('Child', field.childName);
    record.append("Child's date of birth", field.childDob);
    record.append('State during the call', field.state);
    record.append('Signed statement', SIGNED_STATEMENT);
    record.append('Signature (typed)', field.signature);
    record.append('Signed on', signedAt);
    record.append('Agreement version', AGREEMENT_VERSION);
    record.append('Agreement text', agreementAsText());

    setStatus('sending');
    try {
      const response = await fetch(FORM_ENDPOINT, { method: 'POST', body: record, headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Form not received (${response.status})`);
      const copy = new Blob([signedCopyHtml({ ...field, signedAt })], { type: 'text/html;charset=utf-8' });
      const booking = new URL(CONSULT_BOOKING_URL);
      booking.searchParams.set('name', field.parentName);
      booking.searchParams.set('email', field.email);
      setReceipt({ firstName: field.parentName.split(/\s+/)[0], bookingUrl: booking.toString(), copyUrl: URL.createObjectURL(copy) });
      setStatus('done');
    } catch (error) {
      console.error('Consultation form error:', error);
      setStatus('error');
    }
  };

  const theme = {
    colorScheme: isDarkMode ? 'dark' : 'light',
    '--cf-text': colors.text, '--cf-muted': colors.textSecondary, '--cf-primary': colors.primary, '--cf-surface': colors.surface,
    '--cf-border': colors.border, '--cf-line': isDarkMode ? '#7a7a7a' : '#8b929b', '--cf-focus': isDarkMode ? '#b1ceef' : '#5E8B91',
    '--cf-note': isDarkMode ? '#3a4250' : '#eef3ec',
  };

  if (status === 'done') {
    return (
      <div className="consult-form" style={theme}>
        <div className="consult-form__card" ref={doneRef} tabIndex={-1} role="status" style={{ outline: 'none' }}>
          <h2>Thank you, {receipt.firstName}. I have your form.</h2>
          <p className="consult-form__lead">Last step: pick a time that works for you and pay the $150. Your spot is held once you've booked.</p>
          <a className="consult-form__button" href={receipt.bookingUrl} target="_blank" rel="noopener noreferrer">Pick a time and pay</a>
          <p className="consult-form__after"><a href={receipt.copyUrl} target="_blank" rel="noopener">Save or print a copy of what you signed</a></p>
        </div>
      </div>
    );
  }

  return (
    <div className="consult-form" style={theme}>
      <form className="consult-form__card" onSubmit={handleSubmit}>
        <h2>Start here</h2>
        <p className="consult-form__lead">Fill this out, then pick your time and pay. It takes about two minutes.</p>

        <fieldset>
          <legend><label htmlFor="cf-concern">What are you having trouble with?</label></legend>
          <textarea id="cf-concern" name="concern" required maxLength={3000} aria-describedby="cf-concern-hint" />
          <p className="consult-form__hint" id="cf-concern-hint">A few sentences is plenty. If someone is in danger right now, call 911.</p>
        </fieldset>

        <fieldset>
          <legend>About you</legend>
          <div className="consult-form__row">
            <label className="consult-form__field"><span>Your name</span><input name="parentName" autoComplete="name" required maxLength={120} /></label>
            <label className="consult-form__field"><span>Phone</span><input name="phone" type="tel" autoComplete="tel" required maxLength={30} /></label>
          </div>
          <div className="consult-form__row" style={{ marginBottom: 0 }}>
            <label className="consult-form__field"><span>Email</span><input name="email" type="email" autoComplete="email" required maxLength={160} /></label>
            <label className="consult-form__field"><span>State you'll be in for the call</span>
              <select name="state" required value={state} onChange={(e) => setState(e.target.value)}>
                <option value="" disabled>Choose a state</option>
                {[...CONSULT_STATES, ELSEWHERE].map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          </div>
        </fieldset>

        {state === ELSEWHERE && (
          <p className="consult-form__note" role="alert">
            Please call <a href="tel:+18777628272">877-762-8272</a> or email <a href="mailto:info@navarabehavioralgroup.com">info@navarabehavioralgroup.com</a> before you book. I can only do this consultation in states where I'm licensed.
          </p>
        )}

        <fieldset>
          <legend>About your child</legend>
          <div className="consult-form__row" style={{ marginBottom: 0 }}>
            <label className="consult-form__field"><span>Child's name</span><input name="childName" autoComplete="off" required maxLength={120} /></label>
            <label className="consult-form__field"><span>Date of birth</span><input name="childDob" type="date" max={today()} required /></label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Your consent</legend>
          <ul className="consult-form__short">
            <li>This is one 45-minute conversation for $150. It isn't a diagnosis, therapy or a written behavior plan.</li>
            <li>What you share stays private, except when safety or the law requires otherwise.</li>
            <li>Cancel at least 24 hours ahead for a full refund.</li>
          </ul>
          <details>
            <summary>Read the full agreement and privacy notice</summary>
            <div className="consult-form__terms" tabIndex={0} role="region" aria-label="Full agreement and privacy notice">
              {AGREEMENT.map(({ title, intro, items }) => (
                <section key={title}>
                  <h3>{title}</h3>
                  {intro && <p>{intro}</p>}
                  {items.length > 0 && <ul>{items.map(([label, text]) => <li key={label}><strong>{label}:</strong> {text}</li>)}</ul>}
                </section>
              ))}
            </div>
          </details>
          <label className="consult-form__agree"><input type="checkbox" name="agree" required /><span>{SIGNED_STATEMENT}</span></label>
          <label className="consult-form__field"><span>Type your full name to sign</span><input name="signature" autoComplete="off" required maxLength={120} /></label>
        </fieldset>

        <label className="consult-form__trap" aria-hidden="true">Leave this empty<input name="_gotcha" tabIndex={-1} autoComplete="off" /></label>

        {status === 'error' && (
          <p className="consult-form__note consult-form__error" role="alert">
            That didn't go through, and nothing you typed was lost. Please try again, or call <a href="tel:+18777628272">877-762-8272</a>.
          </p>
        )}

        <button className="consult-form__button" type="submit" disabled={status === 'sending' || state === ELSEWHERE}>
          {status === 'sending' ? 'Sending…' : 'Send and pick a time'}
        </button>
      </form>
    </div>
  );
};

export default ConsultIntakeForm;
