/* Vakil Typist — PDF generator: own layout engine (justify, hanging numbers, parties block, tables,
   page numbers, page-1 stamp space) + fontkit Devanagari shaping (Marathi locl) + pdf-lib output. */
(function (G) {
  'use strict';
  var PL = G.PDFLib, FK = G.fontkit;
  var CM = 28.3464567; // pt per cm
  var DEVA = /[ऀ-ॿ꣠-ꣿ᳐-᳿‌‍]/;
  var LATN = /[A-Za-zÀ-ɏ]/;
  var BOX = { '├': '+', '└': '`', '┌': '+', '┐': '+', '┘': '+', '┼': '+', '┬': '+', '┴': '+', '┤': '+', '─': '-', '│': '|', '═': '=', '║': '|' };
  var DEV_DIGITS = '०१२३४५६७८९';

  function Engine(pdf, fonts, tpl, lang) {
    this.pdf = pdf; this.tpl = tpl; this.lang = lang;
    this.F = fonts; // {dev, devB, lat, latB} -> PDFFont
    this.fk = {}; this.cache = {};
    for (var k in fonts) this.fk[k] = fonts[k].embedder.font;
    this.langTag = lang === 'mr' ? 'MAR' : undefined;
    this.synth = {};
    var d = this.fk.dev; this.asc = d.ascent / d.unitsPerEm; this.desc = -d.descent / d.unitsPerEm;
  }

  // ---- text shaping -------------------------------------------------------
  Engine.prototype.fontFor = function (script, bold) { return script === 'D' ? (bold ? 'devB' : 'dev') : (bold ? 'latB' : 'lat'); };
  Engine.prototype.has = function (key, ch) { return this.fk[key].hasGlyphForCodePoint(ch.codePointAt(0)); };

  /* split a string into script segments [{t, script}] */
  Engine.prototype.segments = function (s, bold) {
    var chars = Array.from(String(s).replace(/[├└┌┐┘┼┬┴┤─│═║]/g, function (c) { return BOX[c]; }));
    var sc = chars.map(function (c) { return DEVA.test(c) ? 'D' : LATN.test(c) ? 'L' : 'C'; });
    var dflt = this.lang === 'en' ? 'L' : 'D', prev = null;
    for (var i = 0; i < sc.length; i++) {
      if (sc[i] !== 'C') { prev = sc[i]; continue; }
      var nxt = null; for (var j = i + 1; j < sc.length; j++) if (sc[j] !== 'C') { nxt = sc[j]; break; }
      sc[i] = prev || nxt || dflt;
    }
    for (var m = 0; m < chars.length; m++) {
      var key = this.fontFor(sc[m], bold);
      if (!this.has(key, chars[m])) { var alt = this.fontFor(sc[m] === 'D' ? 'L' : 'D', bold); if (this.has(alt, chars[m])) sc[m] = sc[m] === 'D' ? 'L' : 'D'; else if (chars[m] === '₹') { chars[m] = 'रु.'; sc[m] = 'D'; } }
    }
    var out = [];
    for (var n = 0; n < chars.length; n++) {
      if (out.length && out[out.length - 1].script === sc[n]) out[out.length - 1].t += chars[n];
      else out.push({ t: chars[n], script: sc[n] });
    }
    return out;
  };

  /* shape one piece of text in one font: returns {glyphs, pos, w(pt)} */
  Engine.prototype.shape = function (t, key, size) {
    var ck = key + '|' + size + '|' + t, c = this.cache[ck];
    if (c) return c;
    var f = this.fk[key], run = f.layout(t, undefined, undefined, key.indexOf('dev') === 0 ? this.langTag : undefined);
    var sc = size / f.unitsPerEm, w = 0;
    for (var i = 0; i < run.positions.length; i++) w += run.positions[i].xAdvance;
    c = { glyphs: run.glyphs, pos: run.positions, w: w * sc, key: key, size: size, sc: sc };
    this.cache[ck] = c;
    return c;
  };

  /* runs [{s,b,u,q}] -> words [{parts:[{shape,u,q}], w, spaceAfter}] */
  Engine.prototype.words = function (runs, size, forceBold) {
    var self = this, words = [], cur = null;
    function push() { if (cur && cur.parts.length) words.push(cur); cur = null; }
    runs.forEach(function (r) {
      var bold = !!(r.b || forceBold);
      String(r.s).split(/( +)/).forEach(function (tok) {
        if (!tok) return;
        if (/^ +$/.test(tok)) {
          if (cur) { cur.space = self.shape(' ', self.fontFor(self.lang === 'en' ? 'L' : 'D', bold), size).w * tok.length; push(); }
          return;
        }
        if (!cur) cur = { parts: [], w: 0, space: 0 };
        self.segments(tok, bold).forEach(function (sg) {
          var sh = self.shape(sg.t, self.fontFor(sg.script, bold), size);
          cur.parts.push({ sh: sh, u: r.u, q: r.q, t: sg.t }); cur.w += sh.w;
        });
      });
    });
    push();
    return words;
  };

  /* greedy line breaking; widths(i) gives available width of line i */
  function breakLines(words, widthOf) {
    var lines = [], line = [], w = 0, li = 0;
    for (var i = 0; i < words.length; i++) {
      var wd = words[i], need = (line.length ? line[line.length - 1].space : 0) + wd.w;
      if (line.length && w + need > widthOf(li) + 0.01) { lines.push({ words: line, w: w }); line = []; w = 0; li++; need = wd.w; }
      line.push(wd); w += need;
    }
    if (line.length) lines.push({ words: line, w: w });
    return lines;
  }

  // ---- drawing primitives (collect ops per page) ---------------------------
  function hex(n) { var s = n.toString(16).toUpperCase(); return '0000'.slice(s.length) + s; }

  Engine.prototype.newPage = function () {
    var t = this.tpl, keys = {}, page = null, idx;
    if (this.dry) { idx = this.pages.length + 1; for (var kd in this.F) keys[kd] = '/F' + kd; } // measuring only
    else {
      page = this.pdf.addPage([t.w * CM, t.h * CM]); idx = this.pdf.getPageCount();
      for (var k in this.F) keys[k] = page.node.newFontDictionary(this.F[k].name, this.F[k].ref).toString();
    }
    var mirrorEven = t.mirror && idx % 2 === 0;
    this.pg = { page: page, keys: keys, ops: [], bg: [], n: idx, x0: (mirrorEven ? t.right : t.left) * CM };
    this.y = t.top * CM;
    this.pages.push(this.pg);
    return this.pg;
  };

  Engine.prototype.glyphId = function (key, glyph) {
    var emb = this.F[key].embedder;
    if (!emb.subset) { if (emb.__used && !emb.__used[glyph.id] && glyph.codePoints && glyph.codePoints.length) emb.__used[glyph.id] = glyph; return glyph.id; }
    var sid = emb.subset.includeGlyph(glyph);
    emb.glyphs[sid - 1] = glyph; emb.glyphIdMap.set(glyph.id, sid); emb.glyphCache.invalidate();
    return sid;
  };

  /* draw shaped text with its left edge at x (pt from page-left), baseline yb (pt from top) */
  Engine.prototype.drawShape = function (sh, x, yb) {
    var pg = this.pg, H = this.tpl.h * CM, sc = sh.sc, ops = pg.ops;
    var synth = this.synth[sh.key];
    ops.push('BT ' + pg.keys[sh.key] + ' ' + sh.size + ' Tf ' + (synth ? '2 Tr ' + (sh.size * 0.035).toFixed(2) + ' w' : '0 Tr'));
    var pen = x, buf = '', bx = null;
    function flush() { if (buf) { ops.push('1 0 0 1 ' + bx.toFixed(2) + ' ' + (H - yb).toFixed(2) + ' Tm <' + buf + '> Tj'); buf = ''; } }
    for (var i = 0; i < sh.glyphs.length; i++) {
      var g = sh.glyphs[i], p = sh.pos[i], gid = this.glyphId(sh.key, g);
      var gx = pen + p.xOffset * sc, gy = p.yOffset * sc;
      if (gy !== 0 || p.xOffset !== 0) {
        flush();
        ops.push('1 0 0 1 ' + gx.toFixed(2) + ' ' + (H - yb + gy).toFixed(2) + ' Tm <' + hex(gid) + '> Tj');
      } else {
        if (!buf) bx = gx;
        buf += hex(gid);
        if (p.xAdvance !== g.advanceWidth) flush();
      }
      pen += p.xAdvance * sc;
    }
    flush();
    ops.push('ET');
  };

  Engine.prototype.rect = function (x, y, w, h, fill) { // top-down coords
    var H = this.tpl.h * CM;
    (fill ? this.pg.bg : this.pg.ops).push((fill ? '1 0.9 0.36 rg ' : '') + x.toFixed(2) + ' ' + (H - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re ' + (fill ? 'f 0 0 0 rg' : 'S'));
  };
  Engine.prototype.line = function (x1, y1, x2, y2, wdt) {
    var H = this.tpl.h * CM;
    this.pg.ops.push((wdt || 0.8).toFixed(2) + ' w ' + x1.toFixed(2) + ' ' + (H - y1).toFixed(2) + ' m ' + x2.toFixed(2) + ' ' + (H - y2).toFixed(2) + ' l S');
  };

  /* draw one laid-out line: words placed from x, justified to width if requested */
  Engine.prototype.drawLine = function (ln, x, width, align, yTop, lh, size, last) {
    var yb = yTop + (lh - (this.asc + this.desc) * size) / 2 + this.asc * size;
    var n = ln.words.length, extra = width - ln.w, gap = 0, startX = x;
    if (align === 'justify' && !last && n > 1 && extra > 0) gap = extra / (n - 1);
    else if (align === 'center') startX = x + Math.max(0, extra) / 2;
    else if (align === 'right') startX = x + Math.max(0, extra);
    var pen = startX, self = this;
    ln.words.forEach(function (wd, i) {
      var txt = wd.parts.map(function (p) { return p.t || ''; }).join('');
      if (txt) self.pg.ops.push('/Span <</ActualText <FEFF' + utf16hex(txt) + '>>> BDC');
      wd.parts.forEach(function (p, pi) {
        if (p.q) {
          var ext = 0, nx = ln.words[i + 1];
          if (pi === wd.parts.length - 1 && nx && nx.parts[0] && nx.parts[0].q) ext = wd.space + gap;
          self.rect(pen - 0.5, yTop + (lh - size * 1.45) / 2, p.sh.w + 1 + ext, size * 1.45, true);
        }
        self.drawShape(p.sh, pen, yb);
        if (p.u) self.line(pen, yb + size * 0.16, pen + p.sh.w, yb + size * 0.16, Math.max(0.5, size * 0.05));
        pen += p.sh.w;
      });
      if (txt) self.pg.ops.push('EMC');
      if (i < n - 1) pen += wd.space + gap;
    });
  };
  function utf16hex(s) { var h = ''; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i).toString(16).toUpperCase(); h += '0000'.slice(c.length) + c; } return h; }

  // ---- block layout ----------------------------------------------------------
  Engine.prototype.ensure = function (h) { if (this.y + h > (this.tpl.h - this.tpl.bottom) * CM + 0.5) this.newPage(); };
  Engine.prototype.room = function () { return (this.tpl.h - this.tpl.bottom) * CM - this.y; };

  /* lay out paragraph text into lines given geometry; returns {lines, geom} without drawing */
  Engine.prototype.prepPara = function (runs, size, bold, g) {
    var words = this.words(runs, size, bold);
    var lines = breakLines(words, function (i) { return i === 0 ? g.w1 : g.w; });
    return lines;
  };

  Engine.prototype.paragraph = function (bk) {
    var t = this.tpl, fs = t.fontSize, TW = this.TW, ind = (t.indent || 1.27) * CM, lh = this.LH;
    var size = fs, bold = false, align = 'justify', left = 0, first = 0, keepNext = false;
    switch (bk.kind) {
      case 'h1': bold = true; align = 'center'; keepNext = true; break;
      case 'h2': bold = true; align = 'center'; keepNext = true; break;
      case 'h3': bold = true; align = 'left'; keepNext = true; break;
      case 'center': align = 'center'; break;
      case 'right': align = 'right'; break;
      case 'half': align = 'left'; left = TW / 2; break;
      case 'left': align = 'left'; break;
      case 'sig': align = 'center'; left = TW / 2; break;
      case 'indent': left = ind * bk.level; break;
      case 'num': break;
      default: first = (t.firstLine == null ? 1.27 : t.firstLine) * CM;
    }
    var label = null, labelX = 0;
    if (bk.num) {
      label = this.words([{ s: bk.num, b: bold }], size, bold)[0];
      labelX = ind * (bk.level || 0); left = ind * ((bk.level || 0) + 1);
      var lw = label ? label.w : 0;
      first = Math.max(0, labelX + lw + size * 0.35 - left);
      if (bk.kind === 'h3') align = 'left';
    }
    var w = TW - left, lines = this.prepPara(bk.runs, size, bold, { w1: w - first, w: w });
    if (!lines.length) lines = [{ words: [], w: 0 }];
    var need = lines.length > 1 ? lh * 2 : lh;
    if (keepNext) need = lh * (lines.length + 1.5);
    if (need < this.room() || this.y <= t.top * CM + 1) { } else this.newPage();
    for (var i = 0; i < lines.length; i++) {
      if (i > 0 && lines.length - i === 1 && lines.length >= 3 && this.room() < lh * 1 + 0.5 && this.room() >= 0) { /* last line would sit alone on next page: fine */ }
      if (i > 0 && lines.length - i === 2 && this.room() >= lh && this.room() < lh * 2) this.newPage(); // keep last two lines together (no widow)
      this.ensure(lh);
      if (i === 0 && label) this.drawLine({ words: [label], w: label.w }, this.pg.x0 + labelX, label.w, 'left', this.y, lh, size, true);
      var x = this.pg.x0 + left + (i === 0 ? first : 0), lw2 = i === 0 ? w - first : w;
      this.drawLine(lines[i], x, lw2, align, this.y, lh, size, i === lines.length - 1);
      this.y += lh;
    }
    this.y += this.PA;
  };

  Engine.prototype.parties = function (bk) {
    var t = this.tpl, fs = t.fontSize, TW = this.TW, lh = this.LH, ind = (t.indent || 1.27) * CM * 0.8;
    var wl = TW * 0.68, pad = fs * 0.4, self = this;
    var rows = [];
    bk.items.forEach(function (it) {
      if (it.head) {
        var lab = self.words([{ s: it.num || '' }], fs, false)[0];
        var first = Math.max(0, (lab ? lab.w : 0) + fs * 0.35 - ind);
        var ls = self.prepPara(it.runs, fs, false, { w1: wl - pad - ind - first, w: wl - pad - ind });
        ls.forEach(function (l, i) { rows.push({ l: l, x: ind + (i === 0 ? first : 0), lab: i === 0 ? lab : null }); });
      } else {
        self.prepPara(it.runs, fs, false, { w1: wl - pad - ind, w: wl - pad - ind }).forEach(function (l) { rows.push({ l: l, x: ind }); });
      }
    });
    var total = rows.length * lh;
    if (total > this.room() && total <= ((t.h - t.top - t.bottom) * CM)) this.newPage();
    var segTop = this.y, segRows = 0, labelDone = false;
    // the whole label (e.g. "वि.प. / हरकतदार"), wrapped inside the right column if it is long
    var labLines = bk.label ? breakLines(this.words([{ s: bk.label, b: true }], fs, true), function () { return TW - wl - fs; }) : [];
    function closeSeg(endY) {
      self.line(self.pg.x0 + wl, segTop, self.pg.x0 + wl, endY, 0.9);
      if (!labelDone && labLines.length) {
        var top = (segTop + endY) / 2 - labLines.length * lh / 2;
        labLines.forEach(function (ln, i) { self.drawLine(ln, self.pg.x0 + wl, TW - wl, 'center', top + i * lh, lh, fs, true); });
        labelDone = true;
      }
    }
    rows.forEach(function (r) {
      if (self.y + lh > (t.h - t.bottom) * CM + 0.5) { closeSeg(self.y); self.newPage(); segTop = self.y; }
      if (r.lab) self.drawLine({ words: [r.lab], w: r.lab.w }, self.pg.x0, r.lab.w, 'left', self.y, lh, fs, true);
      self.drawLine(r.l, self.pg.x0 + r.x, wl - pad - r.x, 'left', self.y, lh, fs, true);
      self.y += lh;
    });
    closeSeg(this.y);
    this.y += this.PA;
  };

  Engine.prototype.table = function (bk) {
    var t = this.tpl, fs = t.fontSize, TW = this.TW, self = this;
    var lh = Math.min(this.LH, fs * 1.75), pad = 3.5;
    var cols = bk.rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    var mins = [], prefs = [];
    for (var c = 0; c < cols; c++) { mins.push(18); prefs.push(18); }
    var cellWords = bk.rows.map(function (r) {
      return r.map(function (cell, ci) {
        var ws = self.words(cell, fs, false), tot = 0;
        ws.forEach(function (w, i) { mins[ci] = Math.max(mins[ci], w.w + 2 * pad); tot += w.w + (i < ws.length - 1 ? w.space : 0); });
        prefs[ci] = Math.max(prefs[ci], tot + 2 * pad);
        return ws;
      });
    });
    var minSum = mins.reduce(function (a, b) { return a + b; }, 0), widths;
    if (minSum >= TW) widths = mins.map(function (m) { return m * TW / minSum; });
    else {
      var prefSum = prefs.reduce(function (a, b) { return a + b; }, 0);
      if (prefSum <= TW) widths = prefs.map(function (p, i) { return p + (TW - prefSum) * (bk.border ? p / prefSum : 0) + (!bk.border && i === cols - 1 ? TW - prefSum : 0); });
      else { var spare = TW - minSum, ex = prefs.map(function (p, i) { return p - mins[i]; }), exs = ex.reduce(function (a, b) { return a + b; }, 0) || 1; widths = mins.map(function (m, i) { return m + spare * ex[i] / exs; }); }
    }
    var rowsL = cellWords.map(function (r) {
      var cl = [];
      for (var c2 = 0; c2 < cols; c2++) { var ws = r[c2] || []; cl.push(breakLines(ws, function () { return widths[c2] - 2 * pad; })); }
      var h = Math.max.apply(null, cl.map(function (l) { return Math.max(1, l.length); })) * lh + (bk.border ? 2 : 0);
      return { cl: cl, h: h };
    });
    var total = rowsL.reduce(function (a, r) { return a + r.h; }, 0);
    if (total > this.room() && total <= (t.h - t.top - t.bottom) * CM && bk.rows.length <= 15) this.newPage();
    rowsL.forEach(function (r) {
      self.ensure(r.h);
      var x = self.pg.x0;
      for (var c3 = 0; c3 < cols; c3++) {
        var yy = self.y + (bk.border ? 1 : 0);
        r.cl[c3].forEach(function (ln) { self.drawLine(ln, x + pad, widths[c3] - 2 * pad, 'left', yy, lh, fs, true); yy += lh; });
        if (bk.border) self.rect(x, self.y, widths[c3], r.h, false);
        x += widths[c3];
      }
      self.y += r.h;
    });
    this.y += this.PA + 2;
  };

  Engine.prototype.pre = function (bk) {
    var fs = this.tpl.fontSize, lh = fs * 1.5, self = this;
    bk.lines.forEach(function (l) {
      self.ensure(lh);
      var m = /^( *)(.*)$/.exec(l.replace(/\t/g, '    '));
      var sp = self.shape(' ', self.fontFor(self.lang === 'en' ? 'L' : 'D', false), fs).w;
      var x = self.pg.x0 + m[1].length * sp;
      var parts = m[2].split(/( +)/), pen = x;
      parts.forEach(function (p) {
        if (!p) return;
        if (/^ +$/.test(p)) { pen += p.length * sp; return; }
        self.segments(p, false).forEach(function (sg) { var sh = self.shape(sg.t, self.fontFor(sg.script, false), fs); self.drawShape(sh, pen, self.y + (lh - (self.asc + self.desc) * fs) / 2 + self.asc * fs); pen += sh.w; });
      });
      self.y += lh;
    });
    this.y += this.PA;
  };

  Engine.prototype.pageNumbers = function () {
    var t = this.tpl, self = this;
    if (!t.pageNo || t.pageNo === 'none') return;
    var total = this.pages.length;
    this.pages.forEach(function (pg) {
      if (pg.n === 1 && !t.pageNoFirst) return;
      self.pg = pg;
      var num = String(pg.n);
      if (t.numerals === 'dev') num = num.replace(/[0-9]/g, function (d) { return DEV_DIGITS[+d]; });
      var txt = t.pageNo === 'dots' ? '...' + num + '...' : '- ' + num + ' -';
      var pfs = Math.max(10, t.fontSize - 2);
      var ws = self.words([{ s: txt }], pfs, false), ww = ws.reduce(function (a, x, i) { return a + x.w + (i < ws.length - 1 ? x.space : 0); }, 0);
      var TW = (t.w - t.left - t.right) * CM;
      var y = t.pageNo === 'dots' ? (t.headerDist || 1.0) * CM : (t.h - (t.headerDist || 1.0)) * CM - 14;
      self.drawLine({ words: ws, w: ww }, pg.x0, TW, 'center', y, pfs * 1.3, pfs, true);
    });
  };

  Engine.prototype.run = function (blocks) {
    var t = this.tpl, self = this;
    this.pages = [];
    this.TW = (t.w - t.left - t.right) * CM;
    this.LH = t.lineExact > 0 ? t.lineExact : t.fontSize * 1.32 * (t.line || 1.5);
    this.PA = (t.paraAfter != null ? t.paraAfter : ((t.lineExact > 0 || t.line >= 2) ? 0 : 6));
    this.newPage();
    if (t.firstTop > 0) this.y += t.firstTop * CM;
    var pendingBreak = false;
    var SHORT = { left: 1, right: 1, sig: 1, half: 1, center: 1 };
    function isShort(b) {
      if (b.t === 'space') return true;
      if (b.t !== 'p') return false;
      if (SHORT[b.kind]) return true;
      return b.kind === 'body' && b.runs.map(function (r) { return r.s; }).join('').length < 45;
    }
    function groupHeight(i) { // place/date + signature + notary lines stay on one page (trailing blank lines not counted)
      var h = 0, n = 0, hp = 0;
      for (var k = i; k < blocks.length && isShort(blocks[k]); k++) {
        var b = blocks[k];
        if (b.t === 'space') { h += self.LH * b.n; continue; }
        var w = (b.kind === 'half' || b.kind === 'sig') ? self.TW / 2 : self.TW;
        h += Math.max(1, breakLines(self.words(b.runs, t.fontSize, false), function () { return w; }).length) * self.LH; hp = h; n++;
      }
      return n > 1 ? hp : 0;
    }
    function prevIsShortP(i) { for (var k = i - 1; k >= 0; k--) { if (blocks[k].t === 'space') continue; return blocks[k].t === 'p' && isShort(blocks[k]); } return false; }
    blocks.forEach(function (bk, bi) {
      if (bk.t === 'pagebreak') { pendingBreak = true; return; }
      if (pendingBreak) { pendingBreak = false; if (self.y > t.top * CM + 1) self.newPage(); }
      if (bk.t === 'p' && isShort(bk) && !prevIsShortP(bi)) {
        var gh = groupHeight(bi);
        if (gh && gh > self.room() && gh < (t.h - t.top - t.bottom) * CM * 0.7) self.newPage();
      }
      if (pendingBreak) { pendingBreak = false; if (self.y > t.top * CM + 1) self.newPage(); }
      if (bk.t === 'space') { self.y += self.LH * bk.n; if (self.y > (t.h - t.bottom) * CM) self.newPage(); return; }
      if (bk.t === 'pre') return self.pre(bk);
      if (bk.t === 'table') return self.table(bk);
      if (bk.t === 'parties') return self.parties(bk);
      self.paragraph(bk);
    });
    if (this.dry) return;
    this.pageNumbers();
    this.pages.forEach(function (pg) {
      var content = (pg.bg.length ? 'q ' + pg.bg.join('\n') + ' Q\n' : '') + '0 0 0 rg 0 0 0 RG\n' + pg.ops.join('\n');
      var stream = self.pdf.context.flateStream(content);
      var ref = self.pdf.context.register(stream);
      pg.page.node.set(PL.PDFName.of('Contents'), ref);
    });
  };

  /* Full-font embedding: give the PDF the width of EVERY glyph (shaped Devanagari forms are not reachable
     from the cmap, so the library would leave them without widths and text would drift), and add the
     shaped glyphs actually used to ToUnicode so the PDF copies/searches as proper Marathi text. */
  function fixWidths(pdfFont) {
    var emb = pdfFont.embedder, fk = emb.font;
    if (emb.__fixed) return; emb.__fixed = true; emb.__used = {};
    emb.computeWidths = function () {
      var n = fk.numGlyphs, sec = [];
      for (var i = 0; i < n; i++) { var w = 0; try { w = fk.getGlyph(i).advanceWidth; } catch (e) { } sec.push(Math.round(w * emb.scale * 100) / 100); }
      return [0, sec];
    };
    var base = emb.glyphCache.populate;
    emb.glyphCache.populate = function () {
      var arr = base.call(emb).slice();
      Object.keys(emb.__used).forEach(function (k) { arr.push(emb.__used[k]); });
      arr.sort(function (a, b) { return a.id - b.id; });
      var out = [], last = -1;
      arr.forEach(function (g) { if (g.id !== last) { out.push(g); last = g.id; } });
      return out;
    };
    emb.glyphCache.invalidate();
  }

  /* lay out without writing pages: {pages, lastFrac} (how full the last page is, 0..1) */
  Engine.prototype.measure = function (blocks) {
    this.dry = true; this.run(blocks);
    var t = this.tpl, body = (t.h - t.top - t.bottom) * CM;
    return { pages: this.pages.length, lastFrac: Math.max(0, this.y - t.top * CM) / body };
  };
  /* same paper, margins, font and size; only the line pitch (and paragraph gap) scaled by s */
  function tighten(tpl, s) {
    var t = JSON.parse(JSON.stringify(tpl));
    if (s >= 1) return t;
    if (t.lineExact > 0) t.lineExact = Math.round(t.lineExact * s * 10) / 10; else t.line = Math.round((t.line || 1.5) * s * 100) / 100;
    if (t.paraAfter != null) t.paraAfter = t.paraAfter * s;
    t.fit = s;
    return t;
  }

  /* fontBytes: {dev, devB, lat, latB} Uint8Array
     meta.marks: print [[?: ]] notes (default: blank lines); meta.fit === false: never tighten */
  function build(markup, tpl, meta, fontBytes) {
    meta = meta || {};
    return PL.PDFDocument.create().then(function (pdf) {
      pdf.registerFontkit(FK);
      pdf.setTitle(meta.title || 'Document'); pdf.setAuthor(meta.author || 'Vakil Typist'); pdf.setCreator('Vakil Typist'); pdf.setProducer('Vakil Typist');
      var keys = ['dev', 'devB', 'lat', 'latB'];
      // full embedding: subsetting drops glyphs in some fonts, so every glyph table is kept intact
      var uniq = [], idx = keys.map(function (k) { var b = fontBytes[k], j = uniq.indexOf(b); if (j < 0) { uniq.push(b); j = uniq.length - 1; } return j; });
      return Promise.all(uniq.map(function (b) { return pdf.embedFont(b, { subset: false }); })).then(function (arr) {
        arr.forEach(fixWidths);
        var F = {}; keys.forEach(function (k, i) { F[k] = arr[idx[i]]; });
        function engine(tp) {
          var e = new Engine(pdf, F, tp, meta.lang || 'mr');
          if (fontBytes.devB === fontBytes.dev) e.synth.devB = true;
          if (fontBytes.latB === fontBytes.lat) e.synth.latB = true;
          return e;
        }
        var blocks = typeof markup === 'string' ? G.VTM.parse(markup) : markup;
        if (G.VTM.finalize) blocks = G.VTM.finalize(blocks, !!meta.marks);
        // a short paper that spills a few lines (often just the signature) onto an extra page:
        // tighten the line pitch a little (font and size untouched) when that saves the page
        var use = tpl, fit = 1;
        if (meta.fit !== false) {
          var m0 = engine(tpl).measure(blocks);
          if (m0.pages > 1 && m0.pages <= 3 && m0.lastFrac < 0.3) {
            [0.95, 0.9, 0.85].some(function (sc) {
              var t2 = tighten(tpl, sc);
              if (engine(t2).measure(blocks).pages < m0.pages) { use = t2; fit = sc; return true; }
              return false;
            });
          }
        }
        var eng = engine(use);
        eng.run(blocks);
        arr.forEach(function (f) { f.embedder.glyphCache.invalidate(); });
        if (meta.subject) pdf.setSubject(meta.subject);
        if (meta.keywords) pdf.setKeywords(meta.keywords);
        // the editable source travels inside the PDF, so any later chat can continue from the PDF alone
        var att = meta.attach ? pdf.attach(meta.attach.bytes, meta.attach.name, { mimeType: meta.attach.mime || 'application/json', description: meta.attach.description || 'Vakil Typist source', creationDate: new Date(), modificationDate: new Date() }) : null;
        return Promise.resolve(att).then(function () { return pdf.save({ useObjectStreams: false }); }).then(function (bytes) { return { bytes: bytes, pages: eng.pages.length, fit: fit }; });
      });
    });
  }

  G.VTPdf = { build: build, tighten: tighten };
})(typeof window !== 'undefined' ? window : globalThis);
