/* reader.js — Observatory chapter reader, study edition.
   Loads files/<nb>.ipynb, groups its cells into the notebook's own sections, and
   presents one section at a time (or the whole chapter) with:
     · light / dark (theme.js), focus / page views, alive / still motion — all remembered
     · a margin per section: printed aside + a note you write (hover to reveal)
     · recall questions and checked exercises from study-data.js
     · an optional interactive lab (lab.js) whose points Python can read
     · a last step after the final section: questions left, matching notes, mark done, next chapter
   Python runs via Pyodide, one shared session, exactly as before. */
(function () {
  const qs = new URLSearchParams(location.search);
  /* &sec=3 (links from the home page's Practice tab) opens that section once. It is taken out of the address
     at once: saved highlights and bookmarks are kept under the address, which must stay ?nb=<file>. */
  const want = qs.get("sec"), find = qs.get("q");   /* find: words searched for on the home page */
  if (want !== null) { qs.delete("sec"); history.replaceState(null, "", "?nb=" + encodeURIComponent(qs.get("nb") || "") + location.hash); }
  const CHAPTERS = window.AI_CHAPTERS || [];
  const file = qs.get("nb") || (CHAPTERS[0] && CHAPTERS[0].file) || "";
  const ch = CHAPTERS.find((c) => c.file === file) ||
    { id: "—", title: file.replace(".ipynb", "").replace(/_/g, " "), tag: "", lead: "" };
  const STUDY = (window.AI_STUDY || {})[ch.id] || {};
  const SSTUDY = STUDY.sections || {};
  const LAB_SEC = STUDY.lab && STUDY.lab.section != null ? STUDY.lab.section : 1;
  const ACC = (window.AI_ACCENTS || {})[ch.id] || "#7c9bf0";
  const ROMAN = ["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX"];

  const DATA = window.AI_DATA || [], NO_RUN = (window.AI_NO_RUN || {})[ch.id] || [];

  document.documentElement.style.setProperty("--acc-dark", ACC);
  document.title = ch.title + " · Classical ML";

  /* ---------------------------------------------------------------- prefs */
  const PK = "aistudy.reader.prefs.v1";
  let prefs = { view: "focus", motion: "alive" };
  try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem(PK) || "{}")); } catch (e) {}
  function applyPrefs() {
    const r = document.documentElement;
    r.dataset.motion = prefs.motion; r.dataset.view = prefs.view;
    document.querySelectorAll("[data-pref]").forEach((b) => {
      b.classList.toggle("on", prefs[b.dataset.pref] === b.dataset.val);
    });
    try { localStorage.setItem(PK, JSON.stringify(prefs)); } catch (e) {}
  }
  document.querySelectorAll("[data-pref]").forEach((b) => {
    b.addEventListener("click", () => {
      prefs[b.dataset.pref] = b.dataset.val; applyPrefs();
      if (b.dataset.pref === "motion") mountMotif();
      render();
    });
  });
  applyPrefs();
  /* light, dark or auto: theme.js keeps the choice, for the whole section */
  function paintLook() { document.querySelectorAll("[data-look]").forEach((b) => b.classList.toggle("on", b.dataset.look === AITheme.get())); }
  document.querySelectorAll("[data-look]").forEach((b) => b.addEventListener("click", () => { AITheme.set(b.dataset.look); paintLook(); }));
  AITheme.on(paintLook); paintLook();

  /* phones and tablets: view settings live behind the gear, and the bar slides away while you
     scroll down (back as soon as you scroll up), so code cells get the screen */
  const top = document.querySelector(".top"), gear = document.getElementById("gearBtn");
  const phone = window.matchMedia("(max-width:900px)");   /* phones and tablets */
  if (gear) gear.addEventListener("click", () => {
    const open = top.classList.toggle("is-open");
    gear.setAttribute("aria-expanded", open ? "true" : "false");
    top.classList.remove("is-hidden");
  });
  let lastY = window.scrollY, holdBar = 0;   /* holdBar: a jump we made ourselves must not hide the bar */
  window.addEventListener("scroll", () => {
    const y = window.scrollY, dy = y - lastY;
    if (Math.abs(dy) < 8) return;
    lastY = y;
    if (prefs.view === "page") trackSection();
    if (Date.now() < holdBar) { top.classList.remove("is-hidden"); return; }
    if (!phone.matches || top.classList.contains("is-open") || y < 120) { top.classList.remove("is-hidden"); return; }
    top.classList.toggle("is-hidden", dy > 0);
  }, { passive: true });
  /* put an element just under the bar */
  function scrollToEl(el) {
    holdBar = Date.now() + 300;
    top.classList.remove("is-hidden");
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - top.offsetHeight - 4), behavior: "auto" });
  }

  /* ------------------------------------------------------------ chapter state */
  const app = document.getElementById("app");
  /* some notebooks point at pictures that were never saved with them: leave those out */
  app.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.hidden = true; }, true);
  const store = {
    key: "aistudy.reader." + file,
    load() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return {}; } },
    save(s) { try { localStorage.setItem(this.key, JSON.stringify(s)); } catch (e) {} }
  };
  let saved = store.load();
  let cells = [], sections = [], topOf = [], partOf = [], secOf = [], sec = Math.max(0, saved.sec || 0), cms = [], lab = null;
  let recall = saved.recall || {};      /* sectionIndex -> picked option */

  /* Two counts. A TOP section is a # or ## heading of the notebook: answers, exercises, margin notes and study-data.js use
     its number (topOf[i]). A long one is cut into STEPS (data/steps.js); everything on the page, and the saved place, counts
     steps (i, sec). partOf[i] is the step's number inside its top section. All steps of the open top section are in the page
     and the other ones are hidden, so its text, and with it every saved highlight, is the same as without steps. */
  const STEPS = (window.AI_STEPS || {})[ch.id] || null;
  const isLast = (i) => topOf[i + 1] !== topOf[i], isCut = (i) => partOf[i] > 0 || !isLast(i);

  /* Saved highlights and bookmarks (extras.js) are found by counting matches in the page's text.
     So bar labels that repeat lesson words are drawn by CSS from data-t, never added as text. */
  const crumbCh = document.getElementById("crumbCh");
  crumbCh.textContent = (ch.id + " · " + ch.title).toUpperCase();
  crumbCh.dataset.t = ch.title;
  const jl = document.getElementById("jlink");
  if (jl) jl.href = "../notebooks/index.html?path=" + encodeURIComponent(file);

  fetch("../files/" + file)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(init)
    .catch((e) => {
      const offline = !navigator.onLine || e.message === "504" || e instanceof TypeError;
      app.innerHTML = '<div class="loading">' + (offline
        ? "This chapter isn't saved for offline use yet. Open it once while online and it will be here next time."
        : "Could not load files/" + file + " — " + e.message) + "</div>";
    });

  /* Keep this chapter and its data files for offline use, even before a cell runs. On a first visit
     the offline copy (study-sw.js) may only start working after the chapter was read, so ask again. */
  function keepOffline() {
    const sw = navigator.serviceWorker;
    if (!sw || !window.caches) return;
    const list = ["../files/" + file];
    cells.forEach((c) => { if (c.type === "code") filesFor(c.src).forEach((f) => { if (list.indexOf(f.url) < 0) list.push(f.url); }); });
    const get = () => list.forEach((u) => caches.match(u).then((hit) => { if (!hit) return fetch(u); }).catch(() => {}));
    if (sw.controller) get(); else sw.addEventListener("controllerchange", get, { once: true });
  }

  function src(c) { return Array.isArray(c.source) ? c.source.join("") : c.source || ""; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function join(t) { return Array.isArray(t) ? t.join("") : t || ""; }

  /* ------------------------------------------------- static python highlighter
     Page-view cells aren't CodeMirror, so they get the same palette by hand.
     Token classes (.t-*) are coloured by reader.html from the theme's --syn-* vars. */
  const PY_KW = /^(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|match|case)$/;
  const PY_BI = /^(abs|all|any|bool|dict|enumerate|filter|float|format|getattr|hasattr|input|int|isinstance|iter|len|list|map|max|min|next|open|print|range|repr|reversed|round|set|setattr|slice|sorted|str|sum|super|tuple|type|zip)$/;
  function sp(cls, t) { return '<span class="t-' + cls + '">' + esc(t) + "</span>"; }
  function pyhl(code) {
    const re = /(#[^\n]*)|([rbfuRBFU]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))|(\b\d+\.?\d*(?:[eE][+-]?\d+)?\b)|(@[A-Za-z_]\w*)|([A-Za-z_]\w*)|([+\-*/%=<>!&|^~]+)/g;
    let out = "", last = 0, m;
    while ((m = re.exec(code))) {
      out += esc(code.slice(last, m.index)); last = re.lastIndex;
      const t = m[0];
      if (m[1]) out += sp("com", t);
      else if (m[2]) out += sp("str", t);
      else if (m[3]) out += sp("num", t);
      else if (m[4]) out += sp("dec", t);
      else if (m[5]) {
        const dotted = code[m.index - 1] === ".", call = /^\s*\(/.test(code.slice(re.lastIndex));
        if (PY_KW.test(t)) out += sp("kw", t);
        else if (t === "self" || t === "cls") out += sp("self", t);
        else if (!dotted && PY_BI.test(t)) out += sp("bi", t);
        else if (call) out += sp("fn", t);
        else if (dotted) out += sp("prop", t);
        else out += esc(t);
      } else out += sp("op", t);
    }
    return out + esc(code.slice(last));
  }

  function init(nb) {
    let s = -1, codeN = 0, num = 0;
    const open = (t, name) => {
      const top = Math.max(s, 0);
      partOf.push(topOf.length && topOf[topOf.length - 1] === top ? partOf[partOf.length - 1] + 1 : 0); topOf.push(top);
      sections.push(name || t.split("\n")[0].replace(/^#+\s*/, "").replace(/[*`]/g, ""));
    };
    nb.cells.forEach((c) => {
      const t = src(c).trim(); if (!t) return;
      num++;
      const head = c.cell_type === "markdown" && /^#{1,2}[^#]/.test(t), cut = STEPS && STEPS.find((x) => x[0] === num);
      if (head) s++;
      if (head || cut) open(t, cut && cut[1]);
      else if (!sections.length) open("", ch.title);
      const cell = { type: c.cell_type, src: t, orig: t, sec: sections.length - 1, ran: false, outs: c.outputs || [], live: null };
      if (c.cell_type === "code") { cell.n = ++codeN; cell.noRun = NO_RUN.some((x) => cell.n >= x.from && cell.n <= x.to); }
      cells.push(cell);
    });
    if (!sections.length) open("", ch.title);
    /* the questions and exercises of a section in steps are its last step */
    for (let i = sections.length - 1; i >= 0; i--) {
      const st = SSTUDY[topOf[i]];
      if (!isLast(i) || !isCut(i) || !st || !(st.recall || st.exercise)) continue;
      sections.splice(i + 1, 0, "Check yourself"); topOf.splice(i + 1, 0, topOf[i]); partOf.splice(i + 1, 0, partOf[i] + 1);
      cells.forEach((c) => { if (c.sec > i) c.sec++; });
    }
    if (window.AIQuiz) window.AIQuiz.chapter(ch, cells.filter((c) => c.type === "code").map((c) => c.src), SSTUDY);
    setTimeout(keepOffline, 2000);
    (saved.ran || []).forEach((i) => { if (cells[i]) cells[i].ran = true; });
    sections.forEach((_, i) => { secOf[i] = cells.map((c, j) => (c.sec === i ? j : -1)).filter((j) => j >= 0); });
    /* places saved before there were steps count top sections */
    if (saved.v !== 2) sec = saved.n && sec >= saved.n ? sections.length : Math.max(0, topOf.indexOf(sec));
    if (sec > sections.length) sec = 0;   /* sec === sections.length is the "finish the chapter" step */

    /* exercises become real cells at the end of their section */
    Object.keys(SSTUDY).forEach((k) => {
      /* exercise can be one object or a list of them */
      const i = topOf.lastIndexOf(+k); if (i < 0) return;
      [].concat(SSTUDY[k].exercise || []).forEach((ex, x) => {
        cells.push({ type: "code", src: ex.code, orig: ex.code, sec: i, ran: false, outs: [], live: null, exercise: ex, exKey: ch.id + "|" + k + "." + x, n: ++codeN });
        secOf[i].push(cells.length - 1);
      });
    });

    /* &sec=3: top section 3. With &ex=, or as sec=q3: where its exercises and questions are. sec=c40: the step with cell 40 */
    const w = /^([qc]?)(\d+)$/.exec(want || ""), at = !w ? -1 : w[1] === "c" ? (cells[w[2] - 1] || { sec: -1 }).sec
      : w[1] === "q" || qs.get("ex") !== null ? topOf.lastIndexOf(+w[2]) : topOf.indexOf(+w[2]);
    if (at >= 0) sec = at;

    buildHead();
    render();
    keepPlace();
    if (want !== null && prefs.view === "page" && sec > 0) openSection(sec);
    if (prefs.view === "focus" && sec > 0) window.scrollTo(0, 0);
    fromBank();
    if (find) setTimeout(fromSearch, 60);
    document.addEventListener("keydown", (e) => {
      if (e.target.closest && e.target.closest(".CodeMirror,textarea,input")) return;
      if (prefs.view !== "focus" || (sheet && sheet.open)) return;
      if (e.key === "ArrowRight") go(sec + 1);
      if (e.key === "ArrowLeft") go(sec - 1);
    });
  }

  /* &q=<words>: opened from the search. Mark them in the section and go to the first. */
  function fromSearch() {
    const box = document.querySelector('.section[data-s="' + sec + '"]') || app, at = window.AIFind.show(box, find);
    if (!at) return;
    const go = () => scrollToEl({ getBoundingClientRect: () => { const r = at.getBoundingClientRect(); return { top: r.top - window.innerHeight * 0.2 }; } });
    go(); setTimeout(go, 350);
  }

  /* &ex=<n>: opened from the Mistake Bank. Put back the code that failed, and go to that exercise. */
  function fromBank() {
    const n = qs.get("ex"), key = ch.id + "|" + topOf[sec] + "." + n, j = n === null ? -1 : cells.findIndex((c) => c.exKey === key);
    if (j < 0) return;
    const old = window.AIBank.load().x[key];
    if (old && old.src) { cells[j].src = old.src; if (cms[j]) cms[j].setValue(old.src); }
    const plate = document.querySelector('.plate-code[data-i="' + j + '"]'), head = plate && plate.previousElementSibling;
    if (plate) { scrollToEl(head || plate); setTimeout(() => scrollToEl(head || plate), 350); }
  }

  /* ------------------------------------------------------------------ header */
  /* "read alongside": the study notes that cover this chapter (data.js AI_NOTES_FOR) */
  function alongside() {
    const list = (window.AI_NOTES_FOR || {})[ch.id] || [];
    if (!list.length) return "";
    return '<div class="alongside"><span class="eyebrow">read alongside</span>' +
      list.map((n) => '<a href="../' + n[0] + '">' + esc(n[1]) + '</a><span class="why"> — ' + esc(n[2]) + "</span>").join("<br>") +
      "</div>";
  }

  function buildHead() {
    const prog = progress();
    document.getElementById("head").innerHTML =
      '<div class="hero">' +
        '<div class="herotext">' +
          '<div class="kick"><span class="grp">' + (ch.group || "Chapter") + "</span><em>" + (ch.tag || "notebook") + "</em><span class=\"date\">" +
            new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) + "</span></div>" +
          "<h1><i>" + ch.id + ".</i> " + ch.title + "</h1>" +
          (ch.lead ? '<p class="blurb">' + ch.lead + "</p>" : "") +
          '<div class="meta"><span>~' + (ch.time || "—") + " min</span><span><b>" + cells.filter((c) => c.type === "code" && !c.noRun).length +
            "</b> runnable cells</span><span><b>" + sections.length + "</b> section" + (sections.length === 1 ? "" : "s") + '</span><span class="nbfile">' + file + "</span></div>" +
          alongside() +
          '<div class="runall"><button class="btn btn-run" id="runAll" title="Run every code cell in the chapter, top to bottom">▶ Run all</button>' +
            "</div>" +
        "</div>" +
        '<figure class="fig"><div class="figplate"><canvas id="motif"></canvas>' +
          '<span class="figlab">fig. 1 · 4D, projected</span>' +
          '<span class="figspec"><i></i><i></i><i></i><i></i><i></i></span></div>' +
          '<figcaption><b>Fig. 1.</b> Each row of <code>X</code> is one point in 4-space. The sheet is the model; ' +
          "the fourth axis is drawn as colour — watch it turn.</figcaption></figure>" +
      "</div>" +
      '<div class="journey"><div><div class="eyebrow">the journey · <b>' + prog.done + "</b> of " + CHAPTERS.length + " understood</div>" +
        '<div class="cmap">' + CHAPTERS.map((c) => {
          const st = c.id === ch.id ? "here" : prog.map[c.id] === "done" ? "done" : "";
          return '<a class="cm ' + st + '" href="reader.html?nb=' + encodeURIComponent(c.file) + '" title="' + c.id + " · " + c.title + '"></a>';
        }).join("") + "</div></div>" +
        '<div class="jsum"><div class="eyebrow">this chapter</div><div id="chsum"></div></div></div>';
    mountMotif();
    document.querySelectorAll("#runAll,#runAll2").forEach((b) => (b.onclick = runAll));
  }
  /* the drawing is hidden on phones and tablets; draw it if the window grows */
  phone.addEventListener && phone.addEventListener("change", () => { if (cells.length) mountMotif(); });
  function progress() {
    let map = {};
    try { map = JSON.parse(localStorage.getItem("aistudy.progress.v1")) || {}; } catch (e) {}
    return { map: map, done: Object.keys(map).filter((k) => map[k] === "done").length };
  }
  function mountMotif() {
    const cv = document.getElementById("motif");
    if (!cv || !window.Motifs || phone.matches || document.getElementById("head").hidden) return;
    if (cv._cleanup) { cv._cleanup(); cv._cleanup = null; }
    /* motifs.js sizes itself from the canvas box, so wait until layout gives it one */
    let tries = 0;
    (function whenSized() {
      if (!cv.isConnected) return;
      if (cv.getBoundingClientRect().width < 2) {
        if (tries++ < 60) return requestAnimationFrame(whenSized);
        return;
      }
      cv._cleanup = window.Motifs.mount(cv, { type: ch.motif || "scatter", seed: ch.seed || 4, accent: ACC, hero: true, speed: prefs.motion === "still" ? 0 : 1 });
    })();
  }

  /* ------------------------------------------------------------------ render */
  /* Sections run 0 … sections.length-1; sections.length itself is the finish step. */
  function go(i) {
    if (i < 0 || i > sections.length) return;
    if (i !== sec) say("");
    const same = drawn === "focus" + topOf[i];   /* the step is in the page already */
    sec = i; keepPlace(); quiz = null;
    if (same) { paintTop(); showStep(); } else render();
    const el = document.querySelector('[data-s="' + i + '"]');
    if (el) scrollToEl(el);
  }

  /* back from the Mistake Bank with the browser's Back button: answers may have been given there */
  window.addEventListener("pageshow", (e) => { if (e.persisted && cells.length) { saved = store.load(); recall = saved.recall || {}; render(); } });

  /* where you are, for the next visit and for the home page's "Continue" row */
  function keepPlace() {
    saved.v = 2;
    if (sec < sections.length && !secOf[sec].some((j) => cells[j].type === "code")) { saved.seen = saved.seen || []; if (saved.seen.indexOf(sec) < 0) saved.seen.push(sec); }
    saved.sec = sec; saved.n = sections.length; saved.name = label(sec); saved.at = Date.now();
    store.save(saved);
  }

  /* "1.4. Slicing" -> "Slicing": the list has its own numbers */
  function label(i) {
    if (i >= sections.length) return "Finish the chapter";
    const t = sections[i].replace(/<[^>]+>/g, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").trim();
    return t.replace(/^\d+(\.\d+)*\.?\s+/, "") || t;
  }
  function esc2(t) { return esc(t).replace(/"/g, "&quot;"); }

  /* the bar: section tabs on wide screens, one button + progress strip on phones and tablets */
  function paintBar() {
    const N = sections.length;
    const nav = sections.map((t, i) =>
      '<button class="snav' + (i === sec ? " is-cur" : "") + (recallOk(i) ? " is-ok" : "") + '" data-sec="' + i + '" title="' + esc2(label(i)) + '">' +
      (ROMAN[i] || i + 1) + '<span>' + esc(t) + "</span></button>").join("") +
      '<button class="snav is-fin' + (sec === N ? " is-cur" : "") + '" data-sec="' + N + '" data-t="Finish" aria-label="Finish the chapter"></button>' +
      '<button class="snav js-runall" data-t="▶ Run all" aria-label="Run all" title="Run every code cell in the chapter, top to bottom"></button>';
    const rail = document.getElementById("secnav");
    rail.innerHTML = '<div class="snavin">' + nav + "</div>";
    rail.querySelectorAll("[data-sec]").forEach((b) => (b.onclick = () => openSection(+b.dataset.sec)));
    rail.querySelector(".js-runall").onclick = runAll;
    const curBtn = rail.querySelector(".snav.is-cur");
    if (curBtn) {
      const pad = 24;
      const left = curBtn.offsetLeft - pad, right = curBtn.offsetLeft + curBtn.offsetWidth + pad;
      if (left < rail.scrollLeft) rail.scrollLeft = Math.max(0, left);
      else if (right > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = right - rail.clientWidth;
    }
    const sb = document.getElementById("secBtn");
    if (!sb) return;
    const name = sec === N ? label(N) : N === 1 ? "Jump to a heading" : label(sec);
    const count = N > 1 && sec < N ? (sec + 1) + " of " + N : "";
    sb.setAttribute("aria-label", name + (count ? ", section " + count : "") + ". Open the section list");
    sb.innerHTML = '<span class="sbt" data-t="' + esc2(name) + '"></span>' + (count ? '<span class="sbn" data-t="' + count + '"></span>' : "") +
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>';
    document.getElementById("secSegs").innerHTML = N > 1 ? sections.map((_, i) => '<i class="' + (i <= sec ? "on" : "") + '"></i>').join("") : "";
  }
  function openSection(i) {
    if (prefs.view === "focus") return go(i);
    const el = document.querySelector('[data-s="' + i + '"]');
    if (el) { sec = i; paintBar(); scrollToEl(el); }
  }
  /* page view: the bar names the section you have scrolled to */
  function trackSection() {
    if (Date.now() < holdBar) return;
    let cur = 0;
    document.querySelectorAll("#app [data-s]").forEach((el) => { if (el.getBoundingClientRect().top < 180) cur = +el.dataset.s; });
    if (cur !== sec) { sec = cur; paintBar(); }
  }

  /* ------------------------------------------------------------ section list */
  const sheet = document.getElementById("secSheet");
  /* finished = every question right; with no questions, every code cell run; with only text, opened once */
  function secDone(i) {
    if (qsOf(i).length) return recallOk(i);
    const code = secOf[i].filter((j) => cells[j].type === "code" && !cells[j].exercise && !cells[j].noRun);
    return code.length ? code.every((j) => cells[j].ran) : isCut(i) && (saved.seen || []).indexOf(i) >= 0;
  }
  function openSheet() {
    const N = sections.length;
    /* headings inside the open section: the only way around a chapter that is one long section */
    const box = document.querySelector('.section[data-s="' + sec + '"]');
    const heads = box ? [].filter.call(box.querySelectorAll(".plate-md h1,.plate-md h2,.plate-md h3,.plate-md h4"), (h, k) => k > 0 && h.textContent.trim()) : [];
    const subs = heads.map((h, k) => '<button class="shsub" data-head="' + k + '">' + esc(h.textContent.trim()) + "</button>").join("");
    const row = (i) => '<button class="shrow' + (i === sec ? " is-cur" : "") + '"' + (i === sec ? ' aria-current="true"' : "") + ' data-go2="' + i + '">' +
      '<span class="shn">' + (i < N ? i + 1 : "") + '</span><span class="sht">' + esc(label(i)) + "</span>" +
      (i === sec ? '<span class="shh">Here</span>' : i < N && secDone(i) ? '<span class="shok" role="img" aria-label="finished">✓</span>' : "") + "</button>";
    document.getElementById("secList").innerHTML =
      sections.map((_, i) => row(i) + (i === sec ? subs : "")).join("") + row(N);
    sheet.querySelectorAll("[data-go2]").forEach((b) => (b.onclick = () => { sheet.close(); openSection(+b.dataset.go2); }));
    sheet.querySelectorAll("[data-head]").forEach((b) => (b.onclick = () => { sheet.close(); scrollToEl(heads[+b.dataset.head]); }));
    sheet.showModal();
    const cur = sheet.querySelector(".is-cur");
    if (cur) cur.scrollIntoView({ block: "center" });
  }
  if (sheet) {
    document.getElementById("secBtn").onclick = () => { if (cells.length) openSheet(); };
    document.getElementById("secClose").onclick = () => sheet.close();
    sheet.addEventListener("close", () => { document.getElementById("secList").innerHTML = ""; });
    sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });   /* tap outside */
  }

  /* of the steps in the page, show only the open one. The editors and live results in it were drawn while hidden */
  function showStep() {
    document.querySelectorAll("#app .section").forEach((el) => { el.hidden = prefs.view === "focus" && +el.dataset.s !== sec; });
    (secOf[sec] || []).forEach((j) => {
      if (cms[j]) cms[j].refresh();
      if (cells[j].live) paintOutInto(document.getElementById("out-" + j), cells[j]);
    });
  }
  let drawn = "";   /* what is in the page: the view, and in focus view the top section */
  function render() {
    cms = [];
    paintTop();
    drawn = prefs.view + (prefs.view === "focus" ? topOf[sec] : "");

    const all = sections.map((_, i) => i), list = prefs.view === "focus" ? all.filter((i) => sec < sections.length && topOf[i] === topOf[sec]) : all;
    app.innerHTML = list.map(sectionHTML).join("") + (prefs.view === "page" || sec === sections.length ? finishHTML() : "");
    list.forEach(wire);
    wireCommon();
    paintRuns();
    if (STUDY.lab) mountLab();
    if (list.length > 1) showStep();   /* hidden only now: results are measured while they are visible */
  }
  function paintTop() {
    paintBar();
    document.getElementById("prog").innerHTML = "<b>" + pct() + "%</b> of chapter";
    const sum = document.getElementById("chsum");
    if (sum) sum.innerHTML = ranCount() + "/" + cells.filter((c) => c.type === "code" && !c.noRun).length + " cells ran<br>" +
      recallCounts().ok + "/" + recallCounts().total + " recalled";

    /* the chapter intro belongs to the first section; later ones open on their own text */
    const head = document.getElementById("head"), hide = prefs.view === "focus" && sec > 0;
    if (head.hidden !== hide) { head.hidden = hide; mountMotif(); }
  }

  /* ------------------------------------------------------- finish the chapter */
  let quiz = null;   /* question keys shown in the last step; fixed when opened, so an answered one stays to show why */
  function allQs() {
    const l = [];
    Object.keys(SSTUDY).forEach((i) => rqs(i).forEach((r, k) => l.push({ i: +i, k: k, r: r, key: rkey(+i, k) })));
    return l;
  }
  function isMarked() { return progress().map[ch.id] === "done"; }
  function finishHTML() {
    const q = allQs(), rc = recallCounts(), left = rc.total - rc.ok, steps = [];
    const notes = (window.AI_NOTES_FOR || {})[ch.id] || [];
    if (rc.total) steps.push(["Check yourself",
      left ? rc.ok + " of " + rc.total + " questions right so far. Your answers are kept, so you can come back to the rest." : "All " + rc.total + " questions right.",
      quiz ? '<div class="rcheck">' + q.filter((x) => quiz.indexOf(x.key) >= 0).map((x) => recallBlock(x.i, x.r, x.k)).join("") + "</div>"
        : left ? '<button class="fbtn is-main" id="finQuiz">' + (left === rc.total ? "Start the questions" : left === 1 ? "Answer the last question" : "Answer the other " + left) + "</button>" : "", !left]);
    if (notes.length) steps.push([notes.length > 1 ? "Read the matching notes" : "Read the matching note", "",
      notes.map((n) => '<a class="fbtn" href="../' + n[0] + '"><b>' + esc(n[1]) + "</b><span>" + esc(n[2]) + "</span></a>").join(""), false]);
    const m = isMarked();
    steps.push(["Mark it done", m ? "Counted on the chapters page." : "This counts it on the chapters page.",
      '<button class="fbtn' + (m ? " is-done" : "") + '" id="finMark" aria-pressed="' + m + '">' + (m ? "✓ Done, tap to undo" : "Mark chapter done") + "</button>", m]);
    const at = CHAPTERS.indexOf(ch), p = CHAPTERS[at - 1], n = at >= 0 ? CHAPTERS[at + 1] : null;
    const link = (c, cls, t) => '<a class="fnav ' + cls + '" href="reader.html?nb=' + encodeURIComponent(c.file) + '"><span>' + t + "</span><b>" + esc(c.title) + "</b></a>";
    return '<section class="finish" data-s="' + sections.length + '"><h2>Finish the chapter</h2><ol>' +
      steps.map((s, k) => '<li><span class="fnum' + (s[3] ? " is-ok" : "") + '" aria-hidden="true">' + (s[3] ? "✓" : k + 1) + "</span><div><h3>" + s[0] + "</h3>" +
        (s[1] ? "<p>" + s[1] + "</p>" : "") + s[2] + "</div></li>").join("") +
      '</ol><div class="fnavs">' + (p ? link(p, "", "Previous") : "") +
      (n ? link(n, "is-next", "Next") : "") + "</div>" +
      '<div class="flinks">' + (prefs.view === "focus" ? '<button class="navb" data-go="' + (sections.length - 1) + '">‹ Back to the last section</button>' : "") +
      '<a href="../index.html">All chapters</a></div></section>';
  }

  function sectionHTML(i) {
    const top = topOf[i], st = SSTUDY[top] || {}, cut = isCut(i), last = isLast(i);   /* last: questions and aside go here */
    const check = cut && last && sections[i] === "Check yourself";
    const body = secOf[i].map((j) => cellHTML(j, i)).join("");
    const qs = qsOf(i);
    const recallHTML = qs.length > 1
      ? '<div class="rcheck"><div class="rchead">Check yourself · ' + qs.length + " questions</div>" + qs.map((r, k) => recallBlock(top, r, k)).join("") + "</div>"
      : qs.length ? recallBlock(top, qs[0], 0) : "";
    const navHTML = prefs.view === "focus" ? focusNav(i) : "";
    const isLab = STUDY.lab && top === LAB_SEC && !partOf[i], num = "§ " + (ROMAN[i] || i + 1), count = (i + 1) + " / " + sections.length;
    const kind = isLab ? "code · visual" : st.exercise && (!cut || last) ? (check ? "exercise" : "concept · exercise") : "concept";
    /* in a section with steps these small labels are drawn by CSS: the page's text stays as it was */
    const lab = (cls, t) => cut ? '<span class="' + cls + '" data-t="' + t + '"></span>' : '<span class="' + cls + '">' + t + "</span>";
    return '<section class="section' + (cut ? " is-step" : "") + '" data-s="' + i + '">' +
      '<div class="secmain">' +
        '<div class="sechead">' + lab("secnum", num) + lab("eyebrow", kind) + (prefs.view === "focus" ? lab("eyebrow count", count) : "") + "</div>" +
        (cut && !/^#/.test((cells[secOf[i][0]] || {}).type === "markdown" ? cells[secOf[i][0]].src : "") ? '<h2 class="ckh" data-t="' + esc2(label(i)) + '" aria-label="' + esc2(label(i)) + '"></h2>' : "") +
        (isLab ? '<div class="labhost" id="labhost"></div>' : "") +
        body + recallHTML + navHTML +
      "</div>" +
      '<aside class="margin">' +
        (st.aside && last ? '<div class="aside"><span>⁂</span>' + esc(st.aside) + "</div>" : "") +
        '<div class="notefield">' + (last ? '<div class="notelab">margin · write here</div>' : '<div class="notelab" data-t="margin · write here"></div>') +
        '<textarea data-note="' + top + (partOf[i] ? "." + partOf[i] : "") + '" aria-label="Your note" placeholder="…"></textarea></div>' +
      "</aside></section>";
  }

  function cellHTML(j, i) {
    const c = cells[j];
    if (c.type === "markdown") return '<div class="plate-md" data-i="' + j + '">' + marked.parse(c.src) + "</div>";
    const isStatic = (prefs.view === "page" && !c.exercise) || c.noRun;   /* a cell that can't run here is only for reading */
    const why = c.noRun && NO_RUN.filter((x) => x.from === c.n)[0];
    const head = c.exercise
      ? '<div class="exhead"><span class="eyebrow">exercise · checked</span><b>' + esc(c.exercise.title || "Your turn") + "</b>" +
        (c.exercise.prompt ? "<p>" + esc(c.exercise.prompt) + "</p>" : "") + "</div>"
      : "";
    return head + (why ? '<p class="nrwhy" data-t="' + why.why + '"></p>' : "") + '<div class="plate-code' + (c.exercise ? " is-ex" : "") + (c.noRun ? " is-norun" : "") + '" data-i="' + j + '">' +
      '<div class="codebar"><span class="fname">cell_' + c.n + ".py</span>" +
      (c.ran ? '<span class="ran">● ran</span>' : "") + '<span class="grow"></span>' +
      (c.noRun ? '<span class="norun" data-t="can’t run here"></span>'
        : isStatic
        ? '<button class="btn" data-focus="' + i + '">▸ focus to run</button>'
        : '<button class="btn" data-above="' + j + '" title="Run every code cell before this one" aria-label="Run above"><span class="ic">⇤</span><span class="lb"> run above</span></button>' +
          '<button class="btn" data-reset="' + j + '" title="Restore the original code" aria-label="Reset"><span class="ic">↺</span><span class="lb"> Reset</span></button>' +
          '<button class="btn btn-run" data-run="' + j + '">▶ Run</button>') +
      "</div>" +
      (isStatic ? '<pre class="static"' + (c.noRun ? "" : ' data-focus="' + i + '" title="Open this cell in focus view to run it"') + ">" + pyhl(c.src) + "</pre>" : '<div class="ed" data-ed="' + j + '"></div>') +
      '<div class="out" id="out-' + j + '"></div></div>';
  }

  function recallBlock(i, r, k) {
    const key = rkey(i, k), picked = recall[key], done = picked != null, ok = picked === r.answer;
    return '<div class="recall' + (done ? (ok ? " is-ok" : " is-no") : "") + '">' +
      '<div class="rlab">' + (done ? (ok ? "✓ recalled" : "↻ not yet — revisit") : "recall · before you move on") + "</div>" +
      "<div class=\"rq\">" + esc(r.q) + "</div><div class=\"ropts\">" +
      r.options.map((o, n) => '<button class="ropt' + (done && n === r.answer ? " is-ans" : done && n === picked ? " is-pick" : "") + '"' +
        (done ? " disabled" : "") + ' data-recall="' + key + '" data-opt="' + n + '"><i>' + "ABCD"[n] + "</i>" + esc(o) + "</button>").join("") +
      "</div>" + (done ? '<div class="rwhy">' + esc(r.why || "") + "</div>" : "") +
      (done && !ok ? '<button class="rretry" data-retry="' + key + '">↻ Try again</button>' : "") + "</div>";
  }

  function focusNav(i) {
    const p = sections[i - 1], n = sections[i + 1];
    if (isCut(i)) {
      const b = (to, t, off) => '<button class="navb" data-k="' + (to > i ? "Next" : "Previous") + '" data-go="' + to + '"' + (off ? " disabled" : "") + ' data-t="' + esc2(t) + '" aria-label="' + esc2(t) + '"></button>';
      return '<div class="focusnav is-cut">' + b(i - 1, p ? "‹ " + label(i - 1) : "‹ Start", i === 0) + b(i + 1, label(i + 1) + " ›") + "</div>";
    }
    return '<div class="focusnav">' +
      '<button class="navb" data-k="Previous" data-go="' + (i - 1) + '"' + (i === 0 ? " disabled" : "") + ">‹ " + (p ? "§ " + ROMAN[i - 1] + " · " + esc(p) : "start") + "</button>" +
      '<span class="keys"><kbd>←</kbd><kbd>→</kbd></span>' +
      '<button class="navb" data-k="Next" data-go="' + (i + 1) + '">' + (n ? "§ " + ROMAN[i + 1] + " · " + esc(n) : "Finish the chapter") + " ›</button></div>";
  }

  /* ------------------------------------------------------------------- wiring */
  function wire(i) {
    secOf[i].forEach((j) => {
      const c = cells[j];
      const host = document.querySelector('[data-ed="' + j + '"]');
      if (host) {
        const cm = CodeMirror(host, { value: c.src, mode: "python", theme: "obs", lineNumbers: true, indentUnit: 4, viewportMargin: Infinity });
        cm.on("change", () => { c.src = cm.getValue(); });
        cm.setOption("extraKeys", { "Shift-Enter": () => runCell(j) });
        cms[j] = cm;
      }
      paintOutInto(document.getElementById("out-" + j), c);
    });
  }
  function wireCommon() {
    const fq = document.getElementById("finQuiz"), fm = document.getElementById("finMark");
    const keepY = (f) => { const y = window.scrollY; f(); render(); window.scrollTo(0, y); };
    if (fq) fq.onclick = () => keepY(() => { quiz = allQs().filter((x) => recall[x.key] !== x.r.answer).map((x) => x.key); });
    if (fm) fm.onclick = () => keepY(() => {
      const map = progress().map;
      if (map[ch.id] === "done") delete map[ch.id]; else map[ch.id] = "done";
      try { localStorage.setItem("aistudy.progress.v1", JSON.stringify(map)); } catch (e) {}
      buildHead();
    });
    document.querySelectorAll("[data-run]").forEach((b) => (b.onclick = () => runCell(+b.dataset.run)));
    document.querySelectorAll("[data-above]").forEach((b) => (b.onclick = () => runAbove(+b.dataset.above)));
    document.querySelectorAll("[data-reset]").forEach((b) => (b.onclick = () => {
      const j = +b.dataset.reset, c = cells[j];
      c.src = c.orig; if (cms[j]) cms[j].setValue(c.orig);
    }));
    document.querySelectorAll("[data-focus]").forEach((b) => (b.onclick = () => {
      prefs.view = "focus"; applyPrefs(); go(+b.dataset.focus);
    }));
    document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => go(+b.dataset.go)));
    document.querySelectorAll("[data-recall]").forEach((b) => (b.onclick = () => {
      const y = window.scrollY;
      const key = b.dataset.recall, q = allQs().find((x) => x.key === key), id = ch.id + "|" + key;
      recall[key] = +b.dataset.opt; saved.recall = recall; store.save(saved); render();
      if (q && recall[key] === q.r.answer) window.AIBank.fix("q", id); else window.AIBank.add("q", id);
      window.scrollTo(0, y);
    }));
    document.querySelectorAll("[data-retry]").forEach((b) => (b.onclick = () => {
      const y = window.scrollY;
      window.AIBank.add("q", ch.id + "|" + b.dataset.retry);   /* trying again is not yet getting it right */
      delete recall[b.dataset.retry]; saved.recall = recall; store.save(saved); render();
      window.scrollTo(0, y);
    }));
    document.querySelectorAll("[data-note]").forEach((t) => {
      const k = "aistudy.note." + ch.id + "." + t.dataset.note;
      try { t.value = localStorage.getItem(k) || ""; } catch (e) {}
      const grow = () => { t.style.height = "auto"; t.style.height = Math.max(54, t.scrollHeight) + "px"; };
      if (t.value) t.closest(".notefield").classList.add("has");
      requestAnimationFrame(grow);
      t.addEventListener("input", () => {
        try { localStorage.setItem(k, t.value); } catch (e) {}
        t.closest(".notefield").classList.toggle("has", !!t.value); grow();
      });
    });
  }

  function mountLab() {
    const host = document.getElementById("labhost");
    if (!host) return;
    lab = window.Lab.mount(host, {
      title: STUDY.lab.title,
      onPush: async (pts, btn) => {
        const label = btn.textContent;
        btn.disabled = true; btn.textContent = "sending…";
        try {
          await boot();
          const m = await callPython("lab_points = " + JSON.stringify(pts));
          btn.textContent = m.t === "done" && !m.error ? "✓ lab_points set" : "stopped, try again";
          if (!job) kstate("is-ready", "python ready");
        } catch (e) { btn.textContent = "failed — no internet?"; }
        setTimeout(() => { btn.disabled = false; btn.textContent = label; }, 2200);
      }
    });
  }

  /* ---------------------------------------------------------------- progress */
  /* rqs, rkey and the saved answers count top sections.
     A section's recall may be one question or a list (a chapter check). Question k
     of section i is saved under "i" for k = 0 and "i.k" after that, so answers
     saved before lists existed still count. */
  function rqs(i) { const r = (SSTUDY[i] || {}).recall; return !r ? [] : Array.isArray(r) ? r : [r]; }
  function rkey(i, k) { return k ? i + "." + k : String(i); }
  function qsOf(i) { return isLast(i) ? rqs(topOf[i]) : []; }   /* the questions shown in step i */
  function recallOk(i) { const q = qsOf(i); return q.length > 0 && q.every((r, k) => recall[rkey(topOf[i], k)] === r.answer); }
  function recallCounts() {
    let total = 0, ok = 0;
    Object.keys(SSTUDY).forEach((i) => rqs(i).forEach((r, k) => { total++; if (recall[rkey(i, k)] === r.answer) ok++; }));
    return { total, ok };
  }
  function ranCount() { return cells.filter((c) => c.ran).length; }
  function pct() {
    const codeTotal = cells.filter((c) => c.type === "code" && !c.noRun).length || 1;
    const rc = recallCounts();
    return Math.round(((ranCount() + rc.ok) / (codeTotal + rc.total)) * 100);
  }

  /* ------------------------------------------------------------------ output */
  /* matplotlib calls return objects; next to the picture itself that line is noise */
  const NOISE = /^\s*[(\[{]*\s*(<(matplotlib|seaborn|Axes|Figure)|Text\(|array\(\[*<|\[?<Axes)/;
  /* A long output shows its first lines and a button. The rest stays in the page, hidden: saved highlights are found by
     counting matches in the page's text, and extras.js asks for a hidden one to be opened ("cpx:reveal"). */
  const FOLD_AT = 16, FOLD_TO = 10;
  let foldN = 0;
  function preHTML(t, cls, c, width, hidden) {
    const lines = t.replace(/\n+$/, "").split("\n"), w = lines[0].length;
    /* a table: every line as wide as the first. It scrolls sideways instead of breaking its rows */
    const table = lines.length > 2 && w > 8 && lines.every((l) => l.length === w || /^\s*$|^\[\d+ rows/.test(l));
    const cols = table ? Infinity : Math.max(20, Math.floor(width / 7.6));
    const rows = (l) => Math.max(1, Math.ceil(l.length / cols));
    const open = '<pre class="' + cls + (table ? " tbl" : "") + '"' + (hidden ? " hidden" : "") + (table ? ' tabindex="0"' : "") + ">";
    const total = lines.reduce((n, l) => n + rows(l), 0);
    if (hidden || total <= FOLD_AT) return open + esc(t) + "</pre>";
    let cut = 0, used = 0;
    for (const l of lines) {
      const r = rows(l);
      if (used + r > FOLD_TO) { if (!cut) cut = FOLD_TO * cols; break; }
      used += r; cut += l.length + 1;
    }
    if (t[cut - 1] === "\n") cut--;
    const id = "more-" + (++foldN), n = lines.length;
    const all = n > FOLD_TO ? "Show all " + n.toLocaleString("en") + " lines" : "Show all";
    return open + esc(t.slice(0, cut)) + '<span id="' + id + '"' + (c.unfolded ? "" : " hidden") + ">" + esc(t.slice(cut)) + "</span></pre>" +
      '<button type="button" class="btn-more" aria-controls="' + id + '" aria-expanded="' + !!c.unfolded + '" data-all="' + all + '" data-t="' + (c.unfolded ? "Show less" : all) + '" aria-label="' + (c.unfolded ? "Show less" : all) + '"></button>';
  }
  function unfold(out, c, on) {
    c.unfolded = on;
    out.querySelectorAll(".btn-more").forEach((b) => {
      const t = on ? "Show less" : b.dataset.all;
      document.getElementById(b.getAttribute("aria-controls")).hidden = !on;
      b.setAttribute("aria-expanded", on); b.setAttribute("aria-label", t); b.dataset.t = t;
    });
  }
  app.addEventListener("click", (e) => {
    const b = e.target.closest(".btn-more"); if (!b) return;
    const out = b.closest(".out"), on = b.getAttribute("aria-expanded") !== "true", was = b.getBoundingClientRect().top;
    unfold(out, cells[+out.id.slice(4)], on);
    if (!on) window.scrollBy({ top: b.getBoundingClientRect().top - was, behavior: "instant" });   /* the button stays under the finger */
  });
  app.addEventListener("cpx:reveal", (e) => {
    const step = e.target.closest(".section[hidden]");   /* a saved highlight or bookmark in another step: open that step */
    if (step) { sec = +step.dataset.s; keepPlace(); paintTop(); showStep(); }
    const out = e.target.closest(".out"); if (out) unfold(out, cells[+out.id.slice(4)], true);
  });
  function paintOutInto(out, c) {
    if (!out) return;
    let h = "";
    const box = out.closest(".plate-code") || app, width = (box.clientWidth || 340) - 38;
    if (c.live) {
      const l = c.live;
      if (l.stdout || l.result || l.err || l.stopped || (l.imgs || []).length) h += '<div class="olabel">output</div>';
      if (l.stdout) h += preHTML(l.stdout, "", c, width);
      if (l.result && !((l.imgs || []).length && NOISE.test(l.result))) h += preHTML(l.result, "res", c, width);
      (l.imgs || []).forEach((b) => { h += '<img src="data:image/png;base64,' + b + '" alt="figure" />'; });
      if (l.stopped) h += '<div class="err is-stop"><b>Stopped.</b><p>Python starts fresh on the next run, so the cells above have to run again.</p>' + aboveBtn(c) + "</div>";
      if (l.err) h += errHTML(l.err, c);
    } else if (c.outs && c.outs.length) {
      h += '<div class="olabel"><span class="saved">saved output</span>' + (c.noRun ? "" : " — run to refresh") + "</div>";
      const pic = c.outs.some((o) => o.data && o.data["image/png"]);
      c.outs.forEach((o) => {
        if (o.output_type === "stream") h += preHTML(join(o.text), "", c, width);
        else if (o.output_type === "error") h += '<pre class="err">' + esc((o.ename || "") + ": " + (o.evalue || "")) + "</pre>";
        else if (o.data) {
          if (o.data["image/png"]) h += '<img src="data:image/png;base64,' + join(o.data["image/png"]).replace(/\n/g, "") + '" alt="figure" />';
          else if (o.data["text/plain"]) {
            /* hidden, not left out: saved highlights are found by counting matches in the page's text */
            const t = join(o.data["text/plain"]);
            h += preHTML(t, "res", c, width, pic && NOISE.test(t));
          }
        }
      });
    }
    out.innerHTML = h;
    out.classList.toggle("has", !!h);
    out.querySelectorAll("[data-upto]").forEach((b) => (b.onclick = () => runAbove(+b.dataset.upto, true)));
    const plate = out.closest(".plate-code");
    if (plate && c.exercise) plate.classList.toggle("passed", !!(c.live && !c.live.err && !c.live.stopped));
    if (plate && c.exercise) plate.classList.toggle("failed", !!(c.live && c.live.err));
  }
  function aboveBtn(c) {
    const j = cells.indexOf(c);
    return codeAbove(j).length ? '<button class="btn" data-upto="' + j + '">⇤ Run the cells above, then this one</button>' : "";
  }
  /* where a name is made, looking up from cell j */
  function madeIn(name, j) {
    const n = name.replace(/\$/g, "\\$&"), re = new RegExp(
      "^[ \\t]*(?:[\\w.\\[\\]'\" ]+,\\s*)*\\(?" + n + "\\)?\\s*(?:,[^=\\n(]*)?=(?!=)|^[ \\t]*(?:def|class)\\s+" + n + "\\b|\\bas\\s+" + n +
      "\\b|^[ \\t]*import\\s+" + n + "\\s*$|^[ \\t]*from\\s+\\S+\\s+import\\s+[^\\n]*\\b" + n + "\\b|^[ \\t]*for\\s+[^\\n]*\\b" + n + "\\b[^\\n]*\\bin\\b", "m");
    for (let k = j - 1; k >= 0; k--) if (cells[k].type === "code" && !cells[k].exercise && re.test(cells[k].src)) return cells[k];
    return null;
  }
  /* one plain sentence for the common errors; the full message stays one tap away */
  function plain(e, c) {
    const msg = String(e.msg || ""), first = msg.split("\n").filter((l) => l.trim())[0] || "";
    let m;
    if (c.exercise && e.type === "AssertionError") return { t: "Not yet: " + (first || "the check did not pass.") };
    if (e.type === "NameError" && (m = msg.match(/name '(\w+)' is not defined/))) {
      const at = madeIn(m[1], cells.indexOf(c));
      return at ? { t: m[1] + " does not exist yet. It is made in cell_" + at.n + ", so run that cell first.", above: true }
        : { t: m[1] + " does not exist. Check the spelling, or make it first." };
    }
    if (e.type === "NotFittedError") return { t: "This model has not been trained yet. Run the cell with .fit( ) first.", above: true };
    if (e.type === "ModuleNotFoundError" || (e.type === "ImportError" && e.failed)) {
      const n = String(e.missing || "").split(".")[0];
      return { t: e.failed || !navigator.onLine ? "This cell needs the package " + n + ", which is downloaded the first time. Go online and run it again." : "The package " + n + " does not work in the browser." };
    }
    if (e.type === "FileNotFoundError" && (m = msg.match(/'([^']+)'/))) return { t: "There is no file called " + m[1] + " here." };
    if (e.type === "URLError" || e.type === "HTTPError") return { t: "Python in the browser cannot download from this web address." };
    if (e.type === "MemoryError") return { t: "This needs more memory than the browser allows. Try less data." };
    if (/^(SyntaxError|IndentationError|TabError)$/.test(e.type)) return { t: "Python cannot read this line: " + first + "." };
    return { t: first ? (first.length > 220 ? first.slice(0, 218) + "…" : first) : e.type };
  }
  function errHTML(e, c) {
    if (typeof e === "string") return '<div class="err"><b>' + esc(e) + "</b></div>";
    const p = plain(e, c), line = e.line ? (c.src.split("\n")[e.line - 1] || "").trim() : "";
    return '<div class="err"><b>' + esc(p.t) + "</b><p>" + esc(e.type) + (e.line ? " · line " + e.line : "") + (line ? " <code>" + esc(line) + "</code>" : "") + "</p>" +
      (p.above ? aboveBtn(c) : "") +
      (e.trace ? "<details><summary>Full error message</summary><pre>" + esc(e.trace) + "</pre></details>" : "") + "</div>";
  }

  /* ------------------------------------------------------------------ python */
  /* Notebook cells are written for Jupyter (IPython). Pyodide runs plain Python, so
     IPython-only lines are rewritten first, one line for one line so that line numbers in
     errors stay right: `%matplotlib` is dropped, `%timeit` times one run, `!pip install`
     loads the package if the browser can, and other shell commands or magics print a note.
     Indented magics keep their indent; a `% (a, b)` continuation line is left alone.
     Web addresses of data files become the copy in files/data/ (AI_DATA in data.js). */
  function toPython(code) {
    DATA.forEach((d) => { if (d.url) code = code.split(d.url).join(d.path); });
    const lines = code.split("\n");
    const q = (t) => JSON.stringify(t);
    if (/^%%/.test(lines[0] || "")) {
      const m = lines[0].slice(2).trim().split(/\s+/)[0];
      if (m === "time" || m === "timeit") lines[0] = "pass  # " + lines[0];
      else return "_ipy_skip(" + q(lines[0]) + ")";
    }
    return lines.map((line) => {
      /* only lines that start (after any indent) with %name or !command;
         a "% (a, b)" format continuation is ordinary Python and is left alone */
      const mm = line.match(/^([ \t]*)((?:%%?[a-zA-Z_]\w*|![ \t]*[a-zA-Z]).*)$/);
      if (!mm) return line;
      const ind = mm[1], l = mm[2];
      let m;
      if (/^%matplotlib\b/.test(l)) return ind + "pass  # " + l;
      if ((m = l.match(/^%(?:timeit|time)\s+(.*)$/))) return ind + "_ipy_timeit(" + q(m[1]) + ", globals())";
      if ((m = l.match(/^(?:!\s*|%)pip\s+install\s+(.*)$/))) return ind + "await _ipy_pip(" + q(m[1].trim().split(/\s+/)) + ")";
      return ind + "_ipy_skip(" + q(l.trim()) + ")";
    }).join("\n");
  }
  window.__toPython = toPython;
  /* data files a piece of code reads; the runner writes them before the code starts */
  function filesFor(code) {
    return DATA.filter((d) => code.indexOf(d.url || d.find) >= 0).map((d) => ({ url: new URL("../files/data/" + d.file, location.href).href, path: d.path }));
  }

  /* Python runs in a worker (py-worker.js), so the page stays usable and Stop can end it.
     Pyodide lives in the shared Commonplace/_lib/pyodide (0.26.4). Its lock file serves numpy,
     pandas, scipy, scikit-learn and matplotlib from that folder, so those cells run offline. */
  const PYO = new URL("../../../_lib/pyodide/", location.href).href;
  const kpill = document.getElementById("kpill"), ktext = document.getElementById("ktext");
  function kstate(cls, txt) { kpill.className = "kpill " + cls; ktext.textContent = txt; }
  /* one status line under the bar for Run all, so it shows whichever section you are in */
  function say(t) { const m = document.getElementById("runAllMsg"); if (m) m.textContent = t; }
  let worker = null, ready = null, calls = {}, callId = 0;
  function killPython() {
    if (worker) worker.terminate();
    worker = ready = null;
    const open = calls; calls = {};
    Object.keys(open).forEach((k) => open[k].end({ t: "stopped" }));
  }
  function boot() {
    if (ready) return ready;
    kstate("is-boot", "starting python…");
    const w = worker = new Worker("js/py-worker.js");
    return (ready = new Promise((resolve, reject) => {
      let up = false;
      const fail = () => { if (w !== worker) return; killPython(); kstate("is-err", "python unavailable"); reject(new Error("no python")); };
      w.onmessage = (ev) => {
        const m = ev.data || {}; if (w !== worker) return;
        if (m.t === "ready") {
          up = true;
          if (window.Lab) callPython("lab_points = " + JSON.stringify(window.Lab.DEFAULT));
          kstate("is-ready", "python ready"); resolve();
        } else if (m.t === "loadfail") fail();
        else if (calls[m.id]) { if (m.t === "done") { const c = calls[m.id]; delete calls[m.id]; c.end(m); } else c_on(m); }
      };
      const c_on = (m) => { const c = calls[m.id]; if (c.on) c.on(m); };
      w.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); if (!up) fail(); else if (w === worker) killPython(); };
      w.postMessage({ t: "init", base: PYO, wheels: new URL("../files/wheels/", location.href).href });
    }));
  }
  /* run code in the session; resolves with the worker's "done" message, or {t:"stopped"} */
  function callPython(code, name, on, apart) {
    return new Promise((end) => {
      const id = ++callId; calls[id] = { on: on, end: end };
      worker.postMessage({ t: "run", id: id, src: toPython(code), name: name, apart: apart, files: filesFor(code) });
    });
  }

  async function exec(c) {
    const live = { stdout: "", result: "", err: null, imgs: [] }, my = job;
    try { await boot(); }
    catch (e) {
      live.err = my && my.stopped ? null : navigator.onLine ? "Python did not load. Check the connection, then run it again."
        : "Python is not saved on this device yet. Run a cell once while online.";
      if (my && my.stopped) live.stopped = true;
      return (c.live = live);
    }
    if (my && my.stopped) { live.stopped = true; return (c.live = live); }
    kstate("is-busy", "running…");
    let t0 = 0, soon = 0;
    const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); if (t0 && s >= 2) kstate("is-busy", "running " + s + " s"); }, 1000);
    const m = await callPython(c.src, "cell_" + c.n + ".py", (m) => {
      if (m.t === "say") kstate("is-busy", "loading " + m.s + "…");
      else if (m.t === "started") { t0 = Date.now(); kstate("is-busy", "running…"); }
      else if (m.t === "text") {   /* print() shows while the cell is still running */
        live.stdout += m.s;
        if (!soon) soon = setTimeout(() => { soon = 0; if (c.busy) { c.live = live; paintOutInto(outOf(c), c); } }, 120);
      }
    }, !!c.exercise);
    clearInterval(tick); clearTimeout(soon);
    live.stdout = live.stdout.replace(/\n$/, "");
    if (m.t === "stopped") live.stopped = true;
    else {
      live.result = m.result || ""; live.imgs = m.figs || [];
      if (m.crash) { killPython(); live.err = "Python stopped working on this cell. Run it again to start fresh."; }
      else if (m.error) live.err = m.error;
      else {
        c.ran = true;
        saved.ran = cells.map((x, i) => (x.ran ? i : -1)).filter((i) => i >= 0);
        store.save(saved);
      }
    }
    if (c.exercise && !live.stopped) bankExercise(c, live);
    kstate(worker ? "is-ready" : "", worker ? "python ready" : "python stopped");
    return (c.live = live);
  }

  /* a failed exercise waits in the Mistake Bank until its check passes. Running the starter code
     unchanged, or before the cells it needs, is not a mistake. */
  function bankExercise(c, live) {
    if (!live.err) { if (window.AIBank.fix("x", c.exKey)) say("Solved. It has left your Mistake Bank."); return; }
    if (!live.err.type || c.src.trim() === c.orig.trim()) return;
    const p = plain(live.err, c) || {};
    if (p.above || live.err.failed || /^(ModuleNotFoundError|URLError|HTTPError|MemoryError)$/.test(live.err.type)) return;   /* not your code's fault */
    window.AIBank.add("x", c.exKey, { msg: p.t || live.err.type, src: c.src });
  }

  /* ----------------------------------------------- running: one list at a time */
  let job = null;   /* {list, at, all, stopped}: list holds cell indexes, at is the one running */
  const outOf = (c) => document.getElementById("out-" + cells.indexOf(c));
  /* cells that need something the browser does not have (AI_NO_RUN in data.js) are never run */
  function codeAbove(j) { return cells.map((c, k) => k).filter((k) => k < j && cells[k].type === "code" && !cells[k].exercise && !cells[k].noRun); }

  function paintRuns() {
    const cur = job ? job.list[job.at] : -1, next = job ? job.list.slice(job.at + 1) : [];
    document.querySelectorAll("[data-run]").forEach((b) => {
      const j = +b.dataset.run, st = j === cur ? "stop" : next.indexOf(j) >= 0 ? "wait" : "";
      b.textContent = st === "stop" ? "■ Stop" : st === "wait" ? "waiting" : "▶ Run";
      b.classList.toggle("is-stop", st === "stop"); b.classList.toggle("is-wait", st === "wait");
      b.title = st === "wait" ? "Tap to take it off the list" : "";
    });
    document.querySelectorAll("[data-above],[data-upto]").forEach((b) => (b.disabled = !!job));
    document.querySelectorAll("#runAll").forEach((b) => {
      b.textContent = job && job.list.length > 1 ? "■ Stop" : "▶ Run all";
      b.classList.toggle("is-stop", !!(job && job.list.length > 1)); b.disabled = !!(job && job.list.length < 2);
    });
  }
  function stopRun() {
    if (!job) return;
    job.stopped = true; job.list.length = job.at + 1;
    killPython();
    kstate("", "python stopped");
  }
  /* returns the index of the cell that stopped the list, or -1 */
  async function runList(list, opt) {
    const my = (job = { list: list.slice(), at: 0, stopped: false });
    let bad = -1, errs = 0;
    for (; my.at < my.list.length; my.at++) {
      const j = my.list[my.at], c = cells[j];
      if (my.list.length > 1 && opt.note) say("running " + (my.at + 1) + " of " + my.list.length + "…");
      c.busy = true; paintRuns();
      const live = await exec(c);
      c.busy = false;
      paintOutInto(document.getElementById("out-" + j), c);
      const bar = document.querySelector('.plate-code[data-i="' + j + '"] .codebar');
      if (c.ran && bar && !bar.querySelector(".ran")) bar.insertAdjacentHTML("afterbegin", '<span class="ran">● ran</span>');
      document.getElementById("prog").innerHTML = "<b>" + pct() + "%</b> of chapter";
      if (live.stopped || live.err) { errs++; if (live.stopped || opt.halt) { bad = j; break; } }
    }
    if (job === my) job = null;
    paintRuns();
    return { bad: bad, errs: errs, stopped: my.stopped, list: my.list };
  }

  function runCell(j) {
    if (job) {
      const at = job.list.indexOf(j, job.at);
      if (at === job.at) return stopRun();
      if (at > 0) job.list.splice(at, 1); else job.list.push(j);   /* runs after the current one, like Jupyter */
      return paintRuns();
    }
    say("");
    return runList([j], {});
  }

  /* Run every notebook cell top to bottom (exercises are left for you), stopping at
     the first error like Jupyter does, and jump to the section where it stopped. */
  async function runAll() {
    if (job) return stopRun();
    const r = await runList(codeAbove(cells.length), { halt: true, note: true });
    if (r.bad < 0) { say("all " + r.list.length + " cells ran"); render(); return; }
    const c = cells[r.bad];
    if (prefs.view === "focus" && c.sec !== sec) go(c.sec); else render();
    say(r.stopped ? "stopped at cell_" + c.n : "stopped at cell_" + c.n + " (§ " + ROMAN[c.sec] + ") with an error");
    const el = document.querySelector('.plate-code[data-i="' + r.bad + '"]');
    if (el) scrollToEl(el);
  }

  async function runAbove(j, andThis) {
    if (job) return;
    const list = codeAbove(j); if (andThis) list.push(j);
    if (!list.length) return say("there are no cells above this one");
    const r = await runList(list, { note: true }), n = r.errs;
    say(r.stopped ? "stopped at cell_" + cells[r.bad].n : n ? n + (n === 1 ? " cell" : " cells") + " had an error" : r.list.length + " cells ran");
  }
})();
