/* py-worker.js — Python for the chapter reader (book/js/reader.js is the page side).
 * A worker, so the page stays usable while a cell runs and Stop can end it. All cells of a
 * chapter share one session, as in Jupyter; Stop ends the session, so its variables go too.
 * It stays under Coding/AI_study/: study-sw.js (the offline copy) serves only this folder.
 *
 * in:   {t:"init", base, wheels}
 *       {t:"run", id, src, name, apart, files:[{url, path, as}]}   files: written before the run
 * out:  {t:"ready"}  {t:"loadfail", message}  {t:"say", id, s}  {t:"started", id}
 *       {t:"text", id, s}
 *       {t:"done", id, result, figs, error: null | {type, msg, line, trace, missing}}
 */
"use strict";
var py = null, WHEELS = "", BASE = "", have = {};

/* import name -> packages that are not in _lib/pyodide's own list. Files ending in .whl / .zip
   without "/" are in files/wheels/ (or _lib/pyodide for the two marked "lib:"), in load order;
   anything else is a Pyodide or PyPI name and needs internet the first time. */
var EXTRA = {
  seaborn: ["pandas", "matplotlib", "lib:seaborn-0.13.2-py3-none-any.whl"],
  imblearn: ["scikit-learn", "lib:imbalanced_learn-0.12.3-py3-none-any.whl"],
  sqlite3: ["sqlite3-1.0.0.zip"],
  nltk: ["sqlite3-1.0.0.zip", "regex-2024.4.16-cp312-cp312-pyodide_2024_0_wasm32.whl", "joblib", "nltk-3.8.1-py3-none-any.whl"],
  openpyxl: ["et_xmlfile-2.0.0-py3-none-any.whl", "openpyxl-3.1.5-py2.py3-none-any.whl"],
  skimage: ["scikit-image"]
};

var HELPER = `
import os, sys, io, builtins, warnings, traceback, linecache, base64, json, time, js
from pyodide.ffi import to_js
from pyodide.code import eval_code_async
os.environ['MPLBACKEND'] = 'AGG'

class _Reader:
    LIMIT = 60000
    def __init__(self): self.id = 0; self.n = 0; self.buf = []
    def post(self, **m): js.postMessage(to_js(m, dict_converter=js.Object.fromEntries))
    def flush(self):
        if self.buf:
            s = ''.join(self.buf); self.buf = []; self.post(t='text', id=self.id, s=s)
    def write(self, s):
        room = self.LIMIT - self.n
        if room > 0:
            self.buf.append(s[:room])
            if len(s) >= room: self.buf.append('\\n… the rest of the output is not shown.')
        self.n += len(s)
        if '\\n' in s and room > 0: self.flush()
        return len(s)

_reader = _Reader()

class _Out(io.TextIOBase):
    encoding = 'utf-8'
    def writable(self): return True
    def flush(self): _reader.flush()
    def write(self, s): return _reader.write(s)

def _no_input(prompt=''):
    raise RuntimeError('input() does not work in the browser. Set a variable in the code instead.')

def _warn(message, category, filename, lineno, file=None, line=None):
    # one line, without the library's path and code
    s = ' '.join(str(message).split())
    print('Note: ' + (s if len(s) < 240 else s[:238] + '…'))

def _filters():
    # messages about future versions and about there being no window teach nothing here
    warnings.resetwarnings()
    for c in (DeprecationWarning, PendingDeprecationWarning, FutureWarning, ImportWarning, ResourceWarning):
        warnings.simplefilter('ignore', c)
    warnings.filterwarnings('ignore', '.*non-GUI backend.*')
    warnings.filterwarnings('ignore', '.*non-interactive.*')
    warnings.filterwarnings('ignore', '.*joblib will operate in serial mode.*')
    warnings.filterwarnings('ignore', '.*Loky-backed.*')
    warnings.showwarning = _warn

def _figs():
    if 'matplotlib.pyplot' not in sys.modules: return []
    plt = sys.modules['matplotlib.pyplot']; out = []
    try:
        for n in plt.get_fignums():
            b = io.BytesIO()
            # light in both looks: matplotlib writes its axes and labels in black
            plt.figure(n).savefig(b, format='png', dpi=110, bbox_inches='tight', facecolor='#f5f6f8', edgecolor='none')
            out.append(base64.b64encode(b.getvalue()).decode())
    finally: plt.close('all')
    return out

def _explain(e, name):
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == name]
    line = frames[-1].lineno if frames else None
    msg = str(e)
    if isinstance(e, SyntaxError):
        msg = e.msg
        if e.filename == name: line = e.lineno
    tb = e.__traceback__
    while tb is not None and tb.tb_frame.f_code.co_filename != name: tb = tb.tb_next
    return {'type': type(e).__name__, 'msg': msg, 'line': line, 'missing': getattr(e, 'name', None),
        'trace': ''.join(traceback.format_exception(type(e), e, tb))}

async def _reader_run(src, id, name, g, apart=False):
    if apart: g = dict(g)   # an exercise sees the chapter's variables but does not change them
    _reader.id, _reader.n, _reader.buf = id, 0, []
    old = sys.stdout, sys.stderr, builtins.input
    sys.stdout = sys.stderr = _Out(); builtins.input = _no_input
    linecache.cache[name] = (len(src), None, src.splitlines(True), name)
    bad, pics, res = None, [], ''
    try:
        with warnings.catch_warnings():
            _filters()
            try:
                r = await eval_code_async(src, g, filename=name)
                if r is not None:
                    res = repr(r); g['_'] = r
                    if len(res) > _Reader.LIMIT: res = res[:_Reader.LIMIT] + '\\n… the rest is not shown.'
            except SystemExit: pass
            except BaseException as e: bad = _explain(e, name)
            _reader.flush()
            try: pics = _figs()
            except Exception as e: bad = bad or _explain(e, name)
    finally: sys.stdout, sys.stderr, builtins.input = old
    return json.dumps({'result': res, 'figs': pics, 'error': bad})

# --- lines that only work in Jupyter; reader.js rewrites them to these calls ---
def _ipy_timeit(stmt, g):
    t = time.perf_counter(); exec(stmt, g); d = time.perf_counter() - t
    print('%.3g s (one run; Jupyter would repeat it and take the average)' % d)
def _ipy_skip(line):
    print('(skipped in the browser: ' + line + ')')
async def _ipy_pip(names):
    for n in names:
        if n.startswith('-'): continue
        print(n + (' is ready.' if await js.readerPip(n) else ' could not be installed in the browser.'))
`;

var PIP = { "scikit-image": "skimage", "sklearn.utils": "sklearn", "imbalanced-learn": "imblearn", nltk: "nltk", seaborn: "seaborn", openpyxl: "openpyxl",
  "scikit-learn": "sklearn", sklearn: "sklearn", numpy: "numpy", pandas: "pandas", matplotlib: "matplotlib", scipy: "scipy", joblib: "joblib" };
var IN_LIB = { sklearn: "scikit-learn", numpy: "numpy", pandas: "pandas", matplotlib: "matplotlib", scipy: "scipy", joblib: "joblib" };

/* load one import name; true when it can be imported afterwards */
async function need(name, say) {
  if (have[name]) return true;
  var list = EXTRA[name] || (IN_LIB[name] ? [IN_LIB[name]] : null);
  if (say) say(name);
  if (!list) {
    /* imported inside another package (pandas' .plot.kde() needs scipy): Pyodide may have it */
    var n = Object.keys(py.loadedPackages).length;
    await py.loadPackage(name, QUIET);
    return Object.keys(py.loadedPackages).length > n;
  }
  for (var i = 0; i < list.length; i++) {
    var p = list[i];
    if (/^lib:/.test(p)) p = BASE + p.slice(4);
    else if (/\.(whl|zip)$/.test(p)) p = WHEELS + p;
    if (/sqlite3.*\.zip$/.test(p)) {   /* part of the standard library, so it goes there */
      if (have[p]) continue;
      var r = await fetch(p); if (!r.ok) throw new Error("fetch " + r.status);
      py.unpackArchive(await r.arrayBuffer(), "zip", { extractDir: "/lib/python3.12" });
    } else if (!have[p]) await py.loadPackage(p, QUIET);
    have[p] = true;
  }
  py.runPython("import importlib; importlib.invalidate_caches()");
  try { py.runPython("import " + name); } catch (e) { return false; }
  return (have[name] = true);
}
var QUIET = { messageCallback: function () {}, errorCallback: function () {} };
self.readerPip = function (n) { return PIP[n] ? need(PIP[n]).catch(function () { return false; }) : Promise.resolve(false); };

async function putFiles(list) {
  for (var i = 0; i < list.length; i++) {
    var f = list[i]; if (have["file:" + f.path]) continue;
    try {
      var r = await fetch(f.url); if (!r.ok) continue;
      var full = f.path[0] === "/" ? f.path : "/home/pyodide/" + f.path;
      py.FS.mkdirTree(full.replace(/\/[^/]*$/, ""));
      py.FS.writeFile(full, new Uint8Array(await r.arrayBuffer()));
      have["file:" + f.path] = true;
    } catch (e) { /* the cell will say that the file is missing */ }
  }
}

async function run(m) {
  var say = function (s) { postMessage({ t: "say", id: m.id, s: s }); }, failed = "";
  await putFiles(m.files || []);
  /* our own copies first; those imports are then hidden from Pyodide, which would go online for them */
  var rest = m.src;
  for (var k in EXTRA) {
    var re = new RegExp("^[ \\t]*(import|from)[ \\t]+" + k + "\\b.*$", "gm");
    if (re.test(m.src) || (k === "openpyxl" && /read_excel|to_excel/.test(m.src))) {
      rest = rest.replace(re, "");
      try { await need(k, say); } catch (e) { failed = String(e && e.message || e); }
    }
  }
  await py.loadPackagesFromImports(rest, {
    messageCallback: function (s) { var x = /^Loading ([\w-]+)/.exec(s); if (x) say(x[1]); },
    errorCallback: function (s) { failed = s; }
  }).catch(function (e) { failed = String(e && e.message || e); });
  postMessage({ t: "started", id: m.id });
  var f = py.globals.get("_reader_run"), out;
  try {
    for (var tries = 0; ; tries++) {
      out = JSON.parse(await f(m.src, m.id, m.name || "cell.py", py.globals, !!m.apart));
      var e = out.error;
      if (!e || tries || e.type !== "ModuleNotFoundError" && e.type !== "ImportError" || !e.missing) break;
      var got = false;
      try { got = await need(String(e.missing).split(".")[0], say); } catch (x) { failed = String(x && x.message || x); }
      if (!got) break;
    }
  } finally { f.destroy(); }
  if (out.error && failed) out.error.failed = failed;
  postMessage({ t: "done", id: m.id, result: out.result, figs: out.figs, error: out.error });
}

var line = Promise.resolve();   /* one at a time, in order */
self.onmessage = function (ev) {
  var m = ev.data || {};
  if (m.t === "init") {
    BASE = m.base; WHEELS = m.wheels;
    line = line.then(function () {
      importScripts(BASE + "pyodide.js");
      return loadPyodide({ indexURL: BASE });
    }).then(function (p) { py = p; return p.runPythonAsync(HELPER); })
      .then(function () { postMessage({ t: "ready" }); },
            function (err) { postMessage({ t: "loadfail", message: String(err && err.message || err) }); });
  } else if (m.t === "run") {
    line = line.then(function () { return run(m); }).catch(function (err) {
      postMessage({ t: "done", id: m.id, result: "", figs: [], crash: true,
        error: { type: "Python stopped", msg: "", line: null, trace: String(err && err.message || err) } });
    });
  }
};
