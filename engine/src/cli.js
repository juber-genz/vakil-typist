#!/usr/bin/env node
/* Vakil Typist engine — command line for Claude's code environment.
   Turns VT markup (see references/drafting-guide.md, section 8) into court-format PDF and Word files
   with correct Marathi / Hindi shaping, and keeps the editable source inside every PDF.

   node vt.cjs render  <doc.vt> [--meta case.json] [--preset id] [--set key=value ...] [--title "..."]
                       [--version N] [--lang mr|hi|en] [--out DIR] [--formats pdf,docx] [--marks] [--no-fit]
                       [--font-set court|serif] [--dev-font a.ttf] [--dev-bold b.ttf] [--lat-font c.ttf] [--lat-bold d.ttf]
   node vt.cjs check   <doc.vt> [--lang mr|hi|en]
   node vt.cjs extract <file.pdf> [--to DIR]
   node vt.cjs presets
   node vt.cjs selftest
*/
'use strict';
require('./lib/regenerator-runtime.js');
global.PDFLib = require('./lib/pdf-lib.min.js');
global.fontkit = require('./lib/fontkit.umd.min.js');
require('./engine/markup.js');
require('./engine/prompts.js');
require('./engine/pdf.js');
require('./engine/docx.js');

const fs = require('fs');
const path = require('path');
const os = require('os');
const VTM = globalThis.VTM, VTP = globalThis.VTP, VTPdf = globalThis.VTPdf, VTDocx = globalThis.VTDocx, PL = globalThis.PDFLib;

const ENGINE_VERSION = '1.5.0';
const SOURCE_NAME = 'vakil-typist-source.json';
const FONT_DIR = process.env.VT_FONTS || path.join(__dirname, '..', 'assets', 'fonts');
const FONT_SETS = {
  court: { dev: ['NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari-Bold.ttf'], devName: 'Noto Sans Devanagari' },
  serif: { dev: ['NotoSerifDevanagari-Regular.ttf', 'NotoSerifDevanagari-Bold.ttf'], devName: 'Noto Serif Devanagari' }
};
const LAT = ['LiberationSerif-Regular.ttf', 'LiberationSerif-Bold.ttf']; // metric-compatible with Times New Roman

/* ---------------- arguments ---------------- */
function parseArgs(argv) {
  const o = { _: [], set: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--set') { o.set.push(argv[++i]); continue; }
    if (a === '--marks' || a === '--no-fit' || a === '--json') { o[a.slice(2)] = true; continue; }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq > 0) o[a.slice(2, eq)] = a.slice(eq + 1); else o[a.slice(2)] = argv[++i];
      continue;
    }
    o._.push(a);
  }
  return o;
}
function fail(msg) { process.stdout.write(JSON.stringify({ ok: false, error: msg }, null, 2) + '\n'); process.exit(1); }
function readText(p) { if (!p || !fs.existsSync(p)) fail('File not found: ' + p); return fs.readFileSync(p, 'utf8').replace(/^﻿/, ''); }

/* ---------------- layout ---------------- */
const LAYOUT_KEYS = { preset: 's', left: 'n', right: 'n', top: 'n', bottom: 'n', firstTop: 'n', lineExact: 'n', line: 'n', fontSize: 'n', firstLine: 'n', indent: 'n', paper: 's', pageNo: 's', mirror: 'b', pageNoFirst: 'b', numerals: 's' };
function conv(key, v) {
  const t = LAYOUT_KEYS[key];
  if (t === 'n') { const n = parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? null : n; }
  if (t === 'b') return v === true || /^(true|yes|1|on)$/i.test(String(v));
  return String(v);
}
function applySet(t, key, v, warnings) {
  if (!LAYOUT_KEYS[key]) { warnings.push('Unknown layout key "' + key + '" ignored. Keys: ' + Object.keys(LAYOUT_KEYS).join(', ')); return; }
  const val = conv(key, v);
  if (val === null) { warnings.push('Bad value for ' + key + ': ' + v); return; }
  if (key === 'paper') { if (!VTP.PAPER[val]) { warnings.push('Unknown paper ' + val + ' (A4, Legal, Letter)'); return; } VTP.applyPaper(t, val); return; }
  if (key === 'numerals' && !/^(dev|lat)$/.test(val)) { warnings.push('numerals must be dev or lat'); return; }
  if (key === 'line') t.lineExact = 0;
  t[key] = val;
}
function makeTemplate(preset, lang, sets, warnings) {
  if (!VTP.PRESETS[preset]) { warnings.push('Unknown preset "' + preset + '" — used court_sample. Run "presets" for the list.'); preset = 'court_sample'; }
  const t = VTP.makeTpl(preset, { numerals: 'dev' }, lang);
  t.numerals = lang === 'en' ? 'lat' : 'dev';
  Object.keys(sets || {}).forEach(k => { if (k !== 'preset') applySet(t, k, sets[k], warnings); });
  return t;
}

/* ---------------- fonts ---------------- */
function readFont(p) { if (!fs.existsSync(p)) fail('Font file not found: ' + p); return new Uint8Array(fs.readFileSync(p)); }
function familyOf(bytes, fallback) { try { return globalThis.fontkit.create(Buffer.from(bytes)).familyName || fallback; } catch (e) { return fallback; } }
function loadFonts(o) {
  const set = FONT_SETS[o['font-set'] || 'court'] || FONT_SETS.court;
  const f = {
    dev: o['dev-font'] ? readFont(o['dev-font']) : readFont(path.join(FONT_DIR, set.dev[0])),
    lat: o['lat-font'] ? readFont(o['lat-font']) : readFont(path.join(FONT_DIR, LAT[0]))
  };
  f.devB = o['dev-bold'] ? readFont(o['dev-bold']) : (o['dev-font'] ? f.dev : readFont(path.join(FONT_DIR, set.dev[1])));
  f.latB = o['lat-bold'] ? readFont(o['lat-bold']) : (o['lat-font'] ? f.lat : readFont(path.join(FONT_DIR, LAT[1])));
  const devName = o['dev-font'] ? familyOf(f.dev, 'Mangal') : set.devName;
  const latName = o['lat-font'] ? familyOf(f.lat, 'Times New Roman') : 'Times New Roman';
  const word = { dev: devName, lat: latName, embed: [{ name: devName, style: 'Regular', bytes: f.dev }] };
  if (f.devB !== f.dev) word.embed.push({ name: devName, style: 'Bold', bytes: f.devB });
  if (o['lat-font']) { word.embed.push({ name: latName, style: 'Regular', bytes: f.lat }); if (f.latB !== f.lat) word.embed.push({ name: latName, style: 'Bold', bytes: f.latB }); }
  return { pdf: f, word };
}

/* ---------------- checks ---------------- */
const DEVD = '०१२३४५६७८९';
function toNum(s) { return parseInt(String(s).replace(/[०-९]/g, d => DEVD.indexOf(d)), 10); }
function runsOf(bk) {
  if (bk.runs) return [bk.runs];
  if (bk.t === 'parties') return bk.items.map(it => it.runs);
  if (bk.t === 'table') return [].concat.apply([], bk.rows.map(r => r));
  return [];
}
function inspect(src, lang) {
  const warnings = [], placeholders = [], predicted = [];
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  let inPre = false, partiesAt = 0;
  lines.forEach((ln, i) => {
    const n = i + 1, t = ln.trim();
    if (t === '~~~') { inPre = !inPre; return; }
    if (inPre) return;
    if (/^\[\[parties\b/.test(t)) { if (partiesAt) warnings.push('line ' + n + ': [[parties]] opened again before [[/parties]] (line ' + partiesAt + ')'); partiesAt = n; return; }
    if (/^\[\[\/parties\]\]/.test(t)) { if (!partiesAt) warnings.push('line ' + n + ': [[/parties]] without [[parties ...]]'); partiesAt = 0; return; }
    for (const m of ln.matchAll(/\[\[\?:?\s*([^\]]*)\]\]/g)) {
      const q = m[1].trim();
      if (lang !== 'en' && /[A-Za-z]{3,}/.test(q)) warnings.push('line ' + n + ': placeholder "' + q + '" is in English. Use a 2–4 word label in the document language; put the question in the "To check" list.');
      else if (q.split(/\s+/).length > 6) warnings.push('line ' + n + ': placeholder "' + q + '" is long. Keep it to 2–4 words.');
    }
    for (const m of ln.matchAll(/\[\[([^\]]*)\]\]/g)) {
      if (!/^(\?|~|pagebreak|space|parties|\/parties|table)/.test(m[1])) warnings.push('line ' + n + ': unknown tag [[' + m[1] + ']]');
    }
    if (/^\s*[-*•]\s+\S/.test(ln)) warnings.push('line ' + n + ': Markdown bullet. Use "१)" / "अ)" numbering or a plain paragraph.');
    if (/^#{4,}/.test(t)) warnings.push('line ' + n + ': "####" is not VT markup (use #, ## or ###).');
    if ((ln.match(/\*\*/g) || []).length % 2) warnings.push('line ' + n + ': unbalanced ** (bold on/off).');
    if (/\[\?/.test(ln.replace(/\[\[\?[^\]]*\]\]/g, ''))) warnings.push('line ' + n + ': "[?" outside a [[?: ]] placeholder.');
    if (/```/.test(ln)) warnings.push('line ' + n + ': back-ticks inside the document.');
  });
  if (partiesAt) warnings.push('[[parties]] opened at line ' + partiesAt + ' is never closed with [[/parties]].');
  const blocks = VTM.parse(src);
  let prev = null;
  blocks.forEach(bk => {
    runsOf(bk).forEach(runs => (runs || []).forEach(r => {
      if (r.q) placeholders.push(r.s.replace(/^\[\?\s*|\]$/g, ''));
      if (r.pred) predicted.push({ word: r.s, alternatives: r.alts || [] });
    }));
    if (bk.t === 'p' && bk.num && !bk.level) {
      const m = /^\(?([0-9०-९]+)[).]$/.exec(bk.num.trim());
      if (m) {
        const v = toNum(m[1]);
        if (prev !== null && v !== prev + 1 && v !== 1) warnings.push('Paragraph numbering jumps from ' + prev + ' to ' + v + '.');
        prev = v;
      }
    }
  });
  return { warnings, placeholders, predicted, paragraphs: VTM.stats(blocks).paragraphs };
}

/* ---------------- render ---------------- */
function defaultOut() { return fs.existsSync('/mnt/user-data/outputs') ? '/mnt/user-data/outputs' : path.resolve('outputs'); }
async function render(o) {
  const src = readText(o._[1]);
  const meta = o.meta ? JSON.parse(readText(o.meta)) : {};
  const warnings = [];
  const lang = o.lang || meta.lang || VTP.detectLang(src);
  const sets = Object.assign({}, meta.set || {});
  (o.set || []).forEach(kv => { const m = /^([A-Za-z]+)\s*[=:]\s*(.+)$/.exec(kv || ''); if (m) sets[m[1]] = m[2]; else warnings.push('Bad --set "' + kv + '" (use key=value)'); });
  const preset = o.preset || sets.preset || meta.preset || 'court_sample';
  const tpl = makeTemplate(preset, lang, sets, warnings);
  const title = o.title || meta.title || 'Document';
  const version = parseInt(o.version || meta.version || 1, 10) || 1;
  const outDir = path.resolve(o.out || defaultOut());
  fs.mkdirSync(outDir, { recursive: true });
  const base = (o.name || VTP.safeName(title)) + '_v' + version;
  const formats = String(o.formats || meta.formats || 'pdf,docx').toLowerCase().split(/[,\s]+/);
  const fonts = loadFonts(o);
  const marks = !!(o.marks || meta.marks);
  const info = inspect(src, lang);
  warnings.push.apply(warnings, info.warnings);

  const source = {
    app: 'vakil-typist', format: 1, engine: ENGINE_VERSION, saved: new Date().toISOString(),
    title, version, type: meta.type || null, court: meta.court || null, lang, preset, set: sets,
    pending: meta.pending || [], memory: meta.memory || '', notes: meta.notes || '', changes: meta.changes || [], advocate: meta.advocate || '',
    markup: src
  };
  const res = { ok: true, title, version, lang, preset, paper: tpl.paper, files: {}, warnings, placeholders: info.placeholders, predicted: info.predicted };
  if (formats.indexOf('pdf') >= 0) {
    const r = await VTPdf.build(src, tpl, {
      title, author: meta.advocate || 'Vakil Typist', lang, marks, fit: !o['no-fit'],
      subject: [meta.type, meta.court].filter(Boolean).join(' — '), keywords: ['vakil-typist', 'v' + version],
      attach: { name: SOURCE_NAME, bytes: new TextEncoder().encode(JSON.stringify(source)), description: 'Editable source (VT markup) and case notes — read it with: node vt.cjs extract <pdf>' }
    }, fonts.pdf);
    const p = path.join(outDir, base + '.pdf');
    fs.writeFileSync(p, r.bytes);
    res.files.pdf = p; res.pages = r.pages;
    if (r.fit < 1) res.fit = 'Line spacing tightened to ' + Math.round(r.fit * 100) + '% so the last few lines did not need an extra page (font and size unchanged).';
  }
  if (formats.indexOf('docx') >= 0) {
    const dt = r2tpl(tpl, res.fit ? parseFloat(res.fit.match(/(\d+)%/)[1]) / 100 : 1);
    dt.devFont = fonts.word.dev; dt.latFont = fonts.word.lat;
    const u8 = VTDocx.build(src, dt, { title, author: meta.advocate || 'Vakil Typist', marks }, fonts.word);
    const p = path.join(outDir, base + '.docx');
    fs.writeFileSync(p, u8);
    res.files.docx = p;
  }
  // working copy for the next revision (not for the lawyer)
  const work = path.resolve(o.work || 'vt-work');
  fs.mkdirSync(work, { recursive: true });
  fs.writeFileSync(path.join(work, 'current.vt'), src);
  fs.writeFileSync(path.join(work, 'case.json'), JSON.stringify(Object.assign({}, source, { markup: undefined }), null, 2));
  res.workingCopy = path.join(work, 'current.vt');
  console.log(JSON.stringify(res, null, 2));
}
function r2tpl(tpl, s) { return s < 1 ? VTPdf.tighten(tpl, s) : JSON.parse(JSON.stringify(tpl)); }

/* ---------------- extract ---------------- */
function nameTreeFiles(node, out) {
  if (!node) return;
  const names = node.lookup(PL.PDFName.of('Names'));
  if (names) for (let i = 0; i + 1 < names.size(); i += 2) out.push(names.lookup(i + 1));
  const kids = node.lookup(PL.PDFName.of('Kids'));
  if (kids) for (let k = 0; k < kids.size(); k++) nameTreeFiles(kids.lookup(k), out);
}
async function readSource(pdfPath) {
  const doc = await PL.PDFDocument.load(fs.readFileSync(pdfPath), { updateMetadata: false, ignoreEncryption: true });
  const names = doc.catalog.lookup(PL.PDFName.of('Names'));
  if (!names) return null;
  const specs = [];
  nameTreeFiles(names.lookup(PL.PDFName.of('EmbeddedFiles')), specs);
  for (const fsDict of specs) {
    const nm = fsDict.lookup(PL.PDFName.of('UF')) || fsDict.lookup(PL.PDFName.of('F'));
    const fname = nm && nm.decodeText ? nm.decodeText() : '';
    if (fname !== SOURCE_NAME) continue;
    const stream = fsDict.lookup(PL.PDFName.of('EF')).lookup(PL.PDFName.of('F'));
    const bytes = PL.decodePDFRawStream(stream).decode();
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  return null;
}
async function extract(o) {
  const p = o._[1];
  if (!p || !fs.existsSync(p)) fail('File not found: ' + p);
  const s = await readSource(p);
  if (!s) fail('No Vakil Typist source inside this PDF (it was not made by this plugin, or it was re-saved by another program). Read its text instead and rebuild the markup.');
  const to = path.resolve(o.to || 'vt-work');
  fs.mkdirSync(to, { recursive: true });
  fs.writeFileSync(path.join(to, 'current.vt'), s.markup);
  const meta = Object.assign({}, s); delete meta.markup;
  fs.writeFileSync(path.join(to, 'case.json'), JSON.stringify(meta, null, 2));
  console.log(JSON.stringify({ ok: true, source: path.join(to, 'current.vt'), meta: path.join(to, 'case.json'), title: s.title, version: s.version, type: s.type, court: s.court, lang: s.lang, preset: s.preset, set: s.set, pending: s.pending, memory: s.memory, saved: s.saved }, null, 2));
}

/* ---------------- presets / selftest ---------------- */
function presets() {
  const out = Object.keys(VTP.PRESETS).map(id => {
    const t = VTP.makeTpl(id, { numerals: 'dev' }, 'mr');
    return { id, name: VTP.PRESETS[id].name, summary: VTP.tplSummary(t).replace(/; Devanagari font.*?;/, ';') };
  });
  const types = VTP.DOC_TYPES.filter(d => d[0] !== 'auto').map(d => ({ type: d[0], name: d[1], marathi: d[2], defaultPreset: d[3] || 'court_sample' }));
  console.log(JSON.stringify({ presets: out, documentTypes: types, layoutKeys: Object.keys(LAYOUT_KEYS) }, null, 2));
}
const SAMPLE = [
  '>> दि.कि.अ.नं.          /२०२६',
  '# मा. सिव्हिल जज्ज ज्युनिअर डिव्हिजन, कागल यांचे कोर्टात',
  '[[parties अर्जदार]]', '**सुनील पाटील**', '[[/parties]]', '## विरुद्ध',
  '[[parties वि.प. / हरकतदार]]', '**सविता जाधव**', '[[/parties]]',
  'यातील हरकतदार यांची विनंती अशी की,',
  'सदर कामाची नेमलेली तारीख आजरोजी म्हणणे कामी आहे. सदर कामी नि.११७ व नि.११३ चे कागद अद्यापी न मिळालेने म्हणणे देणे अडचणीचे झाले आहे. सबब सदर कामी आवश्यक ते कागदपत्र व माहिती घेऊन म्हणणे देणेस एक मुदत मिळावी, ही विनंती.',
  '<< ठिकाण : कागल', '<< दिनांक : २९/०९/२०२६', '[[space 2]]', '>> **हरकतदारतर्फे वकील**', '>> [[?: वकिलाचे नाव]]'
].join('\n');
async function selftest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vt-'));
  const src = path.join(dir, 'sample.vt'); fs.writeFileSync(src, SAMPLE);
  const log = console.log; let out = '';
  console.log = s => { out += s; };
  await render(parseArgs(['render', src, '--preset', 'court_app', '--title', 'selftest', '--out', dir, '--work', dir]));
  console.log = log;
  const r = JSON.parse(out);
  if (!r.ok) { console.log(out); process.exit(1); }
  const back = await readSource(r.files.pdf);
  const ok = r.ok && r.pages === 1 && back && back.markup === SAMPLE && fs.statSync(r.files.docx).size > 1000;
  console.log(JSON.stringify({ ok, engine: ENGINE_VERSION, node: process.version, pages: r.pages, pdfBytes: fs.statSync(r.files.pdf).size, sourceRoundTrip: !!(back && back.markup === SAMPLE), fonts: FONT_DIR }, null, 2));
  if (!ok) process.exit(1);
}

/* ---------------- main ---------------- */
(async function main() {
  const o = parseArgs(process.argv.slice(2));
  const cmd = o._[0];
  try {
    if (cmd === 'render') await render(o);
    else if (cmd === 'check') { const src = readText(o._[1]); console.log(JSON.stringify(Object.assign({ ok: true }, inspect(src, o.lang || VTP.detectLang(src))), null, 2)); }
    else if (cmd === 'extract') await extract(o);
    else if (cmd === 'presets') presets();
    else if (cmd === 'selftest') await selftest();
    else { console.log('Vakil Typist engine ' + ENGINE_VERSION + '\nCommands: render, check, extract, presets, selftest (see the top of this file).'); process.exit(cmd ? 1 : 0); }
  } catch (e) { fail((e && e.stack) || String(e)); }
})();
