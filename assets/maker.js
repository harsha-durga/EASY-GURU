/* Reads a textbook or question paper PDF on the phone and frames questions from it. */
(function (root) {
'use strict';
var E = root.Engine;
function tidy(s) { return s.replace(/\u00ad/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim(); }

async function readPdf(data, progress) {
  root.pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
  var doc = await root.pdfjsLib.getDocument({data: data, isEvalSupported: false, useSystemFonts: true, disableFontFace: true}).promise;
  var pages = [], fonts = {};
  for (var n = 1; n <= doc.numPages; n++) {
    var pg = await doc.getPage(n), tc = await pg.getTextContent(), rows = [];
    tc.items.forEach(function (it) {
      if (!it.str || !it.str.trim() || Math.abs(it.transform[1]) > 0.5) return; /* skip turned watermark text */
      var y = it.transform[5], x = it.transform[4], h = Math.abs(it.transform[3]) || it.height, row = null;
      for (var i = rows.length - 1; i >= 0 && i > rows.length - 9; i--) if (Math.abs(rows[i].y - y) < Math.max(2.5, h * 0.35)) { row = rows[i]; break; }
      if (!row) { row = {y: y, h: h, it: []}; rows.push(row); }
      row.it.push({x: x, w: it.width, s: it.str, f: it.fontName, h: h}); row.h = Math.max(row.h, h);
      fonts[it.fontName] = (fonts[it.fontName] || 0) + it.str.length;
    });
    pages.push({n: n, lines: rows.map(function (r) {
      r.it.sort(function (a, b) { return a.x - b.x; }); var t = '', end = null;
      r.it.forEach(function (i) { if (end !== null && i.x - end > i.h * 0.16 && !/\s$/.test(t)) t += ' '; t += i.s; end = i.x + i.w; });
      var big = r.it.slice().sort(function (a, b) { return b.s.length - a.s.length; })[0];
      return {t: tidy(t), h: Math.round(r.h * 2) / 2, f: big.f, y: r.y};
    }).filter(function (l) { return l.t; })});
    pg.cleanup(); if (progress) progress(n, doc.numPages);
    if (n % 4 === 0) await new Promise(function (r) { setTimeout(r, 0); });
  }
  await doc.destroy();
  /* repeated headers and footers */
  var seen = {}; pages.forEach(function (p) { var u = {}; p.lines.forEach(function (l) { u[l.t.replace(/\d+/g, '#')] = 1; }); Object.keys(u).forEach(function (k) { seen[k] = (seen[k] || 0) + 1; }); });
  var chars = 0, sizes = {};
  pages.forEach(function (p) {
    var N = p.lines.length; p.lines = p.lines.filter(function (l, i) { return !/^[\divxlc]+$/i.test(l.t) && !((i < 3 || i > N - 4) && !/^or$/i.test(l.t) && pages.length > 8 && seen[l.t.replace(/\d+/g, '#')] > pages.length * 0.25); });
    p.lines.forEach(function (l) { chars += l.t.length; sizes[l.h] = (sizes[l.h] || 0) + l.t.length; });
  });
  var top = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0]; };
  return {pages: pages, chars: chars, body: +top(sizes) || 10, font: top(fonts), scanned: chars < pages.length * 60};
}

var CH = /^(?:chapter|unit|lesson)\s*[-\u2013\u2014:.]*\s*(\d{1,2}|[ivx]{1,5})\b[\s:.\-\u2013]*(.*)$/i;
function chapters(b) {
  var out = [];
  b.pages.forEach(function (p) {
    var hits = []; p.lines.forEach(function (l, i) { var m = l.t.match(CH); if (m && l.t.length < 90) hits.push([i, m]); });
    if (hits.length !== 1) return;
    var i = hits[0][0], m = hits[0][1]; if (i > 8) return;
    var t = m[2].replace(/\s*\d+$/, ''); for (var j = i + 1; t.length < 60 && j < i + 4 && p.lines[j]; j++) { var x = p.lines[j].t; if ((t && !/^[^a-z]+$/.test(x)) || /^(we learn|in this|\u2022)/i.test(x) || x.length > 70) break; t += (t ? ' ' : '') + x; }
    var id = m[1].toLowerCase(); if (out.length && out[out.length - 1].id === id) return;
    out.push({id: id, t: title(t || 'Chapter ' + m[1]), from: p.n, line: i});
  });
  if (out.length < 2) { out = []; for (var k = 0; k < b.pages.length; k += 12) out.push({id: 's' + k, t: 'Pages ' + (k + 1) + ' to ' + Math.min(k + 12, b.pages.length), from: k + 1, line: 0}); }
  out.forEach(function (c, i) { c.to = i + 1 < out.length ? out[i + 1].from - 1 : b.pages.length; });
  return out;
}
function title(s) { return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s\-(])([a-z])/g, function (a, b, c) { return b + c.toUpperCase(); }).replace(/ (Of|And|The|In|To|An|A|For|On) /g, function (x) { return x.toLowerCase(); }) : s; }

var LIST = /^(?:\(?(\d{1,2}|[a-h]|[ivx]{1,4})[.)]\s*|[\u2022\u25cf\u25aa\u25e6\u2023\-\u2013*]\s+)(.+)$/;
var EX = /^(?:exercises?|questions?|review questions|[IVX]+\s*[.)]?\s*(?:fill|answer|complete|discuss|match))\b/i;
function sentences(t) {
  return t.replace(/\b(Dr|Mr|Mrs|Smt|Sri|St|Rs|No|vs|etc|eg|ie|Prof|[A-Z])\.\s*/g, '$1\u0001 ').split(/(?<=[.?!])\s+(?=[A-Z'"\d])/).map(function (s) { return s.replace(/\u0001/g, '.').replace(/\. (?=[A-Z]\.)/g, '.').trim(); }).filter(Boolean);
}
var BAD = /know this|activity|activities|we learn|you learn|we will learn|discuss|^note\b|please note|for example|\bex$|^p$|^o$/i;
/* chapter -> sections with heading, sentences, list items; and exercise questions */
function outline(b, ch) {
  var secs = [{h: ch.t, p: ch.from, text: [], items: []}], ex = [], inEx = false, cur = secs[0], last = null, prev = '', skip = false;
  for (var n = ch.from; n <= ch.to; n++) b.pages[n - 1].lines.forEach(function (l, li) {
    if (n === ch.from && li <= ch.line) return;
    if (EX.test(l.t) && l.t.length < 90) { inEx = true; last = null; return; }
    if (inEx) { if (/^(?:[IVX]+\s*[.)]?\s*)?(?:activit|project)/i.test(l.t)) { inEx = 'off'; return; } if (inEx === 'off') return; var q = l.t.match(/^(\d{1,2})[.)]\s*(.+)/); if (q) { last = {q: q[2], p: n}; ex.push(last); } else if (last && last.q.length < 200 && !/[?]$/.test(last.q)) last.q += ' ' + l.t; return; }
    var lead = l.t.match(/^([A-Z'][A-Za-z0-9'()., \-]{3,60}?)\s*:\s*(\S.{4,})$/);
    if (lead && lead[1].split(' ').length <= 9 && !PRO.test(lead[1]) && !BAD.test(lead[1])) { cur = {h: lead[1].replace(/\s*\([\d\s\-\u2013]*\)?$/, ''), p: n, text: [{t: lead[2], p: n}], items: []}; secs.push(cur); last = null; prev = l.t; return; }
    if (/\b(?:we|you)(?: will)? learn\b/i.test(l.t)) { skip = true; prev = l.t; return; }
    if (skip) { if (/^[\u2022\-]/.test(l.t) || l.t.split(' ').length < 9) { prev = l.t; return; } skip = false; }
    var m = l.t.match(LIST), pv = prev; prev = l.t; var hd = !m && l.t.length < 75 && l.t.split(' ').length <= 10 && !/[.,;]$/.test(l.t) && /^[A-Z'"]/.test(l.t) && !/\.\s|\b(?:of|the|in|to|was|were|is|are|can|and|for|by|with|a|an|on|from|that|this|has|have|had|their|his|its|first|as|or|at)$/i.test(l.t) && !BAD.test(l.t) && !(l.t.split(' ').length > 5 && /\b(?:was|were|is|are|had|has|by|this|his|her)\b/.test(l.t)) && (l.h > b.body * 1.08 || (l.f !== b.font && (!pv || /[.?:!]['"]?$/.test(pv) || pv.length < 40)));
    if (hd) { cur = {h: l.t.replace(/\s*[:\-\u2013]\s*$/, ''), p: n, text: [], items: []}; secs.push(cur); last = null; return; }
    if (m) { last = {t: m[2], p: n}; cur.items.push(last); return; }
    if (last && last.t && !/[.;:]$/.test(last.t)) { last.t += ' ' + l.t; return; }
    last = null; cur.text.push({t: l.t, p: n});
  });
  secs.forEach(function (s) {
    var full = s.text.map(function (x) { return x.t; }).join(' ').replace(/(\w)- (\w)/g, '$1$2');
    s.s = sentences(full).filter(function (x) { return x.length > 15; }).map(function (x) { return {t: x, p: s.p}; });
    s.items = s.items.map(function (i) { return {t: i.t.replace(/[.;,]\s*$/, ''), p: i.p}; }).filter(function (i) { return i.t.length > 3; });
  });
  return {secs: secs, ex: ex};
}
var PRO = /^(it|this|that|these|those|they|he|she|there|we|you|here|such|his|her|its|their|as|if|when|in|on|by|the same|one|some|many|all|but|and|so|hence|thus|what|which|who)\b/i;
function passages(outs) { var P = []; outs.forEach(function (o, ci) { o.secs.forEach(function (s) { var hs = {}; E.content(s.h).forEach(function (k) { hs[k.s] = 1; }); P.push({c: ci, h: s.h, hs: hs, p: s.p, pts: s.items.length >= 3 ? s.items : s.s, list: s.items.length >= 3}); if (s.items.length >= 3 && s.s.length > 2) P.push({c: ci, h: s.h, hs: hs, p: s.p, pts: s.s}); }); }); 
  P.forEach(function (p) { p.set = {}; p.toks = p.pts.map(function (x) { var k = {}; E.content(x.t).forEach(function (y) { k[y.s] = 1; p.set[y.s] = 1; }); return k; }); }); P.df = {}; P.forEach(function (p) { Object.keys(Object.assign({}, p.set, p.hs)).forEach(function (k) { P.df[k] = (P.df[k] || 0) + 1; }); }); return P; }
var QW = /^(what|explain|describe|list|name|write|mention|discuss|state|analys|analyz|justif|defin|how|why|which|who|differenti|compar|make|give|illustrat|bring|answer|brief|note|role|short|point|sentenc|expla|classif)/;
function find(q, P) { /* best passage for a question */
  var ks = E.content(q).filter(function (k) { return !QW.test(k.w); }); if (!ks.length) return null;
  var idf = function (s) { return Math.log(1 + P.length / (1 + (P.df[s] || 0))); }, tot = 0, best = null, bs = 0; ks.forEach(function (k) { tot += idf(k.s); });
  P.forEach(function (p) { var v = 0; ks.forEach(function (k) { if (p.hs[k.s]) v += idf(k.s) * 1.25; else if (p.set[k.s]) v += idf(k.s) * 0.8; }); if (p.list) v *= 1.06; if (!p.pts.length) v = 0; if (v > bs) { bs = v; best = p; } });
  if (!best || bs / tot < 0.5) return null;
  var sc = best.toks.map(function (t, i) { var v = 0; ks.forEach(function (k) { if (t[k.s]) v += idf(k.s); }); return {i: i, v: v}; });
  return {p: best, sc: sc, score: bs / tot, tot: tot};
}
function shorten(s) { s = s.replace(/\s*\([^)]*\)/g, '').replace(/^(therefore|hence|thus|besides|moreover|in addition|as a result|however|also|and|but),?\s+/i, ''); s = s.charAt(0).toUpperCase() + s.slice(1); return s.replace(/[.;,:]+$/, ''); }
function pointsFor(q, m, P) {
  var f = find(q, P); if (!f) return null;
  var n = E.need(m, 99), ids;
  if (f.p.list) ids = f.p.pts.map(function (x, i) { return i; }).slice(0, Math.max(n + 3, 8));
  else { var c = f.sc.slice().sort(function (a, b) { return b.v - a.v || a.i - b.i; })[0].i, st = Math.max(0, Math.min(c, f.p.pts.length - n)); ids = []; for (var i = st; i < Math.min(f.p.pts.length, st + n + 1); i++) ids.push(i); }
  return {pts: ids.map(function (i) { return shorten(f.p.pts[i].t).slice(0, 220); }), p: f.p.pts[ids[0]].p, c: f.p.c, score: f.score, best: f};
}
function levelFor(q, levels) {
  var L = levels.filter(function (l) { return l.k !== 'mcq'; }).map(function (l) { return l.m; }), hi = L[L.length - 1], mid = L[Math.floor(L.length / 2)];
  if (/^(who|when|where|which|name|in which|what is|what are the other)\b/i.test(q) && !/ and |explain|types|causes|reasons/i.test(q)) return L[0];
  if (/^(list|mention|define|what)\b/i.test(q)) return L.length > 1 ? L[1] : L[0];
  if (/^(explain|describe|discuss|analy|justify|illustrate)/i.test(q)) return hi > 5 ? hi : mid;
  return L.length > 1 ? L[1] : L[0];
}
function stemQ(h) { h = h.replace(/^(the|an?)\s+/i, ''); var l = h.charAt(0).toLowerCase() + h.slice(1);
  if (/^(causes?|effects?|functions?|features?|types?|kinds|advantages?|disadvantages?|objectives?|aims|methods?|characteristics|reasons?|measures|uses|main|important|results?|outcomes?|conditions?|services|benefits|remedies|factors)\b/i.test(h)) return 'What are the ' + l + '?';
  if (/^importance/i.test(h)) return 'What is the ' + l + '?'; return 'Explain: ' + h + '.'; }

function make(b, levels, name) {
  var chs = chapters(b), outs = chs.map(function (c) { return outline(b, c); }), P = passages(outs), book = {chapters: []}, names = [], years = [];
  outs.forEach(function (o) { o.secs.forEach(function (s) { s.s.forEach(function (x) { (x.t.slice(1).match(/\b[A-Z][a-z]+(?: (?:of |the )?[A-Z][a-z]+)+/g) || []).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); }); (x.t.match(/\b1[4-9]\d\d\b|\b20[0-4]\d\b/g) || []).forEach(function (y) { if (years.indexOf(y) < 0) years.push(y); }); }); }); });
  var big = levels.filter(function (l) { return l.m > 1; }).map(function (l) { return l.m; }), hasM = levels.some(function (l) { return l.k === 'mcq'; });
  outs.forEach(function (o, ci) {
    var qs = [], used = {}; function add(q) { var k = E.norm(q.q); if (used[k] || q.q.length < 8 || q.q.length > 260) return; used[k] = 1; q.auto = 1; qs.push(q); }
    o.ex.forEach(function (x) {
      var t = x.q.replace(/\s*[_\u2026.]{4,}\s*/g, ' ______ ').trim(); if (/______/.test(t) || t.split(' ').length < 4) return;
      var m = levelFor(t, levels), only = P.filter(function (p) { return p.c === ci; }); only.df = P.df; var a = pointsFor(t, Math.max(m, 2), only); if (!a) return;
      if (m === 1) { var sc = a.best.sc.slice().sort(function (p, q) { return q.v - p.v; })[0]; add({q: t, m: 1, a: [shorten(a.best.p.pts[sc.i].t).slice(0, 200)], p: a.p, src: 'book'}); }
      else if (a.pts.length >= 2) add({q: t, m: m, pts: a.pts, p: a.p, src: 'book'});
    });
    o.secs.forEach(function (s) {
      if (s === o.secs[0]) s.items = []; var pts = s.items.length >= 3 ? s.items : s.s.length >= 4 && s.s.length <= 14 ? s.s : null;
      if (pts && s.h.length > 4 && !/know this|activity|learn|note/i.test(s.h)) { var list = pts.map(function (x) { return shorten(x.t).slice(0, 220); }), fit = big.filter(function (m) { return list.length >= E.need(m, 99) * 0.75; }); var ms = fit.length ? [fit[fit.length - 1]] : [big[0]]; if (fit.length > 2) ms.push(fit[0]); ms.forEach(function (m, i) { if (m) add({q: i ? 'Write a short note on ' + s.h + '.' : stemQ(s.h), m: m, pts: list.slice(0, 14), p: s.p}); }); }
      s.s.forEach(function (x) {
        var t = x.t.replace(/\.$/, ''), w = t.split(' ').length, m; if (w < 5 || w > 32) return;
        if ((m = t.match(/^(.{12,170}?)\s+(?:is|are)\s+(?:also\s+)?(?:called|known)\s+(?:as\s+)?['"]?([A-Za-z][A-Za-z' \-]{2,40}?)['"]?$/)) && !PRO.test(m[1])) add({q: 'What is this called? ' + m[1] + '.', m: 1, a: [m[2]], p: x.p});
        else if ((m = t.match(/^(?:the )?([A-Z][A-Za-z\- ]{2,40}?)\s+(means|refers to)\s+(.{8,180})$/i)) && !PRO.test(m[1])) add({q: 'What is meant by ' + m[1] + '?', m: 1, a: [m[3]], p: x.p});
        else if ((m = t.match(/^([A-Z][A-Za-z\- ]{2,34}?)\s+is\s+((?:a|an|the)\s+.{12,150})$/)) && !PRO.test(m[1]) && m[1].split(' ').length <= 4) add({q: 'What is ' + m[1] + '?', m: 1, a: [m[2]], p: x.p});
        else if (hasM && w >= 7 && !PRO.test(t)) {
          var nm = (t.slice(1).match(/\b[A-Z][a-z]+(?: (?:of |the )?[A-Z][a-z]+)+/) || [])[0], yr = (t.match(/\b1[4-9]\d\d\b|\b20[0-4]\d\b/g) || []), key = nm || (yr.length === 1 && yr[0]), pool;
          if (!key || qs.filter(function (q) { return q.k === 'mcq'; }).length >= 14) return;
          if (nm) pool = names.filter(function (n) { return n !== nm && t.indexOf(n) < 0 && nm.indexOf(n) < 0 && n.indexOf(nm) < 0; }); else pool = years.filter(function (y) { return y !== key; }).sort(function (a, c) { return Math.abs(a - key) - Math.abs(c - key); }).slice(0, 8);
          if (pool.length < 3) return; var h = t.length * 7 + key.length, o3 = []; for (var i = 0; o3.length < 3 && i < 40; i++) { var c = pool[(h + i * 5) % pool.length]; if (o3.indexOf(c) < 0) o3.push(c); } if (o3.length < 3) return;
          var c0 = h % 4; o3.splice(c0, 0, key); add({q: 'Fill in the blank: ' + t.replace(key, '______') + '.', k: 'mcq', m: 1, o: o3, c: c0, p: x.p});
        }
      });
    });
    book.chapters.push({n: ci + 1, t: chs[ci].t, s: name, q: qs});
  });
  /* keep passages so later question papers can be answered from this book */
  book.src = P.map(function (p) { return {c: p.c, h: p.h, p: p.p, list: p.list, pts: p.pts}; });
  return book;
}
function rebuild(src) { return passages((function () { var by = []; src.forEach(function (s) { (by[s.c] = by[s.c] || {secs: []}).secs.push({h: s.h, p: s.p, items: s.list ? s.pts : [], s: s.list ? [] : s.pts}); }); for (var i = 0; i < by.length; i++) by[i] = by[i] || {secs: []}; return by; })()); }
function sourceOf(book) { /* passages for a built-in book come from its own answers */
  if (book.src) return rebuild(book.src);
  return passages(book.chapters.map(function (c) { return {secs: c.q.map(function (q) { var a = q.pts || (q.a ? [q.a[0]] : [q.o[q.c]]); return {h: q.q, p: q.p, items: a.length >= 3 ? a.map(function (t) { return {t: t, p: q.p}; }) : [], s: a.length < 3 ? a.map(function (t) { return {t: t, p: q.p}; }) : []}; })}; }));
}

/* question paper (with or without printed answers) */
function parsePaper(b) {
  var lines = []; b.pages.forEach(function (p) { p.lines.forEach(function (l) { lines.push(l.t); }); });
  var lv = null, levels = [], qs = [], cur = null, mode = 'q', nmax = 0;
  function push(t) { cur = {q: t, m: lv ? lv.m : 1, o: [], ans: []}; qs.push(cur); mode = 'q'; }
  lines.forEach(function (t) {
    var sec = t.match(/(\d{1,2})\s*[x\u00d7X*]\s*(\d{1,2})\s*=\s*(\d{1,3})/), head = t.match(/\b(one|two|three|four|five|six|ten|\d{1,2})[\s-]*marks?\b/i);
    if (sec && !(mode === 'a' && !/answer|choose|question|following|section|part|marks|^[IVX]+\s*[.)]/i.test(t)) && +sec[1] * +sec[2] === +sec[3] && !/^[\d.]+\s*[x\u00d7X]/.test(t) && +sec[2] <= 20) { lv = {m: +sec[2], n: +sec[1], label: ''}; levels.push(lv); if (cur && cur.fresh) cur = null; t = t.slice(0, sec.index); if (!/^\d/.test(t)) { if (/^[A-Z]*[IVX]+\s*[.)]/.test(t) || !t) cur = null; return; } }
    else if (head && t.length < 90 && !/^\d+[.)]/.test(t)) { var v = Engine.numbers([head[1].toLowerCase()])[0]; lv = {m: +v, n: 0, label: ''}; levels.push(lv); cur = null; return; }
    if (/^[IVX]+\s*\.\s/.test(t) && !/^[IVX]+\s*\.\s*\d/.test(t)) { cur = null; return; }
    t = t.replace(/^[IVX]+\s*\.\s*(?=\d)/, ''); if (/^_+$/.test(t)) { cur = null; return; }
    var q = t.match(/^(\d{1,3})\s*[.)]\s*(.+)/);
    if (q && lv && +q[1] > nmax && +q[1] < nmax + 6) { nmax = +q[1]; push(q[2]); return; }
    if (!cur) return;
    if (/^OR$/i.test(t)) { cur.or = 1; mode = 'or'; return; }
    if (mode === 'or') { push(t); return; }
    var an = t.match(/^ans(?:wer)?\s*[:.\-]\s*(.*)/i); if (an) { mode = 'a'; if (an[1]) cur.ans.push(an[1]); return; }
    var op = t.match(/^\(?([A-D])\s*[).]\s*(.+)/); if (op && mode === 'q') { cur.o.push([op[1], op[2]]); return; }
    if (/^(4X|6X|8X|2X|\d+X)?[\d\s=X\u00d7]*$/.test(t)) return;
    if (mode === 'a') { if (/^[\u2022\-]/.test(t) || !cur.ans.length) cur.ans.push(t); else cur.ans[cur.ans.length - 1] += ' ' + t; } else if (!cur.o.length) cur.q += ' ' + t;
  });
  var L = {}; levels = levels.filter(function (l) { return l.m >= 1 && l.m <= 20; });
  qs.forEach(function (q) { q.q = q.q.replace(/\s+\d{1,2}$/, '').trim(); q.ans = q.ans.map(function (a) { return a.replace(/^[\u2022\-\s]+/, '').replace(/\s*\(any .*$/i, '').replace(/\s*\d*\s*[xX\u00d7]\s*[\d\s=\u00bd]*$/, '').replace(/\s+\d$/, '').trim(); }).filter(function (a) { return a.length > 1 && !/^[\d\s=]+$/.test(a); }); });
  qs = qs.filter(function (q) { return q.q.split(' ').length >= 3 && !/\bmap\b/i.test(q.q); });
  var mcq = qs.some(function (q) { return q.o.length > 2; });
  levels.forEach(function (l, i) { var k = mcq && i === 0 && l.m === 1 ? 'mcq' : null, id = k || l.m; if (L[id]) L[id].n += l.n; else L[id] = {m: l.m, n: l.n, k: k}; });
  var pat = Object.keys(L).map(function (k) { return L[k]; }).sort(function (a, b) { return a.m - b.m || (a.k ? -1 : 1); });
  return {levels: pat, qs: qs};
}
function answerPaper(paper, book) {
  var P = sourceOf(book), out = [], miss = 0, bank = [];
  book.chapters.forEach(function (c) { if (!c.paper) c.q.forEach(function (q) { bank.push(q); }); });
  function twin(t, m, mcq) { var ks = E.content(t), best = null, bs = 0; bank.forEach(function (q) { if (!!mcq !== (q.k === 'mcq') || (m > 1) !== (q.m > 1)) return; var a = {}, k2 = E.content(q.q), h = 0; k2.forEach(function (k) { a[k.s] = 1; }); ks.forEach(function (k) { if (a[k.s]) h++; }); var v = 2 * h / (ks.length + k2.length); if (v > bs) { bs = v; best = q; } }); return bs >= 0.72 ? best : null; }
  paper.qs.forEach(function (q) {
    var r = {q: q.q, m: q.m, p: 0, auto: 1};
    if (q.o.length >= 3) { var t = twin(q.q, 1, true); r.k = 'mcq'; r.o = q.o.map(function (o) { return o[1]; }); r.c = -1;
      if (t) r.o.forEach(function (o, i) { if (E.norm(o) === E.norm(t.o[t.c])) r.c = i; });
      if (r.c < 0) { var f = find(q.q, P); if (f) { var bi = -1, bv = 0, tie = false; r.o.forEach(function (o, i) { var v = 0; f.p.pts.forEach(function (x, j) { var c = E.coverage(E.keysOf(o), E.answerTokens(x.t + ' ' + f.p.h), 60); v = Math.max(v, c * (1 + f.sc[j].v / f.tot)); }); if (v > bv + 0.05) { bv = v; bi = i; tie = false; } else if (Math.abs(v - bv) <= 0.05) tie = true; }); if (bv > 0.8 && !tie) r.c = bi; } }
      if (r.c < 0) { miss++; return; } out.push(r); return; }
    if (q.o.length === 1 && !q.ans.length) { r.a = [q.o[0][1].replace(/\s+\d$/, '')]; r.auto = 0; out.push(r); return; } /* answer key line: "D) New York" */
    if (q.ans.length) { r.auto = 0; if (q.m === 1) r.a = q.ans; else r.pts = q.ans; out.push(r); return; }
    var tw = twin(q.q, q.m); if (tw) { r.p = tw.p; if (q.m === 1) r.a = tw.a; else r.pts = tw.pts; r.auto = tw.auto || 0; out.push(r); return; }
    var a = pointsFor(q.q, Math.max(2, q.m), P); if (!a || !a.pts.length) { miss++; return; } r.p = a.p;
    if (q.m === 1) { var s = a.best.sc.slice().sort(function (x, y) { return y.v - x.v; })[0]; r.a = [shorten(a.best.p.pts[s.i].t)]; } else r.pts = a.pts; out.push(r);
  });
  return {qs: out, missed: miss};
}
root.Maker = {readPdf: readPdf, make: make, parsePaper: parsePaper, answerPaper: answerPaper};
})(window);
