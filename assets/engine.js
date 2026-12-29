/* Marking and voice-command engine. Pure functions, no screen code. */
(function (root) {
'use strict';
var NUM = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,
  first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9,tenth:10};
var STOP = {};
('a an the of in on at to for from by with and or as is are was were be been being it its this that these those he she his her him they their them there which who whom whose what when where why how will would shall should can could may might must do does did done has have had having not no nor so than then too very also into onto over under about above after before between during through up down out off again further once here all any both each few more most other some such only own same just but if because until while we our you your i me my us one\'s etc like ' +
 'spite answer because means mean called known said says say').split(' ').forEach(function (w) { STOP[w] = 1; });
var WEAK = {};
('government people india indian british make give provide get country year many use take start become develop development increase various main important good based area state part help create system work bring place number time new great way large small level region different').split(' ').forEach(function (w) { WEAK[w] = 1; });
var NEG = {no:1, not:1, never:1, without:1, neither:1, cannot:1, dont:1, didnt:1, isnt:1, wasnt:1};
var GROUPS = [
 'oppose against condemn reject resist fight criticise criticize denounce protest', 'encourage support promote favour favor motivate advocate champion',
 'start establish found begin set introduce launch open form create setup', 'stop prevent ban prohibit control check avoid block obstruct', 'reduce decrease decline lower fall drop lessen less',
 'increase rise grow improve expand raise more', 'tax levy duty revenue', 'king ruler raja emperor nawab monarch', 'war battle fight', 'treaty agreement pact', 'job employment work occupation',
 'money finance fund capital cash', 'income wage salary pay remuneration', 'loan credit lend borrow', 'school college educational education literacy', 'illiteracy uneducated',
 'army soldier military troop force', 'kill murder execute dead die death', 'capture seize occupy conquer take annex', 'defeat beat lose lost', 'jail prison imprison arrest', 'rich wealthy', 'poor poverty',
 'rain rainfall shower precipitation', 'river stream', 'dam reservoir', 'electric electricity power hydroelectric', 'irrigation irrigate water', 'crop cultivation agriculture farming farm', 'farmer cultivator peasant',
 'forest tree wood', 'animal wildlife cattle', 'disease illness sick health', 'woman women female girl lady', 'man men male', 'child children kid', 'marriage marry wedding', 'caste class', 'equality equal', 'inequality unequal disparity discrimination',
 'freedom independence liberty liberation', 'nation country', 'law act legislation rule', 'court judiciary', 'trade commerce business', 'merchant trader businessman', 'factory warehouse industry', 'goods product commodity merchandise', 'price cost', 'sell sale market',
 'dangerous harmful destructive', 'destroy damage ruin', 'god deity', 'religion religious faith', 'temple shrine', 'idol statue image', 'permission permit licence license consent allow', 'monopoly exclusive', 'peak summit', 'mountain hill', 'sea ocean', 'soil land', 'fertile fertility', 'hot temperature heat warm', 'cold cool',
 'protect safeguard guard protection conserve conservation security safe', 'plant planting sow sapling', 'remove eradicate eliminate abolish', 'selection recruit recruitment appoint select choose', 'exam examination test', 'advise advice recommend suggest', 'person human individual', 'deposit saving save', 'customer client', 'transfer send move', 'valuable jewel', 'locker safe',
 'transport navigation shipping', 'ability able capable', 'ask tell told order demand', 'move shift migrate', 'fish fishery', 'flood flooding', 'percent percentage', 'km kilometre kilometer', 'cm centimetre centimeter', 'metre meter', 'shift move change', 'son boy', 'prime chief', 'cannon gun canon', 'weapon arm firearm gun', 'purdah veil', 'salvation moksha', 'liquor alcohol alcoholism', 'untouchability untouchable', 'scheme programme program yojana plan project', 'house home shelter housing'
];
var ANT = [['oppose','encourage'],['increase','reduce'],['north','south'],['east','west'],['high','low'],['summer','winter'],['import','export'],['birth','death'],['monotheism','polytheism'],['civil','criminal'],['rich','poor'],['minimum','maximum'],['oldest','recent']];

function stem(w) {
  if (/^\d/.test(w) || w.length < 4) return w;
  var s = w.replace(/'s$/, '');
  if (/sses$/.test(s)) s = s.slice(0, -2); else if (/ies$/.test(s) && s.length > 4) s = s.slice(0, -3) + 'y';
  else if (/(ch|sh|x|ss)es$/.test(s)) s = s.slice(0, -2); else if (/[^su]s$/.test(s)) s = s.slice(0, -1);
  var r = [[/isations?$|izations?$/, 'ize'], [/ising$|izing$/, 'ize'], [/ised$|ized$/, 'ize'], [/ise$/, 'ize'], [/ations?$/, 'ate'], [/ments?$/, ''], [/ness$/, ''], [/ingly$/, ''], [/ing$/, ''], [/edly$/, ''], [/ied$/, 'y'], [/ed$/, ''], [/ly$/, ''], [/ful$/, ''], [/ern$/, ''], [/ors?$/, 'e'], [/ive$/, '']];
  for (var i = 0; i < r.length; i++) if (r[i][0].test(s)) { var t = s.replace(r[i][0], r[i][1]); if (t.length >= 4) { s = t; break; } }
  s = s.replace(/([bdgklmnprt])\1$/, '$1');
  if (s.length > 4) s = s.replace(/e$/, '');
  return s;
}
var CANON = {};
GROUPS.forEach(function (g) { var ws = g.split(' '); var c = stem(ws[0]); ws.forEach(function (w) { var k = stem(w); (CANON[k] = CANON[k] || []).push(c); }); });
var ANTI = {};
ANT.forEach(function (p) { var a = stem(p[0]), b = stem(p[1]); (ANTI[a] = ANTI[a] || []).push(b); (ANTI[b] = ANTI[b] || []).push(a); });
var WEAKS = {}; Object.keys(WEAK).forEach(function (w) { WEAKS[stem(w)] = 1; });

function norm(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/(\d),(?=\d)/g, '$1').replace(/%/g, ' percent ')
    .replace(/n't\b/g, 'nt').replace(/'s\b/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function numbers(ws) { /* "seventeen fifty seven", "one thousand eight hundred and nine", "eighty two" */
  var out = [], c = -1, tot = 0, big = 0;
  function end() { if (c >= 0 || tot) out.push(String(tot + Math.max(0, c))); c = -1; tot = 0; big = 0; }
  for (var i = 0; i < ws.length; i++) {
    var w = ws[i], v = NUM[w];
    if (w === 'and' && big && NUM[ws[i + 1]] !== undefined) continue;
    if (w === 'hundred' && c > 0 && c < 100) { c *= 100; big = 1; continue; }
    if (w === 'thousand' && c > 0) { tot += c * 1000; c = -1; big = 1; continue; }
    if (v === undefined) { end(); out.push(w); continue; }
    if (c < 0) { c = v; if (!tot) big = 0; }
    else if (c >= 100 && c % 100 === 0 && v > 0 && v < 100) c += v;
    else if (c % 100 >= 20 && c % 10 === 0 && v > 0 && v < 10) c += v;
    else if (c >= 13 && c <= 20 && v >= 10 && !tot) c = c * 100 + v;
    else { end(); c = v; }
    big = c >= 100 && c % 100 === 0 ? 1 : 0;
  }
  end(); return out;
}
function rawTokens(t) { return numbers(norm(t).split(' ').filter(Boolean)); }
var cache = {};
function phon(w) {
  if (cache[w]) return cache[w];
  var s = w.replace(/ph/g, 'f').replace(/sh/g, 's').replace(/([tdbgkj])h/g, '$1').replace(/tch/g, 'c').replace(/ch/g, 'C').replace(/ck/g, 'k').replace(/c([eiy])/g, 's$1').replace(/[cq]/g, 'k').replace(/C/g, 'c').replace(/w/g, 'v').replace(/z/g, 's').replace(/x/g, 'ks').replace(/y/g, 'i').replace(/(.)\1+/g, '$1');
  s = s.charAt(0).replace(/[aeiou]/, 'a') + s.slice(1).replace(/[aeiouh]/g, '');
  return (cache[w] = s.replace(/(.)\1+/g, '$1'));
}
function lev(a, b) {
  var m = a.length, n = b.length, p = [], i, j; if (Math.abs(m - n) > 4) return 99;
  for (j = 0; j <= n; j++) p[j] = j;
  for (i = 1; i <= m; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= n; j++) { var x = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = x; } }
  return p[n];
}
var NPRE = /^(il|un|in|im|ir|non|dis|anti|mis)$/;
function negPair(a, b) { var l = a.length > b.length ? a : b, s = l === a ? b : a; return l !== s && l.slice(-s.length) === s && NPRE.test(l.slice(0, l.length - s.length)); }
function same(k, w) { /* key token vs answer word token; both {w,s} */
  if (k.s === w.s) return true;
  if (/^\d/.test(k.w) || /^\d/.test(w.w)) return false;
  var a = CANON[k.s], b = CANON[w.s];
  if (a && b) for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) >= 0) return true;
  if (negPair(k.w, w.w) || negPair(k.s, w.s)) return false;
  if (k.w.length < 4 || w.w.length < 3) return false;
  var L = Math.max(k.w.length, w.w.length), d = lev(k.w, w.w);
  if (L >= 5 && 1 - d / L >= 0.79) return true;
  var pk = phon(k.w), pw = phon(w.w);
  if (pk === pw && pk.length >= 3) return true;
  return L >= 8 && 1 - d / L >= 0.66 && lev(pk, pw) <= 1 && pk.length >= 5 && pk[0] === pw[0];
}
function tok(t) { return rawTokens(t).map(function (w) { return {w: w, s: stem(w)}; }); }
function content(t) { var seen = {}; return tok(t).filter(function (x) { if (STOP[x.w] || (x.w.length < 2 && !/\d/.test(x.w)) || seen[x.s]) return false; seen[x.s] = 1; return true; }); }
function answerTokens(t) {
  var a = tok(t), out = [];
  a.forEach(function (x, i) { out.push(x); });
  /* speech often splits names: "juna gad". Keep joined pairs beside the words. */
  out.joined = a.map(function (x, i) { var n = a[i + 1]; return n && !/^\d/.test(x.w + n.w) && (x.w + n.w).length >= 6 ? {w: x.w + n.w, s: stem(x.w + n.w)} : null; });
  return out;
}
function keysOf(text, qset, df) {
  var caps = {}; (text.match(/[A-Z][a-z]+/g) || []).forEach(function (c, i) { caps[c.toLowerCase()] = 1; });
  var first = (text.match(/^[A-Z][a-z]+/) || [''])[0].toLowerCase();
  return content(text).map(function (k) {
    var w = 1; if (/^\d/.test(k.w)) w = 1.4; else if (caps[k.w] && k.w !== first) w = 1.35;
    if (WEAKS[k.s]) w = 0.45;
    if (qset && qset[k.s]) w = Math.min(w, 0.3);
    if (df && df[k.s] > 1) w /= Math.sqrt(df[k.s]);
    return {w: k.w, s: k.s, wt: w};
  });
}
function coverage(keys, ans, win, qset) {
  if (!keys.length || !ans.length) return 0;
  var tot = 0; keys.forEach(function (k) { tot += k.wt; });
  var hits = keys.map(function (k) { var h = []; ans.forEach(function (a, i) { if (qset && qset[a.s] && a.s !== k.s) return; if (same(k, a) || (ans.joined[i] && k.w.length >= 6 && same(k, ans.joined[i]))) h.push(i); }); return h; });
  var best = 0;
  hits.forEach(function (h) { h.forEach(function (st) {
    var sum = 0; hits.forEach(function (g, j) { if (g.some(function (p) { return p >= st && p < st + win; })) sum += keys[j].wt; });
    if (sum > best) {
      /* wrong-way answers: "supported idol worship" for "opposed idol worship" */
      var bad = false, seg = ans.slice(Math.max(0, st - 3), st + Math.min(win, 9));
      keys.forEach(function (k, j) { if (hits[j].length) return; var cs = CANON[k.s] || [k.s]; cs.forEach(function (c) { (ANTI[c] || []).forEach(function (op) { if (seg.some(function (a) { return a.s === op || (CANON[a.s] || []).indexOf(op) >= 0; })) bad = true; }); }); });
      if (!bad) best = sum;
    }
  }); });
  return best / tot;
}
function negated(text) { return rawTokens(text).some(function (w) { return NEG[w]; }); }
function need(m, n) { return Math.min(n, m === 5 ? 5 : m === 10 ? 10 : m * 2); }

function letterOf(t) {
  var s = ' ' + norm(t) + ' ', m, last = -1;
  var re = /\b(?:options?|answer|choice|letter)\s+(?:is\s+)?(?:option\s+)?(a|ay|hey|eh|b|be|bee|c|see|sea|si|d|dee|the|de|1|2|3|4|one|two|to|three|four|for)\b/g;
  while ((m = re.exec(s))) last = {a:0,ay:0,hey:0,eh:0,b:1,be:1,bee:1,c:2,see:2,sea:2,si:2,d:3,dee:3,the:3,de:3,1:0,one:0,2:1,two:1,to:1,3:2,three:2,4:3,four:3,'for':3}[m[1]];
  if (last < 0) { m = s.trim().match(/^(a|b|bee|c|d|dee)$/); if (m) last = {a:0,b:1,bee:1,c:2,d:3,dee:3}[m[1]]; }
  return last;
}
/* how alike two short phrases sound, 0 to 1, however the words were split */
function sound(a, b) {
  a = norm(a).replace(/^(the|sir|dr) /, '').replace(/ /g, ''); b = norm(b).replace(/^(the|it is|it was|its|answer is) /, '').replace(/ /g, ''); if (a.length < 4 || b.length < 3) return 0;
  var L = Math.max(a.length, b.length), x = 1 - full(a, b) / L, pa = phon(a), pb = phon(b), y = Math.min(pa.length, pb.length) < 3 ? 0 : 1 - full(pa, pb) / Math.max(pa.length, pb.length);
  return Math.max(0, x * 0.5 + y * 0.5);
}
function full(a, b) { var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(t + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } } return p[b.length]; }
function pickOption(q, text) {
  var l = letterOf(text); if (l >= 0 && l < q.o.length) return l;
  var full = ' ' + numbers(norm(text).split(' ')).join(' ') + ' ', bi = -1, bl = 0;
  q.o.forEach(function (o, i) { var n = ' ' + numbers(norm(o).replace(/^the /, '').split(' ')).join(' ') + ' '; if (full.indexOf(n) >= 0 && n.length > bl) { bl = n.length; bi = i; } });
  if (bi >= 0) return bi;
  var ans = answerTokens(text), qs = {}, best = -1, bs = 0, second = 0;
  if (!ans.length) return -1;
  var df = {}; q.o.forEach(function (o) { content(o).forEach(function (k) { df[k.s] = (df[k.s] || 0) + 1; }); });
  q.o.forEach(function (o, i) { var k = keysOf(o, qs, null); k.forEach(function (x) { if (df[x.s] > 1) x.wt *= 0.12; }); var c = coverage(k, ans, 12); if (c > bs) { second = bs; bs = c; best = i; } else if (c > second) second = c; });
  if (bs >= 0.45 && bs - second > 0.1) return best;
  best = -1; bs = 0; second = 0; q.o.forEach(function (o, i) { var c = sound(o, text); if (c > bs) { second = bs; bs = c; best = i; } else if (c > second) second = c; });
  return bs >= 0.55 && bs - second > 0.12 ? best : -1;
}
function grade(q, text) {
  var r = {max: q.m, marks: 0, hit: [], miss: [], words: norm(text).split(' ').filter(Boolean).length};
  if (q.k === 'mcq') {
    r.pick = pickOption(q, text); r.marks = r.pick === q.c ? q.m : 0; r.model = q.o[q.c]; r.letter = 'ABCDEF'[q.c]; return r;
  }
  var ans = answerTokens(text), qset = {}; content(q.q).forEach(function (k) { qset[k.s] = 1; });
  /* only the question repeated back: no marks */
  var qk = Object.keys(qset), said = {}; content(text).forEach(function (k) { said[k.s] = 1; });
  if (qk.length > 1 && Object.keys(said).every(function (k) { return qset[k]; }) && qk.filter(function (k) { return said[k]; }).length >= qk.length * 0.8) { r.miss = q.a ? [q.a[0]] : (q.pts || []).map(function (p, i) { return i; }); r.model = q.a && q.a[0]; r.need = need(q.m, (q.pts || []).length); return r; }
  if (q.a) {
    var ok = q.a.some(function (alt) {
      var k = keysOf(alt, qset, null); if (!k.length) return norm(text).indexOf(norm(alt)) >= 0;
      if (k.every(function (x) { return x.wt <= 0.3; })) k.forEach(function (x) { x.wt = 1; });
      return coverage(k, ans, 40, qset) >= (k.length <= 2 ? 0.5 : k.length <= 5 ? (/ and /.test(alt) ? 0.6 : 0.52) : 0.4);
    });
    /* names the phone spelt its own way: "porton over" for Porto Nova */
    if (!ok && r.words <= 6) ok = q.a.some(function (alt) { return alt.split(' ').length <= 4 && !/\d/.test(alt) && sound(alt, text) >= 0.6; });
    if (ok && negated(text) && !q.a.some(negated) && r.words < 9) ok = false;
    r.marks = ok ? q.m : 0; r.model = q.a[0]; (ok ? r.hit : r.miss).push(q.a[0]); return r;
  }
  var pts = q.pts || [], df = {}; pts.forEach(function (p) { content(p).forEach(function (k) { df[k.s] = (df[k.s] || 0) + 1; }); });
  pts.forEach(function (p, i) {
    var k = keysOf(p, qset, df); if (!k.length) k = keysOf(p, null, null);
    var n = k.length, c = coverage(k, ans, Math.max(9, Math.round(n * 2.4)), qset);
    (c >= (n <= 3 ? 0.5 : n <= 6 ? 0.48 : 0.4) ? r.hit : r.miss).push(i);
  });
  var nd = need(q.m, pts.length) || 1;
  r.need = nd; r.marks = Math.min(q.m, Math.round(Math.min(r.hit.length, nd) * q.m / nd * 2) / 2);
  return r;
}

/* ---------- voice commands ---------- */
var FILL = /^(in|and|please|ok|okay|hey|guru|tutor|can you|could you|i want to|i want|let us|lets|go to|open|show me|take me to|start|select|choose|tap|press|click)\s+/;
function cmdNorm(t) { var s = numbers(norm(t).split(' ')).join(' '), p; do { p = s; s = s.replace(FILL, '').replace(/\s+(please|now|button|guru)$/, ''); } while (s !== p); return s.replace(/^(the|a|my)\s+/, ''); }
function fuzzyEq(a, b) { if (a === b) return true; if (a.length < 6 || b.length < 6) return false; if (/\d/.test(a + b) && a.replace(/\D/g, '') !== b.replace(/\D/g, '')) return false; return 1 - lev(a, b) / Math.max(a.length, b.length) >= 0.84; }
/* list: [{say:['next question','next'], ...}] ; strict = student is answering */
function matchCommand(text, list, strict) {
  var full = numbers(norm(text).split(' ')).join(' '), s = cmdNorm(text), i, j;
  if (!s && !full) return null;
  for (i = 0; i < list.length; i++) for (j = 0; j < list[i].say.length; j++) { var p = numbers(norm(list[i].say[j]).split(' ')).join(' '); if (full === p || s === p || (cmdNorm(p) && s === cmdNorm(p))) return list[i]; }
  for (i = 0; i < list.length; i++) for (j = 0; j < list[i].say.length; j++) if (fuzzyEq(s, cmdNorm(list[i].say[j]))) return list[i];
  if (s.split(' ').length > 9) return null;
  var best = null, bs = 0, sec = 0;
  if (!/\d/.test(s) && s.split(' ').length <= 4) {
    list.forEach(function (c) { var m = 0; c.say.forEach(function (p) { p = norm(p); if (/\d/.test(p) || (strict && p.split(' ').length < 2)) return; m = Math.max(m, sound(p, s), sound(p, norm(text))); }); if (m > bs) { if (best && best.say[0] !== c.say[0]) sec = bs; bs = m; best = c; } else if (m > sec && best && best.say[0] !== c.say[0]) sec = m; });
    if (bs >= (strict ? 0.64 : 0.58) && bs - sec >= 0.06) return best;
  }
  if (strict) return null; best = null; bs = 0;
  list.forEach(function (c) { if (!c.loose) return; c.say.forEach(function (p) { var k = keysOf(p, null, null); var v = coverage(k, answerTokens(s), 12); if (v > bs) { bs = v; best = c; } }); });
  return bs >= 0.6 ? best : null;
}
var SUBMIT = /\s*\b((?:submit|summit|submitted)(?: (?:the|my|this|an|a))? (?:answers?|ansa|onset|and sir)|submit it|check my answer|check the answer|that is my answer|i am done|i have finished|i'?m done)\s*$/i;
function splitSubmit(text) { var m = text.match(SUBMIT); return m ? {text: text.slice(0, m.index), submit: true} : {text: text, submit: false}; }

root.Engine = {grade: grade, need: need, norm: norm, content: content, keysOf: keysOf, coverage: coverage, answerTokens: answerTokens, matchCommand: matchCommand, splitSubmit: splitSubmit, pickOption: pickOption, sound: sound, stem: stem, numbers: numbers};
if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
