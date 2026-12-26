/* studio-layers.js: connects Web Studio to the shared Commonplace reading layers.
 *   🧠 Quiz    (_lib/quiz/quiz.js)      one authored bank per lesson, swapped when the lesson changes
 *   ▶ Scroll   (_lib/autoscroll.js)     stops at the reading navigation of the open part
 *   🔖 / marks (extras.js)              bookmarks, highlights and reading position
 * All three are loaded by _lib/progress-backup.js. This file only says which lesson is open and
 * when the reader is actually reading: the layers are hidden in Practice, Projects, My learning and
 * the offline panel. The course index keeps the shared marks it always had.
 * Quiz results stay in the quiz layer's own keys (cpq:best:…#web-html, cpq:bank). They are not
 * Web Studio records and never change the lesson's 5-question check or its reading mark.
 * Load before _lib/progress-backup.js, after the quiz banks (quiz/web-*.js). */
(function () {
  'use strict';
  var BANKS = window.WEB_STUDIO_QUIZ || {};
  var LESSONS = (window.WebStudioLessons || {}).chapters || {};
  var BASE = 'Coding/html_css_js_study/quiz/';

  window.CP_QUIZ_ON = true;   // this app page is served as index.html, which the quiz otherwise skips

  function chooseBank(lang) {
    if (!BANKS[lang]) lang = 'html';
    window.CP_QUIZ_BANK = BANKS[lang] || [];
    window.CP_QUIZ_SCOPE = 'web-' + lang;                       // a separate best score per lesson
    window.CP_QUIZ_BANK_PATH = BASE + 'web-' + lang + '.js';    // ⚑ Report and the review page use this
    window.CP_QUIZ_TITLE = 'Web Studio · ' + (LESSONS[lang] ? LESSONS[lang].id === lang ? LESSONS[lang].short : LESSONS[lang].name : lang);
  }
  chooseBank('html');   // set before the quiz loads, so it never looks for quiz/index.js

  function boot() {
    var root = document.getElementById('web-book');
    if (!root) return;
    var offline = document.getElementById('wb-offline');
    var html = document.documentElement;
    var lastLang = null, lastKey = null;

    function update() {
      var lang = root.dataset.lesson || 'html';
      if (lang !== lastLang) { lastLang = lang; chooseBank(lang); }
      var studio = document.body.dataset.webView === 'book' && !root.hidden;
      var reading = studio && (root.dataset.view || 'book') === 'book' && !(offline && !offline.hidden);
      html.classList.toggle('wb-reading', reading);
      html.classList.toggle('wb-studio-other', studio && !reading);
      /* leaving the reading view, or opening another lesson or part, ends a running auto-scroll */
      var key = reading ? lang + ':' + (document.getElementById('wb-part-label') || {}).textContent : '';
      if (key !== lastKey) {
        if (lastKey !== null && window.CPAutoScroll && window.CPAutoScroll.state !== 'off') window.CPAutoScroll.stop('quiet');
        if (!reading && window.CPQuiz && document.getElementById('cpq-root')) window.CPQuiz.close();
        lastKey = key;
      }
    }

    var mo = new MutationObserver(update);
    mo.observe(root, { attributes: true, attributeFilter: ['data-lesson', 'data-view', 'hidden'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-web-view'] });
    if (offline) mo.observe(offline, { attributes: true, attributeFilter: ['hidden'] });
    var label = document.getElementById('wb-part-label');
    if (label) mo.observe(label, { childList: true, characterData: true, subtree: true });
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
