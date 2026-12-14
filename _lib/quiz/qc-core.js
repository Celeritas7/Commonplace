/* Commonplace quiz QC core — shared by the review page (_lib/quiz/qc.html) and the CI check
   (tests/quiz-bank-lint.cjs), so the warnings you see on the page are the ones CI prints.

   CPQC.qid(path, q)      stable question ID: bank path + '#' + a hash of the question's content.
                          `sec` is left out, so moving a question to another section keeps its verdict.
                          _lib/quiz/quiz.js has a copy of qid() for the ⚑ Report button; a test keeps them equal.
   CPQC.lintBank(bank)    automatic checks for one bank → [{ i, level: 'error'|'warn', code, msg }]
                          i is the question's index in the bank (-1 for the bank as a whole).
   CPQC.CODES             what each code means.

   Plain JS, no dependencies. Works in the browser (window.CPQC) and in Node (module.exports). */
(function (root) {
  'use strict';

  /* ---------------- stable IDs ---------------- */
  function canon(v, top) {
    if (Array.isArray(v)) return '[' + v.map(function (x) { return canon(x, false); }).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).filter(function (k) { return !(top && k === 'sec') && v[k] !== undefined; }).sort()
        .map(function (k) { return JSON.stringify(k) + ':' + canon(v[k], false); }).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  function hash(s) {   // FNV-1a, 32 bit, over UTF-16 code units
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function qid(path, q) { return path + '#' + hash(canon(q, true)); }

  /* ---------------- text helpers ---------------- */
  function strip(s) {
    return String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  }
  var STOP = {}; ('a an the to of in on at is are be it its and or for by with as that this from into than then when which ' +
    'what one each your you their there these those not do does also').split(' ').forEach(function (w) { STOP[w] = 1; });
  function words(s) { return (strip(s).toLowerCase().match(/[a-z0-9_]+/g) || []).filter(function (w) { return !STOP[w]; }); }
  function trigrams(s) { s = ' ' + strip(s).toLowerCase() + ' '; var o = {}; for (var i = 0; i < s.length - 2; i++) o[s.substr(i, 3)] = 1; return o; }
  function similar(a, b) {
    var wa = words(a), wb = words(b), sa = {}, sb = {}, inter = 0, uni = 0, k;
    wa.forEach(function (w) { sa[w] = 1; }); wb.forEach(function (w) { sb[w] = 1; });
    for (k in sa) { uni++; if (sb[k]) inter++; } for (k in sb) if (!sa[k]) uni++;
    var jac = uni ? inter / uni : 0;
    var ta = trigrams(a), tb = trigrams(b), na = 0, nb = 0, both = 0;
    for (k in ta) { na++; if (tb[k]) both++; } for (k in tb) nb++;
    var dice = na + nb ? 2 * both / (na + nb) : 0;
    // word overlap decides; letter overlap only counts for longer meanings, where it catches rewordings
    return { score: Math.max(jac, wa.length >= 3 && wb.length >= 3 ? dice : 0), hit: jac >= 0.6 || (wa.length >= 3 && wb.length >= 3 && dice >= 0.8) };
  }
  function pairsOf(q) {
    if (Array.isArray(q.pairs)) return q.pairs.map(function (p) { return [String(p[0]), String(p[1])]; });
    if (q.pairs && typeof q.pairs === 'object') return Object.keys(q.pairs).map(function (k) { return [k, String(q.pairs[k])]; });
    return null;
  }

  /* names a match term makes or uses: assigned names, called names, things with a dot,
     snake_case / digits, and single letters (x, y, b). 'a' and 'I' are skipped: in English they are words. */
  function namesIn(term) {
    var t = strip(term), out = {}, m, re = /[A-Za-z_][A-Za-z0-9_]*/g;
    while ((m = re.exec(t))) {
      var w = m[0], before = t.charAt(m.index - 1), after = t.slice(m.index + w.length).replace(/^\s+/, '');
      var nameish = (w.length === 1 && !/^[aAI]$/.test(w)) || /_|\d/.test(w) || /[a-z][A-Z]/.test(w) ||
        before === '.' || /^[.(\[]/.test(after) || /^=(?!=)/.test(after) || /^(\+|-|\*|\/)=/.test(after);
      if (nameish) out[w] = 1;
    }
    return out;
  }
  function tokensIn(s) { var o = {}; (strip(s).match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).forEach(function (w) { o[w] = 1; }); return o; }
  var ORDER_WORDS = /\b(then|untouched|still|again|after)\b/i;

  function gapsIn(s) { var re = /\{\{\s*(\d+)\s*\}\}/g, m, o = []; while ((m = re.exec(String(s)))) o.push(+m[1]); return o; }

  /* content minus the explanation: two questions with the same body are the same question */
  function body(q) { var c = {}; Object.keys(q).forEach(function (k) { if (k !== 'sec' && k !== 'why') c[k] = q[k]; }); return canon(c, false); }

  var CODES = {
    'bad-type':        ['error', 'Unknown question type (the quiz skips it)'],
    'bad-answer':      ['error', 'mcq answer is not a valid option index'],
    'few-options':     ['error', 'mcq needs at least two options'],
    'blank-option':    ['error', 'mcq has an empty option'],
    'dup-option':      ['error', 'mcq has two identical options'],
    'gap-count':       ['error', 'fill: number of {{n}} gaps differs from blanks.length'],
    'gap-numbers':     ['error', 'fill: gaps are not numbered 1..n'],
    'no-gap-text':     ['error', 'fill has no code or text'],
    'blank-answer':    ['error', 'fill has an empty blank answer'],
    'few-pairs':       ['error', 'match needs at least two pairs'],
    'dup-meaning':     ['error', 'match has two identical meanings'],
    'dup-term':        ['error', 'match has two identical terms'],
    'dup-question':    ['error', 'same question appears twice in the bank'],
    'bank-load':       ['error', 'bank did not load as a list'],
    'case-option':     ['warn',  'mcq has two options that differ only in case'],
    'no-why':          ['warn',  'mcq has no explanation (why)'],
    'no-ask':          ['warn',  'question has no ask text'],
    'cross-name':      ['warn',  'match meaning mentions a name that only appears in a different term'],
    'order-word':      ['warn',  'match meaning depends on order (then / untouched / still / again / after), but the terms are shuffled'],
    'similar-meaning': ['warn',  'two meanings in one match set are very similar'],
    'near-dup':        ['warn',  'same ask and code as another question']
  };

  function lintBank(bank) {
    var out = [];
    function add(i, code, msg) { out.push({ i: i, level: CODES[code][0], code: code, msg: msg || CODES[code][1] }); }
    if (!Array.isArray(bank)) { add(-1, 'bank-load'); return out; }
    var seen = {}, seenAsk = {};
    bank.forEach(function (q, i) {
      if (!q || typeof q !== 'object') { add(i, 'bad-type', 'Entry is not an object'); return; }
      if (!/^(mcq|fill|match)$/.test(q.type)) { add(i, 'bad-type', 'Unknown question type ' + JSON.stringify(q.type) + ' (the quiz skips it)'); return; }
      if (!strip(q.ask || q.q)) add(i, 'no-ask');

      var b = body(q);
      if (seen[b] != null) add(i, 'dup-question', 'Same question as #' + (seen[b] + 1));
      else {
        seen[b] = i;
        var ak = q.type + '|' + strip(q.ask).toLowerCase() + '|' + String(q.code || q.text || '').replace(/\s+/g, ' ').trim();
        if (String(q.code || q.text || '').trim() && seenAsk[ak] != null) add(i, 'near-dup', 'Same ask and code as #' + (seenAsk[ak] + 1));
        else if (seenAsk[ak] == null) seenAsk[ak] = i;
      }

      if (q.type === 'mcq') {
        var opts = Array.isArray(q.options) ? q.options : [];
        if (opts.length < 2) add(i, 'few-options');
        if (typeof q.answer !== 'number' || q.answer % 1 || q.answer < 0 || q.answer >= opts.length)
          add(i, 'bad-answer', 'answer ' + JSON.stringify(q.answer) + ' is not an index into ' + opts.length + ' options');
        var exact = {}, loose = {};
        var plain = q.html === false;   // options shown as text: '<function greet>' is an option, not a tag
        opts.forEach(function (o, n) {
          var t = plain ? String(o == null ? '' : o).replace(/\s+/g, ' ').trim() : strip(o);
          if (!t) { add(i, 'blank-option', 'Option ' + (n + 1) + ' is empty'); return; }
          if (exact[t] != null) add(i, 'dup-option', 'Options ' + (exact[t] + 1) + ' and ' + (n + 1) + ' are both "' + t + '"');
          else if (!plain && loose[t.toLowerCase()] != null) add(i, 'case-option', 'Options ' + (loose[t.toLowerCase()] + 1) + ' and ' + (n + 1) + ' differ only in case');
          exact[t] = n; if (loose[t.toLowerCase()] == null) loose[t.toLowerCase()] = n;
        });
        if (!strip(q.why)) add(i, 'no-why');
      }

      if (q.type === 'fill') {
        var src = typeof q.code === 'string' ? q.code : typeof q.text === 'string' ? q.text : null;
        if (src == null) { add(i, 'no-gap-text'); return; }
        var gaps = gapsIn(src), uniq = gaps.filter(function (g, n) { return gaps.indexOf(g) === n; }).sort(function (x, y) { return x - y; });
        var blanks = Array.isArray(q.blanks) ? q.blanks : [];
        if (uniq.length !== blanks.length) add(i, 'gap-count', uniq.length + ' gap' + (uniq.length === 1 ? '' : 's') + ' in the ' + (typeof q.code === 'string' ? 'code' : 'text') + ', ' + blanks.length + ' in blanks');
        if (uniq.some(function (g, n) { return g !== n + 1; }) || gaps.length !== uniq.length) add(i, 'gap-numbers', 'Gaps are numbered ' + gaps.join(', ') + '; expected 1..' + uniq.length + ', each once');
        blanks.forEach(function (bl, n) {
          var a = typeof bl === 'string' ? bl : bl && typeof bl.a === 'string' ? bl.a : '';
          if (!a.trim()) add(i, 'blank-answer', 'Blank ' + (n + 1) + ' has no answer');
        });
      }

      if (q.type === 'match') {
        var ps = pairsOf(q);
        if (!ps || ps.length < 2) { add(i, 'few-pairs'); return; }
        var terms = {}, means = {};
        ps.forEach(function (p, n) {
          var tk = strip(p[0]), mk = strip(p[1]).toLowerCase();
          if (terms[tk] != null) add(i, 'dup-term', 'Terms ' + (terms[tk] + 1) + ' and ' + (n + 1) + ' are both "' + tk + '"'); else terms[tk] = n;
          if (means[mk] != null) add(i, 'dup-meaning', 'Meanings for "' + ps[means[mk]][0] + '" and "' + p[0] + '" are the same'); else means[mk] = n;
        });
        var names = ps.map(function (p) { return namesIn(p[0]); }), own = ps.map(function (p) { return tokensIn(p[0]); });
        var quoted = ps.map(function (p) { return (strip(p[0]).match(/"[^"]*"|'[^']*'/g) || []).join(' '); });   // ".strip("ab")" covers a and b
        ps.forEach(function (p, n) {
          var mt = strip(p[1]), ow = ORDER_WORDS.exec(mt);
          if (ow) add(i, 'order-word', '"' + p[0] + '" → "' + mt + '" uses "' + ow[1] + '", which needs the other lines in order');
          var reported = {};
          (mt.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).forEach(function (w) {
            if (own[n][w] || reported[w] || quoted[n].indexOf(w) >= 0) return;
            for (var o = 0; o < ps.length; o++) {
              if (o !== n && names[o][w]) {
                reported[w] = 1;
                add(i, 'cross-name', '"' + p[0] + '" → "' + mt + '" mentions ' + w + ', which only appears in "' + ps[o][0] + '"');
                break;
              }
            }
          });
        });
        for (var x = 0; x < ps.length; x++) for (var y = x + 1; y < ps.length; y++) {
          if (strip(ps[x][1]).toLowerCase() === strip(ps[y][1]).toLowerCase()) continue;   // already an error
          var sc = similar(ps[x][1], ps[y][1]);
          if (sc.hit) add(i, 'similar-meaning', '"' + ps[x][0] + '" and "' + ps[y][0] + '" have similar meanings: "' + strip(ps[x][1]) + '" / "' + strip(ps[y][1]) + '"');
        }
      }
    });
    return out;
  }

  var api = { qid: qid, hash: hash, canon: canon, strip: strip, similar: similar, lintBank: lintBank, CODES: CODES, pairsOf: pairsOf };
  root.CPQC = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
