/* studio-shelf.js: the lesson list on All lessons. Every chapter of the planned book (studio-book-plan.js),
 * grouped by part. One row is one button; parts fold, and the part you are in starts open.
 *   planned   not written yet; hidden until Show planned lessons is ticked
 *   written   an integrated lesson you have not opened yet
 *   started   a saved place past part 1, or parts read
 *   read      marked read with Mark lesson read
 * Search looks at names first, then inside the lesson text and says which part mentions the word.
 * studio.js calls render(ctx) from renderLibrary. Rows carry data-lesson, so studio.js opens the lesson.
 * studio-home.js uses progress() for its own numbers, so the two screens always agree. */
(function () {
  'use strict';
  var showPlanned = false, folds = {}, query = '';   // this visit only
  var texts = {};
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function count(set) { return set ? (set.size === undefined ? set.length : set.size) : 0; }

  function chapterState(ch, ctx) {
    if (!ch.lesson || !ctx.chapters[ch.lesson]) return { key: 'planned', seen: 0 };
    var s = ctx.state(ch.lesson), seen = count(s.seen);
    return { key: s.read ? 'read' : s.part > 0 || seen ? 'started' : 'written', seen: seen };
  }
  function check(key, ctx) {
    var s = ctx.state(key), quiz = ctx.chapters[key].quiz;
    var score = s.answers.reduce(function (n, a, i) { return n + (a === quiz[i].correct ? 1 : 0); }, 0);
    return { taken: !!s.submitted, score: score, passed: !!s.submitted && score >= 4 };
  }
  /* The reader's own numbers, over the lessons that can be read today. */
  function progress(ctx) {
    var out = { lessons: 0, read: 0, seen: 0, passed: 0, planned: 0, parts: [] };
    ((window.WEB_STUDIO_BOOK || {}).parts || []).forEach(function (part) {
      var p = { id: part.id, title: part.title, subtitle: part.subtitle || '', lessons: 0, read: 0 };
      part.chapters.forEach(function (ch) {
        var st = chapterState(ch, ctx);
        if (st.key === 'planned') { out.planned++; return; }
        p.lessons++; out.seen += st.seen;
        if (st.key === 'read') p.read++;
        if (check(ch.lesson, ctx).passed) out.passed++;
      });
      out.lessons += p.lessons; out.read += p.read; out.parts.push(p);
    });
    return out;
  }

  /* ---------- search ---------- */
  function plain(html) { return new DOMParser().parseFromString(html, 'text/html').body.textContent.toLowerCase(); }
  function mention(ch, c, ctx, q) {   // '' = in the name, 'Part' = only in that part, null = nowhere
    var words = q.split(/\s+/), all = function (t) { return words.every(function (w) { return t.indexOf(w) >= 0; }); };
    if (all([c.short, c.name, c.title, c.objective].join(' ').toLowerCase())) return '';
    if (!texts[ch.lesson]) texts[ch.lesson] = c.parts.map(plain);
    var p = texts[ch.lesson].findIndex(all);
    return p < 0 ? null : ctx.names[p];
  }

  function row(ch, ctx, sections, q) {
    var st = chapterState(ch, ctx), c = ch.lesson && ctx.chapters[ch.lesson], sec = sections[ch.section], title, meta;
    if (st.key === 'planned') {
      title = sec ? sec.title : ch.id;
      if (q && title.toLowerCase().indexOf(q) < 0) return '';
      return '<li class="wb-shelf-ch wb-shelf-planned" data-chapter="' + esc(ch.id) + '"><div class="wb-shelf-row"><span class="wb-shelf-copy"><span class="wb-shelf-title">' + esc(title) + '</span><span class="wb-shelf-meta">' +
        (ch.project ? 'Project · ' : '') + 'Course section ' + ch.section + '</span></span><span class="wb-shelf-state">Planned</span></div></li>';
    }
    var where = q ? mention(ch, c, ctx, q) : '';
    if (where === null) return '';
    var s = ctx.state(ch.lesson), quiz = check(ch.lesson, ctx), set = ctx.sets && ctx.sets(ch.lesson), bits = [];
    if (where) bits.push('Mentioned in ' + where);
    if (st.key !== 'read' && s.part > 0) bits.push('Saved place: ' + (s.part === 8 ? 'Final check' : ctx.names[s.part]));
    if (quiz.taken) bits.push((quiz.passed ? 'Check passed · ' : 'Check to retry · ') + quiz.score + ' / 5');
    if (set && set.done) bits.push('Practice ' + set.done + ' of ' + set.total);
    var exercise = ctx.exercise && ctx.exercise(ch.lesson);
    if (exercise) bits.push(exercise === 'passed' ? 'Exercise passed' : 'Exercise to retry');
    var label = st.key === 'read' ? '✓ Read' : st.key === 'started' ? st.seen + ' of 8' : 'New';
    var spoken = st.key === 'started' ? 'Started, ' + st.seen + ' of 8 parts read' : st.key === 'written' ? 'Not started' : 'Read';
    return '<li class="wb-shelf-ch wb-shelf-' + st.key + '" data-chapter="' + esc(ch.id) + '"><button type="button" class="wb-shelf-row cursor-interaction" data-lesson="' + esc(ch.lesson) + '"><span class="wb-shelf-copy"><span class="wb-shelf-title">' + esc(c.short) + '</span>' +
      '<span class="wb-shelf-meta">' + esc(c.title) + '</span>' + (bits.length ? '<span class="wb-shelf-meta wb-shelf-bits">' + esc(bits.join(' · ')) + '</span>' : '') +
      '</span><span class="wb-shelf-state"><span aria-hidden="true">' + label + '</span><span class="wb-sr">' + spoken + '</span></span></button></li>';
  }

  function list(ctx) {
    var out = ctx.root.querySelector('#wb-shelf-parts'), plan = window.WEB_STUDIO_BOOK, sections = {}, q = query.trim().toLowerCase(), found = 0;
    ((window.BOOTCAMP && window.BOOTCAMP.sections) || []).forEach(function (s) { sections[s.n] = s; });
    var totals = {}; progress(ctx).parts.forEach(function (p) { totals[p.id] = p; });
    out.innerHTML = plan.parts.map(function (part) {
      var here = part.chapters.some(function (ch) { return ch.lesson && ch.lesson === ctx.lesson; });
      var rows = part.chapters.map(function (ch) { return chapterState(ch, ctx).key === 'planned' && !showPlanned ? '' : row(ch, ctx, sections, q); }).filter(Boolean);
      if (!rows.length) return '';
      found += rows.length;
      var open = q ? true : folds[part.id] === undefined ? here : folds[part.id], t = totals[part.id];
      return '<details class="wb-shelf-part" data-shelf-part="' + part.id + '"' + (open ? ' open' : '') + '><summary class="cursor-interaction"><h3>' + esc(part.title) + (part.subtitle ? ' <small>' + esc(part.subtitle) + '</small>' : '') + '</h3><span class="wb-shelf-count">' +
        (q ? rows.length + ' found' : t.lessons ? t.read + ' of ' + t.lessons + ' read' : 'Planned') + '</span></summary><ol class="wb-shelf-list">' + rows.join('') + '</ol></details>';
    }).join('');
    ctx.root.querySelector('#wb-shelf-found').textContent = !q ? '' : found ? found + (found === 1 ? ' lesson' : ' lessons') + ' found' : 'No lesson mentions “' + query.trim() + '”. Try a shorter word.';
  }

  function render(ctx) {
    var box = ctx.root.querySelector('#wb-shelf');
    if (!box || !window.WEB_STUDIO_BOOK) return;
    query = '';
    var p = progress(ctx);
    box.innerHTML = '<div class="wb-shelf-head"><p id="wb-shelf-summary"><strong>' + p.read + ' of ' + p.lessons + ' lessons read</strong></p>' +
      '<div class="wb-shelf-bar" role="img" aria-label="' + p.read + ' of ' + p.lessons + ' lessons read"><span style="width:' + (100 * p.read / Math.max(1, p.lessons)).toFixed(1) + '%"></span></div>' +
      '<input type="search" id="wb-shelf-search" placeholder="Search, for example padding" aria-label="Search the lessons" autocomplete="off" autocapitalize="none" spellcheck="false"><p id="wb-shelf-found" role="status" aria-live="polite"></p></div>' +
      '<div id="wb-shelf-parts"></div>' +
      (p.planned ? '<label class="wb-shelf-filter"><input type="checkbox" id="wb-shelf-planned"' + (showPlanned ? ' checked' : '') + '> Show ' + p.planned + ' planned lessons</label>' : '');
    list(ctx);
    box.querySelector('#wb-shelf-search').oninput = function (e) { query = e.target.value; list(ctx); };
    box.querySelector('#wb-shelf-parts').onclick = function (e) {   // remember a fold the reader made, not one search made
      var head = e.target.closest('summary'); if (!head || query.trim()) return;
      folds[head.parentNode.dataset.shelfPart] = !head.parentNode.open;
    };
    if (p.planned) box.querySelector('#wb-shelf-planned').onchange = function (e) { showPlanned = e.target.checked; list(ctx); };
  }
  /* Home opens the list at one part. */
  function openPart(id) { folds = {}; ((window.WEB_STUDIO_BOOK || {}).parts || []).forEach(function (p) { folds[p.id] = p.id === id; }); }
  window.WebStudioShelf = { render: render, state: chapterState, progress: progress, openPart: openPart };
})();
