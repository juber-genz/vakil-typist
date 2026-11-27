/* Vakil Typist — minimal ZIP writer + Word (.docx) generator with correct Devanagari (complex-script) settings */
(function (G) {
  'use strict';

  // ---------- ZIP (stored, no compression) ----------
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { return new TextEncoder().encode(s); }

  function zip(files) { // files: [{name, data(string|Uint8Array)}]
    var now = new Date();
    var dtime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    var ddate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    var chunks = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = utf8(f.name), data = typeof f.data === 'string' ? utf8(f.data) : f.data, crc = crc32(data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dtime, true); lh.setUint16(12, ddate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      chunks.push(new Uint8Array(lh.buffer), name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dtime, true); ch.setUint16(14, ddate, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true);
      ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var cdSize = central.reduce(function (a, c) { return a + c.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    var all = chunks.concat(central, [new Uint8Array(end.buffer)]);
    var total = all.reduce(function (a, c) { return a + c.length; }, 0), out = new Uint8Array(total), p = 0;
    all.forEach(function (c) { out.set(c, p); p += c.length; });
    return out;
  }

  // ---------- helpers ----------
  var W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  function x(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function tw(cm) { return Math.round(cm * 566.929); }

  function makeCtx(tpl) {
    var pageW = tw(tpl.w), pageH = tw(tpl.h), L = tw(tpl.left), R = tw(tpl.right);
    return {
      tpl: tpl, textW: pageW - L - R, pageW: pageW, pageH: pageH,
      ind: tw(tpl.indent || 1.27), first: tw(tpl.firstLine == null ? 1.27 : tpl.firstLine),
      sz: Math.round((tpl.fontSize || 14) * 2),
      line: tpl.lineExact > 0 ? Math.round(tpl.lineExact * 20) : Math.round((tpl.line || 1.5) * 240),
      rule: tpl.lineExact > 0 ? 'exact' : 'auto',
      after: Math.round((tpl.paraAfter == null ? ((tpl.line >= 2 || tpl.lineExact > 0) ? 0 : 6) : tpl.paraAfter) * 20),
      lat: tpl.latFont || 'Times New Roman', dev: tpl.devFont || 'Mangal', bidiLang: tpl.devLang || 'mr-IN'
    };
  }

  function rPr(ctx, o) {
    o = o || {};
    var sz = o.sz || ctx.sz;
    return '<w:rPr><w:rFonts w:ascii="' + x(ctx.lat) + '" w:hAnsi="' + x(ctx.lat) + '" w:eastAsia="' + x(ctx.lat) + '" w:cs="' + x(ctx.dev) + '"/>' +
      (o.b ? '<w:b/><w:bCs/>' : '') +
      '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/>' +
      (o.q ? '<w:highlight w:val="yellow"/>' : '') +
      (o.u ? '<w:u w:val="single"/>' : '') +
      '<w:lang w:val="en-IN" w:eastAsia="en-IN" w:bidi="' + x(ctx.bidiLang) + '"/></w:rPr>';
  }
  function runs(ctx, rs, extra) {
    extra = extra || {};
    return rs.map(function (r) {
      return '<w:r>' + rPr(ctx, { b: r.b || extra.b, u: r.u, q: r.q, sz: extra.sz }) + '<w:t xml:space="preserve">' + x(r.s) + '</w:t></w:r>';
    }).join('');
  }
  function tabRun(ctx, extra) { return '<w:r>' + rPr(ctx, extra) + '<w:tab/></w:r>'; }
  function textRun(ctx, s, extra) { return '<w:r>' + rPr(ctx, extra) + '<w:t xml:space="preserve">' + x(s) + '</w:t></w:r>'; }

  function pPr(o) {
    var s = '<w:pPr>';
    if (o.keepNext) s += '<w:keepNext/>';
    if (o.pageBreakBefore) s += '<w:pageBreakBefore/>';
    s += '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '" w:line="' + o.line + '" w:lineRule="' + (o.rule || 'auto') + '"/>';
    if (o.left || o.hanging || o.firstLine) {
      s += '<w:ind w:left="' + (o.left || 0) + '"' + (o.hanging ? ' w:hanging="' + o.hanging + '"' : '') + (o.firstLine ? ' w:firstLine="' + o.firstLine + '"' : '') + '/>';
    }
    s += '<w:jc w:val="' + (o.jc || 'both') + '"/>';
    s += '</w:pPr>';
    return s;
  }

  function paraXML(ctx, bk, pending) {
    var o = { line: ctx.line, rule: ctx.rule, after: ctx.after, jc: 'both' };
    var extra = {};
    if (pending.pageBreak) { o.pageBreakBefore = true; pending.pageBreak = false; }
    switch (bk.kind) {
      case 'h1': o.jc = 'center'; o.keepNext = true; extra = { b: true }; break;
      case 'h2': o.jc = 'center'; o.keepNext = true; extra = { b: true }; break;
      case 'h3': o.jc = 'left'; o.keepNext = true; extra = { b: true }; break;
      case 'center': o.jc = 'center'; break;
      case 'right': o.jc = 'right'; break;
      case 'half': o.jc = 'left'; o.left = Math.round(ctx.textW / 2); break;
      case 'left': o.jc = 'left'; break;
      case 'sig': o.jc = 'center'; o.left = Math.round(ctx.textW / 2); o.keepNext = true; break;
      case 'indent': o.left = ctx.ind * bk.level; break;
      case 'num': break;
      default: o.firstLine = ctx.first;
    }
    var body = '';
    if (bk.num) {
      var lvl = bk.level || 0;
      o.left = ctx.ind * (lvl + 1); o.hanging = ctx.ind; o.firstLine = 0;
      if (bk.kind === 'h3') o.jc = 'left';
      body = textRun(ctx, bk.num, extra) + tabRun(ctx, extra);
    }
    body += runs(ctx, bk.runs, extra);
    return '<w:p>' + pPr(o) + body + '</w:p>';
  }

  function emptyP(ctx, o) { o = o || {}; return '<w:p>' + pPr({ line: o.line || ctx.line, rule: o.rule || (o.line ? 'auto' : ctx.rule), after: 0, jc: 'left', pageBreakBefore: o.pb }) + '</w:p>'; }

  function cellXML(width, inner, o) {
    o = o || {};
    var b = o.border ? '<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>'
      : (o.rightRule ? '<w:tcBorders><w:right w:val="single" w:sz="8" w:space="0" w:color="000000"/></w:tcBorders>' : '');
    return '<w:tc><w:tcPr><w:tcW w:w="' + width + '" w:type="dxa"/>' + b + (o.vcenter ? '<w:vAlign w:val="center"/>' : '') + '</w:tcPr>' + inner + '</w:tc>';
  }
  function tblOpen(widths, border) {
    var none = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
    var lines = '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tblBorders>';
    var total = widths.reduce(function (a, b) { return a + b; }, 0);
    return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>' + (border ? lines : none) +
      '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="0000"/></w:tblPr><w:tblGrid>' +
      widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>';
  }

  function partiesXML(ctx, bk) {
    var wl = Math.round(ctx.textW * 0.68), wr = ctx.textW - wl, ind = Math.round(ctx.ind * 0.8);
    var left = bk.items.map(function (it) {
      if (it.head) return '<w:p>' + pPr({ line: ctx.line, rule: ctx.rule, jc: 'left', left: ind, hanging: ind }) + textRun(ctx, it.num || '', { b: false }) + tabRun(ctx) + runs(ctx, it.runs) + '</w:p>';
      return '<w:p>' + pPr({ line: ctx.line, rule: ctx.rule, jc: 'left', left: ind }) + runs(ctx, it.runs) + '</w:p>';
    }).join('') || emptyP(ctx);
    var right = '<w:p>' + pPr({ line: ctx.line, rule: ctx.rule, jc: 'center' }) + textRun(ctx, bk.label, { b: true }) + '</w:p>';
    return tblOpen([wl, wr], false) + '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + cellXML(wl, left, { rightRule: true }) + cellXML(wr, right, { vcenter: true }) + '</w:tr></w:tbl>';
  }

  function tableXML(ctx, bk) {
    var cols = bk.rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    var chW = Math.round(ctx.sz / 28 * 160); // approx. twips per character at this size
    var mins = [], lens = [];
    for (var c = 0; c < cols; c++) { mins.push(500); lens.push(1); }
    bk.rows.forEach(function (r) {
      r.forEach(function (cell, ci) {
        var s = cell.map(function (q) { return q.s; }).join('');
        var longest = s.split(/\s+/).reduce(function (m, w) { return Math.max(m, w.length); }, 0);
        mins[ci] = Math.max(mins[ci], longest * chW + 200);
        lens[ci] = Math.max(lens[ci], Math.min(80, s.length));
      });
    });
    var minSum = mins.reduce(function (a, b) { return a + b; }, 0);
    if (minSum > ctx.textW) mins = mins.map(function (m) { return Math.round(m * ctx.textW / minSum); });
    minSum = mins.reduce(function (a, b) { return a + b; }, 0);
    var spare = Math.max(0, ctx.textW - minSum);
    var extra = lens.map(function (l, i) { return Math.max(0, l * chW - mins[i]); });
    var exSum = extra.reduce(function (a, b) { return a + b; }, 0) || 1;
    var widths = mins.map(function (m, i) { return m + Math.round(spare * extra[i] / exSum); });
    if (extra.every(function (e) { return e === 0; })) widths = mins.map(function (m) { return m + Math.round(spare / cols); });
    var line = ctx.rule === 'exact' ? Math.min(ctx.line, 380) : Math.min(ctx.line, 360);
    var xml = tblOpen(widths, bk.border);
    var keep = bk.rows.length <= 15;
    bk.rows.forEach(function (r, ri) {
      var kn = keep && ri < bk.rows.length - 1;
      xml += '<w:tr><w:trPr><w:cantSplit/></w:trPr>';
      for (var ci = 0; ci < cols; ci++) {
        var cell = r[ci] || [];
        xml += cellXML(widths[ci], '<w:p>' + pPr({ line: line, rule: ctx.rule, jc: 'left', after: 40, keepNext: kn }) + runs(ctx, cell) + '</w:p>', { border: bk.border });
      }
      xml += '</w:tr>';
    });
    return xml + '</w:tbl>';
  }

  function preXML(ctx, bk, pending) {
    return bk.lines.map(function (l, i) {
      var pb = pending.pageBreak && i === 0; if (pb) pending.pageBreak = false;
      return '<w:p>' + pPr({ line: 240, jc: 'left', pageBreakBefore: pb }) + (l ? textRun(ctx, l) : '') + '</w:p>';
    }).join('');
  }

  function pageField(ctx, prefix, suffix) {
    var r = function (s) { return textRun(ctx, s); };
    return r(prefix) + '<w:r>' + rPr(ctx) + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + rPr(ctx) + '<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r>' + rPr(ctx) +
      '<w:fldChar w:fldCharType="separate"/></w:r>' + r('2') + '<w:r>' + rPr(ctx) + '<w:fldChar w:fldCharType="end"/></w:r>' + r(suffix);
  }

  /* ECMA-376 font obfuscation: XOR first 32 bytes with the GUID key (bytes of the GUID in reverse order) */
  function guid() {
    var h = '0123456789ABCDEF', s = '';
    for (var i = 0; i < 32; i++) s += h[Math.floor(Math.random() * 16)];
    return '{' + s.slice(0, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16) + '-' + s.slice(16, 20) + '-' + s.slice(20) + '}';
  }
  function obfuscate(bytes, key) {
    var pos = [35, 33, 31, 29, 27, 25, 22, 20, 17, 15, 12, 10, 7, 5, 3, 1], k = [];
    for (var i = 0; i < 16; i++) k.push(parseInt(key.substr(pos[i], 2), 16));
    var out = new Uint8Array(bytes.length); out.set(bytes);
    for (var j = 0; j < 16; j++) { out[j] ^= k[j]; out[j + 16] ^= k[j]; }
    return out;
  }

  function build(markupOrBlocks, tpl, meta, fonts) {
    meta = meta || {}; fonts = fonts || {};
    var blocks = typeof markupOrBlocks === 'string' ? G.VTM.parse(markupOrBlocks) : markupOrBlocks;
    if (G.VTM.finalize) blocks = G.VTM.finalize(blocks, !!meta.marks);
    if (fonts.dev) tpl = Object.assign({}, tpl, { devFont: fonts.dev, latFont: fonts.lat || tpl.latFont });
    var ctx = makeCtx(tpl);
    var body = [], pending = { pageBreak: false };
    if (tpl.firstTop > 0) body.push(emptyP(ctx, { line: tw(tpl.firstTop), rule: 'exact' }));
    blocks.forEach(function (bk) {
      if (bk.t === 'pagebreak') { pending.pageBreak = true; return; }
      if (bk.t === 'space') { for (var k = 0; k < bk.n; k++) { body.push(emptyP(ctx, { pb: pending.pageBreak })); pending.pageBreak = false; } return; }
      if (bk.t === 'pre') { body.push(preXML(ctx, bk, pending)); return; }
      if (bk.t === 'table' || bk.t === 'parties') {
        if (pending.pageBreak) { body.push(emptyP(ctx, { pb: true, line: 240 })); pending.pageBreak = false; }
        body.push(bk.t === 'table' ? tableXML(ctx, bk) : partiesXML(ctx, bk));
        return;
      }
      body.push(paraXML(ctx, bk, pending));
    });
    body.push(emptyP(ctx, { line: 240 }));

    var hasHdr = tpl.pageNo && tpl.pageNo !== 'none';
    var dev = tpl.numerals === 'dev';
    var sect = '<w:sectPr>' +
      (hasHdr ? (tpl.pageNo === 'dots' ? '<w:headerReference w:type="default" r:id="rIdH1"/><w:headerReference w:type="first" r:id="rIdH2"/>' : '<w:footerReference w:type="default" r:id="rIdH1"/><w:footerReference w:type="first" r:id="rIdH2"/>') : '') +
      '<w:pgSz w:w="' + ctx.pageW + '" w:h="' + ctx.pageH + '"/>' +
      '<w:pgMar w:top="' + tw(tpl.top) + '" w:right="' + tw(tpl.right) + '" w:bottom="' + tw(tpl.bottom) + '" w:left="' + tw(tpl.left) + '" w:header="' + tw(tpl.headerDist || 1.0) + '" w:footer="' + tw(tpl.headerDist || 1.0) + '" w:gutter="0"/>' +
      (dev ? '<w:pgNumType w:fmt="hindiNumbers"/>' : '') +
      (hasHdr && !tpl.pageNoFirst ? '<w:titlePg/>' : '') +
      '<w:docGrid w:linePitch="360"/></w:sectPr>';

    var documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ' + W_NS + '><w:body>' + body.join('') + sect + '</w:body></w:document>';

    var hdrTag = tpl.pageNo === 'dots' ? 'hdr' : 'ftr';
    var hdrP = '<w:p>' + pPr({ line: 240, jc: 'center' }) + (tpl.pageNo === 'dots' ? pageField(ctx, '...', '...') : pageField(ctx, '- ', ' -')) + '</w:p>';
    var hdrXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:' + hdrTag + ' ' + W_NS + '>' + hdrP + '</w:' + hdrTag + '>';
    var hdrFirst = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:' + hdrTag + ' ' + W_NS + '>' + (tpl.pageNoFirst ? hdrP : '<w:p>' + pPr({ line: 240, jc: 'center' }) + '</w:p>') + '</w:' + hdrTag + '>';

    var stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles ' + W_NS + '><w:docDefaults><w:rPrDefault>' + rPr(ctx) +
      '</w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="' + ctx.line + '" w:lineRule="' + ctx.rule + '"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
      '</w:styles>';

    var emb = fonts.embed || [], fontFiles = [], fontRels = [], byName = {};
    emb.forEach(function (e, i) {
      var key = guid(), rid = 'rIdF' + (i + 1), fname = 'font' + (i + 1) + '.odttf';
      fontFiles.push({ name: 'word/fonts/' + fname, data: obfuscate(e.bytes, key) });
      fontRels.push('<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/' + fname + '"/>');
      (byName[e.name] = byName[e.name] || []).push('<w:embed' + (e.style === 'Bold' ? 'Bold' : 'Regular') + ' r:id="' + rid + '" w:fontKey="' + key + '"/>');
    });
    var fontNames = [ctx.lat, ctx.dev].filter(function (n, i, a) { return a.indexOf(n) === i; });
    Object.keys(byName).forEach(function (n) { if (fontNames.indexOf(n) < 0) fontNames.push(n); });
    var fontTableXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:fonts ' + W_NS + '>' + fontNames.map(function (n) {
      return '<w:font w:name="' + x(n) + '"><w:charset w:val="00"/><w:family w:val="' + (n === ctx.dev ? 'swiss' : 'roman') + '"/><w:pitch w:val="variable"/>' + (byName[n] || []).sort().reverse().join('') + '</w:font>';
    }).join('') + '</w:fonts>';
    var settingsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings ' + W_NS + '><w:zoom w:percent="100"/>' + (emb.length ? '<w:embedTrueTypeFonts/>' : '') + (tpl.mirror ? '<w:mirrorMargins/>' : '') +
      '<w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>' +
      '<w:themeFontLang w:val="en-IN" w:eastAsia="en-IN" w:bidi="' + x(ctx.bidiLang) + '"/></w:settings>';

    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>' +
      '<Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
      (hasHdr ? '<Override PartName="/word/' + hdrTag + '1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.' + (hdrTag === 'hdr' ? 'header' : 'footer') + '+xml"/><Override PartName="/word/' + hdrTag + '2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.' + (hdrTag === 'hdr' ? 'header' : 'footer') + '+xml"/>' : '') +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>';

    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>';

    var relType = hdrTag === 'hdr' ? 'header' : 'footer';
    var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rIdT" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' +
      '<Relationship Id="rIdFT" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>' +
      (hasHdr ? '<Relationship Id="rIdH1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/' + relType + '" Target="' + hdrTag + '1.xml"/><Relationship Id="rIdH2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/' + relType + '" Target="' + hdrTag + '2.xml"/>' : '') +
      '</Relationships>';

    var iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + x(meta.title || 'Document') + '</dc:title><dc:creator>' + x(meta.author || 'Vakil Typist') + '</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:modified></cp:coreProperties>';
    var app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Vakil Typist</Application></Properties>';

    var files = [
      { name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rels },
      { name: 'word/document.xml', data: documentXml }, { name: 'word/styles.xml', data: stylesXml },
      { name: 'word/settings.xml', data: settingsXml }, { name: 'word/_rels/document.xml.rels', data: docRels },
      { name: 'docProps/core.xml', data: core }, { name: 'docProps/app.xml', data: app }
    ];
    if (hasHdr) { files.push({ name: 'word/' + hdrTag + '1.xml', data: hdrXml }, { name: 'word/' + hdrTag + '2.xml', data: hdrFirst }); }
    files.push({ name: 'word/fontTable.xml', data: fontTableXml });
    if (fontFiles.length) {
      files.push({ name: 'word/_rels/fontTable.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + fontRels.join('') + '</Relationships>' });
      fontFiles.forEach(function (f) { files.push(f); });
    }
    return zip(files);
  }

  function toBase64(u8) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }

  G.VTDocx = { build: build, zip: zip, crc32: crc32, toBase64: toBase64 };
})(typeof window !== 'undefined' ? window : globalThis);
