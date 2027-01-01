/* jupyter.js — makes the JupyterLite pages (lab, tree, repl, notebooks, edit, consoles) part of the section:
 *
 *   <script src="../book/js/theme.js"></script><script src="../book/js/jupyter.js" data-name="Files"></script>   in <head>
 *
 * · Jupyter starts in the theme of the section's light / dark setting, and changes with it while open.
 *   Its colours: book/css/observatory-jupyter.css, on top of colors.css.
 * · Choosing a theme in Jupyter's own Settings menu sets the section's setting too.
 * · A strip on top with the way back to the home page and the light / dark button (theme.js drives it).
 * Jupyter reads its settings from jupyter-lite.json, so the theme is written into that file's answer here.
 */
(function () {
  "use strict";
  var ID = "@jupyterlab/apputils-extension:themes", NAME = (document.currentScript && document.currentScript.dataset.name) || "Jupyter";
  function want() { return AITheme.dark() ? "JupyterLab Dark" : "JupyterLab Light"; }

  var real = window.fetch;
  window.fetch = function (u) {
    var p = real.apply(this, arguments);
    if (!/\/jupyter-lite\.json(\?|$)/.test(String(u && u.url || u))) return p;
    return p.then(function (r) {
      return r.ok ? r.json().then(function (j) {
        var d = j["jupyter-config-data"] = j["jupyter-config-data"] || {}, s = d.settingsOverrides = d.settingsOverrides || {};
        s[ID] = Object.assign({}, s[ID], { theme: want(), "adaptive-theme": false });
        d.exposeAppInBrowser = true;
        return new Response(JSON.stringify(j), { headers: { "Content-Type": "application/json" } });
      }) : r;
    });
  };

  var css = document.createElement("style");
  css.textContent =
    "#ai-strip{position:fixed;z-index:10000;top:0;left:0;right:0;height:calc(44px + env(safe-area-inset-top,0px));padding:env(safe-area-inset-top,0px) 4px 0 12px;box-sizing:border-box;display:flex;align-items:center;gap:8px;background:var(--panel);border-bottom:1px solid var(--rule);color:var(--ink-soft);font:400 17px/1.2 'EB Garamond',Georgia,serif}" +
    "#ai-strip a{display:flex;align-items:center;gap:4px;min-height:43px;color:var(--ink-bright);font-weight:500;text-decoration:none;white-space:nowrap}#ai-strip a:hover{color:var(--cyan)}" +
    "#ai-strip span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    "#ai-strip button{flex:none;width:44px;height:43px;display:grid;place-items:center;border:0;background:none;color:var(--ink-soft);cursor:pointer}" +
    "#ai-strip :focus-visible{outline:2px solid var(--cyan);outline-offset:-3px}" +
    "#ai-strip svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    "body>#main{top:calc(44px + env(safe-area-inset-top,0px))!important;height:auto!important;bottom:0!important}" +
    "@media print{#ai-strip{display:none}}";
  document.head.appendChild(css);
  function strip() {
    var s = document.createElement("div"); s.id = "ai-strip";
    s.innerHTML = '<a href="../index.html#practice"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5"/></svg>Machine Learning</a><span>/ ' + NAME +
      '</span><button type="button" id="themeBtn" aria-label="Switch light / dark theme" title="Light or dark"><svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><circle cx="8" cy="8" r="6.3" stroke-width="1.4"/><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor" stroke="none"/></svg></button>';
    document.body.appendChild(s);
    /* JupyterLab is never narrower than 450px: on a phone the page runs off the side, the strip must not */
    var vv = window.visualViewport;
    function fit() { if (vv) s.style.maxWidth = Math.ceil(vv.width * vv.scale) + "px"; }
    fit(); window.addEventListener("resize", fit); if (vv) vv.addEventListener("resize", fit);
  }
  if (document.body) strip(); else document.addEventListener("DOMContentLoaded", strip);

  /* once Jupyter runs: a theme saved earlier in its own settings may win over the file, so set it again */
  var app = null, busy = 0;
  function now() { return document.body.dataset.jpThemeName || ""; }
  function isDark(n) { return /dark/i.test(n); }
  function push() {
    if (!app || isDark(now()) === AITheme.dark()) return;
    busy = Date.now() + 4000;
    app.commands.execute("apputils:change-theme", { theme: want() }).catch(function () {});
  }
  AITheme.on(push);
  var tries = 0, t = setInterval(function () {
    if (++tries > 240) return clearInterval(t);
    if (!window.jupyterapp || !now()) return;
    clearInterval(t); app = window.jupyterapp;
    app.restored.then(function () {
      push();
      new MutationObserver(function () {
        if (isDark(now()) === AITheme.dark()) { busy = 0; return; }
        if (Date.now() > busy) AITheme.set(isDark(now()) ? "dark" : "light");   /* chosen in Jupyter's menu */
      }).observe(document.body, { attributes: true, attributeFilter: ["data-jp-theme-name"] });
    });
  }, 250);
})();
