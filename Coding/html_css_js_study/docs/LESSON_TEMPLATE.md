# Writing a Web Studio lesson

Every integrated lesson has the same shape, so the reading tools, drills, review and offline pack work without changes. Write lessons in batches of two or three chapters from one part of the [book plan](../studio-book-plan.js), then check them with:

```bash
node Coding/html_css_js_study/tools/check-lessons.cjs
```

The check also runs in CI. A lesson that does not pass it does not ship.

## Before writing

1. Pick the chapter on the shelf (`studio-book-plan.js`). Its `section` is the course-index section the chapter covers.
2. Read that section's study book (linked from `data/course-index.js`) and the primary documentation (MDN for HTML, CSS and browser APIs). Explain in your own words: no transcript or study-book text is copied. Record what you consulted in `docs/SAMPLE_LESSONS.md`.
3. Decide the small page the learner works on. A later lesson has its own page, so practice opens the right code and keeps what was there.

## One file per lesson

A later lesson is one file, `lessons/<id>.js`, that calls `WebStudioLessons.add(id, { chapter, drills, exercise })`. The `id` is the chapter's id in the book plan. Copy an existing file to start.

## The lesson (`chapter`)

| Field | What it holds |
| --- | --- |
| `name`, `label`, `title`, `objective` | Short language name, eyebrow label (`04 / CSS LAYOUT`, numbered by place in the book), the chapter title as a sentence, one-line objective. |
| `file`, `short`, `sampleTitle` | The language it teaches (`html`, `css` or `js`), a two or three word name for the lesson list, and the practice title. |
| `marker`, `focus` | Text found only in this lesson's own HTML (such as `class="log"`), which tells the app whose code is in the project; and the text to select when practice opens. |
| `track` | Optional. `track: 'server'` lists the lesson under the **Back end** tab instead of its language. `file` stays `html`, `css` or `js`, so saved records and older copies of the app still open. |
| `edit`, `widths` | Optional. `edit` opens another file in practice than the one the lesson teaches. `widths: true` adds the Phone / Laptop switch to the result. |
| `parts` | Exactly 8 HTML strings, in this order: Why this matters · The mental model · Walk-through · Try it · Predict the output · Common mistakes · Your turn · Quick recap. Part 9, Before you go, is built by the app. |
| `prediction` | For part 5: `options`, the `answer` index, and `correct` / `wrong` feedback. |
| `quiz` | Exactly 5 check questions: `q`, answers `a`, the `correct` index and `why`. 4 / 5 passes. |
| `taskTitle`, `taskText`, `challengeTitle`, `challengeText` | The practice task and the stretch challenge in part 7. |
| `sources` | At least one `{ label, url }` with an https link. |

Once a lesson has shipped, keep the order of its parts, check answers and prediction choices: saved records refer to them by position.

Writing style: short sentences, one idea per paragraph, and code in `<div class="wb-codeblock">` blocks as in the existing lessons. Parts are reading-sized, about one screen each on an iPad.

## The checked exercise (`exercise`)

One exercise per lesson, with checks that inspect the rendered page (DOM, computed styles, real clicks). See [EXERCISES.md](EXERCISES.md). Write each check as data: `id`, `label`, `why`, `sel`, `op`, `expect` and the op's own fields, as in `studio-sets-data.js`. The starter must fail and the solution must pass; `tests/lessons-browser.cjs` tries both.

## Drills (`drills`)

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

## The Run box (`studio-run.js`)

Give part 3 at least one Run box: add the lesson to `RUNS`, with the number of the code block (from 0). If the example is only a piece of a program, put a complete small one in `code`. Then add what the learner should see to `SEE` in `tests/run-browser.cjs`.

## Putting it on the shelf

Set `lesson: '<key>'` on the chapter in `studio-book-plan.js`. The shelf then shows it as written. Add the lesson and quiz files to `index.html`, run `python3 Coding/html_css_js_study/tools/build-offline.py` to refresh the offline pack, and extend the browser tests if the lesson adds new behaviour.

Add the lesson ID and exercise ID to `LESSONS` and `EXERCISES` in `studio-store.js`; account sync reads the same lists. Update the lesson count on `Coding/index.html` and in the shelf and browser tests, and the file count in `scripts/*cloudflare-webstudio*.cjs`.
