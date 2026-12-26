#!/usr/bin/env node
'use strict';
// Checks Web Studio lesson content against docs/LESSON_TEMPLATE.md: every integrated lesson, its drills,
// its quiz bank, and the book plan. Run from anywhere: node Coding/html_css_js_study/tools/check-lessons.cjs
const path = require('node:path');
const fs = require('node:fs');
const APP = path.resolve(__dirname, '..');
global.window = {};
for (const file of ['data/course-index.js', 'studio-lessons.js', 'studio-drills-data.js', 'studio-book-plan.js']) require(path.join(APP, file));
const exercises = require(path.join(APP, 'studio-exercises.js'));   // UMD: module.exports under Node
window.WebStudioExercises = exercises;
for (const file of fs.readdirSync(path.join(APP, 'lessons')).sort()) require(path.join(APP, 'lessons', file));
const store = require(path.join(APP, 'studio-store.js'));
const { chapters, names } = window.WebStudioLessons;
const drills = window.WEB_STUDIO_DRILLS, book = window.WEB_STUDIO_BOOK, course = window.BOOTCAMP;
const errors = [];
const fail = (where, message) => errors.push(where + ': ' + message);
const text = v => typeof v === 'string' && v.trim().length > 0;
const index = (v, list) => Number.isInteger(v) && v >= 0 && v < list.length;
const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;

if (names.length !== 9) fail('studio-lessons.js', 'part names must be 8 reading parts plus Before you go');
for (const [key, c] of Object.entries(chapters)) {
  const at = 'lesson ' + key;
  for (const field of ['name', 'short', 'label', 'title', 'objective', 'taskTitle', 'taskText', 'challengeTitle', 'challengeText']) if (!text(c[field])) fail(at, 'missing ' + field);
  if (!Array.isArray(c.parts) || c.parts.length !== 8 || !c.parts.every(text)) fail(at, 'needs exactly 8 reading parts');
  if (!Array.isArray(c.quiz) || c.quiz.length !== 5) fail(at, 'the check needs exactly 5 questions');
  (c.quiz || []).forEach((q, i) => {
    if (!text(q.q) || !text(q.why) || !Array.isArray(q.a) || q.a.length < 2 || q.a.length > 3 || !q.a.every(text) || !index(q.correct, q.a || [])) fail(at, 'check question ' + (i + 1) + ' needs q, 2 or 3 answers, a correct index and why');
  });
  const p = c.prediction || {};
  if (!Array.isArray(p.options) || p.options.length < 2 || p.options.length > 3 || !index(p.answer, p.options || []) || !text(p.correct) || !text(p.wrong)) fail(at, 'the prediction needs 2 or 3 options, an answer index, and correct/wrong feedback');
  if (!Array.isArray(c.sources) || !c.sources.length || !c.sources.every(s => text(s.label) && /^https:\/\//.test(s.url))) fail(at, 'needs at least one source with a label and an https link');
  const ex = exercises.byLesson(c.id);
  if (!ex) fail(at, 'has no checked exercise');
  else {
    if (!store.LESSONS.includes(c.id) || !store.EXERCISES.includes(ex.id)) fail(at, 'its lesson and exercise IDs must be listed in studio-store.js, or progress is not validated');
    if (!text(ex.title) || !text(ex.goal) || !text(ex.visualReview) || !Array.isArray(ex.hints) || ex.hints.length < 2 || !ex.checks.length) fail(at, 'the exercise needs a title, goal, visualReview, hints and checks');
    if (c.id === key && !ex.checks.every(k => text(k.id) && text(k.label) && text(k.why) && text(k.op) && text(k.sel) && text(k.expect))) fail(at, 'every exercise check needs id, label, why, op, sel and expect');
    for (const files of [ex.starter, ex.solution]) {
      if (!files || !['html', 'css', 'js'].every(f => typeof files[f] === 'string')) fail(at, 'starter and solution need html, css and js');
      else if (c.id === key && !files.html.includes(c.marker)) fail(at, 'starter and solution must contain the marker ' + c.marker);
    }
  }
  if (!['html', 'css', 'js'].includes(c.file) || !text(c.marker)) fail(at, 'needs the file it teaches (html, css or js) and a marker found only in its own page');

  if (c.edit !== undefined && !['html', 'css', 'js'].includes(c.edit)) fail(at, 'edit must be html, css or js');

  // drills (studio-drills-data.js)
  const d = drills[key];
  if (!d) { fail(at, 'has no drills in studio-drills-data.js'); continue; }
  const m = d.match || {};
  if (!text(m.ask) || !Array.isArray(m.choices) || m.choices.length < 2 || !Array.isArray(m.rows) || m.rows.length < 2 || !m.rows.every(r => text(r.term) && index(r.answer, m.choices)) || !text(m.why)) fail(at, 'Match it needs ask, choices, rows with a valid answer index, and why');
  if (!Array.isArray(d.drills) || d.drills.length !== 3) fail(at, 'needs exactly 3 drill ideas');
  const seen = new Set();
  (d.drills || []).forEach((f, i) => {
    const w = at + ' drill ' + (i + 1);
    if (!NAME.test(f.name || '') || seen.has(f.name)) fail(w, 'needs a unique kebab-case name'); seen.add(f.name);
    if (!text(f.title) || !text(f.concept)) fail(w, 'needs a title and concept');
    const c1 = f.d1 || {}, holes = ((c1.code || '').match(/\{\{(\d+)\}\}/g) || []).map(h => Number(h.slice(2, -2)));
    if (!text(c1.kind) || !text(c1.ask) || !text(c1.why) || !Array.isArray(c1.blanks) || !c1.blanks.length) fail(w, 'fill the blank needs kind, ask, blanks and why');
    else {
      if (holes.length !== c1.blanks.length || !holes.every((h, n) => h === n + 1)) fail(w, 'code must hold {{1}}…{{' + c1.blanks.length + '}} in order, once each');
      c1.blanks.forEach((b, n) => { if (!text(b.a) || !Array.isArray(b.lures) || b.lures.includes(b.a)) fail(w, 'blank ' + (n + 1) + ' needs an answer and a lures list (shared across blanks) without it'); });
      if (!c1.blanks.some(b => b.lures.length)) fail(w, 'needs at least one lure, or every chip is an answer');
    }
    const c2 = f.d2 || {};
    if (!text(c2.kind) || !text(c2.ask) || !text(c2.why) || !Array.isArray(c2.options) || c2.options.length < 2 || !index(c2.answer, c2.options || [])) fail(w, 'spot the bug needs kind, ask, options, an answer index and why');
  });

  // quiz bank (quiz/web-<key>.js)
  const bank = path.join(APP, 'quiz', 'web-' + key + '.js');
  if (!fs.existsSync(bank)) fail(at, 'has no quiz bank at quiz/web-' + key + '.js');
  else { require(bank); const list = (window.WEB_STUDIO_QUIZ || {})[key]; if (!Array.isArray(list) || list.length < 5) fail(at, 'quiz bank needs at least 5 questions'); }
}

// the book plan (studio-book-plan.js)
const sections = new Map(course.sections.map(s => [s.n, s.title]));
const ids = new Set(), usedSections = new Set(), usedLessons = new Set();
let total = 0;
for (const part of book.parts || []) {
  if (!NAME.test(part.id || '') || !text(part.title)) fail('book plan', 'every part needs an id and title');
  for (const ch of part.chapters || []) {
    total++;
    const w = 'book chapter ' + ch.id;
    if (!NAME.test(ch.id || '') || ids.has(ch.id)) fail(w, 'needs a unique kebab-case id'); ids.add(ch.id);
    if (!sections.has(ch.section)) fail(w, 'points at a course section that does not exist');
    else if (usedSections.has(ch.section)) fail(w, 'repeats course section ' + ch.section); usedSections.add(ch.section);
    if (ch.lesson !== undefined) {
      if (!chapters[ch.lesson]) fail(w, 'points at a lesson that does not exist: ' + ch.lesson);
      else if (usedLessons.has(ch.lesson)) fail(w, 'repeats lesson ' + ch.lesson); usedLessons.add(ch.lesson);
    }
  }
}
for (const key of Object.keys(chapters)) if (!usedLessons.has(key)) fail('book plan', 'lesson ' + key + ' is not on the shelf');

if (errors.length) { console.error(errors.map(e => 'FAIL ' + e).join('\n')); process.exit(1); }
console.log('PASS: ' + Object.keys(chapters).length + ' written lessons, their drills and quiz banks; book plan of ' + total + ' chapters in ' + book.parts.length + ' parts');
