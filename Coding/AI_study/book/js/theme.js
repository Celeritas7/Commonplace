/* theme.js — one light / dark setting for the whole section. Load it first in <head>, before any
 * stylesheet, so a page never flashes in the wrong colours:   <script src="…/book/js/theme.js"></script>
 *
 * · Saved under "aistudy.theme.v1": "light", "dark" or "auto" (auto follows the phone or computer, and is
 *   what you get until you choose).
 * · <html data-theme="light|dark"> is always the one being shown, so the CSS needs only those two.
 *   The colours: book/css/colors.css (home, chapters) and notes/_touch.css (notes).
 * · Any element with id="themeBtn" switches light <-> dark. The bar's Text sheet has all three choices.
 * · AITheme.get(), .set("dark"), .dark(), .on(fn): fn runs after every change (redraw canvases there).
 */
(function () {
  if (window.AITheme) return;
  var KEY = "aistudy.theme.v1", root = document.documentElement, subs = [], mq = window.matchMedia("(prefers-color-scheme: dark)");
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function get() {
    var t = ls(KEY);
    if (t === "light" || t === "dark" || t === "auto") return t;
    /* nothing chosen here yet: keep a dark choice made with the older, separate buttons */
    var skin = ""; try { skin = JSON.parse(ls("aistudy.reader.prefs.v1")).skin; } catch (e) {}
    return skin === "dark" || ls("gr-theme") === "dark" || ls("hub-theme") === "dark" ? "dark" : "auto";
  }
  function dark() { return root.getAttribute("data-theme") === "dark"; }
  function apply() {
    var t = get(), now = t === "auto" ? (mq.matches ? "dark" : "light") : t, was = root.getAttribute("data-theme");
    root.setAttribute("data-theme", now); root.style.colorScheme = now;
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m && document.head) { m = document.createElement("meta"); m.name = "theme-color"; document.head.appendChild(m); }
    if (m) m.content = now === "dark" ? "#0a0d15" : "#e8eaee";
    if (was !== now) subs.forEach(function (f) { f(); });
  }
  window.AITheme = {
    get: get, dark: dark,
    set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) {} apply(); },
    on: function (f) { subs.push(f); }
  };
  apply();
  mq.addEventListener("change", apply);
  window.addEventListener("storage", function (e) { if (e.key === KEY) apply(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) apply(); });   /* back to a page kept in memory */
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#themeBtn")) window.AITheme.set(dark() ? "light" : "dark");
  });
})();
/* "today", "3 weeks ago" for a saved review date (YYYY-MM-DD, written in UTC by the note pages): the Notes tab and the notes */
window.AIAgo = function (d) {
  var days = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(d)) / 864e5);
  function ago(n, one) { return n + " " + one + (n === 1 ? "" : "s") + " ago"; }
  return isNaN(days) ? String(d) : days <= 0 ? "today" : days === 1 ? "yesterday" : days < 14 ? ago(days, "day") : days < 60 ? ago(Math.floor(days / 7), "week") : days < 365 ? ago(Math.floor(days / 30), "month") : ago(Math.floor(days / 365), "year");
};
