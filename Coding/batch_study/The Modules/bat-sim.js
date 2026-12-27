/* bat-sim.js — steps through a .bat file on a pretend PC. Nothing real is run and nothing is saved.
   No page code in here: a page draws what state() returns.

     var sim = BAT_SIM.start(src, { path, drive, attrs, args, vars, now, programs });
     sim.step()        run the next command       sim.back()   undo the last step or answer
     sim.run()         run to the end, or until the script waits for the reader
     sim.answer(text)  reply to SET /P, PAUSE, CHOICE or a Y/N question
     sim.reset()       start again                sim.state()  what to draw (see view())

   path      where the script lives, default C:\Work\script.bat (this is what %~dp0 is made from)
   drive     { Work: { 'a.txt': 'text', logs: {} } }    text = a file, {} = a folder
   attrs     { 'C:\\Work\\a.txt': 'HR' }
   quietKeys true leaves typed answers out of the window, as when input is piped in (for the test against real cmd)
  programs  { git: function (args, api) { api.out('line'); return 0; } }    stand-ins for real programs

   The order cmd works in, which is what makes batch files surprising, is kept:
     1. a line, or a whole ( ) block, is read and every %name% in it is filled in      expand()
     2. it is cut into commands: & && || | > ( ) and ^                                 Parser
     3. each command runs; only now are %%i and !name! filled in                       exec()
   back() replays the script from the start, so everything below must give the same result every time. */
(function () {
  'use strict';
  var MAX_RUN = 5000, MAX_DEPTH = 200, MAX_OUT = 2000;
  var BAD = 'The syntax of the command is incorrect.', NOPATH = 'The system cannot find the path specified.', NOFILE = 'The system cannot find the file specified.';
  /* real programs and commands this file does not act out: say so instead of claiming Windows does not know them */
  var REAL = /^(git|python|py|pip|node|npm|npx|code|powershell|pwsh|cmd|notepad|explorer|calc|mspaint|ping|curl|tar|robocopy|tree|tasklist|taskkill|shutdown|net|ipconfig|systeminfo|whoami|hostname|where|reg|sc|schtasks|wmic|chcp|mode|assoc|ftype|path|prompt|mklink|fc|comp|format|diskpart|sfc|chkdsk|subst|label|vol|verify|clip|msg|rundll32|msiexec|java|javac|gcc|g\+\+|dotnet|ffmpeg|winget|conda|docker|ssh|scp)$/i;

  /* ================= the pretend drive ================= */
  function folder() { return { d: true, ch: Object.create(null), at: '' }; }
  function file(text, at) { return { d: false, text: text || '', at: at || 'A' }; }
  function key(d, name) {
    var lo = name.toLowerCase(), ks = Object.keys(d.ch);
    for (var i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === lo) return ks[i];
    return null;
  }
  function node(fs, segs) {
    var n = fs;
    for (var i = 0; i < segs.length; i++) { var k = n.d ? key(n, segs[i]) : null; if (k == null) return null; n = n.ch[k]; }
    return n;
  }
  function real(fs, segs) {   // the same path with the capitals the drive uses
    var n = fs, out = [];
    for (var i = 0; i < segs.length; i++) { var k = n && n.d ? key(n, segs[i]) : null; out.push(k == null ? segs[i] : k); n = k == null ? null : n.ch[k]; }
    return out;
  }
  function pathOf(segs) { return 'C:\\' + segs.join('\\'); }
  function unq(s) { return String(s).replace(/"/g, ''); }
  function resolve(raw, cwd) {   // null: another drive
    var s = unq(raw).trim().replace(/\//g, '\\'), segs, out = [], m = /^([a-z]):(.*)$/i.exec(s);
    if (m) { if (m[1].toLowerCase() !== 'c') return null; s = m[2]; }
    segs = s[0] === '\\' ? s.split('\\') : cwd.concat(s.split('\\'));
    segs.forEach(function (p) { if (p === '' || p === '.') return; if (p === '..') out.pop(); else out.push(p.replace(/[. ]+$/, '') || p); });
    return out;
  }
  function put(fs, segs, n) { var p = node(fs, segs.slice(0, -1)), name = segs[segs.length - 1], k = key(p, name); p.ch[k == null ? name : k] = n; }
  function cut(fs, segs) { var p = node(fs, segs.slice(0, -1)); delete p.ch[key(p, segs[segs.length - 1])]; }
  function clone(n) {
    if (!n.d) return file(n.text, n.at);
    var f = folder(); Object.keys(n.ch).forEach(function (k) { f.ch[k] = clone(n.ch[k]); }); return f;
  }
  function wild(s) { return /[*?]/.test(s); }
  function matcher(pat) {
    if (pat === '*.*') pat = '*';
    var re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
    return function (n) { return re.test(n); };
  }
  function names(d, pat) {
    var ok = pat == null ? function () { return true; } : matcher(pat);
    return Object.keys(d.ch).filter(ok).sort(function (a, b) { a = a.toLowerCase(); b = b.toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; });
  }
  function build(o) {
    var f = folder();
    Object.keys(o || {}).forEach(function (k) { f.ch[k] = typeof o[k] === 'string' ? file(o[k].replace(/\r?\n/g, '\r\n')) : build(o[k]); });
    return f;
  }
  function flat(fs) {
    var out = [];
    (function walk(d, segs) { names(d).forEach(function (k) { var n = d.ch[k], s = segs.concat(k); out.push({ path: pathOf(s), dir: n.d, text: n.d ? '' : n.text, at: n.at }); if (n.d) walk(n, s); }); })(fs, []);
    return out;
  }
  function linesOf(text) { var l = text.replace(/\r/g, '').split('\n'); if (l[l.length - 1] === '') l.pop(); return l; }
  function padL(s, n) { s = String(s); while (s.length < n) s = ' ' + s; return s; }
  function two(n) { return n < 10 ? '0' + n : String(n); }

  /* ================= variables ================= */
  function getVar(S, name) {
    var u = name.toUpperCase();
    if (S.env[u]) return S.env[u].v;
    if (u === 'CD') return pathOf(S.cwd);
    if (u === 'ERRORLEVEL') return String(S.level);
    if (u === 'DATE') return S.date;
    if (u === 'TIME') return S.time;
    if (u === 'RANDOM') { S.seed = (S.seed * 214013 + 2531011) % 4294967296; return String(Math.floor(S.seed / 65536) % 32768); }
    return null;
  }
  function setVar(S, name, v) {
    var u = name.toUpperCase();
    if (v === '') delete S.env[u];
    else S.env[u] = { n: S.env[u] ? S.env[u].n : name, v: v };
  }
  function copyEnv(e) { var o = Object.create(null); Object.keys(e).forEach(function (k) { o[k] = e[k]; }); return o; }
  function slice(v, spec) {   // the part after the colon: ~start,length  or  find=replace
    var m = /^~\s*(-?\d+)?\s*(?:,\s*(-?\d+))?/.exec(spec);
    if (m) {
      var a = +(m[1] || 0), len = v.length, b;
      a = a < 0 ? Math.max(0, len + a) : Math.min(a, len);
      b = m[2] == null ? len : +m[2] < 0 ? len + +m[2] : a + +m[2];
      return v.slice(a, Math.max(a, b));
    }
    var eq = spec.indexOf('=', 1); if (eq < 0) return v;
    var from = spec.slice(0, eq), to = spec.slice(eq + 1), lo = v.toLowerCase();
    if (from[0] === '*') { var at = lo.indexOf(from.slice(1).toLowerCase()); return at < 0 ? v : to + v.slice(at + from.length - 1); }
    var out = '', i = 0, j; from = from.toLowerCase();
    while ((j = lo.indexOf(from, i)) >= 0) { out += v.slice(i, j) + to; i = j + from.length; }
    return out + v.slice(i);
  }
  function tilde(S, val, mods, full) {   // %~dp0, %%~nxF ...
    val = val.replace(/^"([\s\S]*?)"?$/, '$1'); mods = mods.toLowerCase();
    if (!mods) return val;
    var segs = full || resolve(val, S.cwd) || [], n = node(S.fs, segs), last = segs[segs.length - 1] || '', dot = last.lastIndexOf('.'), out = '';
    segs = real(S.fs, segs); last = segs[segs.length - 1] || '';
    var dir = /\\$/.test(val), stem = dir ? '' : dot < 0 ? last : last.slice(0, dot), ext = dir || dot < 0 ? '' : last.slice(dot);
    if (/a/.test(mods)) out += n ? (n.d ? 'd' : '-') + (/R/.test(n.at) ? 'r' : '-') + (/A/.test(n.at) ? 'a' : '-') + (/H/.test(n.at) ? 'h' : '-') + '-------' : '';
    if (/t/.test(mods)) out += (out ? ' ' : '') + (n ? S.date + ' ' + S.time.trim().slice(0, 5) : '');
    if (/z/.test(mods)) out += (out ? ' ' : '') + (n && !n.d ? n.text.length : n ? 0 : '');
    if (/[fdpnx]/.test(mods)) {
      if (out) out += ' ';
      if (/f/.test(mods)) return out + pathOf(segs) + (dir && segs.length ? '\\' : '');
      if (/d/.test(mods)) out += 'C:';
      if (/p/.test(mods)) { var up = dir ? segs : segs.slice(0, -1); out += '\\' + up.join('\\') + (up.length ? '\\' : ''); }
      if (/n/.test(mods)) out += stem;
      if (/x/.test(mods)) out += ext;
    }
    return out;
  }
  /* step 1: %name%, %1, %~dp0, %% on one line. `seen` collects what was filled in. */
  function expand(S, line, seen) {
    var out = '', i = 0, m, r, v;
    while (i < line.length) {
      if (line[i] !== '%') { out += line[i++]; continue; }
      r = line.slice(i + 1);
      if (r[0] === '%') { out += '%'; i += 2; continue; }
      if (r[0] === '*') { out += S.rest; i += 2; seen.any = true; continue; }
      if ((m = /^~([a-z]*)(\d)/i.exec(r))) { v = S.args[+m[2]] || ''; out += v || m[2] === '0' ? tilde(S, v, m[1], m[2] === '0' && m[1] ? S.script : null) : ''; i += 1 + m[0].length; seen.any = true; continue; }
      if (/^\d/.test(r)) { out += S.args[+r[0]] || ''; i += 2; seen.any = true; continue; }
      if ((m = /^([^%:]+)%/.exec(r))) { v = getVar(S, m[1]); out += v == null ? '' : v; i += 1 + m[0].length; seen.any = true; seen.names.push(m[1].toUpperCase()); if (v == null) seen.empty.push(m[1]); continue; }
      if ((m = /^([^%:]+):/.exec(r))) {
        v = getVar(S, m[1]); var e = /^([^%]+)%/.exec(r.slice(m[0].length));
        if (v == null && r.indexOf('%') >= 0) { i += 1 + m[0].length; seen.any = true; seen.empty.push(m[1]); continue; }
        if (v != null && e) { out += slice(v, e[1]); i += 1 + m[0].length + e[0].length; seen.any = true; seen.names.push(m[1].toUpperCase()); continue; }
      }
      i++;   // a lone % disappears
    }
    return out;
  }
  function delayed(S, t) {   // !name!
    if (!S.delayed || t.indexOf('!') < 0) return t;
    var out = '', i = 0, q = false, m, v, e;
    while (i < t.length) {
      if (t[i] === '^') { i++; if (i < t.length) out += t[i++]; continue; }
      if (t[i] !== '!') { out += t[i++]; continue; }
      if ((m = /^!([^!:]+)!/.exec(t.slice(i)))) { v = getVar(S, m[1]); out += v == null ? '' : v; i += m[0].length; continue; }
      if ((m = /^!([^!:]+):([^!]+)!/.exec(t.slice(i)))) { v = getVar(S, m[1]); out += v == null ? '' : slice(v, m[2]); i += m[0].length; continue; }
      i++;
    }
    return out;
  }
  function loopVars(S, t, fv) {   // %%i has become %i by now
    return t.replace(/%(?:~([a-z]*))?([a-z?])|%(?:~([a-z]*))/gi, function (all, mods, v) {
      if (mods == null) return v != null && v in fv ? fv[v] : all;
      var run = mods + v;     // %%~nxF: the longest set of letters that ends in a loop variable
      for (var k = run.length - 1; k >= 0; k--) if (run[k] in fv && /^[fdpnxsatz]*$/i.test(run.slice(0, k))) return tilde(S, fv[run[k]], run.slice(0, k)) + run.slice(k + 1);
      return all;
    });
  }

  /* ================= step 2: cutting a line into commands ================= */
  function Oops(msg) { this.msg = msg; }
  function unexpected(tok) { return new Oops(tok + ' was unexpected at this time.'); }
  function Parser(first, line, more) { this.s = first; this.i = 0; this.marks = [[0, line]]; this.fetch = more; this.depth = 0; }
  Parser.prototype = {
    more: function (glue) {
      var n = this.fetch(); if (!n) return false;
      this.s += glue; this.marks.push([this.s.length, n.line]); this.s += n.text; return true;
    },
    line: function (i) { var l = 0; this.marks.forEach(function (m) { if (m[0] <= i) l = m[1]; }); return l; },
    at: function (re) { return re.exec(this.s.slice(this.i)); },
    end: function () { return this.i >= this.s.length || this.s[this.i] === '\n'; },
    sp: function () { while (this.s[this.i] === ' ' || this.s[this.i] === '\t') this.i++; },
    delim: function () { while (this.i < this.s.length && /[ \t,;=]/.test(this.s[this.i])) this.i++; },
    caret: function () { this.i++; if (this.i >= this.s.length && !this.more('')) return ''; return this.i < this.s.length ? this.s[this.i++] : ''; },
    word: function (stop) {   // one piece of text, quotes kept
      var t = '', q = false, c;
      while (!this.end()) {
        c = this.s[this.i];
        if (c === '"') q = !q;
        else if (!q && c === '^') { t += this.caret(); continue; }
        else if (!q && stop.test(c)) break;
        t += c; this.i++;
      }
      return t;
    },
    amp: function () {
      var l = [this.or()];
      for (;;) {
        this.sp(); if (this.s[this.i] !== '&') break;
        this.i++; this.sp(); if (this.end() || (this.depth && this.s[this.i] === ')')) break;
        l.push(this.or());
      }
      return l.length > 1 ? { t: 'seq', l: l } : l[0];
    },
    or: function () { return this.join('||', this.and); },
    and: function () { return this.join('&&', this.pipe); },
    pipe: function () { return this.join('|', this.cmd); },
    join: function (op, next) {
      var a = next.call(this);
      for (;;) {
        this.sp(); var got = (this.at(/^(\|\||&&|\||&)/) || [])[0]; if (got !== op) return a;
        this.i += op.length; a = { t: op, a: a, b: next.call(this) };
      }
    },
    cmd: function () {
      var quiet = false, n, from, line;
      this.delim(); while (this.s[this.i] === '@') { quiet = true; this.i++; this.delim(); }
      from = this.i; line = this.line(from);
      if (this.end()) throw new Oops(BAD);
      if (/[&|)]/.test(this.s[from])) throw unexpected((this.at(/^(&&|\|\||[&|)])/))[0]);
      if (this.s[from] === '(') n = this.block();
      else if (this.at(/^if(?=[\s"\/,;=(]|$)/i)) n = this.if_();
      else if (this.at(/^for(?=[\s,;=]|$)/i)) n = this.for_();
      else if (this.at(/^rem(?=[\s,;=.\/]|$)/i)) { while (!this.end()) this.i++; n = { t: 'cmd', text: 'rem', io: [] }; }
      else n = this.plain();
      n.line = line; n.quiet = quiet; n.src = this.s.slice(from, this.i).trim();
      return n;
    },
    block: function () {
      var l = [], io = [], from = this.i;
      this.i++; this.depth++;
      for (;;) {
        while (this.i < this.s.length && /[\s,;=]/.test(this.s[this.i])) this.i++;
        if (this.i >= this.s.length) { if (!this.more('\n')) throw new Oops(''); continue; }   // never closed: cmd stops without a word
        if (this.s[this.i] === ')') break;
        if (this.s[this.i] === ':') { while (!this.end()) this.i++; continue; }
        l.push(this.amp());
        if (!this.end() && this.s[this.i] !== ')') throw unexpected(this.word(/\s/));
      }
      if (!l.length) throw unexpected(')');
      this.i++; this.depth--;
      for (;;) { this.sp(); if (!this.at(/^\d?[<>]/)) break; if (/\d/.test(this.s[this.i])) { this.i++; io.push(this.redir(this.s[this.i - 1])); } else io.push(this.redir('')); }
      return { t: 'block', l: l, io: io, line: this.line(from) };
    },
    redir: function (fd) {
      var op = this.at(/^(>>|>|<)/)[0]; this.i += op.length;
      fd = fd === '' ? (op === '<' ? 0 : 1) : +fd;
      var dup = this.at(/^&(\d)/); if (dup) { this.i += 2; return { fd: fd, dup: +dup[1] }; }
      this.delim(); var to = this.word(this.depth ? /[\s&|<>,;=)]/ : /[\s&|<>,;=]/);
      if (!to) { if (this.end()) throw new Oops(BAD); throw unexpected(this.s[this.i]); }
      return { fd: fd, op: op, to: to };
    },
    plain: function () {
      var t = '', io = [], q = false, c, m;
      while (!this.end()) {
        c = this.s[this.i];
        if (c === '"') q = !q;
        else if (!q) {
          if (c === '^') { t += this.caret(); continue; }
          if (c === '&' || c === '|' || (c === ')' && this.depth)) break;
          if (c === '<' || c === '>') { m = /(^|[\s,;=()])(\d)$/.exec(t); if (m) t = t.slice(0, -1); io.push(this.redir(m ? m[2] : '')); continue; }
        }
        t += c; this.i++;
      }
      return { t: 'cmd', text: t, io: io };
    },
    body: function () { this.sp(); if (this.end()) throw new Oops(BAD); return this.s[this.i] === '(' ? this.block() : this.amp(); },
    if_: function () {
      var n = { t: 'if', not: false, i: false }, w, stop = /[\s,;=]/, m;
      this.i += 2; this.delim();
      if (this.at(/^\/i(?=[\s,;=])/i)) { n.i = true; this.i += 2; this.delim(); }
      if (this.at(/^not(?=[\s,;=])/i)) { n.not = true; this.i += 3; this.delim(); }
      if ((m = this.at(/^(exist|defined|errorlevel)(?=[\s,;=])/i))) { n.op = m[1].toLowerCase(); this.i += m[1].length; this.delim(); n.a = this.word(stop); if (!n.a) throw new Oops(BAD); }
      else {
        n.a = this.word(stop); if (!n.a) throw new Oops(BAD); this.sp();
        if (this.at(/^==/)) { n.op = '=='; this.i += 2; }
        else { this.delim(); w = this.word(stop); if (!/^(equ|neq|lss|leq|gtr|geq)$/i.test(w)) throw w ? unexpected(w) : new Oops(BAD); n.op = w.toUpperCase(); }
        this.delim(); n.b = this.word(stop); if (!n.b) throw new Oops(BAD);
      }
      n.then = this.body();
      if (n.then.t === 'block') { this.sp(); if (this.at(/^else(?=[\s(]|$)/i)) { this.i += 4; n.els = this.body(); } }
      return n;
    },
    for_: function () {
      var n = { t: 'for', mode: '', opt: '' }, m, q = false, c, stop = /[\s,;=]/, set = '';
      this.i += 3; this.delim();
      if ((m = this.at(/^\/([lfdr])(?=[\s,;=])/i))) {
        n.mode = m[1].toLowerCase(); this.i += 2; this.delim();
        if ((n.mode === 'f' || n.mode === 'r') && this.s[this.i] !== '%') { n.opt = this.word(stop); this.delim(); }
      }
      m = this.at(/^%(\S)(?=\s)/); if (!m) { m = this.word(/\s/); throw m ? unexpected(m) : new Oops(BAD); }
      n.v = m[1]; this.i += 2; this.delim();
      if (!this.at(/^in(?=[\s(])/i)) { m = this.word(/\s/); throw m ? unexpected(m) : new Oops(BAD); }
      this.i += 2; this.delim(); if (this.s[this.i] !== '(') { m = this.word(/\s/); throw m ? unexpected(m) : new Oops(BAD); }
      this.i++;
      for (;;) {
        if (this.i >= this.s.length) { if (!this.more('\n')) throw new Oops(''); continue; }
        c = this.s[this.i];
        if (c === '"') q = !q; else if (c === '\n') q = false;
        else if (!q && c === '^') { set += this.caret(); continue; }
        else if (!q && c === ')') break;
        set += c; this.i++;
      }
      this.i++; this.delim(); n.set = set;
      if (!this.at(/^do(?=[\s(@]|$)/i)) { m = this.word(/\s/); throw m ? unexpected(m) : new Oops(BAD); }
      this.i += 2; this.sp(); if (this.end()) throw new Oops(BAD);
      n.body = this.amp(); return n;
    }
  };

  /* ================= SET /A ================= */
  function arith(S, src) {
    var i = 0, touched = [];
    function sp() { while (/\s/.test(src[i] || '')) i++; }
    function op(re) { sp(); var m = re.exec(src.slice(i)); if (m) i += m[0].length; return m && m[0]; }
    function num(t) {
      if (/^0x[\da-f]+$/i.test(t)) return parseInt(t, 16) | 0;
      if (/^0[0-7]*$/.test(t)) return parseInt(t, 8) | 0;
      if (/^[1-9]\d*$/.test(t)) { if (+t > 2147483647) throw new Oops('Invalid number.  Numbers are limited to 32-bits of precision.'); return +t; }
      throw new Oops('Invalid number.  Numeric constants are either decimal (17),\nhexadecimal (0x11), or octal (021).');
    }
    function val(name) {
      var v = (getVar(S, name) || '').trim(), m = /^([+-]?)(0x[\da-f]+|\d+)/i.exec(v); if (!m) return 0;
      return (m[1] === '-' ? -1 : 1) * num(m[2]) | 0;
    }
    function atom() {
      if (op(/^\(/)) { var v = list(); if (!op(/^\)/)) throw new Oops('Unbalanced parenthesis.'); return v; }
      if (op(/^!(?!=)/)) return atom() ? 0 : 1;
      if (op(/^~/)) return ~atom();
      if (op(/^-(?!=)/)) return -atom() | 0;
      if (op(/^\+(?!=)/)) return atom();
      var t = op(/^\d[\da-z]*/i); if (t) return num(t);
      t = op(/^[^\s()!~*\/%+\-<>&^|=,]+/); if (t) return val(t);
      throw new Oops('Missing operand.');
    }
    function left(next, re, f) { return function () { var a = next(), o; while ((o = op(re))) a = f(o, a, next()) | 0; return a; }; }
    function calc(o, a, b) {
      switch (o) {
        case '*': return Math.imul(a, b); case '+': return a + b; case '-': return a - b;
        case '/': case '%': if (!b) throw new Oops('Divide by zero error.'); return o === '/' ? a / b : a % b;
        case '<<': return a << b; case '>>': return a >> b; case '&': return a & b; case '^': return a ^ b; case '|': return a | b;
      }
      return b;
    }
    var mul = left(atom, /^[*\/%](?!=)/, calc), add = left(mul, /^[+\-](?!=)/, calc), sh = left(add, /^(<<|>>)(?!=)/, calc),
      and = left(sh, /^&(?!=)/, calc), xor = left(and, /^\^(?!=)/, calc), ior = left(xor, /^\|(?!=)/, calc);
    function assign() {
      sp(); var m = /^([^\s()!~*\/%+\-<>&^|=,\d][^\s()!~*\/%+\-<>&^|=,]*)\s*(<<=|>>=|[*\/%+\-&^|]?=)/.exec(src.slice(i));
      if (!m) return ior();
      i += m[0].length; var b = assign(), o = m[2].slice(0, -1), v = o ? calc(o, val(m[1]), b) | 0 : b;
      setVar(S, m[1], String(v)); touched.push(m[1]); return v;
    }
    function list() { var v = assign(); while (op(/^,/)) v = assign(); return v; }
    var r = list(); sp(); if (i < src.length) throw new Oops('Missing operator.');
    return { value: r, names: touched };
  }

  /* ================= what the commands print ================= */
  function sinkFor(ctx, fd) { return ctx.io[fd]; }
  function write(S, ctx, fd, text, kind, open) {
    var to = sinkFor(ctx, fd);
    if (to && to.nul) return;
    if (to && to.list) { text.split('\n').forEach(function (l) { to.list.push(l); }); return; }
    if (to && to.file) { var f = node(S.fs, to.file); if (f && !f.d) f.text += text.replace(/\n/g, '\r\n') + (open ? '' : '\r\n'); return; }
    text.split('\n').forEach(function (l, i, a) { screen(S, l, kind, open && i === a.length - 1); });
  }
  function screen(S, t, kind, open) {
    var last = S.out[S.out.length - 1];
    if (last && last.open) { last.t += t; last.open = !!open; return; }
    S.out.push({ t: t, k: kind || 'out', open: !!open });
    if (S.out.length > MAX_OUT) S.out.shift();
  }
  /* open the > and < targets; false when one cannot be opened */
  function redirect(S, ctx, io) {
    if (!io.length) return ctx;
    var c = { fv: ctx.fv, io: ctx.io.slice(), stdin: ctx.stdin };
    for (var i = 0; i < io.length; i++) {
      var r = io[i], to;
      if (r.dup != null) { c.io[r.fd] = c.io[r.dup]; continue; }
      to = delayed(S, loopVars(S, r.to, ctx.fv));
      if (/^"?nul:?"?$/i.test(to)) { if (r.op === '<') c.stdin = []; else c.io[r.fd] = { nul: true }; continue; }
      var segs = resolve(to, S.cwd), n = segs && node(S.fs, segs);
      if (r.op === '<') { if (!n || n.d) { write(S, ctx, 2, NOFILE, 'err'); return null; } c.stdin = linesOf(n.text); continue; }
      var up = segs && segs.length ? node(S.fs, segs.slice(0, -1)) : null;
      if (!up || !up.d) { write(S, ctx, 2, NOPATH, 'err'); return null; }
      if (n && (n.d || /[RH]/.test(n.at))) { write(S, ctx, 2, 'Access is denied.', 'err'); return null; }
      if (!n) put(S.fs, segs, file('')); else if (r.op === '>') n.text = '';
      c.io[r.fd] = { file: segs };
    }
    return c;
  }

  /* ================= the commands ================= */
  function split(t) {   // arguments, quotes kept
    var out = [], cur = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (c === '"') q = !q;
      if (!q && /[\s,;=]/.test(c)) { if (cur) out.push(cur); cur = ''; continue; }
      if (!q && c === '/' && cur && cur[0] === '/') { out.push(cur); cur = ''; }
      cur += c;
    }
    if (cur) out.push(cur);
    return out;
  }
  function Cmd(S, ctx, name, text) {
    var self = this, all = split(text);
    this.S = S; this.ctx = ctx; this.name = name; this.text = text;
    this.flags = all.filter(function (a) { return a[0] === '/'; }).map(function (a) { return a.toLowerCase(); });
    this.rest = all.filter(function (a) { return a[0] !== '/'; });
    this.has = function (f) { return self.flags.indexOf(f) >= 0; };
  }
  Cmd.prototype = {
    say: function (t) { write(this.S, this.ctx, 1, t, 'out'); },
    err: function (t, level) { write(this.S, this.ctx, 2, t, 'err'); this.S.ok = false; if (level !== 0) this.S.level = level || 1; },
    note: function (t) { this.S.note = t; },
    done: function () { this.S.level = 0; },
    at: function (raw) { return resolve(raw, this.S.cwd); },
    /* files (or folders) an argument points at: [{segs, n}] */
    find: function (raw, want) {
      var S = this.S, segs = this.at(raw); if (!segs) return [];
      var last = segs[segs.length - 1] || '';
      if (!wild(last)) { var one = node(S.fs, segs); return one && (!want || want(one)) ? [{ segs: real(S.fs, segs), n: one }] : []; }
      var up = segs.slice(0, -1), d = node(S.fs, up); if (!d || !d.d) return [];
      up = real(S.fs, up);
      return names(d, last).map(function (k) { return { segs: up.concat(k), n: d.ch[k] }; }).filter(function (x) { return !want || want(x.n); });
    },
    input: function () {   // lines from < or |, else from the named files
      var self = this; if (this.ctx.stdin) return this.ctx.stdin.splice(0);
      var out = []; this.find(this.rest[0] || '', isFile).forEach(function (f) { out = out.concat(linesOf(f.n.text)); }); return out;
    }
  };
  function isFile(n) { return !n.d; }
  function seenFile(n) { return !n.d && !/H/.test(n.at); }
  function plural(n, what) { return n + ' ' + what + (n === 1 ? '' : 's'); }
  /* a question the reader answers with Y or N; act is plain data so that nothing is lost between steps */
  function ask(S, ctx, list) { S.q.unshift({ n: { t: 'ask', list: list, line: S.line, quiet: true }, ctx: ctx }); return doAsk(S); }
  function doAsk(S) {
    var task = S.q[0], a = task.n.list[0];
    if (!a) { S.q.shift(); return; }
    write(S, task.ctx, 1, a.prompt, 'out', true);
    if (S.sync || task.ctx.stdin) { settleAsk(S, (task.ctx.stdin && task.ctx.stdin.shift()) || 'N'); return; }
    S.wait = { kind: 'yn', prompt: a.prompt };
  }
  function settleAsk(S, text) {
    var task = S.q[0], a = task.n.list.shift(), yes = /^\s*y/i.test(text);
    if (yes) a.paths.forEach(function (p) { if (node(S.fs, p)) cut(S.fs, p); });
    S.note = yes ? 'You said yes, so ' + (a.paths.length === 1 ? pathOf(a.paths[0]) : 'all of it') + ' is gone.' : 'You said no, so nothing was deleted.';
    if (!task.n.list.length) S.q.shift(); else doAsk(S);
  }

  var C = {
    rem: function (c) { c.note('A comment. The computer skips it.'); },
    echo: function (c) {
      var t = c.text, m = /^\s+(on|off)\s*$/i.exec(t);
      if (m) { c.S.echo = /on/i.test(m[1]); c.note(c.S.echo ? 'From now on, every command is shown before it runs.' : 'From now on, the commands themselves are not shown, only what they print.'); return; }
      if (/^\s*$/.test(t)) { c.say('ECHO is ' + (c.S.echo ? 'on.' : 'off.')); c.note('ECHO with nothing after it reports whether echoing is on. For an empty line, use echo.'); return; }
      if (t.slice(1).trim() === '/?') { c.say('Displays messages, or turns command-echoing on or off.'); return; }
      c.say(t.slice(1)); var to = c.ctx.io[1];
      c.note(t.length < 2 ? 'Prints an empty line.' : to && to.file ? 'The text goes into ' + pathOf(to.file) + ', not to the window.' : to && to.nul ? 'The text is thrown away (nul).' : 'Prints the text after ECHO.');
    },
    set: function (c) {
      var S = c.S, t = c.text.replace(/^\s+/, ''), m, name, v;
      if ((m = /^\/a\s*/i.exec(t))) {
        try { var r = arith(S, t.slice(m[0].length).replace(/"/g, '')); c.note(r.names.length ? r.names.map(function (n) { return n + ' is now ' + getVar(S, n); }).join(', ') + '.' : 'Worked out ' + r.value + ', but kept it nowhere.'); }
        catch (e) { if (!(e instanceof Oops)) throw e; c.err(e.msg, /zero/.test(e.msg) ? 1073750993 : /operand/.test(e.msg) ? 1073750991 : /32-bit/.test(e.msg) ? 1073750992 : 1073750990); c.note('The sum could not be worked out, so nothing changed.'); }
        return;
      }
      var p = (m = /^\/p\s*/i.exec(t)); if (p) t = t.slice(m[0].length);
      if (t[0] === '"') { var end = t.lastIndexOf('"'); t = end > 0 ? t.slice(1, end) : t.slice(1); }
      var eq = t.indexOf('=', p ? 0 : 1);
      if (p) {
        if (eq < 0) { c.err(BAD); return; }
        name = t.slice(0, eq); v = t.slice(eq + 1).replace(/^\s+/, ''); if (/^".*"$/.test(v)) v = v.slice(1, -1);
        if (v) write(S, c.ctx, 1, v, 'out', true);
        if (S.sync || c.ctx.stdin) { settleLine(S, name, c.ctx.stdin && c.ctx.stdin.length ? c.ctx.stdin.shift() : '', false); return; }
        S.wait = { kind: 'line', name: name, prompt: v }; c.note('Waits for you to type something. It will go into ' + name + '.'); return;
      }
      if (t[0] === '=') { c.err(BAD); return; }
      if (eq < 0) {
        var pre = t.trim().toUpperCase(), hit = Object.keys(S.env).filter(function (k) { return k.indexOf(pre) === 0; }).sort();
        if (!hit.length) { c.err('Environment variable ' + t.trim() + ' not defined'); return; }
        hit.forEach(function (k) { c.say(S.env[k].n + '=' + S.env[k].v); }); c.note(pre ? 'Lists every variable whose name starts with ' + t.trim() + '.' : 'Lists every variable.'); return;
      }
      name = t.slice(0, eq); v = t.slice(eq + 1); setVar(S, name, v);
      c.note(v === '' ? name + ' is cleared. It no longer exists.' : name + ' is now ' + v);
      if (/\s$/.test(name)) S.tip = 'The space before = became part of the name. This variable is "' + name + '", with the space, so %' + name.trim() + '% will not find it.';
      else if (/^\s/.test(v)) S.tip = 'The space after = became part of the value.';
      else if (/\s$/.test(v)) S.tip = 'The value ends with a space. Quotes stop that: set "' + name + '=' + v.trim() + '"';
    },
    setlocal: function (c) {
      var S = c.S; S.locals.push({ env: copyEnv(S.env), delayed: S.delayed, cwd: S.cwd, depth: S.frames.length });
      c.rest.forEach(function (a) { if (/^enabledelayedexpansion$/i.test(a)) S.delayed = true; if (/^disabledelayedexpansion$/i.test(a)) S.delayed = false; });
      c.done(); c.note('Changes to variables from here on are undone at ENDLOCAL, or when the script ends.' + (S.delayed ? ' !name! now works too.' : ''));
    },
    endlocal: function (c) { var S = c.S, l = S.locals[S.locals.length - 1]; if (l && l.depth === S.frames.length) unlocal(S); c.note('Variables go back to what they were at SETLOCAL.'); },
    cd: function (c) {
      var S = c.S, t = c.text.replace(/\/d(?=[\s"]|$)/i, '').trim(), segs, n;
      if (!t) { c.say(pathOf(S.cwd)); c.note('CD on its own prints the current folder.'); return; }
      segs = c.at(t); if (!segs) { c.err('The system cannot find the drive specified.'); c.note('This pretend PC only has a C: drive.'); return; }
      n = node(S.fs, segs); if (!n) { c.err(NOPATH); return; } if (!n.d) { c.err('The directory name is invalid.'); return; }
      S.cwd = real(S.fs, segs); c.note('The current folder is now ' + pathOf(S.cwd));
    },
    pushd: function (c) { var S = c.S, was = S.cwd; if (!c.text.trim()) return; S.ok = true; C.cd(c); if (S.ok) { S.dirs.push(was); c.note('Moved to ' + pathOf(S.cwd) + ' and remembered the old folder for POPD.'); } },
    popd: function (c) { var S = c.S; if (S.dirs.length) { S.cwd = S.dirs.pop(); c.note('Back to ' + pathOf(S.cwd)); } else { S.ok = false; S.level = 1; } },
    cls: function (c) { c.S.out = []; c.note('Clears the window.'); },
    title: function (c) { c.S.title = c.text.trim(); c.note('Changes the title of the window.'); },
    color: function (c) { c.note('Changes the colours of the window. Not shown here.'); },
    ver: function (c) { c.say('\nMicrosoft Windows [Version 10.0.19045.4529]'); c.done(); },
    date: function (c) { if (c.has('/t')) c.say(c.S.date); else c.note('Changing the PC clock is not acted out here.'); },
    time: function (c) { if (c.has('/t')) c.say(c.S.time.trim().slice(0, 5)); else c.note('Changing the PC clock is not acted out here.'); },
    pause: function (c) {
      var S = c.S; write(S, c.ctx, 1, 'Press any key to continue . . . ', 'out', true);
      if (S.sync || c.ctx.stdin) { write(S, c.ctx, 1, '', 'out'); return; }
      S.wait = { kind: 'key', prompt: 'Press any key', quiet: !!c.ctx.io[1] }; c.note('Waits for a key, which keeps the window open so you can read it.');
    },
    timeout: function (c) { var n = c.rest[0] || '0'; c.say('\nWaiting for ' + n + ' seconds, press a key to continue ...'); c.done(); c.note('Waits ' + n + ' seconds. The pretend PC does not make you wait.'); },
    choice: function (c) {
      var S = c.S, m = /\/m\s+("[^"]*"|\S+)/i.exec(c.text), k = /\/c\s*:?\s*(\w+)/i.exec(c.text), keys = (k ? k[1] : 'YN').toUpperCase();
      var p = (m ? unq(m[1]) + ' ' : '') + '[' + keys.split('').join(',') + ']?'; write(S, c.ctx, 1, p, 'out', true);
      if (S.sync || c.ctx.stdin) { settleChoice(S, keys, (c.ctx.stdin && c.ctx.stdin.shift()) || keys[0]); return; }
      S.wait = { kind: 'choice', keys: keys, prompt: p }; c.note('Waits for one of the keys. ERRORLEVEL becomes its place in the list.');
    },
    shift: function (c) { var S = c.S; S.args.shift(); c.note('Every argument moves down one: %2 is now %1.'); },
    start: function (c) { var t = c.text.trim(); c.note('On a real PC this opens ' + (t.replace(/^"[^"]*"\s*/, '') || 'a new cmd window') + ' in its own window and moves straight on.'); },
    exit: function (c) {
      var S = c.S, b = /^\s*\/b\b/i.test(c.text), n = /(-?\d+)\s*$/.exec(c.text); if (n) S.level = +n[1];
      if (b) leave(S, 'EXIT /B'); else finish(S, 'EXIT closes the window.');
    },
    goto: function (c) {
      var S = c.S, l = labelName(c.text), at;
      if (l === 'eof' && /^\s*:/.test(c.text)) { leave(S, 'GOTO :EOF'); return; }
      at = findLabel(S, l);
      if (at < 0) { c.err('The system cannot find the batch label specified - ' + l); finish(S, 'There is no line :' + l + ', so the script stops here.'); return; }
      S.q = []; S.pos = at + 1; c.note('Jumps to line ' + (at + 1) + ', the label :' + l + '.');
    },
    call: function (c) {
      var S = c.S, t = c.text.replace(/^\s+/, ''), a, at, label;
      if (S.frames.length >= MAX_DEPTH) { c.err('******  B A T C H   R E C U R S I O N  exceeds STACK limits ******'); finish(S, 'The script kept calling itself.'); return; }
      t = expand(S, t, { names: [], empty: [] });
      if (t[0] === ':') {
        a = split(t.slice(1)); label = (a[0] || '').toLowerCase(); at = findLabel(S, label);
        if (label === 'eof') return;
        if (at < 0) { c.err('The system cannot find the batch label specified - ' + label); return; }
        enter(S, { prog: S.prog, script: S.script, pos: at + 1, args: [':' + label].concat(a.slice(1)), rest: t.slice(1).replace(/^\S+\s*/, '') });
        c.note('Runs the part at :' + label + ', then comes back here.'); return;
      }
      a = split(t); var f = batFile(S, a[0] || '');
      if (f) { enter(S, { prog: linesOf(f.n.text), script: f.segs, pos: 0, args: a, rest: t.replace(/^("[^"]*"|\S+)\s*/, '') }); c.note('Runs ' + pathOf(f.segs) + ', then comes back here.'); return; }
      command(S, c.ctx, t);
    },

    dir: function (c) {
      var S = c.S, raw = c.rest[0] || '.', segs = c.at(raw), n = segs && node(S.fs, segs), base = segs, pat = null, bare = c.has('/b'), sub = c.has('/s'), any = false, total = 0, bytes = 0;
      if (segs && (!n || !n.d)) { pat = segs[segs.length - 1]; base = segs.slice(0, -1); n = node(S.fs, base); }
      if (!segs || !n || !n.d) { c.err(NOPATH); return; }
      base = real(S.fs, base);
      var only = c.flags.filter(function (f) { return /^\/a/.test(f); })[0] || '', sort = c.has('/o-n') ? -1 : 1;
      if (!bare) c.say(' Volume in drive C has no label.\n Volume Serial Number is 9C41-2F0A');
      (function list(at) {
        var d = node(S.fs, at), k = names(d, pat).filter(function (x) {
          var y = d.ch[x]; if (!only) return !/H/.test(y.at);
          return (!/^\/a:?d/.test(only) || y.d) && (!/^\/a:?-d/.test(only) || !y.d) && (!/^\/a:?h/.test(only) || /H/.test(y.at));
        });
        if (sort < 0) k.reverse();
        if (k.length) any = true;
        if (bare) k.forEach(function (x) { c.say(sub ? pathOf(at.concat(x)) : x); });
        else if (k.length) {
          c.say('\n Directory of ' + pathOf(at) + '\n'); var files = 0, size = 0, dirs = 0, stamp = S.date + '  ' + S.time.trim().slice(0, 5);
          if (at.length && pat == null) { c.say(stamp + '    <DIR>          .\n' + stamp + '    <DIR>          ..'); dirs = 2; }
          k.forEach(function (x) { var y = d.ch[x]; if (y.d) { dirs++; c.say(stamp + '    <DIR>          ' + x); } else { files++; size += y.text.length; c.say(stamp + '    ' + padL(y.text.length.toLocaleString('en-US'), 14) + ' ' + x); } });
          c.say(padL(files, 16) + ' File(s)' + padL(size.toLocaleString('en-US'), 15) + ' bytes'); total += files; bytes += size;
          if (!sub) c.say(padL(dirs, 16) + ' Dir(s)  24,113,807,360 bytes free');
        }
        if (sub) names(d).forEach(function (x) { if (d.ch[x].d) list(at.concat(x)); });
      })(base);
      if (!any) { c.err('File Not Found'); return; }
      if (sub && !bare) c.say('\n     Total Files Listed:\n' + padL(total, 16) + ' File(s)' + padL(bytes.toLocaleString('en-US'), 15) + ' bytes');
      c.done(); c.note('Lists ' + pathOf(base) + (pat ? ', only ' + pat : '') + '.');
    },
    md: function (c) {
      var S = c.S; if (!c.rest.length) { c.err(BAD); return; }
      c.rest.forEach(function (r) {
        var segs = c.at(r), n = S.fs, i, k; if (!segs) { c.err('The system cannot find the drive specified.'); return; }
        if (node(S.fs, segs)) { c.err('A subdirectory or file ' + unq(r) + ' already exists.'); return; }
        for (i = 0; i < segs.length; i++) { k = key(n, segs[i]); if (k == null) { k = segs[i]; n.ch[k] = folder(); } n = n.ch[k]; if (!n.d) { c.err(NOPATH); return; } }
        c.note('Makes the folder ' + pathOf(real(S.fs, segs)) + '.');
      });
    },
    rd: function (c) {
      var S = c.S; if (!c.rest.length) { c.err(BAD); return; }
      c.rest.forEach(function (r) {
        var segs = c.at(r), n = segs && segs.length ? node(S.fs, segs) : null, full;
        if (!n) { c.err(NOFILE, 0); return; } if (!n.d) { c.err('The directory name is invalid.', 0); return; }
        segs = real(S.fs, segs); full = pathOf(segs) + '\\';
        if (names(n).length && !c.has('/s')) { c.err('The directory is not empty.', 0); c.note('RD only removes an empty folder. /S takes what is inside it too.'); return; }
        if ((pathOf(S.cwd) + '\\').indexOf(full) === 0) { c.err('The process cannot access the file because it is being used by another process.', 0); c.note('You cannot remove the folder you are standing in.'); return; }
        if (c.has('/s') && !c.has('/q')) { c.note('Asks before removing the folder and everything in it.'); ask(S, c.ctx, [{ prompt: unq(r) + ', Are you sure (Y/N)? ', paths: [segs] }]); return; }
        cut(S.fs, segs); c.note('Removes ' + pathOf(segs) + '.');
      });
    },
    copy: function (c) {
      var S = c.S, src = c.rest[0], src_, dst, d, to, n = 0;
      if (!src) { c.err(BAD); return; }
      if (/\+/.test(c.rest.join(' '))) { screen(S, '(joining files with + is not acted out here)', 'sim'); return; }
      dst = c.at(c.rest[1] || '.'); src_ = c.at(src); if (!dst || !src_) { c.err('The system cannot find the drive specified.'); return; }
      var from = node(S.fs, src_), folderSrc = from && from.d, list = c.find(folderSrc ? src.replace(/"$/, '') + '\\*' : src, seenFile);
      if (!node(S.fs, src_.slice(0, -1))) { c.err(NOPATH); return; }
      if (!list.length) { c.err(NOFILE); return; }
      d = node(S.fs, dst); if (!node(S.fs, dst.slice(0, -1)) || (!d && /[\\\/]"?$/.test(c.rest[1] || ''))) { if (wild(src) || folderSrc) c.say(pathOf(list[0].segs)); c.err(NOPATH); c.say('        0 file(s) copied.'); c.note('COPY does not make folders. Make it first with MD.'); return; }
      if (!d && list.length > 1) { screen(S, '(' + unq(c.rest[1]) + ' is not a folder, so Windows would join all the files into one file with that name)', 'sim'); return; }
      list.forEach(function (f) {
        to = d && d.d ? dst.concat(f.segs[f.segs.length - 1]) : dst; if (wild(src) || folderSrc) c.say(shown(src, f, folderSrc));
        if (pathOf(to).toLowerCase() === pathOf(f.segs).toLowerCase()) { c.err('The file cannot be copied onto itself.'); return; }
        var old = node(S.fs, to); if (old && /R/.test(old.at)) { c.err('Access is denied.'); return; }
        put(S.fs, to, file(f.n.text)); n++;
      });
      c.say(padL(n, 9) + ' file(s) copied.'); if (n) c.done(); c.note('Copies ' + plural(n, 'file') + (n === 1 ? '. The original stays where it was.' : '. The originals stay where they were.'));
    },
    xcopy: function (c) {
      var S = c.S, src = c.rest[0], n = 0; if (!src) { c.err('Invalid number of parameters', 4); c.say('0 File(s) copied'); return; }
      var a = c.at(src), dst = c.at(c.rest[1] || '.'), from = a && node(S.fs, a), sub = c.has('/s') || c.has('/e'), one = from && !from.d;
      if (!dst) { c.err('Invalid drive specification', 4); c.say('0 File(s) copied'); return; }
      var base = from && from.d ? a : a && a.slice(0, -1), pat = from && from.d ? null : a && a[a.length - 1], root = base && node(S.fs, base);
      if (!root || !root.d || (pat && !wild(pat) && !from)) { c.err('File not found - ' + (pat || unq(src)), 4); c.say('0 File(s) copied'); return; }
      var there = node(S.fs, dst), asFile = one && !there && !c.has('/i') && !/[\\\/]"?$/.test(c.rest[1] || '') || (there && !there.d);
      if (!there && !c.has('/i') && !/[\\\/]"?$/.test(c.rest[1] || '')) screen(S, '(Windows would ask here whether ' + unq(c.rest[1]) + ' is a file or a folder. Taken as a ' + (asFile ? 'file' : 'folder') + '. /I answers folder.)', 'sim');
      function mk(segs) { var x = S.fs; segs.forEach(function (s) { var k = key(x, s); if (k == null) { k = s; x.ch[k] = folder(); } x = x.ch[k]; }); return x; }
      (function go(d, rel) {
        names(d, pat).forEach(function (k) { var x = d.ch[k]; if (x.d || /H/.test(x.at)) return; if (asFile) put(S.fs, dst, file(x.text)); else { mk(dst.concat(rel)); put(S.fs, dst.concat(rel, k), file(x.text)); } c.say((unq(src).replace(/[^\\\/]*$/, '') && (!from || !from.d) ? unq(src).replace(/[^\\\/]*$/, '') : from && from.d ? unq(src).replace(/[\\\/]$/, '') + '\\' : 'C:') + rel.concat(k).join('\\')); n++; });
        if (sub) names(d).forEach(function (k) { if (d.ch[k].d && (c.has('/e') || names(d.ch[k]).length)) { if (c.has('/e')) mk(dst.concat(rel, k)); go(d.ch[k], rel.concat(k)); } });
      })(root, []);
      c.say(n + ' File(s) copied'); c.done(); c.note('Copies ' + plural(n, 'file') + (sub ? ', subfolders included.' : ', but nothing from subfolders. /S or /E takes those too.'));
    },
    move: function (c) {
      var S = c.S, src = c.rest[0], dst, d, list, n = 0, dirs = 0; if (!src) { c.err(BAD); return; }
      dst = c.at(c.rest[1] || '.'); list = wild(src) ? c.find(src, seenFile) : c.find(src);
      if (!dst) { c.err('The system cannot find the drive specified.'); return; }
      if (!list.length) { c.err(NOFILE); return; }
      d = node(S.fs, dst); if (!node(S.fs, dst.slice(0, -1)) || (!d && /[\\\/]"?$/.test(c.rest[1] || ''))) { c.err(NOPATH); if (!list[0].n.d) c.say('        0 file(s) moved.'); return; }
      if (!d && list.length > 1) { c.err('Cannot move multiple files to a single file.'); return; }
      list.forEach(function (f) {
        var to = d && d.d ? dst.concat(f.segs[f.segs.length - 1]) : dst; if (wild(src)) c.say(pathOf(f.segs));
        var same = pathOf(to).toLowerCase() === pathOf(f.segs).toLowerCase(), old = node(S.fs, to);
        if (f.n.d && ((pathOf(to) + '\\').toLowerCase().indexOf((pathOf(f.segs) + '\\').toLowerCase()) === 0 || (old && !same))) { c.err('Access is denied.'); return; }
        cut(S.fs, f.segs); put(S.fs, to, f.n); if (f.n.d) dirs++; else n++;
      });
      if (dirs) c.say(padL(dirs, 9) + ' dir(s) moved.'); else if (n || !list[0].n.d) c.say(padL(n, 9) + ' file(s) moved.');
      if (n || dirs) { c.done(); c.note(d && d.d ? 'Moves into ' + pathOf(real(S.fs, dst)) + '. Nothing is left in the old place.' : 'There was no ' + pathOf(dst) + ', so MOVE gives that name to what it moved.'); }
    },
    ren: function (c) {
      var S = c.S, to = unq(c.rest[1] || ''), list; if (c.rest.length !== 2 || /[\\\/:]/.test(to)) { c.err(BAD); c.note('REN takes two things: the file, then only the new name, without a folder.'); return; }
      list = c.find(c.rest[0], wild(c.rest[0]) ? isFile : null); if (!list.length) { c.err(NOFILE); return; }
      list.forEach(function (f) {
        var old = f.segs[f.segs.length - 1], name = to, up = f.segs.slice(0, -1), dot = old.lastIndexOf('.');
        if (wild(to)) { var p = to.split('.'); name = p.length === 2 ? (p[0] === '*' ? (dot < 0 ? old : old.slice(0, dot)) : p[0].replace(/\*/g, '')) + '.' + (p[1] === '*' ? (dot < 0 ? '' : old.slice(dot + 1)) : p[1].replace(/\*/g, '')) : old; }
        if (node(S.fs, up.concat(name)) && name.toLowerCase() !== old.toLowerCase()) { c.err('A duplicate file name exists, or the file\ncannot be found.'); return; }
        cut(S.fs, f.segs); put(S.fs, up.concat(name), f.n); c.note(old + ' is now called ' + name + '. It stays in the same folder.');
      });
      if (S.ok) c.done();
    },
    del: function (c) {
      var S = c.S, asks = [], n = 0; if (!c.rest.length) { c.err(BAD); return; }
      c.rest.forEach(function (r) {
        var segs = c.at(r), d = segs && node(S.fs, segs), all = false, base, pat, hits = []; if (!segs) { c.err('The system cannot find the drive specified.'); return; }
        if (d && d.d) { base = segs; pat = '*'; } else { base = segs.slice(0, -1); pat = segs[segs.length - 1]; }
        all = pat === '*' || pat === '*.*'; var b = node(S.fs, base); if (!b || !b.d) { c.err(NOPATH); return; } base = real(S.fs, base);
        (function scan(at) {
          var x = node(S.fs, at); names(x, pat).forEach(function (k) { if (!x.ch[k].d && (!/H/.test(x.ch[k].at) || c.flags.some(function (f) { return /^\/a/.test(f); }))) hits.push(at.concat(k)); });
          if (c.has('/s')) names(x).forEach(function (k) { if (x.ch[k].d) scan(at.concat(k)); });
        })(base);
        if (!hits.length) { write(S, c.ctx, 2, 'Could Not Find ' + pathOf(base.concat(pat === '*' ? '*' : pat)), 'err'); return; }
        hits = hits.filter(function (h) { if (!/R/.test(node(S.fs, h).at) || c.has('/f')) return true; c.say(pathOf(h)); write(S, c.ctx, 2, 'Access is denied.', 'err'); return false; });
        if (c.has('/p')) hits.forEach(function (h) { asks.push({ prompt: pathOf(h) + ', Delete (Y/N)? ', paths: [h] }); });
        else if (all && !c.has('/q')) asks.push({ prompt: pathOf(base.concat('*')) + ', Are you sure (Y/N)? ', paths: hits });
        else hits.forEach(function (h) { if (c.has('/s')) c.say('Deleted file - ' + pathOf(h)); cut(S.fs, h); n++; });
      });
      if (n) c.note('Deletes ' + plural(n, 'file') + ' for good. DEL does not use the Recycle Bin.');
      if (asks.length) { c.note('Asks before it deletes.'); ask(S, c.ctx, asks); }
    },
    type: function (c) {
      var S = c.S; if (!c.rest.length) { c.err(BAD); return; }
      c.rest.forEach(function (r) {
        var list = c.find(r, isFile), up = c.at(r); if (!list.length) { c.err(up && node(S.fs, up) ? 'Access is denied.' : up && !node(S.fs, up.slice(0, -1)) ? NOPATH : NOFILE); return; }
        list.forEach(function (f) { if (c.rest.length > 1 || wild(r)) write(S, c.ctx, 2, '\n' + unq(r).replace(/[^\\\/]*$/, '') + f.segs[f.segs.length - 1] + '\n\n', 'out'); linesOf(f.n.text).forEach(function (l) { c.say(l); }); });
      });
      if (S.ok) { c.done(); c.note('Prints what is in the file.'); }
    },
    find: function (c) {
      var S = c.S, m = /"((?:[^"]|"")*)"/.exec(c.text), hit = 0; if (!m) { c.err('FIND: Parameter format not correct', 2); c.note('The text to look for must be in "quotes".'); return; }
      var want = m[1].replace(/""/g, '"'), i = c.has('/i'), args = split(c.text.slice(m.index + m[0].length)).filter(function (a) { return a[0] !== '/'; });
      function go(lines) {
        var got = []; lines.forEach(function (l, k) { var y = i ? l.toLowerCase().indexOf(want.toLowerCase()) >= 0 : l.indexOf(want) >= 0; if (y !== c.has('/v')) got.push(c.has('/n') ? '[' + (k + 1) + ']' + l : l); });
        hit += got.length; return got;
      }
      if (!args.length) { var g = go(c.ctx.stdin ? c.ctx.stdin.splice(0) : []); if (c.has('/c')) c.say(String(g.length)); else g.forEach(function (l) { c.say(l); }); }
      args.forEach(function (a) {
        var list = c.find(a, isFile); if (!list.length) { c.err('File not found - ' + unq(a).toUpperCase(), 1); return; }
        list.forEach(function (f) { var g = go(linesOf(f.n.text)), h = '\n---------- ' + (wild(a) ? f.segs[f.segs.length - 1] : unq(a)).toUpperCase(); if (c.has('/c')) c.say(h + ': ' + g.length); else { c.say(h); g.forEach(function (l) { c.say(l); }); } });
      });
      S.ok = hit > 0; S.level = hit ? 0 : 1; c.note(hit ? 'Found "' + want + '" in ' + plural(hit, 'line') + '. ERRORLEVEL is 0.' : '"' + want + '" was not found. ERRORLEVEL is 1.');
    },
    findstr: function (c) {
      var S = c.S, m = /\/c:("[^"]*"|\S+)/i.exec(c.text), t = m ? c.text.replace(m[0], '') : c.text, args = split(t).filter(function (a) { return a[0] !== '/'; }), pats, hit = 0;
      if (m) pats = [unq(m[1])]; else { if (!args.length) { c.err('FINDSTR: Bad command line', 2); return; } pats = unq(args.shift()).split(/\s+/); }
      var lit = c.has('/l') || (m && !c.has('/r')), res = pats.map(function (p) {
        var s = lit ? p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : p.replace(/[+?{}()|]/g, '\\$&').replace(/\\</g, '\\b').replace(/\\>/g, '\\b');
        if (c.has('/x')) s = '^' + s + '$'; else { if (c.has('/b')) s = '^' + s; if (c.has('/e')) s += '$'; }
        try { return new RegExp(s, c.has('/i') ? 'i' : ''); } catch (e) { return /$^/; }
      });
      var list = []; args.forEach(function (a) { var l = c.find(a, isFile); if (!l.length) c.err('FINDSTR: Cannot open ' + unq(a)); list = list.concat(l.map(function (f) { return { name: wild(a) ? f.segs[f.segs.length - 1] : unq(a), l: linesOf(f.n.text) }; })); });
      if (!args.length) list = [{ name: '', l: c.ctx.stdin ? c.ctx.stdin.splice(0) : [] }];
      var many = list.length > 1 || args.some(wild);
      list.forEach(function (f) { f.l.forEach(function (l, k) { if (res.some(function (r) { return r.test(l); }) === c.has('/v')) return; hit++; c.say((many ? f.name + ':' : '') + (c.has('/n') ? (k + 1) + ':' : '') + l); }); });
      S.ok = hit > 0; S.level = hit ? 0 : 1; c.note(hit ? plural(hit, 'line') + ' matched. ERRORLEVEL is 0.' : 'Nothing matched. ERRORLEVEL is 1.');
    },
    more: function (c) { c.input().forEach(function (l) { c.say(l); }); c.done(); },
    sort: function (c) { var l = c.input().sort(function (a, b) { a = a.toLowerCase(); b = b.toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; }); if (c.has('/r')) l.reverse(); l.forEach(function (x) { c.say(x); }); c.done(); },
    attrib: function (c) {
      var S = c.S, ch = c.rest.filter(function (a) { return /^[+-][rahs]$/i.test(a); }), f = c.rest.filter(function (a) { return !/^[+-][rahs]$/i.test(a); })[0] || '*', list = c.find(f, wild(f) && !c.has('/d') ? isFile : null);
      if (!list.length) { c.say('File not found - ' + unq(f)); S.level = 1; S.ok = false; return; }
      list.forEach(function (x) {
        if (!ch.length) { c.say(['A', ' ', ' ', 'S', 'H', 'R'].map(function (k) { return k !== ' ' && x.n.at.indexOf(k) >= 0 ? k : ' '; }).join('') + '               ' + pathOf(x.segs)); return; }
        var plus = ch.map(function (a) { return a.toUpperCase(); });
        if (/H/.test(x.n.at) && !plus.some(function (a) { return a[1] === 'H'; })) { c.say('Not resetting hidden file - ' + pathOf(x.segs)); return; }
        plus.forEach(function (a) { x.n.at = x.n.at.replace(a[1], '') + (a[0] === '+' ? a[1] : ''); });
      });
      c.done(); c.note(ch.length ? 'Sets the flags. ATTRIB prints nothing when it works.' : 'Shows the flags: A archive, H hidden, R read-only.');
    }
  };
  C.chdir = C.cd; C.mkdir = C.md; C.rmdir = C.rd; C.erase = C.del; C.rename = C.ren;
  function shown(src, f, folderSrc) { var s = unq(src); return (folderSrc ? s.replace(/[\\\/]$/, '') + '\\' : s.replace(/[^\\\/]*$/, '')) + f.segs[f.segs.length - 1]; }

  /* ================= running ================= */
  function labelName(t) { return (/^[\s:]*([^\s:+&|<>()]*)/.exec(t) || ['', ''])[1].toLowerCase(); }
  function findLabel(S, l) {
    var n = S.prog.length, i, k, m;
    for (i = 0; i < n; i++) { k = (S.pos + i) % n; m = /^[\s,;=]*:([^:].*)$/.exec(S.prog[k]); if (m && labelName(m[1]) === l) return k; }
    return -1;
  }
  function batFile(S, raw) {
    if (!raw) return null; var segs = resolve(raw, S.cwd), n = segs && node(S.fs, segs), e = ['.bat', '.cmd'], i;
    if (n && !n.d) return /\.(bat|cmd)$/i.test(unq(raw)) ? { segs: real(S.fs, segs), n: n } : null;
    for (i = 0; segs && segs.length && i < 2; i++) { var s = segs.slice(0, -1).concat(segs[segs.length - 1] + e[i]); n = node(S.fs, s); if (n && !n.d) return { segs: real(S.fs, s), n: n }; }
    return null;
  }
  var FRAME = ['prog', 'script', 'pos', 'args', 'rest', 'q'];
  function enter(S, f) { var old = {}; FRAME.forEach(function (k) { old[k] = S[k]; }); old.line = S.line; S.frames.push(old); f.q = []; FRAME.forEach(function (k) { S[k] = f[k]; }); }
  function unlocal(S) { var l = S.locals.pop(); S.env = l.env; S.delayed = l.delayed; S.cwd = l.cwd; }
  function leave(S, how) {
    while (S.locals.length && S.locals[S.locals.length - 1].depth === S.frames.length) unlocal(S);
    if (!S.frames.length) { finish(S, how + ': the script ends here.'); return; }
    var f = S.frames.pop(); FRAME.forEach(function (k) { S[k] = f[k]; }); S.note = how + ': back to the CALL on line ' + f.line + '.';
  }
  function finish(S, why) { S.ended = true; S.q = []; S.frames = []; S.wait = null; S.note = why; }
  function settleLine(S, name, text, typed) {
    if (text === '') { S.level = 1; S.ok = false; S.note = 'You typed nothing, so ' + name + ' keeps what it had: ' + (getVar(S, name) == null ? 'nothing.' : getVar(S, name)); }
    else { setVar(S, name, text); S.note = name + ' is now ' + text; }
    if (typed) screen(S, S.quietKeys ? '' : text, 'out', S.quietKeys);
  }
  function settleChoice(S, keys, text) {
    var k = Math.max(0, keys.indexOf((text.trim()[0] || keys[0]).toUpperCase())); screen(S, keys[k], 'out');
    S.level = k + 1; S.note = keys[k] + ' is number ' + (k + 1) + ' in the list, so ERRORLEVEL is ' + (k + 1) + '.';
  }

  /* read one line, or a whole ( ) block, from the script and queue it */
  function read(S) {
    while (S.pos < S.prog.length && /^[\s,;=]*$/.test(S.prog[S.pos])) S.pos++;
    if (S.pos >= S.prog.length) { S.line = S.prog.length; leave(S, 'End of the file'); return false; }
    var from = S.pos, raw = S.prog[S.pos], seen = { names: [], empty: [], any: false }; S.line = from + 1;
    if (/^[\s,;=]*:/.test(raw)) { S.pos++; S.note = /^[\s,;=]*::/.test(raw) ? 'A comment. The computer skips it.' : 'A label: a place GOTO or CALL can jump to. Nothing happens here.'; return false; }
    if (/^[\s,;=]*\)/.test(raw)) { S.pos++; S.note = 'A ) with no ( before it is skipped.'; return false; }
    var filled = {}, p, tree;
    function next() {
      if (S.pos >= S.prog.length) return null;
      var had = seen.any; seen.any = false; var t = expand(S, S.prog[S.pos], seen); S.pos++;
      if (seen.any) filled[S.pos] = true; seen.any = had || seen.any; return { text: t, line: S.pos };
    }
    try {
      var f = next(); p = new Parser(f.text, f.line, next); tree = p.amp();
      if (!p.end()) { if (p.s[p.i] !== ')') throw unexpected(p.word(/\s/)); }
    } catch (e) {
      if (!(e instanceof Oops)) throw e;
      if (e.msg) screen(S, e.msg, 'err');
      S.level = 255; finish(S, 'Windows could not make sense of this line, so the whole script stops.');
      if (seen.empty.length) S.tip = '%' + seen.empty[0] + '% has no value, so it left a gap in the line. Quotes on both sides prevent this: if "%' + seen.empty[0] + '%"=="..."';
      else if (!e.msg) { S.note = 'A ( was never closed, so the script stops.'; }
      return false;
    }
    S.filled = filled;
    var body = S.prog.slice(from, S.pos).join('\n'), stale = S.pos - from > 1 && seen.names.filter(function (n) { return new RegExp('\\bset\\s+(/[ap]\\s+)?"?' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[-+*/]?=', 'i').test(body); })[0];
    if (stale) S.tip = '%' + stale.toLowerCase() + '% was filled in when the whole ( ) block was read, before any of it ran. Inside the block it keeps that old value. For the new one, use !' + stale.toLowerCase() + '! with setlocal enabledelayedexpansion.';
    S.q.push({ n: tree, ctx: { fv: {}, io: [] }, show: true });
    return true;
  }
  /* the command shown before it runs, with cmd's own space at the end. IF, ( ) and > are shown as written; cmd respaces them. */
  function prompt(S, n, ctx) { if (S.echo && !n.quiet && !S.sync) loopVars(S, '\n' + pathOf(S.cwd) + '>' + (n.src || '') + ' ', ctx.fv).split('\n').forEach(function (l) { screen(S, l, 'echo'); }); }
  function firstOf(n) { while (n.t === 'seq' || n.t === '&&' || n.t === '||' || n.t === '|') n = n.l ? n.l[0] : n.a; return n; }

  /* run something to its end inside one step: the two sides of a |, and the '...' of FOR /F */
  function inside(S, n, ctx) {
    var q = S.q, d = S.frames.length, guard = 0, env = copyEnv(S.env), cwd = S.cwd, line = S.line, loop = S.loop, note = S.note;
    S.sync++; S.q = [{ n: n, ctx: ctx }];
    while (!S.ended && (S.q.length || S.frames.length > d)) { if (++guard > MAX_RUN) { finish(S, 'This never ends, so it was stopped.'); break; } tick(S); }
    S.sync--; S.env = env; S.cwd = cwd; S.line = line; S.loop = loop; S.note = note; if (!S.ended) S.q = q;
  }

  /* one step */
  function tick(S) {
    if (!S.q.length && !read(S)) return;
    for (;;) {
      var task = S.q.shift(), n = task.n, ctx = task.ctx;
      if (task.show) prompt(S, n.src ? n : Object.assign({}, firstOf(n), { src: srcOf(n) }), ctx);
      if (n.t === 'after') { if (S.ok === (n.op === '&&')) S.q.unshift({ n: n.b, ctx: ctx }); if (S.q.length) continue; if (!S.sync) { S.note = S.note || ''; if (!read(S)) return; continue; } return; }
      if (n.t === 'seq') { S.q = n.l.map(function (x) { return { n: x, ctx: ctx }; }).concat(S.q); continue; }
      if (n.t === '&&' || n.t === '||') { S.q.unshift({ n: n.a, ctx: ctx }, { n: { t: 'after', op: n.t, b: n.b }, ctx: ctx }); continue; }
      if (n.t === 'block') {
        var c2 = redirect(S, ctx, n.io); if (!c2) { S.ok = false; S.level = 1; return; }
        S.q = n.l.map(function (x) { return { n: x, ctx: c2 }; }).concat(S.q); continue;
      }
      break;
    }
    S.line = n.line || (firstOf(n).line) || S.line; S.loop = ctx.fv;
    exec(S, n, ctx);
    /* a trailing && or || that will not run should not cost the reader an empty step */
    while (S.q.length && S.q[0].n.t === 'after' && !S.wait && S.ok !== (S.q[0].n.op === '&&')) S.q.shift();
  }
  function srcOf(n) { if (n.src) return n.src; if (n.l) return n.l.map(srcOf).join('  & '); return srcOf(n.a) + ' ' + n.t + ' ' + srcOf(n.b); }

  function exec(S, n, ctx) {
    if (n.t === 'ask') { S.q.unshift({ n: n, ctx: ctx }); doAsk(S); return; }
    if (n.t === '|') {
      var list = []; var l = { fv: ctx.fv, io: ctx.io.slice(), stdin: ctx.stdin }; l.io[1] = { list: list };
      inside(S, n.a, l); if (S.ended) return;
      S.ok = true; inside(S, n.b, { fv: ctx.fv, io: ctx.io, stdin: list }); if (!S.ended) S.note = 'What the left side prints goes into the right side instead of the window.'; return;
    }
    if (n.t === 'if') { doIf(S, n, ctx); return; }
    if (n.t === 'for') { doFor(S, n, ctx); return; }
    if (n.t === 'turn') { turn(S, n, ctx); return; }
    var before = n.text, t = delayed(S, loopVars(S, n.text, ctx.fv));
    if (S.filled[n.line] || t !== before) S.seen = t.trim();
    S.ok = true; var c = redirect(S, ctx, n.io); if (!c) { S.ok = false; S.level = 1; return; }
    command(S, c, t);
  }
  function command(S, ctx, t) {
    t = t.replace(/^[\s,;=]+/, ''); if (!t) return;
    if (/^[a-z]:\s*$/i.test(t)) { if (!/^c/i.test(t)) new Cmd(S, ctx, '', '').err('The system cannot find the drive specified.'); return; }
    var m = /^("[^"]*"?|[^\s,;="\/]+)/.exec(t) || [t], name = m[0], low = unq(name).toLowerCase(), rest = t.slice(name.length), k;
    if (!C[low] && (k = /^(echo|cd|chdir|md|mkdir|rd|rmdir|dir|type|del|call|goto)([.:\\+(\[\]].*)$/i.exec(name)) && !batFile(S, name)) { low = k[1].toLowerCase(); rest = k[2] + rest; }
    if (Object.prototype.hasOwnProperty.call(C, low)) { C[low](new Cmd(S, ctx, low, rest)); return; }
    var c = new Cmd(S, ctx, low, rest), base = low.replace(/^.*\\/, '').replace(/\.exe$/, ''), f = batFile(S, name);
    if (f) { S.q = []; S.prog = linesOf(f.n.text); S.script = f.segs; S.pos = 0; S.args = [name].concat(split(rest)); S.rest = rest.trim(); c.note('Hands over to ' + pathOf(f.segs) + ' and never comes back. CALL would come back.'); return; }
    if (S.programs && Object.prototype.hasOwnProperty.call(S.programs, base)) {
      var code = S.programs[base](split(rest).map(unq), { out: function (x) { c.say(x); }, err: function (x) { write(S, ctx, 2, x, 'err'); }, get: function (v) { return getVar(S, v); }, world: S.world, cwd: pathOf(S.cwd) }) || 0;
      S.level = code; S.ok = !code; c.note(base + ' is a separate program. This is a pretend answer from it. ERRORLEVEL is ' + code + '.'); return;
    }
    if (REAL.test(base) || /\.exe$/i.test(low)) { if (!ctx.io[1]) screen(S, '(' + base + ' is not run here)', 'sim'); S.level = 0; c.note('On a real PC this would run ' + base + '. Here it is skipped and counts as having worked.'); return; }
    c.err("'" + unq(name) + "' is not recognized as an internal or external command,\noperable program or batch file.", 9009); c.note('Windows has no command or program called ' + unq(name) + '.');
  }

  function number(s) { return /^[+-]?(0x[\da-f]+|0[0-7]*|[1-9]\d*)$/i.test(s) ? (s[0] === '-' ? -1 : 1) * (/^[+-]?0x/i.test(s) ? parseInt(s.replace(/^[+-]/, ''), 16) : /^[+-]?0\d/.test(s) ? parseInt(s.replace(/^[+-]/, ''), 8) : parseInt(s.replace(/^[+-]/, ''), 10)) : null; }
  function doIf(S, n, ctx) {
    var f = function (x) { return delayed(S, loopVars(S, x, ctx.fv)); }, a = f(n.a), b = n.b == null ? null : f(n.b), yes, said, x, y, c = new Cmd(S, ctx, 'if', '');
    if (n.op === 'exist') {
      var segs = resolve(a, S.cwd), dirOnly = /[\\\/]"?$/.test(a);
      yes = /^"?nul"?$/i.test(a) || (!!segs && (wild(segs[segs.length - 1] || '') ? c.find(a).length > 0 : !!node(S.fs, segs) && (!dirOnly || node(S.fs, segs).d))); said = unq(a) + (yes ? ' exists' : ' does not exist');
    } else if (n.op === 'defined') { yes = getVar(S, a) != null; said = a + (yes ? ' has a value' : ' has no value'); }
    else if (n.op === 'errorlevel') { yes = S.level >= +a; said = 'ERRORLEVEL is ' + S.level + ', which is ' + (yes ? '' : 'not ') + a + ' or more'; }
    else {
      x = number(a); y = number(b); var nums = n.op !== '==' && x != null && y != null;
      if (!nums) { x = n.i ? a.toLowerCase() : a; y = n.i ? b.toLowerCase() : b; if (n.op !== '==' && n.op !== 'EQU' && n.op !== 'NEQ') { x = order(x, y); y = 0; } }
      yes = { '==': x === y, EQU: x === y, NEQ: x !== y, LSS: x < y, LEQ: x <= y, GTR: x > y, GEQ: x >= y }[n.op];
      said = a + ' ' + n.op + ' ' + b + ' is ' + yes;
      if (!nums && /^(LSS|LEQ|GTR|GEQ)$/.test(n.op) && number(unq(a)) != null && number(unq(b)) != null) S.tip = 'The quotes make this compare text, letter by letter, not numbers. For numbers, leave the quotes out.';
    }
    if (S.filled[n.line] || a !== n.a || b !== (n.b == null ? null : n.b)) S.seen = 'if ' + (n.i ? '/i ' : '') + (n.not ? 'not ' : '') + (b == null ? n.op + ' ' + a : a + (n.op === '==' ? '==' : ' ' + n.op + ' ') + b);
    var go = yes !== n.not, next = go ? n.then : n.els;
    S.note = said + '.' + (n.not ? ' NOT turns that round.' : '') + (go ? ' So the command' + (n.then.t === 'block' ? 's in ( )' : '') + ' after it run' + (n.then.t === 'block' ? '.' : 's.') : n.els ? ' So the ELSE part runs.' : ' So this part is skipped.');
    if (next) S.q.unshift({ n: next, ctx: ctx });
  }
  function order(a, b) { return a === b ? 0 : a.localeCompare(b, 'en', { sensitivity: 'base' }) || (a < b ? 1 : -1); }

  function doFor(S, n, ctx) {
    var f = function (x) { return delayed(S, loopVars(S, x, ctx.fv)); }, set = f(n.set), items = [], c = new Cmd(S, ctx, 'for', ''), t = { t: 'turn', v: n.v, body: n.body, line: n.line, i: 0 };
    if (n.mode === 'l') {
      var p = split(set).map(function (x) { return number(x) || 0; }); t.num = p[0] || 0; t.by = p[1] || 0; t.to = p[2] || 0;
      S.note = 'Counts from ' + t.num + ' to ' + t.to + ' in steps of ' + t.by + '.'; S.q.unshift({ n: t, ctx: ctx }); if (!more(t)) { S.q.shift(); S.note += ' There is nothing to count, so the loop is skipped.'; } return;
    }
    if (n.mode === 'f') items = forF(S, n, set, ctx, c);
    else if (n.mode === 'r') {
      var root = n.opt ? resolve(f(n.opt), S.cwd) : S.cwd;
      (function walk(at) {
        var d = at && node(S.fs, at); if (!d || !d.d) return;
        split(set).forEach(function (s) { if (wild(s)) names(d, unq(s)).forEach(function (k) { if (seenFile(d.ch[k])) items.push(pathOf(real(S.fs, at).concat(k))); }); else items.push(pathOf(at) + '\\' + unq(s)); });
        names(d).forEach(function (k) { if (d.ch[k].d) walk(at.concat(k)); });
      })(root);
    } else split(set).forEach(function (s) {
      if (!wild(s)) { items.push(s); return; }
      var pre = unq(s).replace(/[^\\\/]*$/, ''); c.find(s, n.mode === 'd' ? function (x) { return x.d; } : seenFile).forEach(function (x) { items.push(pre + x.segs[x.segs.length - 1]); });
    });
    if (S.ended) return;
    t.items = items; S.note = items.length ? 'The loop will go round ' + plural(items.length, 'time') + '.' : 'Nothing to loop over, so the loop is skipped.';
    if (items.length) S.q.unshift({ n: t, ctx: ctx });
  }
  function more(t) { return t.items ? t.i < t.items.length : t.by >= 0 ? t.num <= t.to : t.num >= t.to; }
  function turn(S, n, ctx) {
    var fv = Object.assign({}, ctx.fv), v = n.items ? n.items[n.i] : String(n.num), set = {};
    if (Array.isArray(v)) v.forEach(function (x, i) { set[String.fromCharCode(n.v.charCodeAt(0) + i)] = x; }); else set[n.v] = v;
    Object.assign(fv, set); S.loop = fv;
    S.note = Object.keys(set).map(function (k) { return '%%' + k + ' is now ' + (set[k] || 'empty'); }).join(', ') + (n.items ? ' (' + (n.i + 1) + ' of ' + n.items.length + ').' : '.');
    var nx = Object.assign({}, n, n.items ? { i: n.i + 1 } : { num: n.num + n.by });
    S.q.unshift({ n: n.body, ctx: { fv: fv, io: ctx.io, stdin: ctx.stdin }, show: true }); if (more(nx)) S.q.splice(1, 0, { n: nx, ctx: ctx });
  }
  function forF(S, n, set, ctx, c) {
    var o = unq(n.opt), bq = /\busebackq\b/i.test(o), m, d = ' \t', eol = ';', skip = 0, toks = [1], star = false, lines = [], s = set.trim(), q = bq ? '`' : "'", out = [];
    if ((m = /delims=(.*)$/i.exec(o))) { d = m[1]; var cutAt = /\s+(tokens|skip|eol|usebackq)\b/i.exec(d); if (cutAt) d = d.slice(0, cutAt.index); }
    if ((m = /eol=(.)/i.exec(o))) eol = m[1]; if ((m = /skip=(\d+)/i.exec(o))) skip = +m[1];
    if ((m = /tokens=([\d,\-*]+)/i.exec(o))) { toks = []; star = /\*$/.test(m[1]); m[1].replace(/\*$/, '').split(',').forEach(function (p) { var r = p.split('-'); if (!p) return; for (var i = +r[0]; i <= +(r[1] || r[0]); i++) toks.push(i); }); toks.sort(function (a, b) { return a - b; }); }
    if (s[0] === q && s[s.length - 1] === q && s.length > 1) {
      var tree; try { tree = new Parser(s.slice(1, -1), n.line, function () { return null; }).amp(); } catch (e) { if (!(e instanceof Oops)) throw e; screen(S, e.msg, 'err'); return []; }
      var io = ctx.io.slice(); io[1] = { list: lines }; inside(S, tree, { fv: ctx.fv, io: io, stdin: [] });
    } else if (!bq && s[0] === '"') lines = [s.replace(/^"|"$/g, '')];
    else if (bq && s[0] === "'") lines = [s.replace(/^'|'$/g, '')];
    else split(s).forEach(function (f) { var l = c.find(f, isFile); if (!l.length) { c.err('The system cannot find the file ' + unq(f) + '.'); return; } lines = lines.concat(linesOf(l[0].n.text).slice(skip)); });
    if (s[0] === q) lines = lines.slice(skip);
    lines.forEach(function (l) {
      if (!l || l[0] === eol && d.indexOf(eol) < 0) return;
      var parts = [], i = 0, st;
      for (;;) { while (i < l.length && d.indexOf(l[i]) >= 0) i++; if (i >= l.length) break; st = i; while (i < l.length && d.indexOf(l[i]) < 0) i++; parts.push([st, l.slice(st, i)]); }
      var after = toks.length ? toks[toks.length - 1] : 0, got = toks.map(function (k) { return parts[k - 1] ? parts[k - 1][1] : ''; });
      if (star) got.push(parts[after] ? l.slice(parts[after][0]) : '');
      if (parts.length && got.some(function (x) { return x !== ''; })) out.push(got);
    });
    return out;
  }

  /* ================= what the page gets ================= */
  function start(src, opt) {
    opt = opt || {};
    var SYS = { SystemRoot: 'C:\\Windows', USERNAME: 'You', USERPROFILE: 'C:\\Users\\You', LOCALAPPDATA: 'C:\\Users\\You\\AppData\\Local', TEMP: 'C:\\Users\\You\\AppData\\Local\\Temp', COMPUTERNAME: 'MY-PC', OS: 'Windows_NT', PATH: 'C:\\Windows\\system32;C:\\Windows' };
    var now = opt.now || new Date(), S, log, last;
    function fresh() {
      var script = resolve(opt.path || 'C:\\Work\\script.bat', []), fs = build(opt.drive || {}), n = fs;
      script.slice(0, -1).concat().forEach(function (p) { var k = key(n, p); if (k == null) { k = p; n.ch[k] = folder(); } n = n.ch[k]; });
      ['Windows'].concat(opt.drive && opt.drive.Users ? [] : ['Users']).forEach(function (p) { if (key(fs, p) == null) fs.ch[p] = folder(); });
      put(fs, script, file(String(src).replace(/\r?\n/g, '\r\n')));
      Object.keys(opt.attrs || {}).forEach(function (p) { var x = node(fs, resolve(p, [])); if (x) x.at = opt.attrs[p].toUpperCase(); });
      S = { fs: fs, script: script, cwd: script.slice(0, -1), prog: String(src).replace(/\r/g, '').split('\n'), pos: 0, q: [], frames: [], locals: [], dirs: [], env: Object.create(null), delayed: false, echo: true,
        args: [pathOf(script)].concat(opt.args || []), rest: (opt.args || []).join(' '), out: [], level: 0, ok: true, wait: null, ended: false, line: 0, note: '', tip: '', seen: '', filled: {}, loop: {}, sync: 0, quietKeys: !!opt.quietKeys, title: '', world: {}, programs: opt.programs,
        seed: now.getTime() % 100000 + 1, date: two(now.getDate()) + '/' + two(now.getMonth() + 1) + '/' + now.getFullYear(), time: padL(now.getHours(), 2) + ':' + two(now.getMinutes()) + ':' + two(now.getSeconds()) + '.00' };
      Object.keys(SYS).forEach(function (k) { S.env[k.toUpperCase()] = { n: k, v: SYS[k], sys: true }; });
      Object.keys(opt.vars || {}).forEach(function (k) { setVar(S, k, String(opt.vars[k])); });
      last = { env: S.env, drive: flat(fs) };
    }
    function act(e) {
      last = { env: copyEnv(S.env), drive: null, fs: clone(S.fs) }; S.note = ''; S.tip = ''; S.seen = '';
      if (e.s) { tick(S); return; }
      var w = S.wait; S.wait = null;
      if (w.kind === 'line') settleLine(S, w.name, e.a, true);
      else if (w.kind === 'key') { if (!w.quiet) screen(S, '', 'out'); S.note = 'A key was pressed, so the script goes on.'; }
      else if (w.kind === 'choice') settleChoice(S, w.keys, e.a);
      else { screen(S, S.quietKeys ? '' : e.a, 'out', S.quietKeys); settleAsk(S, e.a); }
    }
    function view(limit) {
      var was = {}, drive = flat(S.fs), old = last.drive || flat(last.fs); old.forEach(function (f) { was[f.path] = f; });
      return {
        line: S.line, note: S.note, tip: S.tip, seen: S.seen,                        // seen: the command after the blanks were filled in
        out: S.out.map(function (o) { return { t: o.t, k: o.k, open: o.open }; }),    // k: out, err, echo, or sim for the simulator's own words
        vars: Object.keys(S.env).filter(function (k) { return !S.env[k].sys; }).map(function (k) { return { name: S.env[k].n, value: S.env[k].v, changed: !last.env[k] || last.env[k].v !== S.env[k].v }; }),
        gone: Object.keys(last.env).filter(function (k) { return !S.env[k]; }).map(function (k) { return last.env[k].n; }),
        loop: Object.keys(S.loop).map(function (k) { return { name: '%%' + k, value: S.loop[k] }; }),
        args: S.args.slice(1), errorlevel: S.level, cwd: pathOf(S.cwd), title: S.title, depth: S.frames.length,
        drive: drive.map(function (f) { var o = was[f.path]; f.isNew = !o; f.changed = !o || o.text !== f.text || o.at !== f.at; delete was[f.path]; return f; }), removed: Object.keys(was),
        waiting: S.wait && { kind: S.wait.kind, prompt: S.wait.prompt, name: S.wait.name, keys: S.wait.keys }, ended: S.ended, endless: !!limit, steps: log.length
      };
    }
    var api = {
      step: function () { if (!S.ended && !S.wait) { log.push({ s: 1 }); act(log[log.length - 1]); } return view(); },
      answer: function (t) { if (S.wait) { log.push({ a: String(t == null ? '' : t).replace(/[\r\n]+/g, ' ') }); act(log[log.length - 1]); } return view(); },
      run: function () { var i = 0; while (!S.ended && !S.wait && i++ < MAX_RUN) { log.push({ s: 1 }); act(log[log.length - 1]); } return view(!S.ended && !S.wait); },
      back: function () { var l = log.slice(0, -1); fresh(); log = l; l.forEach(act); return view(); },
      reset: function () { fresh(); log = []; return view(); },
      state: function () { return view(); }
    };
    api.reset(); return api;
  }

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.BAT_SIM = { start: start };
})();
