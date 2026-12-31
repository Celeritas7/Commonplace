/* On a phone the site's floating buttons (backup, quiz, scroll, sync, bookmarks) sat on top of the text.
   Here they fold into one button. The buttons themselves belong to the shared scripts and are only hidden. */
(function () {
  var st = document.createElement('style');
  st.textContent = '#bt-tools{display:none}' +
    '@media (max-width:720px){' +
    '#bt-tools{display:flex;position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:10000;width:44px;height:44px;align-items:center;justify-content:center;padding:0;border-radius:999px;border:1px solid #39465a;background:#141b26;color:#d7dee9;font:700 20px/1 system-ui,sans-serif;cursor:pointer}' +
    'html.bt-open #bt-tools{border-color:#e8b64c;color:#e8b64c}' +
    'html:not(.bt-open) :is(.cpb-pill,#cpx-fab,#cpq-pill,#cpa-hbtn,#cpa-pill:not(.on),#reading-sync-bar:not(.rs-open)){display:none!important}' +
    'html.bt-open #cpx-fab{bottom:calc(64px + env(safe-area-inset-bottom,0px))!important;right:10px!important}' +
    '}';
  document.head.appendChild(st);
  function add() {
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'bt-tools';
    function set(open) {
      document.documentElement.classList.toggle('bt-open', open);
      b.textContent = open ? '✕' : '⋯';
      b.setAttribute('aria-expanded', String(open));
      b.setAttribute('aria-label', open ? 'Hide study tools' : 'Show study tools: bookmarks, quiz, scroll, backup');
    }
    b.addEventListener('click', function () { set(!document.documentElement.classList.contains('bt-open')); });
    set(false);
    document.body.appendChild(b);
  }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
