import React, { useEffect, useRef, useState } from 'react';
import { getColors } from '../utils/colorsAndText';
import {
  AGREEMENT, AGREEMENT_VERSION, CONSULT_BOOKING_URL, CONSULT_STATES, SIGNED_STATEMENT, agreementAsText,
} from '../utils/consultAgreement';
import { pdfFileName, signedFormPdf } from '../utils/consultPdf';
import './ConsultIntakeForm.css';

// Forms and signed PDFs go to Navara's own CRM. This key is public by design: with it, the site can add a form and read nothing.
const CRM_URL = 'https://ubzyylqafgyefoplsmzk.supabase.co/rest/v1/rpc/send_consult';
const CRM_KEY = 'sb_publishable_nS65sLgWH3a1NFD5KWdU_A_-ulNEgnR';
const CRM_PAGE = 'https://mynavara.pages.dev/#consults';
// Email only: a short alert, or the whole form if the CRM can't be reached.
const EMAIL_ENDPOINT = 'https://formspree.io/f/mblyywzv';
const ELSEWHERE = 'Somewhere else';

const SAVED_BOOKING = 'navaraConsultBooking';

// Name, email and phone carry over to the booking page so the parent doesn't type them twice.
const bookingLink = ({ parentName, email, phone }) => {
  const booking = new URL(CONSULT_BOOKING_URL);
  booking.searchParams.set('name', parentName);
  booking.searchParams.set('email', email);
  const digits = phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (digits.length === 10) booking.searchParams.set('location', `+1${digits}`);
  return booking.toString();
};

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const newId = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
};
const base64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader(); reader.onerror = reject; reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(blob);
});
const saveToCrm = async (form) => {
  const stop = new AbortController(); const timer = setTimeout(() => stop.abort(), 20000);
  try {
    const response = await fetch(CRM_URL, { method: 'POST', signal: stop.signal, headers: { apikey: CRM_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p: form }) });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(`CRM did not take the form (${response.status} ${result.error || ''})`);
    return result;
  } finally { clearTimeout(timer); }
};
const email = (fields, options) => {
  const record = new FormData(); for (const [name, value] of fields) record.append(name, value);
  return fetch(EMAIL_ENDPOINT, { method: 'POST', body: record, headers: { Accept: 'application/json' }, ...options });
};

// Hidden until the visitor asks for it. Short form first, booking second: the booking link appears only after the form is received.
const ConsultIntakeForm = ({ isDarkMode = false, open = true, onOpen, onClose }) => {
  const colors = getColors(isDarkMode);
  const [state, setState] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | error | done
  const [receipt, setReceipt] = useState(null);
  const doneRef = useRef(null);
  const formId = useRef(null);

  // Refreshing the page keeps the booking link. Only the first name and that link are kept, until the tab closes.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVED_BOOKING));
      if (saved?.bookingUrl?.startsWith(CONSULT_BOOKING_URL)) { setReceipt(saved); setStatus('done'); onOpen?.(); }
    } catch { /* storage unavailable: the form simply starts fresh */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startOver = () => {
    try { sessionStorage.removeItem(SAVED_BOOKING); } catch { /* nothing saved */ }
    setReceipt(null); setState(''); setStatus('idle');
  };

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
    if (field._gotcha) { setStatus('error'); return; } // only robots fill this in; anyone else sees the phone number
    setStatus('sending');

    // If the PDF can't be made on this device, the form still goes through with the typed signature.
    let pdf = null;
    const fileName = pdfFileName({ parentName: field.parentName, signedDay: today() });
    formId.current ||= newId(); // the same id on a second try, so one form is never saved twice
    try { pdf = await signedFormPdf(field, signedAt, formId.current); } catch (error) { console.error('Signed PDF not created:', error); }

    const bookingUrl = bookingLink(field);

    try {
      try {
        const saved = await saveToCrm({
          id: formId.current, parentName: field.parentName, phone: field.phone, email: field.email, state: field.state, childName: field.childName, childDob: field.childDob, concern: field.concern,
          statement: SIGNED_STATEMENT, signature: field.signature, signedAt, version: AGREEMENT_VERSION, booking: bookingUrl, pdf: pdf ? await base64(pdf) : '',
        });
        // A short heads-up with nothing about the child in it. The form is already safe, so the parent never waits for this.
        email([
          ['_subject', `New consultation: ${field.parentName}`], ['Parent', field.parentName], ['email', field.email], ['Phone', field.phone],
          ['Read the form and the signed PDF', `${CRM_PAGE}${saved.no ? ` (${saved.no})` : ''}`], ["Their booking link (send this if they haven't booked)", bookingUrl],
        ], { keepalive: true }).catch((error) => console.error('Alert email not sent:', error));
      } catch (error) {
        console.error('Sending by email instead:', error);
        const response = await email([
          ['_subject', `Consultation form (not in the CRM): ${field.parentName}`], ['What they need help with', field.concern], ['Parent or guardian', field.parentName], ['email', field.email], ['Phone', field.phone],
          ['Child', field.childName], ["Child's date of birth", field.childDob], ['State during the call', field.state], ["Their booking link (send this if they haven't booked)", bookingUrl],
          ['Signed statement', SIGNED_STATEMENT], ['Signature (typed)', field.signature], ['Signed on', signedAt], ['Agreement version', AGREEMENT_VERSION], ['Agreement text', agreementAsText()],
        ]);
        if (!response.ok) throw new Error(`Form not received (${response.status})`);
      }
      formId.current = null;
      const saved = { firstName: field.parentName.split(/\s+/)[0], bookingUrl };
      try { sessionStorage.setItem(SAVED_BOOKING, JSON.stringify(saved)); } catch { /* the link still shows below */ }
      setReceipt({ ...saved, ...(pdf && { copyUrl: URL.createObjectURL(pdf), fileName }) });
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
      <div className="consult-form" style={theme} hidden={!open}>
        <div className="consult-form__card" ref={doneRef} tabIndex={-1} role="status" style={{ outline: 'none' }}>
          <h2>Thank you, {receipt.firstName}. I have your form.</h2>
          <p className="consult-form__lead">Last step: pick a time that works for you and pay the $150. Your spot is held once you've booked.</p>
          <a className="consult-form__button" href={receipt.bookingUrl} target="_blank" rel="noopener noreferrer">Pick a time and pay</a>
          {receipt.copyUrl && <p className="consult-form__after"><a href={receipt.copyUrl} download={receipt.fileName}>Download your signed copy (PDF)</a></p>}
          <p className="consult-form__after"><button type="button" className="consult-form__link" onClick={startOver}>Fill out another form</button></p>
        </div>
      </div>
    );
  }

  return (
    <div className="consult-form" style={theme} hidden={!open}>
      <form className="consult-form__card" onSubmit={handleSubmit}>
        {onClose && <button type="button" className="consult-form__close" onClick={onClose} aria-label="Close the form">&times;</button>}
        <h2>Request a consultation</h2>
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
