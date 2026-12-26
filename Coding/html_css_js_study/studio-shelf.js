/* studio-shelf.js: the book shelf on See all lessons (Phase 5). Every chapter of the planned book
 * (studio-book-plan.js), grouped by part, with its state:
 *   planned   not written yet; shows the course-index section it will cover
 *   written   an integrated lesson you have not opened yet       → Open
 *   started   a saved place past part 1, or parts read            → Continue
 *   read      marked read with Mark lesson read                   → Review
 * studio.js calls render(ctx) from renderLibrary. Buttons carry data-language, so studio.js opens the lesson. */
(function () {
  'use strict';
  var showPlanned = true;   // this visit only
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function chapterState(ch, ctx) {
    if (!ch.lesson || !ctx.chapters[ch.lesson]) return { key: 'planned' };
    var s = ctx.state(ch.lesson), seen = (s.seen || []).length;
    if (s.read) return { key: 'read', seen: seen };
    if (s.part > 0 || seen) return { key: 'started', seen: seen };
    return { key: 'written', seen: 0 };
  }
  var LABEL = { planned: 'Planned', written: 'Not started', started: 'Started', read: '✓ Read' };
  var ACTION = { written: 'Open', started: 'Continue', read: 'Review' };

  function render(ctx) {
    var box = ctx.root.querySelector('#wb-shelf'), plan = window.WEB_STUDIO_BOOK, course = window.BOOTCAMP;
    if (!box || !plan) return;
    var sections = {}; ((course && course.sections) || []).forEach(function (s) { sections[s.n] = s; });
    var total = 0, written = 0, read = 0, h = '';
    plan.parts.forEach(function (part, p) {
      var rows = part.chapters.map(function (ch) {
        total++;
        var st = chapterState(ch, ctx), sec = sections[ch.section], c = ch.lesson && ctx.chapters[ch.lesson];
        if (st.key !== 'planned') written++;
        if (st.key === 'read') read++;
        var title = c ? c.title : sec ? sec.title : ch.id;
        var entries = sec ? sec.lessons.trim().split('\n').length : 0;
        var set = ch.lesson && ctx.sets && ctx.sets(ch.lesson);
        var meta = st.key === 'planned' ? (ch.project ? 'Project · ' : '') + 'Course section ' + ch.section + (entries ? ' · ' + entries + ' entries' : '')
          : c.name + (st.seen ? ' · ' + st.seen + ' of 8 parts read' : '') + (set && set.total ? ' · practice ' + set.done + ' of ' + set.total : '');
        return '<li class="wb-shelf-ch wb-shelf-' + st.key + '" data-chapter="' + esc(ch.id) + '"><div class="wb-shelf-copy"><span class="wb-shelf-title">' + esc(title) + '</span>' +
          '<span class="wb-shelf-meta">' + esc(meta) + '</span></div><span class="wb-shelf-state">' + LABEL[st.key] + '</span>' +
          (ACTION[st.key] ? '<button type="button" class="cursor-interaction" data-language="' + esc(ch.lesson) + '">' + ACTION[st.key] + '</button>' : '') + '</li>';
      }).join('');
      h += '<section class="wb-shelf-part" aria-labelledby="wb-shelf-part-' + p + '"><h3 id="wb-shelf-part-' + p + '"><span>Part ' + ROMAN[p] + '</span> ' + esc(part.title) +
        (part.subtitle ? ' <small>' + esc(part.subtitle) + '</small>' : '') + '</h3><ol class="wb-shelf-list">' + rows + '</ol></section>';
    });
    box.innerHTML = '<div class="wb-shelf-head"><div class="wb-eyebrow">THE BOOK</div><p id="wb-shelf-summary"><strong>' + written + ' of ' + total + ' chapters written</strong> · ' + read + ' read</p>' +
      '<div class="wb-shelf-bar" role="img" aria-label="' + written + ' of ' + total + ' chapters written, ' + read + ' read"><span class="wb-shelf-bar-read" style="width:' + (100 * read / total).toFixed(1) + '%"></span><span class="wb-shelf-bar-written" style="width:' + (100 * (written - read) / total).toFixed(1) + '%"></span></div>' +
      '<label class="wb-shelf-filter"><input type="checkbox" id="wb-shelf-planned"' + (showPlanned ? ' checked' : '') + '> Show planned chapters</label></div>' + h;
    box.classList.toggle('wb-shelf-hide-planned', !showPlanned);
    box.querySelector('#wb-shelf-planned').onchange = function (e) { showPlanned = e.target.checked; box.classList.toggle('wb-shelf-hide-planned', !e.target.checked); };
  }
  window.WebStudioShelf = { render: render, state: chapterState };
})();
