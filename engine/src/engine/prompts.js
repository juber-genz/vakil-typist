/* Vakil Typist — presets, document types, prompt builder and Claude-reply parser */
(function (G) {
  'use strict';

  var PAPER = { A4: [21.0, 29.7], Legal: [21.59, 35.56], Letter: [21.59, 27.94] };

  var PRESETS = {
    court_sample: { name: 'Court – A4 (office sample style)', mr: 'कोर्ट – A4 (ऑफिस नमुना)', paper: 'A4', top: 2.3, bottom: 2.0, left: 4.8, right: 2.8, firstTop: 6.5, line: 2.0, lineExact: 32, fontSize: 14, firstLine: 1.5, indent: 1.27, pageNo: 'dots', pageNoFirst: false, mirror: false },
    court_bhc: { name: 'Court – A4 (Bombay HC 2021 rule)', mr: 'कोर्ट – A4 (मुंबई उच्च न्यायालय नियम)', paper: 'A4', top: 2.5, bottom: 2.5, left: 5.0, right: 3.0, firstTop: 5.0, line: 1.5, fontSize: 14, firstLine: 1.27, indent: 1.27, pageNo: 'dots', pageNoFirst: false, mirror: true },
    court_legal: { name: 'Court – Legal / foolscap', mr: 'कोर्ट – लीगल / फुलस्केप', paper: 'Legal', top: 2.5, bottom: 2.5, left: 5.0, right: 2.5, firstTop: 7.0, line: 2.0, fontSize: 14, firstLine: 1.5, indent: 1.27, pageNo: 'dots', pageNoFirst: false, mirror: false },
    efiling: { name: 'e-Filing – A4 (PDF/A)', mr: 'ई-फायलिंग – A4', paper: 'A4', top: 3.81, bottom: 3.81, left: 4.45, right: 2.54, firstTop: 0, line: 1.5, fontSize: 14, firstLine: 1.27, indent: 1.27, pageNo: 'dash', pageNoFirst: true, mirror: false },
    stamp_legal: { name: 'Stamp paper – Legal', mr: 'स्टॅम्प पेपर – लीगल', paper: 'Legal', top: 2.0, bottom: 2.5, left: 4.0, right: 2.5, firstTop: 13.0, line: 1.5, fontSize: 14, firstLine: 1.27, indent: 1.27, pageNo: 'dash', pageNoFirst: false, mirror: false },
    franking_a4: { name: 'Franking / e-SBTR – A4', mr: 'फ्रँकिंग / ई-SBTR – A4', paper: 'A4', top: 2.0, bottom: 2.5, left: 4.0, right: 2.5, firstTop: 8.0, line: 1.5, fontSize: 14, firstLine: 1.27, indent: 1.27, pageNo: 'dash', pageNoFirst: false, mirror: false },
    court_app: { name: 'Court – A4 application / say (no stamp space)', mr: 'कोर्ट – A4 अर्ज / म्हणणे (स्टॅम्प जागा नाही)', paper: 'A4', top: 2.5, bottom: 2.0, left: 4.8, right: 2.8, firstTop: 0, line: 2.0, lineExact: 32, fontSize: 14, firstLine: 1.5, indent: 1.27, pageNo: 'dots', pageNoFirst: false, mirror: false },
    plain_a4: { name: 'Plain A4 – affidavit / application (no stamp space)', mr: 'साधा A4 – प्रतिज्ञापत्र / अर्ज (स्टॅम्प जागा नाही)', paper: 'A4', top: 2.5, bottom: 2.5, left: 3.5, right: 2.5, firstTop: 0, line: 1.5, fontSize: 14, firstLine: 1.27, indent: 1.27, pageNo: 'dash', pageNoFirst: false, mirror: false },
    notice_a4: { name: 'Notice / letter – A4', mr: 'नोटीस / पत्र – A4', paper: 'A4', top: 2.0, bottom: 2.0, left: 3.0, right: 2.5, firstTop: 0, line: 1.15, fontSize: 13, firstLine: 1.27, indent: 1.0, pageNo: 'dash', pageNoFirst: false, mirror: false }
  };

  var DOC_TYPES = [
    ['auto', 'Detect automatically', 'आपोआप ओळखा', null],
    ['plaint', 'Civil suit / Plaint', 'दावा / वादपत्र', null],
    ['ws', 'Written statement', 'लेखी जबाब / कैफियत', null],
    ['app', 'Application (Exh.)', 'अर्ज (निशाणी)', 'court_app'],
    ['tij', 'Temporary injunction application', 'तात्पुरता मनाई हुकूम अर्ज', null],
    ['say', 'Say / Reply to application', 'म्हणणे / से', 'court_app'],
    ['aff', 'Affidavit', 'प्रतिज्ञापत्र', 'plain_a4'],
    ['evid', 'Evidence affidavit (chief)', 'सरतपासाचे प्रतिज्ञापत्र', null],
    ['notice', 'Legal notice', 'नोटीस', 'notice_a4'],
    ['replyn', 'Reply to notice', 'नोटीस उत्तर', 'notice_a4'],
    ['agree', 'Agreement (stamp paper)', 'करारनामा', 'stamp_legal'],
    ['ll', 'Leave & licence / Rent agreement', 'लीव्ह ॲन्ड लायसन्स / भाडेकरार', 'stamp_legal'],
    ['sale', 'Sale deed / Agreement to sell', 'खरेदीखत / साठेखत', 'stamp_legal'],
    ['poa', 'Power of attorney', 'कुलमुखत्यारपत्र', 'stamp_legal'],
    ['will', 'Will', 'मृत्युपत्र', 'notice_a4'],
    ['crim', 'Criminal complaint / application', 'फौजदारी फिर्याद / अर्ज', null],
    ['bail', 'Bail / Anticipatory bail', 'जामीन / अटकपूर्व जामीन अर्ज', null],
    ['appeal', 'Appeal / Revision', 'अपील / पुनरीक्षण', null],
    ['list', 'List of documents / court form', 'दाखल कागदपत्र यादी / फॉर्म', 'court_app'],
    ['letter', 'Letter / application to an authority', 'पत्र / कार्यालयास अर्ज', 'notice_a4'],
    ['other', 'Other', 'इतर', null]
  ];
  function docType(id) { for (var i = 0; i < DOC_TYPES.length; i++) if (DOC_TYPES[i][0] === id) return DOC_TYPES[i]; return DOC_TYPES[DOC_TYPES.length - 1]; }

  var LANGS = { mr: 'Marathi', en: 'English', hi: 'Hindi', mix: 'As dictated (mixed)' };
  var DEV_FONTS = ['Mangal', 'Nirmala UI', 'Kokila', 'Aparajita', 'Noto Sans Devanagari', 'Noto Serif Devanagari', 'Arial Unicode MS'];

  function makeTpl(presetId, settings, lang) {
    var p = PRESETS[presetId] || PRESETS.court_sample, sz = PAPER[p.paper] || PAPER.A4;
    var t = JSON.parse(JSON.stringify(p));
    t.preset = presetId; t.w = sz[0]; t.h = sz[1];
    t.devFont = (settings && settings.devFont) || 'Mangal';
    t.latFont = (settings && settings.latFont) || 'Times New Roman';
    t.numerals = lang === 'en' ? 'lat' : ((settings && settings.numerals) || 'dev');
    t.devLang = lang === 'hi' ? 'hi-IN' : 'mr-IN';
    return t;
  }
  function applyPaper(t, paper) { var sz = PAPER[paper] || PAPER.A4; t.paper = paper; t.w = sz[0]; t.h = sz[1]; return t; }

  function tplSummary(t) {
    var pn = t.pageNo === 'dots' ? 'page no. "...२..." top centre from page 2' : t.pageNo === 'dash' ? 'page no. "- 2 -" bottom centre' : 'no page numbers';
    return t.paper + ' ' + t.w + 'x' + t.h + ' cm; margins top ' + t.top + ', bottom ' + t.bottom + ', ' + (t.mirror ? 'inner ' + t.left + ', outer ' + t.right + ' (double-sided)' : 'left ' + t.left + ', right ' + t.right) +
      ' cm; page-1 top space ' + t.firstTop + ' cm; line spacing ' + (t.lineExact > 0 ? 'exactly ' + t.lineExact + ' pt' : t.line) + '; ' + t.fontSize + ' pt; Devanagari font ' + t.devFont + ', Latin font ' + t.latFont + '; first-line indent ' + t.firstLine + ' cm; ' + pn + '.';
  }

  function fmtTs(ts) {
    var d = new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '-' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  var LANG_NAMES = { mr: 'Marathi', en: 'English', hi: 'Hindi' };

  function kindOf(inp) {
    if (inp.kind !== 'file' && inp.kind !== 'photo') return inp.kind;
    var m = inp.mime || (inp.kind === 'photo' ? 'image/jpeg' : ''), n = (inp.name || inp.path || '').toLowerCase();
    if (/^image\//.test(m)) return 'image';
    if (m === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf';
    if (/wordprocessingml|msword/.test(m) || /\.docx$/.test(n)) return 'docx';
    if (/^text\//.test(m) || /\.(txt|md|csv)$/.test(n)) return 'text';
    return 'other';
  }
  function attName(inp) {
    var k = kindOf(inp), base = (inp.name || '').replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9ऀ-ॿ_-]+/g, '_').slice(0, 30);
    var ext = k === 'image' ? '.jpg' : k === 'pdf' ? '.pdf' : k === 'docx' ? '.docx' : k === 'text' ? '.txt' : ((inp.name || '').match(/\.[^.]+$/) || [''])[0];
    return inp.label + (base ? '_' + base : '') + ext;
  }

  function inputLine(inp) {
    var tag = inp.label + ' • ';
    if (inp.kind === 'dict') return '[' + tag + 'dictation • ' + fmtTs(inp.ts) + ']\n' + inp.text;
    if (inp.kind === 'text') return '[' + tag + 'typed note • ' + fmtTs(inp.ts) + ']\n' + inp.text;
    if (inp.kind === 'clean') return '[' + tag + 'cleaned notes (already checked) • ' + fmtTs(inp.ts) + ']\n' + inp.text;
    var k = kindOf(inp);
    return '[' + tag + 'attachment "' + (inp.name || attName(inp)) + '" (' + k + '), sent as ' + attName(inp) + ' — work out yourself what it is]' + (inp.text ? '\nLawyer\'s note: ' + inp.text : '');
  }

  function caseFile(c, ver) {
    var L = [];
    L.push('CASE FILE — ' + c.title + '   (from Vakil Typist app, ' + fmtTs(Date.now()) + ')');
    L.push('Document type: ' + docType(c.docType)[1] + ' (' + docType(c.docType)[2] + ')');
    if (c.court) L.push('Court / authority: ' + c.court);
    L.push('Document language: ' + (LANG_NAMES[c.lang] || 'not decided yet (auto)'));
    L.push('');
    L.push('== CASE MEMORY (carry forward and update) ==');
    L.push(c.memory ? c.memory : '(none yet)');
    L.push('');
    L.push('== OPEN PENDING ITEMS ==');
    var open = c.pending.filter(function (p) { return !p.done; });
    if (!open.length) L.push('(none)');
    open.forEach(function (p, i) { L.push('- [' + (i + 1) + '] ' + p.text + (p.answer ? '   => LAWYER\'S ANSWER: ' + p.answer : '')); });
    var done = c.pending.filter(function (p) { return p.done; });
    if (done.length) { L.push(''); L.push('== ITEMS MARKED DONE BY THE LAWYER (apply answers if given) =='); done.forEach(function (p) { L.push('- ' + p.text + (p.answer ? '   => ' + p.answer : '')); }); }
    if (ver) {
      L.push('');
      L.push('== CURRENT DRAFT v' + ver.n + ' (VT markup — edit THIS text) ==');
      L.push(ver.doc);
      L.push('== END OF CURRENT DRAFT ==');
    }
    if (c.versions.length) {
      L.push('');
      L.push('== VERSION HISTORY ==');
      c.versions.forEach(function (v) { L.push('v' + v.n + ' ' + fmtTs(v.ts) + ' ' + (v.source || '') + (v.changes && v.changes.length ? ': ' + v.changes.slice(0, 6).join('; ') : '')); });
    }
    return L.join('\n');
  }

  var ACTION_TEXT = {
    draft: 'DRAFT — prepare the complete document from ALL the inputs below (clean the dictation, read every attachment, then draft).',
    revise: 'REVISE — update the CURRENT DRAFT in CASE_FILE.txt using the NEW inputs below (dictated/typed changes, attachments such as marked-up printouts or new documents) and the lawyer\'s answers to pending items. Keep every untouched sentence exactly as it is. Return the whole updated document.',
    clean: 'CLEAN — only clean the dictation / transcribe the handwriting below into tidy, correctly spelled notes. Do NOT draft the document. Return the notes under @@VT-NOTES and doubts under @@VT-PENDING.',
    review: 'REVIEW — check the CURRENT DRAFT in CASE_FILE.txt as a senior advocate would (mandatory parts, sections & current law, limitation, jurisdiction, valuation & court fee, consistency of names/ages/dates/amounts/para references, language). Do NOT rewrite it; return findings as @@VT-PENDING items (most important first).',
    translate: 'TRANSLATE — give the CURRENT DRAFT in CASE_FILE.txt in {LANG}, same structure, numbering and VT markup. Names of persons/places stay the same (transliterate).'
  };

  /* Build the job. mode 'api' (background) or 'app' (Claude app hand-off).
     Returns {text, files:[{name, content}], attachments:[input], inputIds, caseFileText} */
  function build(c, action, S, opt) {
    opt = opt || {};
    var set = S.settings, prof = set.profile || {}, api = opt.mode === 'api';
    var ver = c.versions.length ? c.versions[c.versions.length - 1] : null;
    var inputs;
    if (action === 'draft') inputs = c.inputs.filter(function (i) { return i.status !== 'cleaned'; });
    else if (action === 'clean') inputs = c.inputs.filter(function (i) { return i.status === 'new' && (i.kind === 'dict' || i.kind === 'text' || i.kind === 'file' || i.kind === 'photo'); });
    else if (action === 'revise') inputs = c.inputs.filter(function (i) { return i.status === 'new'; });
    else inputs = [];
    var atts = inputs.filter(function (i) { return i.kind === 'file' || i.kind === 'photo'; });
    atts.forEach(function (a) { a.fileName = attName(a); });

    var tlang = action === 'translate' ? (opt.targetLang || 'en') : c.lang;
    var langLine = (tlang && LANG_NAMES[tlang])
      ? 'Document language: ' + LANG_NAMES[tlang] + (tlang === 'en' ? ' • international numerals (123)' : (set.numerals === 'lat' ? ' • international numerals (123)' : ' • Devanagari numerals (१२३)'))
      : 'Document language: AUTO — use the language the lawyer used in the dictation / handwriting / attachments (usually Marathi for Maharashtra district courts; English if the lawyer dictates in English). Use Devanagari numerals (१२३) for Marathi/Hindi documents' + (set.numerals === 'lat' ? ' only if the inputs use them, otherwise 123' : '') + ' and 123 for English. Report the language in @@VT-LANG.';
    var web = opt.mode === 'web';
    var claudeDocx = !api && (opt.claudeDocx != null ? opt.claudeDocx : set.fileMode === 'claude') && action !== 'clean' && action !== 'review';
    var inline = !api && !web && set.attach === 'inline';

    var L = [];
    L.push('VAKIL TYPIST JOB ' + opt.jobId + ' — ' + action.toUpperCase());
    L.push('');
    L.push('You are my legal typist-drafter. ' + (api ? 'Follow the GUIDE in the system prompt strictly.' : inline ? 'Follow the GUIDE pasted at the end of this message.' : 'Follow the attached VT_GUIDE.txt strictly (read it fully first).') +
      ' Reply exactly in the output format of guide section 9, starting with @@VT-JOB ' + opt.jobId + (c.titleAuto !== false ? ' and giving @@VT-TITLE (short case title in the document language: parties + nature, e.g. "इंगवले वि. ताडे – वाटप दावा")' : '') + '.' +
      (api ? ' Do any web searches FIRST, before writing the first @@VT- line.' : ''));
    L.push('');
    L.push('CASE: ' + c.title);
    if (c.docType === 'auto') L.push('Document type: AUTO — work out from the inputs what document the lawyer wants and report it in @@VT-TYPE using exactly one of these ids: ' + DOC_TYPES.slice(1).map(function (d) { return d[0] + ' (' + d[1] + ')'; }).join(', ') + '.');
    else L.push('Document type: ' + docType(c.docType)[1] + ' (' + docType(c.docType)[2] + ')');
    if (c.courtType === 'auto' && !c.court) L.push('Court / authority: AUTO — take it from the inputs (court, place) and report the court line in @@VT-COURT (in the document language). If it is not a court filing, write @@VT-COURT none.');
    else if (c.court) L.push('Court / authority: ' + c.court + (c.courtEn && c.courtEn !== c.court ? ' (' + c.courtEn + ')' : ''));
    else L.push('Court / authority: none (not a court filing)');
    L.push(langLine);
    L.push('Paper/template (applied by the app): ' + tplSummary(c.tpl));
    if (prof.name) L.push('Advocate: ' + [prof.name, prof.enrol ? 'Enrol. ' + prof.enrol : '', prof.address, prof.phone, prof.email].filter(Boolean).join(', '));
    L.push('');
    L.push('TASK: ' + ACTION_TEXT[action].replace('{LANG}', LANG_NAMES[tlang] || 'English'));
    if (action === 'revise' && !ver) L.push('(No draft exists yet — treat this as DRAFT.)');
    if (!claudeDocx && (action === 'draft' || action === 'revise' || action === 'translate')) L.push('Do NOT create any file — the app makes the PDF and Word file from your VT markup.');
    if (claudeDocx) L.push('ALSO create the .docx file yourself (guide section 7.5) with exactly the paper/template above, named "' + safeName(c.title) + '_v' + ((ver ? ver.n : 0) + 1) + '.docx" — and still return the VT block.');
    if (opt.extra) { L.push(''); L.push('EXTRA INSTRUCTIONS FROM THE LAWYER: ' + opt.extra); }
    if (set.officeRules && set.officeRules.trim()) { L.push(''); L.push('OFFICE RULES (override the guide):'); L.push(set.officeRules.trim()); }
    if (opt.learned && opt.learned.length) {
      L.push(''); L.push('LEARNED PREFERENCES OF THIS LAWYER (from earlier corrections — apply them unless the new inputs say otherwise):');
      opt.learned.forEach(function (x) { L.push('- ' + x); });
    }
    if (inputs.length) {
      L.push('');
      L.push((action === 'draft' ? 'ALL INPUTS' : 'NEW INPUTS') + ' (in order; dictation is raw speech-recognition output, language auto-detected, may mix Marathi/English):');
      inputs.forEach(function (i) { L.push(''); L.push(inputLine(i)); });
    } else if (action === 'draft' || action === 'clean') {
      L.push(''); L.push('(No inputs were given — say so in PENDING.)');
    }
    var answered = c.pending.filter(function (p) { return p.answer && p.answer.trim(); });
    if (answered.length && (action === 'revise' || action === 'draft')) {
      L.push(''); L.push('ANSWERS TO PENDING ITEMS (apply them):');
      answered.forEach(function (p) { L.push('- ' + p.text + ' => ' + p.answer); });
    }
    var needCase = !!(ver || c.memory || c.pending.length);
    L.push('');
    if (needCase) L.push(inline ? 'CASE FILE (memory, pending items, current draft) is pasted at the end.' : 'CASE_FILE.txt has the case memory, pending items and the current draft.');
    if (atts.length) L.push('Attachments: ' + atts.map(function (p) { return p.fileName; }).join(', ') + ' (in this order). Decide for each one whether it is a handwritten draft, a marked-up printout of the current draft, or a supporting document, and use it accordingly.');
    if (atts.some(function (a) { return a.strips && a.strips.length; })) L.push('Page photos also come as magnified strips (…_zoom1, _zoom2 …, top to bottom, slightly overlapping): read handwriting from the strips and use the full page for layout. Follow guide section 2.3 for unclear handwriting.');
    L.push('Use web search for anything that needs current law or rules.');

    var files = [];
    var cf = needCase ? caseFile(c, ver) : null;
    if (inline) {
      if (cf) { L.push(''); L.push('===== CASE FILE ====='); L.push(cf); }
      L.push(''); L.push('===== GUIDE ====='); L.push(opt.guide || '');
    } else if (!api) {
      files.push({ name: 'VT_GUIDE.txt', content: opt.guide || '' });
      if (cf) files.push({ name: 'CASE_FILE.txt', content: cf });
    }
    var full = L.join('\n'), short = null;
    if (web) {
      files.push({ name: 'JOB_' + opt.jobId + '.txt', content: full });
      short = 'Vakil Typist job ' + opt.jobId + ' (' + action.toUpperCase() + '). Read the attached files: follow VT_GUIDE.txt exactly and do the job described in JOB_' + opt.jobId + '.txt' + (cf ? ' (case memory and current draft are in CASE_FILE.txt)' : '') + (atts.length ? '; the other attachments are the lawyer\'s inputs' : '') + '. Reply in the guide\'s output format (one code block, @@VT- markers).';
    }
    return { text: full, short: short, files: files, attachments: atts, photos: atts, inputIds: inputs.map(function (i) { return i.id; }), caseFileText: cf };
  }

  var WEB_SEARCH = { type: 'web_search_20260318', name: 'web_search', max_uses: 6, allowed_callers: ['direct'], user_location: { type: 'approximate', country: 'IN', region: 'Maharashtra', timezone: 'Asia/Kolkata' } };

  /* Messages API request; attachment bytes are filled in natively from '@@FILE:/@@DOCXTEXT:/@@TEXT:' markers */
  function apiRequest(job, guideText, model, maxTokens, opts) {
    opts = opts || {};
    var content = [];
    job.attachments.forEach(function (a) {
      var k = kindOf(a);
      content.push({ type: 'text', text: 'Attachment ' + a.fileName + (a.name ? ' (original file: ' + a.name + ')' : '') + ':' });
      if (k === 'image') {
        content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: '@@FILE:' + a.path } });
        (a.strips || []).forEach(function (sp, si) {
          content.push({ type: 'text', text: a.label + ' zoom ' + (si + 1) + '/' + a.strips.length + ' (same page, magnified strip, top to bottom):' });
          content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: '@@FILE:' + sp } });
        });
      }
      else if (k === 'pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: '@@FILE:' + a.path }, title: a.fileName });
      else if (k === 'docx') content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: '@@DOCXTEXT:' + a.path }, title: a.fileName });
      else if (k === 'text') content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: '@@TEXT:' + a.path }, title: a.fileName });
      else content.push({ type: 'text', text: '(This file type cannot be read here. Add a PENDING item asking the lawyer for a PDF or photo of it.)' });
    });
    if (job.caseFileText) content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: job.caseFileText }, title: 'CASE_FILE.txt' });
    content.push({ type: 'text', text: job.text });
    var req = {
      model: model, max_tokens: maxTokens || 64000, stream: true,
      system: [{ type: 'text', text: guideText, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: content }]
    };
    if (opts.tools !== false) req.tools = [opts.toolVariant === 'old' ? { type: 'web_search_20250305', name: 'web_search', max_uses: 6 } : WEB_SEARCH];
    return req;
  }

  var PRICES = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-fable-5-2': [8, 40], 'claude-haiku-5-5': [0.1, 0.5] };
  function costUSD(model, u) {
    var p = PRICES[model] || [4, 20]; u = u || {};
    var inTok = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 1.25 + (u.cache_read_input_tokens || 0) * 0.1;
    var st = (u.server_tool_use && u.server_tool_use.web_search_requests) || u.web_search_requests || 0;
    return inTok / 1e6 * p[0] + (u.output_tokens || 0) / 1e6 * p[1] + st * 0.01;
  }

  /* detect the language of a finished document */
  function detectLang(text) {
    var t = String(text || ''), dev = (t.match(/[ऀ-ॿ]/g) || []).length, lat = (t.match(/[A-Za-z]/g) || []).length;
    if (lat > dev * 1.5) return 'en';
    var mr = (t.match(/ळ|आहे|यांचे|यांनी|करिता|असून|झाली|वादी|प्रतिवादी|मिळकत|दिवाणी|न्यायालयात/g) || []).length;
    var hi = (t.match(/ है|हैं|का |की |के |द्वारा|न्यायालय में|वादी के/g) || []).length;
    return hi > mr ? 'hi' : 'mr';
  }

  function safeName(s) { return String(s || 'document').replace(/[\\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, '_').slice(0, 60) || 'document'; }

  /* ---------- reply parser ---------- */
  function parseReply(text) {
    var t = String(text || '').replace(/\r\n?/g, '\n');
    var res = { type: null, court: null, title: null, lang: null, layout: null, learn: null, job: null, part: 0, doc: null, notes: null, pending: null, memory: null, changes: null, end: false, cont: false, found: false, intro: '' };
    var mPart = /^[ \t>*_`]*@@VT-PART\s+(\d+)/m.exec(t);
    if (mPart) res.part = parseInt(mPart[1], 10);
    var mJob = /@@VT-JOB\s+([A-Za-z0-9\-_]+)/.exec(t);
    if (mJob) res.job = mJob[1];
    var first = t.search(/^[ \t>*_`]*@@VT-/m);
    if (first < 0) return res;
    res.found = true;
    res.intro = t.slice(0, first).replace(/```[a-z]*\s*$/i, '').trim();
    var body = t.slice(first);
    var lines = body.split('\n'), cur = null, buf = {};
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      var m = /^[ \t>*_`]*@@VT-([A-Z]+)\b(.*)$/.exec(ln);
      if (m) {
        var tag = m[1];
        if (tag === 'END') { res.end = true; cur = null; break; }
        if (tag === 'CONTINUE') { res.cont = true; cur = null; break; }
        if (tag === 'JOB') { cur = null; continue; }
        if (tag === 'TYPE') { var ty = m[2].replace(/^[\s:：-]+/, '').trim().toLowerCase().split(/[\s(]/)[0]; if (ty) { res.type = ty; cur = null; } else cur = 'TYPE'; continue; }
        if (tag === 'COURT') { var co = m[2].replace(/^[\s:：-]+/, '').trim(); if (co) { res.court = co; cur = null; } else cur = 'COURT'; continue; }
        if (tag === 'LANG') { var lg = m[2].replace(/^[\s:：-]+/, '').trim().toLowerCase(); if (lg) { res.lang = /^en|english/.test(lg) ? 'en' : /^hi|hindi/.test(lg) ? 'hi' : 'mr'; cur = null; } else cur = 'LANG'; continue; }
        if (tag === 'TITLE') { var tt = m[2].replace(/^[\s:：-]+/, '').trim(); if (tt) { res.title = tt; cur = null; } else cur = 'TITLE'; continue; }
        if (tag === 'PART') { cur = 'DOC'; buf.DOC = buf.DOC || []; continue; }
        cur = tag; buf[cur] = buf[cur] || []; continue;
      }
      if (/^\s*```\s*$/.test(ln)) { continue; }
      if (cur) buf[cur].push(ln);
    }
    function joined(k) { return buf[k] ? buf[k].join('\n').replace(/^\n+|\s+$/g, '') : null; }
    function list(k) {
      if (!buf[k]) return null;
      return buf[k].map(function (l) { return l.replace(/^\s*(?:[-*•]|\d+[.)])\s*(?:\[[ x]\]\s*)?/, '').trim(); }).filter(function (l) { return l && !/^\(?(none|nil|n\/a|no (open |pending )?items?|nothing( left| pending)?|none (left|pending)|काही नाही|नाही)\)?\.?$/i.test(l); });
    }
    res.doc = joined('DOC'); res.notes = joined('NOTES'); res.memory = joined('MEMORY');
    res.pending = list('PENDING'); res.changes = list('CHANGES');
    if (!res.title && buf.TITLE) { var t1 = buf.TITLE.filter(function (l) { return l.trim(); })[0]; if (t1) res.title = t1.trim(); }
    if (!res.type && buf.TYPE) { var t2 = buf.TYPE.join(' ').trim().toLowerCase().split(/[\s(]/)[0]; if (t2) res.type = t2; }
    if (!res.court && buf.COURT) { var c2 = buf.COURT.filter(function (l) { return l.trim(); })[0]; if (c2) res.court = c2.trim(); }
    if (res.type && !DOC_TYPES.some(function (d) { return d[0] === res.type; })) res.type = 'other';
    if (res.court && /^none\b|^n\/a|^नाही/i.test(res.court)) res.court = 'none';
    if (!res.lang && buf.LANG) { var l1 = (buf.LANG.join(' ').trim().toLowerCase()); if (l1) res.lang = /^en|english/.test(l1) ? 'en' : /^hi|hindi/.test(l1) ? 'hi' : 'mr'; }
    if (buf.LAYOUT) {
      res.layout = {};
      buf.LAYOUT.forEach(function (l) { var mm = /^\s*[-*•]?\s*([A-Za-z]+)\s*[=:]\s*([^\s#;]+)/.exec(l); if (mm) res.layout[mm[1]] = mm[2]; });
    }
    if (buf.LEARN) {
      res.learn = [];
      buf.LEARN.forEach(function (l) {
        var parts = l.replace(/^\s*[-*•]\s*/, '').split('|').map(function (x) { return x.trim(); });
        if (parts.length >= 3 && parts[2]) res.learn.push({ scope: parts[0], type: /layout/i.test(parts[1]) ? 'layout' : 'rule', value: parts.slice(2).join(' | ') });
        else if (parts.length === 1 && parts[0] && !/^\(?none\)?\.?$/i.test(parts[0])) res.learn.push({ scope: 'doc', type: 'rule', value: parts[0] });
      });
    }
    if (res.title) res.title = res.title.replace(/^[*_"'`]+|[*_"'`]+$/g, '').trim();
    return res;
  }

  function hash(s) { var h = 2166136261 >>> 0; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36) + ':' + s.length; }

  G.VTP = { PRESETS: PRESETS, PAPER: PAPER, DOC_TYPES: DOC_TYPES, docType: docType, LANGS: LANGS, LANG_NAMES: LANG_NAMES, DEV_FONTS: DEV_FONTS, makeTpl: makeTpl, applyPaper: applyPaper, tplSummary: tplSummary, build: build, apiRequest: apiRequest, parseReply: parseReply, caseFile: caseFile, safeName: safeName, hash: hash, fmtTs: fmtTs, kindOf: kindOf, attName: attName, costUSD: costUSD, PRICES: PRICES, detectLang: detectLang };
})(typeof window !== 'undefined' ? window : globalThis);
