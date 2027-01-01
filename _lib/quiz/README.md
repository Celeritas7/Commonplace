# Quiz layer — `_lib/quiz/quiz.js`

A **🧠 Quiz** button (bottom-left, next to the ⇅ backup circle) on every reading page. It tests you
on the page you just read with three kinds of question:

| Type | What you do |
|---|---|
| **Multiple choice** | Pick one of four. Keys `1`–`4`. |
| **Fill in the blanks** | Type the missing keyword(s) into the code or sentence. `Tab` moves between blanks, `Enter` checks. |
| **Match the pairs** | Tap a term, then its meaning. One wrong pairing still counts; more is a miss. |

**🔥 Stress mode** (toggle on the start screen): a countdown on every question (15 s / 35 s / 45 s),
three lives, and a streak multiplier (×2 after 3 in a row, ×3 after 6). Time running out counts as
wrong. Your best score per page is kept, and every miss is appended to the mistake bank in
`localStorage['cpq:bank']`, which the ⇅ export backs up with the rest of your progress.

## How it gets onto pages

`_lib/progress-backup.js` loads `quiz/quiz.js` from next to itself, so any page that already has the
⇅ circle gets the quiz too. `make_offline.py` writes `progress-backup.js` from its `BACKUP_JS`
string, which has the same loader, so a re-run keeps it. Hub pages (`index.html`, `shelf.html`)
are skipped. To turn it off on one page, set `window.CP_QUIZ_OFF = true` before the script loads.

## Where the questions come from

1. **An authored bank** next to the page: `<page folder>/quiz/<page name>.js`.
   Example: `Coding/sql/The Modules/quiz/module-01.js` for `module-01.html`. These are asked first.
2. **Drills the page already loaded.** Python lessons with `lib/drills/<id>.js` reuse those
   fill-the-blank and spot-the-bug items.
3. **Generated from the page as it is right now** (so React-rendered modules and open tabs count):
   - code blocks and editors → *fill in the blanks* and *which keyword was here?* (SQL, Python, C/C++, VBA keywords; column names like `length` are left alone)
   - `<strong>Term</strong> — meaning`, small label + sentence cards, `<dl>`, two-column prose tables, and
     section headings with a one-line concept under them → *which term fits?* and *match the pairs*
   - `code   # comment` lines → *match each line of code to what it does*

Generated questions are only as good as the page. Write a bank for the pages you care about most.

## Which questions come first

The last answer to every written question is kept in `localStorage['cpq:seen']` (bank path, then the hash from the
question's QC ID). Each quiz asks, in this order: questions you missed last time (up to half of the quiz), new ones, and then
the ones you had right, the longest ago first. An edited question has a new hash, so it counts as new.
A lesson check shows how many of the lesson's questions you have right. Test: `node tests/quiz-order.cjs`.

## Questions that change each time

A bank can name a second file: `window.CP_QUIZ_BANK.vary = 'vary/<name>.js'`. It sets `window.CP_QUIZ_VARY`, a list of patterns
with about 20 versions each (other numbers, words and code). A lesson check then asks three changing questions and two fixed
ones, and a version does not come back until you have had all the others. Types: `mcq`, `fill` (type the answer) and `order`
(put the lines of a program in order). The Python files in `Coding/Python/lessons/quiz/vary/` are generated: write the patterns in
`Coding/Python/tools/quiz_patterns/part_*.py` and run `python3 Coding/Python/tools/gen_quiz_patterns.py`, which runs every
program in Python to get the answer. Test: `node tests/quiz-vary.cjs`.

## Writing a bank

```js
window.CP_QUIZ_BANK = [
  // multiple choice — `answer` is the index of the right option (options are shuffled on screen)
  { type: 'mcq', ask: 'What does this print?', code: 'a = [1]\nb = a\nb.append(2)\nprint(a)',
    options: ['[1, 2]', '[1]', '[2]', 'NameError'], answer: 0, html: false,
    why: 'Shown after answering. HTML allowed.' },

  // fill in code — {{1}}, {{2}} … are the blanks, in order
  { type: 'fill', ask: 'The five longest films.', code: 'SELECT title FROM film\n{{1}} length {{2}}\nLIMIT 5;',
    blanks: ['ORDER BY', 'DESC'], ci: true },          // ci: case-insensitive (use it for SQL)

  // fill in a sentence — same, with `text` instead of `code`
  { type: 'fill', ask: 'Complete the rule.', text: 'COUNT(column) skips {{1}} values.', blanks: ['NULL'], ci: true },

  // a blank can accept more than one answer
  { type: 'fill', ask: '…', code: 'b = a.{{1}}()', blanks: [{ a: 'copy', alt: ['__copy__'] }] },

  // match pairs — an object (term: meaning) or an array of [term, meaning]; 3–6 pairs works best
  { type: 'match', ask: 'Match the clause to its job',
    pairs: { 'WHERE': 'drops rows that fail a condition', 'LIMIT': 'caps how many rows come back', 'DESC': 'largest first' } }
];
```

`html: false` on an mcq shows the options as plain text (use it when options contain `<` or code).
Without it, options and `ask` are HTML.

Banks shipped so far: all 48 Python lessons and all 10 SQL modules (see `_lib/quiz/banks.json`).

Write each match pair so it makes sense on its own: the terms are shuffled, so a meaning that needs
another term ("then", "still", a variable made in a different pair) can't be matched fairly. Put
order-dependent code in an mcq with a `code` block instead.

## Checking the questions

- **Bank checks:** `node tests/quiz-bank-lint.cjs` loads every bank without a browser. It fails on clear
  errors (answer index out of range, blank or duplicate options, `{{n}}` gaps that don't match `blanks`,
  duplicate questions, duplicate match terms or meanings) and prints warnings for softer ones (a match
  meaning that names something from another term or needs an order, two very similar meanings, an mcq
  without `why`, an option differing only by case). `--markdown` prints the list as a table.
  CI runs it in `quiz-qc.yml`; the shared rules live in `_lib/quiz/qc-core.js`.
- **Bank list:** static hosting can't list folders, so the review page reads `_lib/quiz/banks.json`.
  After adding, renaming or moving a bank, run `node scripts/quiz-banks-index.cjs` and commit the
  result. CI runs it with `--check` and fails if the file is out of date.
- **Review page:** `_lib/quiz/qc.html` shows every authored question with its answer and its warnings.
  Mark each Fine / Unclear / Wrong answer / Ambiguous and add a note; filter by All / Flagged /
  Not reviewed / Has warnings. **Export flagged as text** copies the flagged questions with their notes.
  Verdicts are saved in `localStorage['cpq:qc']`, keyed by a stable ID: the bank path, `#`, and an
  FNV-1a hash of the question's content (`sec` left out), so editing one question doesn't reset the
  others' verdicts. ⇅ export includes the key, and ⇅ import merges it per question (the newer verdict wins).
- **⚑ Report in the quiz:** every authored question has a small ⚑ Report button next to its kind label.
  It saves a pending "Unclear" verdict for that question (with an optional note) without stopping the
  question or its timer. The quiz start screen and lesson checks link to the review page.
