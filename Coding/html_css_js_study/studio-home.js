/* studio-home.js: Home, the first screen of a visit. Three things, in this order:
 *   Continue     the open lesson at its saved place; when it is marked read, the next lesson you have not read
 *   Today        what is due for review (the card itself is drawn by studio-review.js)
 *   Progress     lessons read, parts read and checks passed, with one row per part of the book
 * Home keeps no record of its own. studio.js calls render(ctx) when Home opens or a record changes, and
 * target(ctx) to know which lesson Continue opens. */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* The open lesson, or the next unread one after it (then from the start of the book), or null when all are read. */
  function target(ctx) {
    if (!ctx.state(ctx.lesson).read) return ctx.lesson;
    var at = ctx.order.indexOf(ctx.lesson);
    return ctx.order.slice(at + 1).concat(ctx.order.slice(0, Math.max(0, at))).find(function (key) { return !ctx.state(key).read; }) || null;
  }

  function render(ctx) {
    var root = ctx.root, box = root.querySelector('#wb-home-progress');
    if (!box || !window.WebStudioShelf) return;
    var p = window.WebStudioShelf.progress(ctx), key = target(ctx), s = key && ctx.state(key), c = key && ctx.chapters[key];
    var started = key && (s.part > 0 || s.seen.size > 0), next = key && key !== ctx.lesson, begun = started || p.read || p.seen;
    function set(id, text) { root.querySelector(id).textContent = text; }
    set('#wb-home-title', begun ? 'Welcome back' : 'Start with the first lesson');
    set('#wb-resume-label', !key ? 'ALL LESSONS READ' : next ? 'UP NEXT' : begun ? 'CONTINUE LEARNING' : 'START HERE');
    set('#wb-resume-chapter', key ? c.name + ' · ' + c.title : 'You have read every lesson.');
    set('#wb-resume-part', !key ? 'Open any of them again from the list.' : s.part === 8 ? 'Final check · Before you go' : 'Part ' + (s.part + 1) + ' of 8 · ' + ctx.names[s.part]);
    set('#wb-resume-action', !key ? 'See all lessons' : s.part === 8 ? 'Open final check' : started ? 'Continue reading' : 'Start reading');
    root.querySelector('#wb-home-practice').hidden = !ctx.coding;

    var stats = [[p.read, p.lessons, 'lessons read'], [p.seen, p.lessons * 8, 'parts read'], [p.passed, p.lessons, 'checks passed']];
    var html = '<h3>Your progress</h3><dl class="wb-home-stats">' + stats.map(function (x) { return '<div><dt>' + x[2] + '</dt><dd>' + x[0] + ' <small>of ' + x[1] + '</small></dd></div>'; }).join('') + '</dl>' +
      '<ul class="wb-home-parts">' + p.parts.filter(function (part) { return part.lessons; }).map(function (part) {
        return '<li><button type="button" class="cursor-interaction" data-home-part="' + part.id + '"><span class="wb-home-part">' + esc(part.title) + ' <small>' + esc(part.subtitle) + '</small></span><span class="wb-home-count">' + part.read + ' of ' + part.lessons + '<span class="wb-sr"> lessons read</span></span>' +
          '<span class="wb-home-bar" aria-hidden="true"><span style="width:' + (100 * part.read / part.lessons).toFixed(1) + '%"></span></span></button></li>';
      }).join('') + '</ul>';
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  window.WebStudioHome = { render: render, target: target };
})();
