import { AGREEMENT, AGREEMENT_VERSION, E_SIGN_CERTIFICATE, SIGNED_STATEMENT } from './consultAgreement';

// Builds the signed consultation record as a PDF in the parent's browser, in the look of the Navara parent guide.
// pdf-lib, the fonts and the logos load only when a form is sent, so ordinary visitors never download them.
const W = 612;
const H = 792;
const M = 54;
const WIDTH = W - M * 2;
const BAND = 154.5;
const BOTTOM = 716; // text stops here; the footer sits below
const LABEL = 126;

const longDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d).toLocaleDateString('en-US', { dateStyle: 'long' }) : iso;
};

export const pdfFileName = ({ parentName, signedDay }) =>
  `Navara consultation ${signedDay} ${parentName.normalize('NFKD').replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'signed form'}.pdf`;

// The three arches across the top of the parent guide, taken from that file as they are.
const ARCHES = [
  ['sage', 0.549, 'M 51.85 136.25 C 230.41 99.54 417.9 97.5 614.31 130.14 C 417.9 104.03 237.11 106.27 71.94 136.87 Z'],
  ['teal', 0.902, 'M -41.89 172.97 C 199.16 113.82 435.75 110.76 667.88 163.79 C 435.75 120.96 208.09 124.22 -15.11 173.59 Z'],
  ['white', 0.18, 'M 11.68 188.27 C 234.88 135.23 458.07 134.21 681.27 185.21 C 458.07 143.39 243.8 144.62 38.46 188.88 Z'],
];

// Navara's own wording gets proper quotation marks and apostrophes. What the parent typed stays exactly as typed.
const curl = (t) => t.replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');

export const signedFormPdf = async (field, signedAt, recordId) => {
  const [{ PDFDocument, PDFName, StandardFonts, rgb }, assets] = await Promise.all([import('pdf-lib'), import('./consultPdfAssets')]);
  const pdf = await PDFDocument.create();
  const hex = (h) => rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
  const C = { navy: hex('#1E3A57'), teal: hex('#5E8B91'), label: hex('#3F6F76'), sage: hex('#B4C7B4'), cream: hex('#FBFAF6'), line: hex('#E4E2D8'), ink: hex('#2B3440'), gray: hex('#5C6670'), white: rgb(1, 1, 1) };

  pdf.setTitle(`Behavioral consultation form: ${field.parentName}`);
  pdf.setAuthor('Navara Behavioral Group');
  pdf.setSubject(`Agreement version ${AGREEMENT_VERSION}`);
  pdf.setLanguage('en-US');

  // Each of Navara's fonts stands in for one of the PDF's built-in fonts: same letter codes, our own shapes and widths.
  // Text is laid out with our widths, and the shapes are swapped in at the end.
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const fonts = {};
  for (const [key, base] of [['body', 'Helvetica'], ['bold', 'HelveticaBold'], ['title', 'TimesRoman'], ['script', 'TimesRomanItalic']]) {
    fonts[key] = { ...assets.FONTS[key], pdf: await pdf.embedFont(StandardFonts[base]) };
  }
  const swapInFonts = async () => {
    await pdf.flush();
    for (const f of Object.values(fonts)) {
      const file = bytes(f.data);
      const name = `NAVARA+${f.name}`;
      const descriptor = pdf.context.register(pdf.context.obj({ Type: 'FontDescriptor', FontName: name, Flags: 32, FontBBox: f.box, ItalicAngle: 0, Ascent: f.ascent, Descent: f.descent, CapHeight: f.cap, StemV: 80, FontFile2: pdf.context.register(pdf.context.flateStream(file, { Length1: file.length })) }));
      pdf.context.assign(f.pdf.ref, pdf.context.obj({ Type: 'Font', Subtype: 'TrueType', BaseFont: name, Encoding: PDFName.of('WinAnsiEncoding'), FirstChar: 32, LastChar: 255, Widths: f.widths, FontDescriptor: descriptor }));
    }
  };

  // These fonts cover Western letters only. Anything else is marked, and the form itself keeps the original.
  const known = new Set(fonts.body.pdf.getCharacterSet());
  let replaced = false;
  const clean = (text) => [...String(text).normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/\u202f|\u00a0/g, ' ')]
    .map((c) => { if (c === '\n' || known.has(c.codePointAt(0))) return c; if (/\p{M}|\u200d|\ufe0f/u.test(c)) return ''; replaced = true; return '?'; }).join('');
  // The heading and signature fonts have a few letters fewer than the text font.
  const pick = (key, text) => ([...text].some((c) => fonts[key].missing.includes(c)) ? 'body' : key);

  const code = (key, c) => parseInt(fonts[key].pdf.encodeText(c).asString(), 16);
  const cache = {};
  const charWidth = (key, c) => { const at = key + c; if (!(at in cache)) cache[at] = fonts[key].widths[code(key, c) - 32] || 0; return cache[at]; };
  const widthOf = (key, text, size) => { let sum = 0; const l = [...text]; l.forEach((c, i) => { sum += charWidth(key, c) + (fonts[key].kern[c + (l[i + 1] || '')] || 0); }); return (sum * size) / 1000; };

  let page; let y; let floor; // y runs down from the top of the page, and text stops at the floor
  const put = (key, text, x, top, size, color) => {
    // Letter pairs such as "To" and "AV" are pulled together the way the font asks.
    const l = [...text]; let run = ''; let at = x;
    l.forEach((c, i) => {
      run += c;
      const k = fonts[key].kern[c + (l[i + 1] || '')];
      if (k || i === l.length - 1) { page.drawText(run, { x: at, y: H - top, size, font: fonts[key].pdf, color }); at += widthOf(key, run, size) + ((k || 0) * size) / 1000; run = ''; }
    });
  };
  const right = (key, text, edge, top, size, color) => put(key, text, edge - widthOf(key, text, size), top, size, color);
  const hair = (top, x = M, w = WIDTH, color = C.line, thickness = 0.75) => page.drawLine({ start: { x, y: H - top }, end: { x: x + w, y: H - top }, thickness, color });
  const card = (x, top, w, h, r, { fill, border } = {}) => {
    const k = r * 0.5523;
    page.drawSvgPath(`M ${r} 0 H ${w - r} C ${w - r + k} 0 ${w} ${r - k} ${w} ${r} V ${h - r} C ${w} ${h - r + k} ${w - r + k} ${h} ${w - r} ${h} H ${r} C ${r - k} ${h} 0 ${h - r + k} 0 ${h - r} V ${r} C 0 ${r - k} ${r - k} 0 ${r} 0 Z`, { x, y: H - top, color: fill, borderColor: border, borderWidth: border ? 0.75 : 0 });
  };

  // Breaks text into lines that fit, so its height is known before anything is drawn.
  const wrap = (key, text, size, width) => {
    const lines = [];
    for (const para of clean(text).split('\n')) {
      let line = '';
      for (let word of para.split(' ').filter(Boolean)) {
        if (line && widthOf(key, `${line} ${word}`, size) > width) { lines.push(line); line = ''; }
        while (widthOf(key, word, size) > width) { let n = word.length - 1; while (n > 1 && widthOf(key, word.slice(0, n), size) > width) n -= 1; lines.push(word.slice(0, n)); word = word.slice(n); }
        line = line ? `${line} ${word}` : word;
      }
      lines.push(line);
    }
    return lines;
  };
  const newPage = () => { page = pdf.addPage([W, H]); y = M; floor = BOTTOM; };
  const room = (h) => { if (y + h > floor) newPage(); };
  const lines = (list, { key = 'body', size = 10, lead = 1.55, x = M, color = C.ink } = {}) => {
    const step = size * lead;
    for (const text of list) { room(step); if (text) put(key, text, x, y + size, size, color); y += step; }
  };
  const text = (value, { width = WIDTH, after = 0, ...style } = {}) => { lines(wrap(style.key || 'body', value, style.size || 10, width), style); y += after; };
  const title = (value, size, after) => { put(pick('title', value), value, M, y + size * 0.8, size, C.navy); y += size + after; };

  // ---------- Page 1: who, and what they need ----------
  newPage();
  floor = BOTTOM - 64; // keeps space for the bar at the foot of this page
  const front = page;
  page.drawRectangle({ x: 0, y: H - BAND, width: W, height: BAND, color: C.navy });
  for (const [color, opacity, path] of ARCHES) page.drawSvgPath(path, { x: 0, y: H, color: C[color], opacity });
  page.drawRectangle({ x: 0, y: 0, width: W, height: H - BAND, color: C.white });
  const logoOnNavy = await pdf.embedPng(bytes(assets.LOGO_ON_NAVY));
  const logo = await pdf.embedPng(bytes(assets.LOGO));
  const place = (image, x, top, w) => { const h = (image.height / image.width) * w; page.drawImage(image, { x, y: H - top - h, width: w, height: h }); };
  place(logoOnNavy, M, 34, 132);
  right('body', 'Signed form', W - M, 48, 9.5, C.sage);

  y = 196;
  title('Behavioral consultation', 32, 8);
  text('One 45-minute call with David Nisan Fetman, M.A., MSCP, BCBA', { size: 10.5, color: C.gray, after: 18 });

  const age = () => { const [by, bm, bd] = field.childDob.split('-').map(Number); const t = new Date(); const n = t.getFullYear() - by - (t.getMonth() + 1 < bm || (t.getMonth() + 1 === bm && t.getDate() < bd) ? 1 : 0); return n >= 0 && n < 120 ? n : null; };
  const half = (WIDTH - 14) / 2;
  const people = [
    ['Parent or guardian', field.parentName, [field.phone, field.email, `In ${field.state} during the call`]],
    ['Child', field.childName, [`Born ${longDate(field.childDob)}`, age() === null ? '' : `Age ${age()} when this was signed`]],
  ].map(([label, value, rest]) => {
    const name = clean(value); const key = pick('title', name); const inside = half - 36;
    let size = 18; while (size > 11 && name.split(' ').some((w) => widthOf(key, w, size) > inside)) size -= 0.5;
    return { label, key, size, name: wrap(key, name, size, inside), rest: rest.filter(Boolean).flatMap((t) => wrap('body', t, 10, inside)) };
  });
  const tall = Math.max(...people.map((p) => 40 + p.name.length * p.size * 1.28 + p.rest.length * 16.5 + 12));
  people.forEach((p, i) => {
    const x = M + i * (half + 14);
    card(x, y, half, tall, 9, { fill: C.cream, border: C.line });
    put('bold', p.label, x + 18, y + 25, 8.5, C.label);
    let t = y + 32;
    for (const n of p.name) { put(p.key, n, x + 18, t + p.size, p.size, C.navy); t += p.size * 1.28; }
    t += 5;
    for (const r of p.rest) { put('body', r, x + 18, t + 10, 10, C.ink); t += 16.5; }
  });
  y += tall + 30;
  title('What they need help with', 19, 8);
  text(field.concern, { size: 10.5, lead: 1.6 });

  // ---------- The agreement ----------
  const rowHeight = (label, value) => Math.max(wrap('bold', label, 9.5, LABEL - 16).length * 14.2, wrap('body', value, 10, WIDTH - LABEL).length * 15);
  newPage();
  title('Consultation agreement and notices', 26, 16);
  for (const { title: plain, intro: opening, items: pairs } of AGREEMENT) {
    const name = curl(plain); const intro = opening && curl(opening); const items = pairs.map((pair) => pair.map(curl));
    const first = intro ? wrap('body', intro, 10, WIDTH).length * 15 : 0;
    if (y + 54 + first + (items.length ? rowHeight(...items[0]) : 0) > floor) newPage(); else hair(y);
    y += y === M ? 0 : 18;
    title(name, 16, 8);
    if (intro) text(intro, { lead: 1.5, after: items.length ? 8 : 0 });
    for (const [label, value] of items) {
      const h = rowHeight(label, value);
      room(h);
      const top = y;
      wrap('bold', label, 9.5, LABEL - 16).forEach((t, i) => put('bold', t, M, top + 10 + i * 14.2, 9.5, C.navy));
      wrap('body', value, 10, WIDTH - LABEL).forEach((t, i) => put('body', t, M + LABEL, top + 10 + i * 15, 10, C.ink));
      y = top + h + 7;
    }
    y += 12;
  }

  // ---------- The signature: last, after everything it covers, on a page of its own ----------
  newPage();
  title('Consent and signature', 26, 14);
  text(curl(SIGNED_STATEMENT), { size: 10.5, lead: 1.6, after: 18 });

  const signature = clean(field.signature);
  const pen = pick('script', signature);
  const top = y;
  card(M, top, WIDTH, 122, 9, { fill: C.cream, border: C.line });
  const signWidth = 296; const dateX = M + 24 + signWidth + 28; const dateWidth = WIDTH - 48 - signWidth - 28;
  let penSize = pen === 'script' ? 34 : 20; while (penSize > 9 && widthOf(pen, signature, penSize) > signWidth - 8) penSize -= 1;
  put(pen, signature, M + 28, top + 62, penSize, C.navy);
  hair(top + 76, M + 24, signWidth, C.gray, 0.8);
  hair(top + 76, dateX, dateWidth, C.gray, 0.8);
  const [day, time] = clean(signedAt).split(' at ');
  put('body', day, dateX + 2, top + 66, 10.5, C.navy);
  wrap('body', `Signed electronically by ${field.signature}, parent or guardian`, 8.5, signWidth).slice(0, 2).forEach((t, i) => put('body', t, M + 24, top + 91 + i * 12, 8.5, C.gray));
  put('body', time || 'Date', dateX, top + 91, 8.5, C.gray);
  y = top + 122 + 20;

  const facts = [
    ['Agreed', 'Yes, box checked'],
    ['Signed for', `${field.childName}, born ${longDate(field.childDob)}`],
    ['Date and time', signedAt],
    ['Agreement version', AGREEMENT_VERSION],
    ...(recordId ? [['Record ID', recordId]] : []),
  ];
  for (const [label, value] of facts) {
    const list = wrap('body', value, 10, WIDTH - LABEL);
    put('bold', label, M, y + 10, 9.5, C.navy);
    list.forEach((t, i) => put('body', t, M + LABEL, y + 10 + i * 15, 10, C.ink));
    y += list.length * 15 + 5; hair(y); y += 9;
  }

  y += 12;
  const certificate = wrap('body', E_SIGN_CERTIFICATE, 9.5, WIDTH - 48);
  const certHeight = 48 + certificate.length * 15 + 12;
  room(certHeight);
  card(M, y, WIDTH, certHeight, 9, { fill: C.navy });
  put('title', 'Electronic signature certificate', M + 24, y + 32, 15, C.white);
  certificate.forEach((t, i) => put('body', t, M + 24, y + 54 + i * 15, 9.5, C.white));
  y += certHeight + 14;
  if (replaced) text('Some characters could not be printed here and show as "?". Navara’s record has the original text.', { size: 8.5, color: C.gray });

  // ---------- The bar on page 1, and every footer ----------
  const pages = pdf.getPages();
  const signedOn = pages.length;
  page = front;
  const barTop = BOTTOM - 46;
  card(M, barTop, WIDTH, 40, 9, { fill: C.navy });
  const note = `Signature on page ${signedOn}`;
  right('body', note, W - M - 20, barTop + 24, 9, C.sage);
  const who = `Signed ${day}`;
  put('title', who, M + 20, barTop + 25.5, 14, C.white);

  pages.forEach((p, i) => {
    page = p;
    if (i) place(logo, M, 736, 66); else put('bold', 'Navara Behavioral Group', M, 755, 8, C.navy);
    put('body', 'navarabehavioralgroup.com     877-762-8272', 196, 755, 8, C.gray);
    right('body', `Page ${i + 1} of ${pages.length}`, W - M, 755, 8, C.gray);
  });

  await swapInFonts();
  return new Blob([await pdf.save()], { type: 'application/pdf' });
};
