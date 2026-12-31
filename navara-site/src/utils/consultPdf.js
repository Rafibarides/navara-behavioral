import { AGREEMENT, AGREEMENT_VERSION, E_SIGN_CERTIFICATE, SIGNED_STATEMENT } from './consultAgreement';

// Builds the signed consultation record as a PDF in the parent's browser.
// pdf-lib is loaded only when a form is sent, so ordinary visitors never download it.
const LOGO = '/assets/service-logos/div-behavior-support.png';
const PAGE = [612, 792];
const MARGIN = 56;
const WIDTH = PAGE[0] - MARGIN * 2;

const longDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d).toLocaleDateString('en-US', { dateStyle: 'long' }) : iso;
};

export const pdfFileName = ({ parentName, signedDay }) =>
  `Navara consultation ${signedDay} ${parentName.normalize('NFKD').replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'signed form'}.pdf`;

export const signedFormPdf = async (field, signedAt, recordId) => {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const script = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const navy = rgb(0.106, 0.231, 0.384);
  const ink = rgb(0.13, 0.13, 0.13);
  const gray = rgb(0.4, 0.4, 0.4);
  const line = rgb(0.78, 0.8, 0.83);

  pdf.setTitle(`Behavioral consultation form: ${field.parentName}`);
  pdf.setAuthor('Navara Behavioral Group');
  pdf.setSubject(`Agreement version ${AGREEMENT_VERSION}`);

  // The built-in PDF font covers Western letters only. Anything else is marked, and the form itself keeps the original.
  const known = new Set(regular.getCharacterSet());
  let replaced = false;
  const clean = (text) => [...String(text).normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/\u202f|\u00a0/g, ' ')]
    .map((c) => { if (c === '\n' || known.has(c.codePointAt(0))) return c; if (/\p{M}|\u200d|\ufe0f/u.test(c)) return ''; replaced = true; return '?'; }).join('');

  // Measured letter by letter, because text is drawn without kerning.
  const widthOf = (font, text, size) => [...text].reduce((sum, c) => sum + font.widthOfTextAtSize(c, size), 0);

  let page; let y;
  const newPage = () => { page = pdf.addPage(PAGE); y = PAGE[1] - MARGIN; };
  const room = (h) => { if (y - h < MARGIN + 18) newPage(); };
  newPage();

  // Words are laid out one by one so a bold label can run into regular text.
  const write = (runs, { size = 10.5, x = MARGIN, width = WIDTH, color = ink, after = 6, lead = 1.42 } = {}) => {
    const step = size * lead;
    let cx = 0;
    const down = () => { y -= step; cx = 0; if (y < MARGIN + 18) { newPage(); y -= size; } };
    room(step); y -= size;
    for (const { text, font = regular } of runs) {
      clean(text).split('\n').forEach((para, i) => {
        if (i) down();
        for (let word of para.split(/( +)/)) {
          if (!word) continue;
          let w = widthOf(font, word, size);
          if (cx + w > width && word.trim()) { if (cx) down(); while (w > width) { let n = word.length; while (widthOf(font, word.slice(0, n), size) > width) n -= 1; page.drawText(word.slice(0, n), { x, y, size, font, color }); word = word.slice(n); w = widthOf(font, word, size); down(); } }
          if (!word.trim() && !cx) continue;
          if (word.trim()) page.drawText(word, { x: x + cx, y, size, font, color });
          cx += w;
        }
      });
    }
    y -= step - size + after;
  };
  const heading = (text) => { room(62); y -= 8; write([{ text, font: bold }], { size: 13, color: navy, after: 4 }); };
  const rule = () => { page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + WIDTH, y }, thickness: 0.7, color: line }); y -= 10; };

  try {
    const logo = await pdf.embedPng(await (await fetch(LOGO)).arrayBuffer());
    const w = 118; const h = (logo.height / logo.width) * w;
    page.drawImage(logo, { x: MARGIN, y: y - h, width: w, height: h });
    y -= h + 14;
  } catch { write([{ text: 'Navara Behavioral Group', font: bold }], { size: 13, color: navy }); }

  write([{ text: 'One-time behavioral consultation: signed form', font: bold }], { size: 17, color: navy, after: 2 });
  write([{ text: `Received ${signedAt}` }], { size: 9.5, color: gray, after: 6 });
  rule();
  const row = (label, value) => write([{ text: `${label}: `, font: bold }, { text: value }], { after: 3 });
  row('Parent or guardian', field.parentName);
  row('Phone', field.phone);
  row('Email', field.email);
  row('State during the call', field.state);
  row('Child', field.childName);
  row("Child's date of birth", longDate(field.childDob));
  heading('What they need help with');
  write([{ text: field.concern }], { after: 8 });

  write([{ text: 'The agreement and notices follow. The signature is on the last page.' }], { size: 9.5, color: gray });

  newPage();
  write([{ text: 'Consultation agreement and notices', font: bold }], { size: 15, color: navy, after: 2 });
  for (const { title, intro, items } of AGREEMENT) {
    heading(title);
    if (intro) write([{ text: intro }], { size: 10 });
    for (const [label, text] of items) write([{ text: `${label}: `, font: bold }, { text }], { size: 10, after: 4 });
  }

  // The signature comes last, after everything it covers, and stays together on one page.
  if (y < MARGIN + 330) newPage(); else y -= 10;
  heading('Consent and signature');
  write([{ text: SIGNED_STATEMENT }], { after: 10 });
  row('Agreed', 'Yes, box checked');
  row('Signed for', `${field.childName}, born ${longDate(field.childDob)}`);
  row('Date and time', signedAt);
  row('Agreement version', AGREEMENT_VERSION);
  if (recordId) row('Record ID', recordId);
  y -= 26;
  write([{ text: field.signature, font: script }], { size: 20, color: navy, after: 0 });
  page.drawLine({ start: { x: MARGIN, y: y - 2 }, end: { x: MARGIN + 290, y: y - 2 }, thickness: 0.8, color: gray });
  y -= 8;
  write([{ text: `Signed electronically by ${field.signature}, parent or guardian` }], { size: 9.5, color: gray, after: 14 });
  write([{ text: 'Electronic signature certificate', font: bold }], { size: 11, color: navy, after: 3 });
  write([{ text: E_SIGN_CERTIFICATE }], { size: 9.5, after: 10 });
  if (replaced) write([{ text: 'Some characters could not be printed here and show as "?". Navara’s record has the original text.' }], { size: 9, color: gray });

  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(clean(`Navara Behavioral Group  |  ${field.parentName}  |  Page ${i + 1} of ${pages.length}`).slice(0, 110), { x: MARGIN, y: 34, size: 8, font: regular, color: gray }));
  return new Blob([await pdf.save()], { type: 'application/pdf' });
};
