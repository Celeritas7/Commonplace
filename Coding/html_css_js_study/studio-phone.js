/* studio-phone.js: one labelled toolbar while reading, like the Python lessons: a bar along the bottom of a
 * phone or small tablet, and a pill at the bottom right of a wide screen, where every button fits in one row.
 * Without it, the shared Quiz, Scroll and study buttons float over the lesson text, and the reading
 * tools push the text down the page. The bar shows Bookmark, Listen, Saved, Quiz, Scroll and More; More opens a
 * second row (text size, theme, reader, pace) and brings back the study layer's own buttons above it.
 * The bar owns no state: each button presses the control it stands for, and copies its label back.
 * html.wb-phone or html.wb-wide turns on the matching layout in studio-redesign.css; html.wb-reading (studio-layers.js)
 * says a lesson is open. If this file does not load, the page keeps its own buttons under the title. */
(function () {
  'use strict';
  var QUERY = '(max-width: 819px), (max-height: 500px) and (pointer: coarse)';
  var html = document.documentElement, root, bar, mq, sheet;

  function $(id) { return document.getElementById(id); }
  function press(id) { return function () { var e = $(id); if (e) e.click(); }; }
  function button(key, icon, label, run, second) {
    var b = document.createElement('button');
    b.type = 'button'; b.dataset.bar = key;
    if (key === 'scroll') b.className = 'cpa-btn';   // auto-scroll's own mark for "this tap is a control, not a pause"
    b.innerHTML = '<span class="wb-bar-icon" aria-hidden="true">' + icon + '</span><span class="wb-bar-label">' + label + '</span>';
    b.addEventListener('click', run);
    bar.querySelector(second ? '.wb-bar-more' : '.wb-bar-main').appendChild(b);
    return b;
  }
  function get(key) { return bar.querySelector('[data-bar="' + key + '"]'); }
  function label(key, text) { var e = get(key).querySelector('.wb-bar-label'); if (e.textContent !== text) e.textContent = text; }

  function more(open) {
    html.classList.toggle('wb-bar-open', open);
    bar.querySelector('.wb-bar-more').hidden = !open;
    get('more').setAttribute('aria-expanded', String(open));
    label('more', open ? 'Less' : 'More');
  }
  /* copy the state of the real controls */
  function sync() {
    var marked = $('wb-bookmark').getAttribute('aria-pressed') === 'true', n = $('wb-saved-count').textContent;
    get('bookmark').setAttribute('aria-pressed', String(marked)); label('bookmark', marked ? 'Marked' : 'Bookmark');
    get('bookmark').hidden = $('wb-bookmark').hidden || $('wb-bookmark').disabled;
    get('saved').setAttribute('aria-expanded', $('wb-saved').getAttribute('aria-expanded')); label('saved', n ? 'Saved ' + n : 'Saved');
    label('theme', $('wb-theme').textContent.trim());
    get('theme').setAttribute('aria-label', $('wb-theme').getAttribute('aria-label'));
    get('reader').setAttribute('aria-pressed', $('wb-reader').getAttribute('aria-pressed'));
    var listening = !!window.WebStudioListen && window.WebStudioListen.active();
    label('listen', listening ? 'Stop' : 'Listen'); get('listen').setAttribute('aria-pressed', String(listening));
    var pill = $('cpa-pill'), running = !!pill && pill.classList.contains('on');
    get('scroll').hidden = !pill; get('quiz').hidden = !$('cpq-pill'); get('pace').hidden = !$('cpa-hbtn');
    label('scroll', running ? 'Stop' : 'Scroll'); get('scroll').querySelector('.wb-bar-icon').textContent = running ? '■' : '▶';
    get('scroll').setAttribute('aria-pressed', String(running));
  }
  /* Saved opens over the text where you are reading, so closing it leaves you in the same place. It is
     placed in the page (like the sentence popover): #web-book is a size container, and some browsers
     would pin a fixed panel to the end of the book instead of the screen. */
  function placeSheet() {
    if (sheet.hidden) return;
    sheet.style.top = Math.round(Math.max(8, 56 - root.getBoundingClientRect().top)) + 'px';
  }
  function layout() {
    var phone = mq.matches;
    html.classList.toggle('wb-phone', phone); html.classList.toggle('wb-wide', !phone);
    if (sheet.parentNode !== root) root.appendChild(sheet);
    var extra = bar.querySelector('.wb-bar-more'), first = bar.querySelector('.wb-bar-main');
    bar.insertBefore(phone ? extra : first, phone ? first : extra);   // above on a phone, after on a wide screen: Tab follows what is seen
    if (!phone) { more(false); extra.hidden = false; }   // one row holds them all
    else if (!html.classList.contains('wb-bar-open')) more(false);
    placeSheet(); sync();
  }

  function boot() {
    root = $('web-book'); sheet = $('wb-saved-sheet');
    if (!root || !sheet || !window.matchMedia || !$('wb-bookmark') || !$('wb-theme')) return;
    bar = document.createElement('nav'); bar.id = 'wb-bar'; bar.setAttribute('aria-label', 'Reading tools');
    bar.innerHTML = '<div class="wb-bar-more" id="wb-bar-more" hidden></div><div class="wb-bar-main"></div>';
    button('bookmark', '🔖', 'Bookmark', press('wb-bookmark'));
    button('listen', '🔊', 'Listen', function () { window.WebStudioListen.toggle(); }).hidden = !window.WebStudioListen;   // no voice support: no button
    button('saved', '⚑', 'Saved', press('wb-saved'));
    button('quiz', '🧠', 'Quiz', press('cpq-pill'));
    button('scroll', '▶', 'Scroll', press('cpa-pill'));
    button('more', '⋯', 'More', function () { more(!html.classList.contains('wb-bar-open')); }).setAttribute('aria-controls', 'wb-bar-more');
    button('smaller', 'A−', 'Smaller', press('wb-font-smaller'), true);
    button('larger', 'A+', 'Larger', press('wb-font-larger'), true);
    button('theme', '◐', 'Auto', press('wb-theme'), true);
    button('reader', '▤', 'Reader', press('wb-reader'), true);
    button('pace', '◷', 'Pace', function (e) { e.stopPropagation(); press('cpa-hbtn')(); }, true);
    document.body.appendChild(bar);
    more(false);

    var watch = new MutationObserver(sync), deep = { attributes: true, childList: true, characterData: true, subtree: true };
    watch.observe(root.querySelector('.wb-reading-tools'), deep);
    new MutationObserver(placeSheet).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
    /* the quiz and auto-scroll layers load later and add their buttons to the body */
    var pillSeen = null;
    new MutationObserver(function () {
      var pill = $('cpa-pill');
      if (pill && pill !== pillSeen) { pillSeen = pill; watch.observe(pill, { attributes: true, attributeFilter: ['class'] }); }
      sync();
    }).observe(document.body, { childList: true });
    /* leaving the lesson closes the second row; Listen says it is on with a class here */
    new MutationObserver(function () { sync(); if (!html.classList.contains('wb-reading') && html.classList.contains('wb-bar-open')) more(false); }).observe(html, { attributes: true, attributeFilter: ['class'] });

    mq = matchMedia(QUERY);
    if (mq.addEventListener) mq.addEventListener('change', layout); else mq.addListener(layout);
    layout();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
