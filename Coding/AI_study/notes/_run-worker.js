/* _run-worker.js — Python for the Run boxes in the notes (notes/_run.js is the page side).
 * It must stay inside notes/: a worker is served by the service worker whose scope holds
 * the worker's own URL, and study-sw.js (the offline copy) covers notes/, not Coding/Python/.
 *
 * in:   {t:"init", base}   {t:"run", id, src}
 * out:  {t:"ready"}  {t:"loadfail", message}  {t:"say", id, s}  {t:"started", id}
 *       {t:"text", id, kind:"out"|"err", s}  {t:"limit", id}
 *       {t:"done", id, figs, error: null | {head, line, code, trace}}
 */
"use strict";
var py = null;

var HELPER = [
  "import os, sys, io, builtins, warnings, traceback, linecache, base64, json, js",
  "from pyodide.ffi import to_js",
  "os.environ['MPLBACKEND'] = 'AGG'",
  "NAME, LIMIT = 'your_code.py', 20000",
  "class Halt(BaseException): pass",
  "def post(**m): js.postMessage(to_js(m, dict_converter=js.Object.fromEntries))",
  "def no_input(prompt=''):",
  "    raise RuntimeError('input() does not work in these boxes. Set a variable in the code instead.')",
  "class Out(io.TextIOBase):",
  "    def __init__(self, st, kind): self.st, self.kind, self.buf = st, kind, []",
  "    def writable(self): return True",
  "    def flush(self):",
  "        if self.buf:",
  "            s = ''.join(self.buf); self.buf = []; post(t='text', id=self.st['id'], kind=self.kind, s=s)",
  "    def write(self, s):",
  "        st = self.st",
  "        if st['halt']: raise Halt()",
  "        room = LIMIT - st['n']; st['n'] += len(s); self.buf.append(s[:room])",
  "        if len(s) > room:",
  "            st['halt'] = True; self.flush(); post(t='limit', id=st['id']); raise Halt()",
  "        if '\\n' in s: self.flush()",
  "        return len(s)",
  "def style():",
  "    import matplotlib as mpl",
  "    mpl.rcdefaults()",
  "    mpl.rcParams.update({'figure.figsize': (5.6, 3.3), 'savefig.dpi': 150, 'font.size': 11,",
  "        'axes.spines.top': False, 'axes.spines.right': False, 'legend.frameon': False,",
  "        'axes.prop_cycle': mpl.cycler(color=['#534ab7', '#c75b12', '#008080', '#D81B60', '#6b6a64'])})",
  "def figs():",
  "    if 'matplotlib.pyplot' not in sys.modules: return []",
  "    plt = sys.modules['matplotlib.pyplot']; out = []",
  "    for n in plt.get_fignums():",
  "        b = io.BytesIO(); plt.figure(n).savefig(b, format='png', bbox_inches='tight')",
  "        out.append(base64.b64encode(b.getvalue()).decode())",
  "    plt.close('all'); return out",
  "def explain(e, src):",
  "    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == NAME]",
  "    line = frames[-1].lineno if frames else None",
  "    if isinstance(e, SyntaxError) and e.filename == NAME: line = e.lineno",
  "    msg = e.msg if isinstance(e, SyntaxError) else str(e)",
  "    rows = src.split('\\n')",
  "    tb = e.__traceback__.tb_next if e.__traceback__ else None",
  "    return {'head': type(e).__name__ + (': ' + msg if msg else ''), 'line': line,",
  "        'code': rows[line - 1].strip() if line and line <= len(rows) else '',",
  "        'trace': ''.join(traceback.format_exception(type(e), e, tb))}",
  "def run(src, id):",
  "    st = {'id': id, 'n': 0, 'halt': False}",
  "    out, err = Out(st, 'out'), Out(st, 'err')",
  "    old = sys.stdout, sys.stderr, builtins.input",
  "    sys.stdout, sys.stderr, builtins.input = out, err, no_input",
  "    linecache.cache[NAME] = (len(src), None, src.splitlines(True), NAME)",
  "    bad, pics = None, []",
  "    try:",
  "        if 'matplotlib' in src: style()",
  "        with warnings.catch_warnings():",   /* so a box's own filters end with its run */
  "            warnings.filterwarnings('ignore', r'\\s*Pyarrow', DeprecationWarning)",
  "            exec(compile(src, NAME, 'exec'), {'__name__': '__main__', '__builtins__': builtins})",
  "    except Halt: pass",
  "    except SystemExit: pass",
  "    except BaseException as e: bad = explain(e, src)",
  "    finally: sys.stdout, sys.stderr, builtins.input = old",
  "    if st['halt']: figs(); return",
  "    out.flush(); err.flush()",
  "    try: pics = figs()",
  "    except Exception as e: bad = bad or explain(e, src)",
  "    post(t='done', id=id, figs=to_js(pics), error=None if bad is None else json.dumps(bad))"
].join("\n");

self.onmessage = function (e) {
  var m = e.data || {};
  if (m.t === "init") {
    Promise.resolve().then(function () {
      importScripts(m.base + "pyodide.js");
      return loadPyodide({ indexURL: m.base });
    }).then(function (p) { py = p; return p.runPythonAsync(HELPER); })
      .then(function () { postMessage({ t: "ready" }); },
            function (err) { postMessage({ t: "loadfail", message: String(err && err.message || err) }); });
  } else if (m.t === "run") {
    var failed = "";
    py.loadPackagesFromImports(m.src, {
      messageCallback: function (s) { if (/^Loading /.test(s)) postMessage({ t: "say", id: m.id, s: s }); },
      errorCallback: function (s) { failed = s; }
    }).catch(function () {}).then(function () {
      postMessage({ t: "started", id: m.id });
      var f = py.globals.get("run");
      try { f(m.src, m.id); } finally { f.destroy(); }
    }).catch(function (err) {
      postMessage({ t: "crash", id: m.id, message: failed || String(err && err.message || err) });
    });
  }
};
