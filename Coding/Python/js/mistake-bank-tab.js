/* mistake-bank-tab.js — Commonplace · Python. Draws the Mistake Bank tab.
   Visual layer only; js/mistake-bank.js feeds it from js/mistake-store.js.

   API
     MistakeBankTab.mount(el, data)    draw into el
     MistakeBankTab.update(partial)    merge + redraw
   data:
     { signedIn: bool, email, cloud: "ok"|"loading"|"off"|"error",
       items: [{ id, kind, title, source, t, snippet?, fix?, href, src }],   // oldest first
       resolved: number,
       onSignIn(email) -> Promise<errorText|"">, onResolve(item) -> true if handled here, onDrillAll() }
   All item strings are plain text and are escaped here. */
window.MistakeBankTab = (function () {
  "use strict";
  var CSS = ''
  + '.mbt{padding:4px 0 24px}'
  + '.mbt-k{font-family:"JetBrains Mono",monospace;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--green)}'
  + '.mbt h2{font-family:"Cormorant Garamond",serif;font-weight:600;font-size:30px;line-height:1.02;letter-spacing:-.3px;margin:6px 0 4px;color:var(--ink);text-wrap:balance}'
  + '.mbt-sub{font-size:16px;color:var(--ink-soft);margin:0 0 14px;text-wrap:pretty}'
  + '.mbt-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 14px}'
  + '.mbt-st{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;box-shadow:var(--shadow-sm)}'
  + '.mbt-st b{display:block;font-family:"Cormorant Garamond",serif;font-weight:600;font-size:30px;line-height:1;color:var(--ink)}'
  + '.mbt-st span{font-family:"JetBrains Mono",monospace;font-size:13px;color:var(--ink-mute)}'
  + '.mbt-so{background:var(--sage-soft);border:1px solid var(--sage);border-radius:14px;padding:16px;margin:0 0 18px}'
  + '.mbt-so h3{font-family:"Cormorant Garamond",serif;font-weight:600;font-size:22px;line-height:1.1;margin:4px 0 6px;color:var(--ink)}'
  + '.mbt-so p{margin:0 0 12px;font-size:16px;line-height:1.45;color:var(--ink)}'
  + '.mbt-so form{display:flex;flex-direction:column;gap:8px;margin:0}'
  + '.mbt-in{box-sizing:border-box;width:100%;min-height:48px;border-radius:10px;border:1px solid var(--line);background:var(--card);padding:0 14px;font-family:"EB Garamond",serif;font-size:17px;color:var(--ink)}'
  + '.mbt-in:focus{outline:none;border-color:var(--green)}'
  + '.mbt-sent{font-family:"JetBrains Mono",monospace;font-size:13px;color:var(--green);margin:2px 0 0}'
  + '.mbt-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:10px;font-family:"JetBrains Mono",monospace;font-size:13px;font-weight:700;letter-spacing:.3px;cursor:pointer;text-decoration:none;white-space:nowrap;border:1px solid var(--green-deep);background:var(--green-deep);color:var(--on-deep);box-sizing:border-box}'
  + '.mbt-btn:hover{background:var(--fill-dk);color:var(--on-deep)}'
  + '.mbt-btn.ghost{background:var(--card);color:var(--green);border-color:var(--line)}'
  + '.mbt-btn.ghost:hover{background:var(--sage-soft)}'
  + '.mbt-btn.w{width:100%}'
  + '.mbt-lh{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:4px 0 10px}'
  + '.mbt-who{font-family:"JetBrains Mono",monospace;font-size:13px;color:var(--ink-mute)}'
  + '.mbt-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin:0 0 10px;box-shadow:var(--shadow-sm)}'
  + '.mbt-ch{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 4px}'
  + '.mbt-tag{font-family:"JetBrains Mono",monospace;font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;padding:2px 8px;border-radius:4px;background:var(--bad-soft);color:var(--bad)}'
  + '.mbt-tag.self{background:var(--brass-soft);color:var(--brass-ink)}'
  + '.mbt-tag.wrong{background:var(--kw-soft);color:var(--kw)}'
  + '.mbt-meta{font-family:"JetBrains Mono",monospace;font-size:13px;color:var(--ink-mute);margin-left:auto}'
  + '.mbt-t{font-family:"Cormorant Garamond",serif;font-weight:600;font-size:21px;line-height:1.15;color:var(--ink);margin:2px 0 0;text-wrap:pretty}'
  + '.mbt-snip{margin:10px 0 0;background:var(--code-bg);color:var(--code-ink);border-radius:8px;padding:8px 10px;font-family:"JetBrains Mono",monospace;font-size:13px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}'
  + '.mbt-snip em{font-style:normal;color:var(--code-dim)}'
  + '.mbt-ans{margin:10px 0 0;background:var(--brass-soft);border:1px solid var(--brass-line);border-radius:10px;padding:10px 12px;font-size:16px;line-height:1.45;color:var(--ink)}'
  + '.mbt-ans .mbt-k{color:var(--brass-ink);display:block;margin-bottom:2px}'
  + '.mbt-acts{display:flex;gap:8px;margin-top:12px}'
  + '.mbt-acts .mbt-btn:first-child{flex:1}'
  + '.mbt-empty{text-align:center;background:var(--card);border:1px dashed var(--line);border-radius:14px;padding:28px 18px}'
  + '.mbt-empty .mbt-mark{font-family:"Cormorant Garamond",serif;font-weight:600;font-size:44px;line-height:1;color:var(--green)}'
  + '.mbt-empty h3{font-family:"Cormorant Garamond",serif;font-weight:600;font-size:24px;line-height:1.1;margin:8px 0 6px;color:var(--ink)}'
  + '.mbt-empty p{margin:0 auto 14px;font-size:16px;line-height:1.45;color:var(--ink-soft);max-width:34ch}'
  + '.mbt-ph{font-family:"JetBrains Mono",monospace;font-size:12px;color:var(--brass-ink);margin:12px 0 0}'
  + '@media (min-width:760px){.mbt-list{display:grid;grid-template-columns:1fr 1fr;gap:10px}.mbt-card{margin:0}.mbt-so form{flex-direction:row}.mbt-so .mbt-btn{flex:none}}';

  var KIND = { runtime: ["Runtime", ""], wrong: ["Missed", "wrong"], self: ["Self-marked", "self"] };
  var host = null, D = null, open = {};

  function css() { if (document.getElementById("mbt-css")) return; var s = document.createElement("style"); s.id = "mbt-css"; s.textContent = CSS; document.head.appendChild(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function ago(t) { var d = Math.max(0, Math.floor((Date.now() - t) / 864e5)); return d === 0 ? "today" : d + "d"; }
  function date(t) { return t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""; }
  function find(id) { return D.items.filter(function (x) { return x.id === id; })[0]; }

  function signedOutPanel() {
    return '<div class="mbt-so"><span class="mbt-k">Signed out</span>'
      + '<h3>Showing mistakes saved on this device</h3>'
      + '<p>Sign in to also see the ones saved to your account. Lesson drill and Practice tab mistakes stay on this device.</p>'
      + '<form data-act="signin"><input class="mbt-in" type="email" name="email" placeholder="you@example.com" autocomplete="email" required aria-label="Email address">'
      + '<button class="mbt-btn" type="submit">Email me a sign-in link</button></form>'
      + (D.__msg ? '<p class="mbt-sent" role="status">' + esc(D.__msg) + '</p>' : '')
      + '</div>';
  }
  function card(it) {
    var k = KIND[it.kind] || KIND.wrong, isOpen = !!open[it.id];
    return '<article class="mbt-card"><div class="mbt-ch"><span class="mbt-tag ' + k[1] + '">' + k[0] + '</span><span class="mbt-meta">' + esc(date(it.t)) + ' &middot; ' + esc(it.source) + '</span></div>'
      + '<h3 class="mbt-t">' + esc(it.title) + '</h3>'
      + (it.snippet ? '<div class="mbt-snip">' + esc(it.snippet.split("\n").slice(0, 6).join("\n")) + '</div>' : '')
      + (isOpen && it.fix ? '<div class="mbt-ans"><span class="mbt-k">What went wrong</span>' + esc(it.fix) + '</div>' : '')
      + '<div class="mbt-acts"><a class="mbt-btn" href="' + esc(it.href) + '" data-act="resolve" data-id="' + esc(it.id) + '">Re-solve &rarr;</a>'
      + (it.fix ? '<button class="mbt-btn ghost" type="button" data-act="answer" data-id="' + esc(it.id) + '" aria-expanded="' + isOpen + '">' + (isOpen ? 'Hide why' : 'Show why') + '</button>' : '')
      + '</div></article>';
  }
  function draw() {
    if (!host) return; css();
    var n = D.items.length, here = D.items.filter(function (x) { return x.src === "drill" || x.src === "panel"; }).length;
    var h = '<div class="mbt">'
      + '<span class="mbt-k">&sect; Mistake bank</span><h2>Every miss, kept until re-solved</h2>'
      + '<p class="mbt-sub">From lesson drills, practice problems and your account. Re-solve one and it leaves the bank.</p>'
      + '<div class="mbt-stats"><div class="mbt-st"><b>' + n + '</b><span>to re-solve</span></div><div class="mbt-st"><b>' + (D.resolved || 0) + '</b><span>fixed here</span></div><div class="mbt-st"><b>' + (n ? ago(D.items[0].t) : "—") + '</b><span>oldest</span></div></div>'
      + (D.signedIn || D.cloud === "off" ? '' : signedOutPanel())
      + (D.cloud === "off" ? '<p class="mbt-ph">Offline &middot; showing mistakes saved on this device</p>' : '')
      + (D.cloud === "error" ? '<p class="mbt-ph">Couldn&rsquo;t load your account list &middot; showing this device only</p>' : '')
      + (D.cloud === "loading" ? '<p class="mbt-ph">Loading your account list&hellip;</p>' : '');
    if (!n) {
      h += '<div class="mbt-empty"><div class="mbt-mark">&#10003;</div><h3>Nothing to re-solve</h3>'
        + '<p>Tap <b>Bank it</b> on a lesson drill or <b>Save to bank</b> in Practice, and it waits here until you solve it.</p>'
        + '<a class="mbt-btn ghost" href="#practice" data-act="practice">Go to Practice &rarr;</a></div>';
    } else {
      h += '<div class="mbt-lh"><span class="mbt-k">To re-solve &middot; ' + n + '</span>' + (D.signedIn && D.email ? '<span class="mbt-who">' + esc(D.email) + '</span>' : '') + '</div>'
        + '<div class="mbt-list">' + D.items.map(card).join("") + '</div>'
        + (here > 1 ? '<button class="mbt-btn ghost w" type="button" data-act="drill" style="margin-top:10px">Drill ' + here + ' in a row here</button>' : '');
    }
    host.innerHTML = h + '</div>';
    var chip = document.getElementById("bank-total");
    if (chip) { chip.textContent = n; chip.hidden = !n; }
  }
  function onClick(e) {
    var a = e.target.closest("[data-act]"); if (!a || !host.contains(a)) return;
    var act = a.getAttribute("data-act"), id = a.getAttribute("data-id");
    if (act === "answer") { open[id] = !open[id]; draw(); }
    else if (act === "resolve") { var it = find(id); if (it && D.onResolve && D.onResolve(it)) e.preventDefault(); else if (it && it.href === "#practice") { e.preventDefault(); toPractice(); } }
    else if (act === "drill" && D.onDrillAll) D.onDrillAll();
    else if (act === "practice") { e.preventDefault(); toPractice(); }
  }
  function toPractice() { var b = document.querySelector('.mode[data-mode="practice"]'); if (b) b.click(); }
  function onSubmit(e) {
    var f = e.target.closest('form[data-act="signin"]'); if (!f) return;
    e.preventDefault();
    var em = (f.email.value || "").trim(); if (!em || !D.onSignIn) return;
    D.__msg = "Sending…"; draw();
    D.onSignIn(em).then(function (err) { D.__msg = err ? "Couldn't send: " + err : "Link sent to " + em; draw(); });
  }
  function mount(el, data) {
    host = el; D = data;
    el.addEventListener("click", onClick); el.addEventListener("submit", onSubmit);
    draw();
  }
  function update(p) { p = p || {}; for (var k in p) D[k] = p[k]; draw(); }
  return { mount: mount, update: update, render: draw };
})();
