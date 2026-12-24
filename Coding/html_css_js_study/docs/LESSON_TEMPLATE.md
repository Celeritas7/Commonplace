# Writing a Web Studio lesson

Every integrated lesson has the same shape, so the reading tools, drills, review and offline pack work without changes. Write lessons in batches of two or three chapters from one part of the [book plan](../studio-book-plan.js), then check them with:

```bash
node Coding/html_css_js_study/tools/check-lessons.cjs
```

The check also runs in CI. A lesson that does not pass it does not ship.

## Before writing

1. Pick the chapter on the shelf (`studio-book-plan.js`). Its `section` is the course-index section the chapter covers.
2. Read that section's study book (linked from `data/course-index.js`) and the primary documentation (MDN for HTML, CSS and browser APIs). Explain in your own words: no transcript or study-book text is copied. Record what you consulted in `docs/SAMPLE_LESSONS.md`.
3. Decide the one change the learner makes to the shared study project in practice. Lessons build on the same page.

## The lesson (`studio-lessons.js`)

| Field | What it holds |
| --- | --- |
| `name`, `label`, `title`, `objective` | Short language name, eyebrow label (`04 / CSS LAYOUT`), the chapter title as a sentence, one-line objective. |
| `parts` | Exactly 8 HTML strings, in this order: Why this matters · The mental model · Walk-through · Try it · Predict the output · Common mistakes · Your turn · Quick recap. Part 9, Before you go, is built by the app. |
| `prediction` | For part 5: `options`, the `answer` index, and `correct` / `wrong` feedback. |
| `quiz` | Exactly 5 check questions: `q`, answers `a`, the `correct` index and `why`. 4 / 5 passes. |
| `taskTitle`, `taskText`, `challengeTitle`, `challengeText`, `starter` | The practice task and the stretch challenge in part 7. |
| `sources` | At least one `{ label, url }` with an https link. |

Once a lesson has shipped, keep the order of its parts, check answers and prediction choices: saved records refer to them by position.

Writing style: short sentences, one idea per paragraph, and code in `<div class="wb-codeblock">` blocks as in the existing lessons. Parts are reading-sized, about one screen each on an iPad.

## The checked exercise (`studio-exercises.js`)

One exercise per lesson, with checks that inspect the rendered page (DOM, computed styles, real clicks). See [EXERCISES.md](EXERCISES.md).

## Drills (`studio-drills-data.js`)

- `match`: one Match it exercise for part 2, with `ask`, `choices`, `rows` of `{ term, answer }` (answer is a choice index) and `why`.
- `drills`: exactly 3 ideas, each with a unique kebab-case `name` (saved records use it; never rename one), `title`, `concept`, and two drills:
  - `d1` Fill the blank: `code` with `{{1}}`, `{{2}}`… in order, one `blanks` entry per hole (`a` is the answer, `lures` are wrong chips; all chips are pooled), `ask`, `why`.
  - `d2` Spot the bug: `ask`, optional `code`, `options`, the `answer` index and `why`.

## The quiz bank (`quiz/web-<lesson>.js`)

At least 5 questions for the shared 🧠 Quiz (`mcq`, `fill` or `match`). Lint and index them from the repository root:

```bash
node tests/quiz-bank-lint.cjs
```

```bash
node scripts/quiz-banks-index.cjs
```

## Putting it on the shelf

Set `lesson: '<key>'` on the chapter in `studio-book-plan.js`. The shelf then shows it as written. Add the new files to `index.html`, run `python3 Coding/html_css_js_study/tools/build-offline.py` to refresh the offline pack, and extend the browser tests if the lesson adds new behaviour.

A new lesson key also needs a stable lesson ID in `studio-store.js` and `studio-sync-merge.js` (as `html-elements`, `css-spacing`, `js-events`), with storage tests, before it can save progress.
