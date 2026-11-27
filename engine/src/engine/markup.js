/* Vakil Typist — VT markup parser + HTML renderer (shared by preview, print and DOCX) */
(function (G) {
  'use strict';
  var DEV = '०१२३४५६७८९';
  function toDev(s) { return String(s).replace(/[0-9]/g, function (d) { return DEV[+d]; }); }
  function toLat(s) { return String(s).replace(/[०-९]/g, function (d) { return String(DEV.indexOf(d)); }); }

  // Paragraph labels: १) २) अ) ब) (i) a) 1. १. १ ब १)
  var LBL = '(?:\\(?(?:[0-9०-९]{1,3}(?:\\s?[\\u0905-\\u0939]\\s?[0-9०-९]{1,3})?|[\\u0905-\\u0939][\\u093E-\\u094C\\u0902]?|[a-z]|[A-Z]|[ivx]{1,4}|[IVX]{1,4})\\)|[0-9०-९]{1,3}\\.)';
  var NUM_RE = new RegExp('^(' + LBL + ')\\s+(.+)$');

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------- blanks ----------
  var NBSP = '\u00A0';
  /* Hand-fill blanks must never collapse: "दिनांक : //२०२६" or "/ /२०२६" -> wide gaps; 3+ spaces become fixed gaps */
  function fixBlanks(t) {
    var g = new Array(7).join(NBSP);
    t = String(t).replace(/(^|[^0-9०-९\/_])[ \u00A0]*\/[ \u00A0]*\/[ \u00A0]*([0-9०-९]{2,4})/g, function (m, a, y) { return a + (a && !/\s/.test(a) ? ' ' : '') + g + '/' + g + '/' + y; });
    t = t.replace(/ {3,}/g, function (m) { return new Array(m.length + 1).join(NBSP); });
    t = t.replace(/ +(?=[:;,.।॥!?\-–—]+(?:[ \u00A0]|$))/g, NBSP); // never start a line with ":-", "।", "-" ...
    return t;
  }

  // ---------- inline ----------
  function inline(text) {
    var runs = [], b = false, u = false;
    var parts = String(fixBlanks(text)).split(/(_{3,}|\*\*|__|\[\[\?[^\]]*\]\]|\[\[~[^\]]*\]\])/);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      if (/^_{3,}$/.test(p)) { runs.push({ s: p, b: b, u: false }); continue; } // hand-fill blank, never underline markers
      if (p === '**') { b = !b; continue; }
      if (p === '__') { u = !u; continue; }
      var m = /^\[\[\?:?\s*([^\]]*)\]\]$/.exec(p);
      if (m) { runs.push({ s: '[? ' + m[1].trim() + ']', b: b, u: u, q: true }); continue; }
      var pm = /^\[\[~\s*([^\]]*)\]\]$/.exec(p);
      if (pm) { var alts = pm[1].split('|').map(function (x) { return x.trim(); }).filter(Boolean); runs.push({ s: alts[0] || '', b: b, u: u, pred: true, alts: alts.slice(1) }); continue; }
      runs.push({ s: p, b: b, u: u });
    }
    return runs;
  }

  function levelOf(raw) {
    var m = /^([ \t]*)/.exec(raw)[1];
    var n = 0;
    for (var i = 0; i < m.length; i++) n += (m[i] === '\t' ? 2 : 1);
    return Math.min(4, Math.floor(n / 2));
  }

  function para(kind, text, level) {
    var o = { t: 'p', kind: kind, level: level || 0, num: null, text: text };
    var m = NUM_RE.exec(text);
    if (m && (kind === 'body' || kind === 'h3' || kind === 'indent')) {
      o.num = m[1]; o.text = m[2];
      if (kind !== 'h3') o.kind = 'num';
    }
    o.runs = inline(o.text);
    return o;
  }

  var PLACE_DATE = /^(\*\*)?(स्थान|ठिकाण|दिनांक|दि\.|ता\.|तारीख|तारीख़|मुक्काम|Place|Date|Dated)\s*(\*\*)?\s*[:\-–]/i;

  // ---------- block parser ----------
  function parse(src) {
    var lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
    var out = [], i = 0, border = false, table = null, parties = null;
    function endTable() { table = null; }
    while (i < lines.length) {
      var raw = lines[i].replace(/\s+$/, '');
      var tr = raw.trim();
      i++;
      // pre-formatted
      if (/^~~~/.test(tr)) {
        endTable();
        var buf = [];
        while (i < lines.length && !/^\s*~~~/.test(lines[i])) { buf.push(lines[i].replace(/\s+$/, '')); i++; }
        i++;
        out.push({ t: 'pre', lines: buf });
        continue;
      }
      if (!tr) { endTable(); continue; }
      // directives
      var d = /^\[\[\s*(\/?)([a-z]+)\s*([^\]]*)\]\]$/i.exec(tr);
      if (d && !/^\?/.test(tr.slice(2))) {
        var close = d[1] === '/', name = d[2].toLowerCase(), arg = d[3].trim();
        endTable();
        if (name === 'pagebreak') { out.push({ t: 'pagebreak' }); continue; }
        if (name === 'space') { out.push({ t: 'space', n: Math.max(1, Math.min(20, parseInt(toLat(arg), 10) || 1)) }); continue; }
        if (name === 'table') { border = /border|line|ruled/i.test(arg); continue; }
        if (name === 'parties' && !close) { parties = { t: 'parties', label: arg, items: [] }; out.push(parties); continue; }
        if (name === 'parties' && close) { parties = null; continue; }
        // unknown directive -> keep as text
      }
      if (parties) {
        var pm = NUM_RE.exec(tr);
        if (pm) parties.items.push({ num: pm[1], runs: inline(pm[2]), head: true });
        else parties.items.push({ num: null, runs: inline(tr), head: false });
        continue;
      }
      // table rows
      if (/^\|/.test(tr)) {
        var cells = tr.replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
        if (cells.every(function (c) { return /^:?-{2,}:?$/.test(c) || c === ''; })) continue;
        if (!table) { table = { t: 'table', border: border, rows: [] }; border = false; out.push(table); }
        table.rows.push(cells.map(function (c) { return inline(c); }));
        continue;
      }
      endTable();
      var lv = levelOf(raw);
      var m;
      if ((m = /^###\s+(.*)$/.exec(tr))) { out.push(para('h3', m[1], 0)); continue; }
      if ((m = /^##\s+(.*)$/.exec(tr))) { out.push(para('h2', m[1], 0)); continue; }
      if ((m = /^#\s+(.*)$/.exec(tr))) { out.push(para('h1', m[1], 0)); continue; }
      if ((m = /^::\s?(.*)$/.exec(tr))) { out.push(para('center', m[1], 0)); continue; }
      if ((m = /^>\|\s?(.*)$/.exec(tr))) { out.push(para('half', m[1], 0)); continue; }
      if ((m = /^<<\s?(.*)$/.exec(tr))) { out.push(para('left', m[1], 0)); continue; }
      if (lv === 0 && PLACE_DATE.test(tr)) { out.push(para('left', tr, 0)); continue; }
      if ((m = /^>>\s?(.*)$/.exec(tr))) { out.push(para('right', m[1], 0)); continue; }
      out.push(para(lv > 0 ? 'indent' : 'body', tr, lv));
    }
    // two or more consecutive right-aligned lines = signature block: centred together on the right half
    for (var k = 0; k < out.length; k++) {
      if (out[k].t !== 'p' || out[k].kind !== 'right') continue;
      var e = k; while (e + 1 < out.length && out[e + 1].t === 'p' && out[e + 1].kind === 'right') e++;
      if (e > k) for (var z = k; z <= e; z++) out[z].kind = 'sig';
      k = e;
    }
    return out;
  }

  // ---------- HTML ----------
  function runsHTML(runs) {
    return runs.map(function (r) {
      var s = esc(r.s);
      s = s.replace(/\u00A0/g, '&nbsp;');
      if (r.q) s = '<mark class="vt-q">' + s + '</mark>';
      if (r.pred) s = '<span class="vt-pred" title="' + esc((r.alts || []).join(' / ')) + '">' + s + '</span>';
      if (r.b) s = '<b>' + s + '</b>';
      if (r.u) s = '<u>' + s + '</u>';
      return s;
    }).join('');
  }

  function blocksHTML(blocks) {
    var h = [];
    blocks.forEach(function (bk) {
      if (bk.t === 'pagebreak') { h.push('<div class="vt-pb"></div>'); return; }
      if (bk.t === 'space') { for (var k = 0; k < bk.n; k++) h.push('<p class="vt-p vt-empty">&nbsp;</p>'); return; }
      if (bk.t === 'pre') { h.push('<div class="vt-pre">' + bk.lines.map(function (l) { return esc(l) || '&nbsp;'; }).join('\n') + '</div>'); return; }
      if (bk.t === 'table') {
        h.push('<table class="vt-table' + (bk.border ? ' vt-border' : '') + '">' + bk.rows.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + runsHTML(c) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</table>');
        return;
      }
      if (bk.t === 'parties') {
        var left = bk.items.map(function (it) {
          return it.head
            ? '<p class="vt-p vt-pt-head"><span class="vt-lbl">' + esc(it.num) + '</span>' + runsHTML(it.runs) + '</p>'
            : '<p class="vt-p vt-pt-line">' + runsHTML(it.runs) + '</p>';
        }).join('');
        h.push('<table class="vt-parties"><tr><td class="vt-pl">' + left + '</td><td class="vt-pr"><b>' + esc(bk.label) + '</b></td></tr></table>');
        return;
      }
      // paragraph
      var cls = 'vt-p vt-' + bk.kind + (bk.level ? ' vt-l' + bk.level : '');
      var inner = runsHTML(bk.runs);
      if (bk.num) inner = '<span class="vt-lbl">' + esc(bk.num) + '</span>' + inner;
      h.push('<p class="' + cls + '">' + inner + '</p>');
    });
    return h.join('\n');
  }

  function plainText(blocks) {
    var out = [];
    function rt(runs) { return runs.map(function (r) { return r.s; }).join(''); }
    blocks.forEach(function (bk) {
      if (bk.t === 'pagebreak') { out.push('\f'); return; }
      if (bk.t === 'space') { out.push(''); return; }
      if (bk.t === 'pre') { out.push(bk.lines.join('\n')); return; }
      if (bk.t === 'table') { bk.rows.forEach(function (r) { out.push(r.map(rt).join('\t')); }); return; }
      if (bk.t === 'parties') {
        bk.items.forEach(function (it) { out.push((it.num ? it.num + ' ' : '    ') + rt(it.runs)); });
        out.push('\t\t\t\t' + bk.label); return;
      }
      out.push((bk.num ? bk.num + ' ' : '') + rt(bk.runs));
    });
    return out.join('\n');
  }

  function stats(blocks) {
    var q = 0, paras = 0, pred = 0;
    blocks.forEach(function (bk) {
      if (bk.t === 'p') { paras++; bk.runs.forEach(function (r) { if (r.q) q++; if (r.pred) pred++; }); }
      if (bk.t === 'parties') bk.items.forEach(function (it) { it.runs.forEach(function (r) { if (r.q) q++; }); });
      if (bk.t === 'table') bk.rows.forEach(function (row) { row.forEach(function (c) { c.forEach(function (r) { if (r.q) q++; }); }); });
    });
    return { paragraphs: paras, placeholders: q, predicted: pred };
  }

  /* Final output (PDF / Word / print): a missing-fact placeholder prints as a blank line to fill by pen,
     never as the note text. marks=true keeps the highlighted note (draft copy for checking). */
  var BLANK = '__________';
  function finalize(blocks, marks) {
    if (marks) return blocks;
    function fx(runs) { return (runs || []).map(function (r) { return r.q ? { s: BLANK, b: r.b, u: false } : r; }); }
    blocks.forEach(function (bk) {
      if (bk.runs) bk.runs = fx(bk.runs);
      if (bk.t === 'parties') bk.items.forEach(function (it) { it.runs = fx(it.runs); });
      if (bk.t === 'table') bk.rows = bk.rows.map(function (row) { return row.map(fx); });
    });
    return blocks;
  }

  G.VTM = { finalize: finalize, parse: parse, inline: inline, fixBlanks: fixBlanks, blocksHTML: blocksHTML, plainText: plainText, stats: stats, esc: esc, toDev: toDev, toLat: toLat, NUM_RE: NUM_RE };
})(typeof window !== 'undefined' ? window : globalThis);
