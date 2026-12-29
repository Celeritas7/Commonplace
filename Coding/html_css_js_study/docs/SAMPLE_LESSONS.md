# Web Studio sample lessons

Phase 3 is limited to three sample lessons so the learning flow can be reviewed before a full curriculum is prepared. The explanations, reading-card project, practice tasks and questions are written for Commonplace. No full transcript or study-book PDF is copied into the repository.

## Base material and scope reviewed

The course is Angela Yu’s *The Complete 2022 Web Development Bootcamp* (The App Brewery, Udemy). Its existing index is recorded in `data/course-index.js`; the user’s study books are linked from that file.

| Sample | Material consulted | Scope of this sample |
| --- | --- | --- |
| Structure a reading card | [Section 2 study book](https://drive.google.com/file/d/1TLy70eu9-Nvp1lDHjRwFYqHe8UXgFtdM/view), lessons 12, 13 and 16 on HTML introduction, tag anatomy and text structure | Elements, matching tags, headings and paragraphs; a small original card also demonstrates class/id attributes and a button. |
| Style the card | [Section 4 study book](https://drive.google.com/file/d/1xNj7_wJc8Oicp_pVQMNdmzWV7uQB_jkb/view), lessons 36–38 on syntax, selectors and classes/IDs; [Section 5 study book](https://drive.google.com/file/d/1vYBOPzwt8vdS_6pDgK_2ALA1Hq83sEOQ/view), lesson 44 on the box model | Matching a class selector, writing declarations, comparing padding and margin, and changing spacing and corner radius. |
| Make the button count | The topic outline in the [full study book](https://drive.google.com/file/d/1NOtYJLB9afRUUYKo7Vn905Szrgzq2Gm4/view): Section 9 variables/arithmetic, Section 11 DOM selection/text, Section 13 events | An original bridge lesson combining these topics. Detailed JavaScript transcripts have **not** been reviewed for this sample. |

The JavaScript APIs were checked against the primary documentation maintained by MDN:

- [Document.querySelector](https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelector)
- [EventTarget.addEventListener](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)
- [Node.textContent](https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent)

The samples do not claim that the complete course or all study books have been reviewed. The 453 entries in the original tracker remain an index, not 453 integrated lessons. Preparing the full curriculum is deferred.

## Review path

Each sample retains eight reading parts, a prediction, a practice challenge with hints, one five-question check, a reading mark, notes and bookmarks. All three lessons use the same editable project:

1. HTML: change the heading and run the page.
2. CSS: compare 8px and 32px padding on the same card.
3. JavaScript: change the increment from 1 to 2; run again and click twice to see `Clicks: 4`.
4. Complete a chapter’s check, mark it read, add a note and bookmark a part, then reload to check saved progress.

**Open practice** keeps existing edits. It opens the relevant file in the shared project rather than replacing code with a displayed excerpt. **Restore example** asks before replacing the three project files; notes, bookmarks and reading progress remain. The HTML editor holds a content fragment: the preview supplies its document wrapper and connects CSS and JavaScript. Running a fresh preview restarts the counter’s in-memory value.

## Storage and delivery boundaries

The stable lesson IDs are `html-elements`, `css-spacing` and `js-events`. Their reading-part order, quiz choice order, answers and prediction choices remain unchanged so existing records keep their meaning. Existing code wins over starter defaults on load.

The three sample lessons are bundled with the app and included in its verified [offline study pack](OFFLINE_STUDY.md). Native learning records participate in [account sync](CLOUD_SYNC.md); shared highlights and downloaded packs remain local. Drive source links and external course resources require internet. The original course index is included offline, but its 453 entries are not 453 downloaded lessons. Physical-device acceptance remains in [Phase 7](PHASE7_VALIDATION.md).

## Later lessons

From 1.17.0 the book grows in batches. Each lesson is original text in `lessons/<id>.js`. This table records what was consulted.

| Lesson | Material consulted | Not covered |
| --- | --- | --- |
| Tables and forms (`html-intermediate`) | Section 3 study book, lessons 21–27; MDN on `table`, `th`, `label`, `form` and `input type="email"` | Publishing a site, emoji keyboards, sending mail with `mailto:` |
| Boxes and position (`css-intermediate`) | Section 5 study book: lesson 45 on display and parts of the box model, centring and font passages. The rest of that book was **not** read in full. MDN on `display`, `position`, `box-sizing`, `margin` and `float` | Favicons, fonts, the personal site project |
| Variables and functions (`js-basics`) | The Section 9 topic list in `data/course-index.js`; MDN on `let`, `const`, `return`, addition, remainder, `Number`, `slice` and functions. There is no Section 9 study book, and its transcript has **not** been reviewed | Alerts and prompts, `++`, the Karel exercises, the BMI and life-in-weeks challenges |
| Bootstrap grid (`bootstrap`) | The Section 6 topic list; Bootstrap 5.3 docs (introduction, containers, grid, migration) and 4.6 docs (grid, layout, buttons); the 5.3 stylesheet for sizes and colours. No Section 6 study book exists and its transcript has **not** been reviewed | Navigation bar, wireframing, Font Awesome, fonts, the TinDog project. The practice stylesheet is a hand-written stand-in, not Bootstrap |
| Cards and priority (`bootstrap-intermediate`) | The Section 7 topic list; Bootstrap 5.3 cards and 4.6 carousel docs; MDN on `z-index`, stacking, media queries and specificity. No study book; transcript **not** reviewed | A running carousel (it needs Bootstrap's JavaScript), pricing tables, the TinDog refactor |
| Decisions and loops (`js-intermediate`) | The Section 10 topic list; MDN on `if...else`, `===`, `&&`, `Array`, `push`, `for`, `while` and `Math.random`. No study book; transcript **not** reviewed | The course's own challenges (love calculator, BMI, leap year, lunch, 99 Bottles, Fibonacci) |
| Web design (`web-design`) | The Section 8 topic list; MDN on colour contrast (with the WCAG ratios), `line-height`, `max-width` and `font-family`. No study book; transcript **not** reviewed | Colour palettes and moods in depth, wireframing tools, the course's hotel project. Taste is not checked, only what can be measured |
| Keys and callbacks (`js-dom-advanced`) | The Section 13 topic list; MDN on `addEventListener`, `querySelectorAll`, `keydown`, `key`, objects, `switch`, `classList` and `setTimeout`. No study book; transcript **not** reviewed | Playing real sound (the preview cannot load files), constructor functions, the drum kit project |
| jQuery (`jquery`) | The Section 14 topic list; the jQuery API documentation for `on`, `text`, `css`, `addClass`, `toggleClass`, `attr`, `append`, `ready`, `fadeToggle` and `slideToggle`. No study book; transcript **not** reviewed | `animate()`, requests to a server, plugins, changes in jQuery 4 |
| Command line (`command-line`) | The Section 16 topic list; MDN's command line crash course. No study book; transcript **not** reviewed. Model answer also run in bash | A real terminal (the practice one is pretend), installing Hyper, pipes, permissions, `grep` |
| Git and GitHub (`git`) | The Section 21 topic list; Git's tutorial, `gitignore`, `switch`, `restore` and `init` pages; GitHub on Git, contributing and removing sensitive data. No study book; transcript **not** reviewed. Model answer also run in Git | Real GitHub use, solving a conflict by hand, rebase, undoing commits |
| Node.js (`node`) | The Section 18 topic list; Node's `fs`, CommonJS and ES module pages; npm's `package.json`, `install` and `init` pages. No study book; transcript **not** reviewed. Model answer also run in Node | Real packages, promises and `async`, the QR code project |
| Express (`express`) | The Section 19 topic list; MDN on request methods and status codes; behaviour checked by running Express 5.3.0. The Express guides are linked but could not be opened from here. No study book; transcript **not** reviewed | A real server (the practice one is a stand-in), sending HTML files, the calculator project |
| APIs (`apis`) | The Section 20 topic list; MDN on `fetch`, `Response.ok`, `await` and `encodeURIComponent`. No study book; transcript **not** reviewed. Model answer also run against a real local server | Real services and keys, Postman, Node's `https` module, the Mailchimp project |
| EJS templates (`ejs`) | The Section 22 topic list; EJS's own documentation. No study book; transcript **not** reviewed. Model answer also run with EJS 7.0.2, and nine templates compared with the stand-in | Layouts, your own Node modules, the to-do list project |
| SQL (`sql`) | The Section 25 topic list; SQLite's documentation is linked. Behaviour checked by running SQLite 3.53.1, about 25 cases. No study book; transcript **not** reviewed | Installing a server, other joins, grouping; the separate SQL shelf covers more |
| MongoDB (`mongodb`) | The Section 26 topic list; MongoDB's documentation is linked. Behaviour checked by running MongoDB 8.0.40 with its Node driver, 23 cases. No study book; transcript **not** reviewed | Installing MongoDB, most of the shell, indexes, aggregation |
| Mongoose (`mongoose`) | The Section 27 topic list; Mongoose's documentation is linked. Behaviour checked by running Mongoose 9.13.6, about 30 cases. No study book; transcript **not** reviewed | `populate` in practice, custom validators, the to-do list project |
| Putting it together (`full-stack`) | The Section 28 topic list; MDN on 302; behaviour checked by running Express 5.3.0, EJS 7.0.2 and Mongoose 9.13.7. No study book; transcript **not** reviewed | Lists that hold their items inside themselves, Lodash |
| Going online (`deploying`) | The Section 29 topic list; behaviour checked by running Node 22, npm, Express 5.3.0 and Mongoose 9.13.7. The Node, npm and Atlas pages are linked but could not be opened from here. No study book; transcript **not** reviewed | A real deployment, Atlas and Heroku step by step, your own domain name |
| Your own REST API (`rest-api`) | The Section 31 topic list; MDN on PUT, PATCH, DELETE, 201 and 204; behaviour checked by running Express 5.3.0. No study book; transcript **not** reviewed | The same API on MongoDB, Postman, paging and versions |
