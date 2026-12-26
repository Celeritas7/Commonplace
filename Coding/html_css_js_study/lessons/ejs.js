/* EJS templates: course section 22. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview forbids code made from text, which real EJS needs, so script.js holds a small stand-in for it.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = view => '<main class="views">\n  <h1>Practice templates</h1>\n  <button type="button" id="summer">Summer list</button>\n  <button type="button" id="winter">Winter list (empty)</button>\n\n  <!-- This is the file books.ejs. Change what is between the two textarea tags. -->\n  <textarea id="template" hidden>\n' + view + '</textarea>\n\n  <h2>The page the visitor gets</h2>\n  <div id="page"></div>\n</main>';
  const css = '.views button {\n  margin: 0 6px 8px 0;\n  padding: 8px 12px;\n  border: 1px solid #6a4c93;\n  border-radius: 6px;\n  background: #f5f0fb;\n  color: #3b2757;\n}\n\nh2 {\n  font-size: 18px;\n}\n\n#page {\n  padding: 16px;\n  border: 2px dashed #6a4c93;\n  border-radius: 8px;\n}';
  const js = String.raw`// ---- The data the server puts in. You do not need to change this file. ----
const lists = {
  summer: {
    title: "Summer reads",
    books: [
      { name: "The Owl", pages: 120 },
      { name: "Salt & Wind", pages: 300 },
      { name: "<b>Loud</b> Rain", pages: 90 }
    ]
  },
  winter: { title: "Winter reads", books: [] }
};
const partials = { footer: "<footer>Made at night</footer>" };

// In a real server: app.get("/summer", (req, res) => res.render("books.ejs", lists.summer));
function show(data) {
  const page = document.querySelector("#page");
  try { page.innerHTML = render(document.querySelector("#template").value, data); }
  catch (error) { page.textContent = "EJS stopped: " + error.message; }
}
document.querySelector("#summer").addEventListener("click", () => show(lists.summer));
document.querySelector("#winter").addEventListener("click", () => show(lists.winter));

// ---- A small stand-in for EJS. ----
// It knows <%= %>, <%- %>, <%# %>, if, else, forEach, for…of and include.
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

function render(text, data) {
  const root = { items: [] }, stack = [root];
  const top = () => stack[stack.length - 1];
  text.split(/(<%[\s\S]*?%>)/).forEach((piece) => {
    if (!piece.startsWith("<%")) { top().items.push({ text: piece }); return; }
    const code = piece.slice(2).replace(/-?%>$/, "").trim();
    if (code[0] === "#") { return; }
    if (code[0] === "=" || code[0] === "-") { top().items.push({ value: code.slice(1), raw: code[0] === "-" }); return; }
    let m;
    const close = (kind) => { if (top().kind !== kind) { throw new Error("a } or }) does not fit here: " + piece); } stack.pop(); };
    const open = (block) => { block.items = []; top().items.push(block); stack.push(block); };
    if ((m = /^\}\s*else(?:\s+if\s*\(([\s\S]+)\))?\s*\{$/.exec(code))) {
      const before = top(); close("if");
      const block = { kind: "if", test: m[1] || "true", items: [] };
      before.other = block; stack.push(block);
    }
    else if ((m = /^if\s*\(([\s\S]+)\)\s*\{$/.exec(code))) { open({ kind: "if", test: m[1] }); }
    else if ((m = /^([\w.]+)\.forEach\(\s*(?:function\s*)?\(?\s*(\w+)\s*(?:,\s*(\w+)\s*)?\)?\s*(?:=>)?\s*\{$/.exec(code))) { open({ kind: "each", list: m[1], name: m[2], index: m[3] }); }
    else if ((m = /^for\s*\(\s*(?:const|let|var)\s+(\w+)\s+of\s+([\w.]+)\s*\)\s*\{$/.exec(code))) { open({ kind: "for", list: m[2], name: m[1] }); }
    else if (/^\}\s*\)\s*;?$/.test(code)) { close("each"); }
    else if (/^\}$/.test(code)) { close(top().kind === "for" ? "for" : "if"); }
    else { throw new Error("this practice EJS does not understand " + piece); }
  });
  if (stack.length > 1) { throw new Error("a { was opened but never closed"); }
  return write(root.items, data);
}
function write(items, scope) {
  return items.map((item) => {
    if ("text" in item) { return item.text; }
    if ("value" in item) {
      const value = work(item.value, scope), shown = value === undefined || value === null ? "" : value;
      return item.raw ? String(shown) : escape(shown);
    }
    if (item.kind === "if") {
      if (work(item.test, scope)) { return write(item.items, scope); }
      return item.other ? write([item.other], scope) : "";
    }
    return work(item.list, scope).map((one, i) => {
      const inner = Object.assign({}, scope, { [item.name]: one });
      if (item.index) { inner[item.index] = i; }
      return write(item.items, inner);
    }).join("");
  }).join("");
}
function work(code, scope) {                  // the value of a short expression, such as book.pages > 100
  const parts = code.match(/"[^"]*"|'[^']*'|[A-Za-z_]\w*|\d+(?:\.\d+)?|[=!]==?|[<>]=?|&&|\|\||\S/g) || [];
  let at = 0;
  const take = (...signs) => signs.includes(parts[at]) ? parts[at++] : "";
  const need = (sign) => { if (!take(sign)) { throw new Error("expected " + sign + " in " + code.trim()); } };
  function single() {
    const part = parts[at++];
    if (part === undefined) { throw new Error("something is missing in <%=" + code + "%>"); }
    if (part === "!") { return !single(); }
    let value;
    if (part === "(") { value = choice(); need(")"); }
    else if (/^["']/.test(part)) { value = part.slice(1, -1); }
    else if (/^\d/.test(part)) { value = Number(part); }
    else if (part === "true" || part === "false") { value = part === "true"; }
    else if (part === "include") {
      need("("); const name = String(choice()).replace(/\.ejs$/, ""); if (take(",")) { choice(); } need(")");
      if (!Object.hasOwn(partials, name)) { throw new Error("there is no file " + name + ".ejs"); }
      value = render(partials[name], scope);
    }
    else if (/^[A-Za-z_]/.test(part)) { if (!Object.hasOwn(scope, part)) { throw new Error(part + " is not defined"); } value = scope[part]; }
    else { throw new Error("this practice EJS does not understand " + code.trim()); }
    while (take(".")) {
      const name = parts[at++];
      if (value === undefined || value === null) { throw new Error("cannot read " + name + " of " + value); }
      if (take("(")) { need(")"); if (!["toUpperCase", "toLowerCase", "trim"].includes(name)) { throw new Error("this practice EJS does not know " + name + "()"); } value = value[name](); }
      else { value = Object.hasOwn(Object(value), name) ? value[name] : undefined; }
    }
    return value;
  }
  const level = (below, table) => () => {
    let left = below(), sign;
    while ((sign = take(...Object.keys(table)))) { const right = below(); left = table[sign](left, right); }
    return left;
  };
  const times = level(single, { "*": (a, b) => a * b, "/": (a, b) => a / b });
  const plus = level(times, { "+": (a, b) => a + b, "-": (a, b) => a - b });
  const compare = level(plus, { "<": (a, b) => a < b, ">": (a, b) => a > b, "<=": (a, b) => a <= b, ">=": (a, b) => a >= b });
  const equal = level(compare, { "===": (a, b) => a === b, "!==": (a, b) => a !== b, "==": (a, b) => a == b, "!=": (a, b) => a != b });
  const both = level(equal, { "&&": (a, b) => a && b });
  const either = level(both, { "||": (a, b) => a || b });
  function choice() { const test = either(); if (!take("?")) { return test; } const yes = choice(); need(":"); const no = choice(); return test ? yes : no; }
  const result = choice();
  take(";");
  if (at < parts.length) { throw new Error("this practice EJS does not understand " + code.trim()); }
  return result;
}
show(lists.summer);`;
  const answer = '<h1><%= title %></h1>\n<% if (books.length === 0) { %>\n  <p>No books yet.</p>\n<% } else { %>\n  <ul>\n    <% books.forEach((book) => { %>\n      <li><%= book.name %> (<%= book.pages %> pages)</li>\n    <% }) %>\n  </ul>\n<% } %>\n<%- include("footer") %>\n';

  window.WebStudioLessons.add('ejs', {
    chapter: {
      file: 'html', track: 'server', name: 'EJS', short: 'EJS templates', marker: 'class="views"', focus: 'My books',
      label: '18 / EJS', title: 'One page, filled in many ways.',
      sampleTitle: 'EJS: a reading list',
      objective: 'Write one template that the server fills with data, with lists, choices and shared pieces.',
      sourceNote: 'Follows the topic list of course Section 22 and was checked against EJS’s own documentation. The model answer was also run with the real EJS 7.0. There is no separate study book for this section, so its transcript has not been reviewed. In the practice, a small stand-in plays the part of EJS. It knows the tags in this lesson and only short expressions; the real one runs any JavaScript.',
      sources: [
        { label: 'EJS · Documentation (GitHub)', url: 'https://github.com/mde/ejs#readme' },
        { label: 'Express · Using template engines', url: 'https://expressjs.com/en/guide/using-template-engines.html' }
      ],
      taskTitle: 'Put in the real title.', taskText: 'In index.html, change My books to <%= title %> inside the template. Run the preview and press both buttons.',
      challengeTitle: 'A list for every season.', challengeText: 'Show every book from the data, and a friendly line when there are none.',
      parts: [
        '<p>A shop has 500 teas. Will you write 500 HTML files? No. They all look alike. Only the words change.</p>' +
        '<p>Write the page once, with gaps. The server fills the gaps for each visit.</p>' +
        codeBlock('<h1><%= tea.name %></h1>\n<p><%= tea.price %> euros</p>', 'tea.ejs') +
        '<p>A page with gaps is a <strong>template</strong>. <strong>EJS</strong> is a package that fills them. The letters stand for Embedded JavaScript: JavaScript inside HTML.</p>' +
        principle('Keep the shape in the template and the facts in the data.') +
        '<p>Here a small stand-in plays EJS, so you can practise in the page.</p>',

        '<p>The server does three things for each visit.</p>' +
        model([['data', 'Facts, such as<br>a list of books'], ['template', 'HTML<br>with gaps'], ['page', 'Plain HTML<br>for the browser']]) +
        codeBlock('app.get("/books", (req, res) => {\n  res.render("books.ejs", { title: "Summer reads", books: books });\n});', 'index.js', false) +
        '<p><code>res.render</code> looks for the file in a folder called <code>views</code>. The names in the object become variables in the template.</p>' +
        '<p>The browser never sees the EJS tags. It gets finished HTML.</p>' +
        '<p>There are three tags to learn.</p>' +
        '<ul><li><code>&lt;%= … %&gt;</code> writes a value.</li><li><code>&lt;% … %&gt;</code> runs JavaScript and writes nothing.</li><li><code>&lt;%- … %&gt;</code> writes a value as real HTML. Use it only for your own HTML.</li></ul>',

        '<p>To show something only sometimes, wrap it in an <code>if</code>.</p>' +
        codeBlock('<% if (member) { %>\n  <p>Welcome back!</p>\n<% } else { %>\n  <a href="/join">Join us</a>\n<% } %>', 'home.ejs') +
        '<p>Each line of JavaScript has its own pair of tags. The HTML in between stays ordinary HTML.</p>' +
        '<p>To repeat something, use a loop.</p>' +
        codeBlock('<ul>\n  <% teas.forEach((tea) => { %>\n    <li><%= tea.name %></li>\n  <% }) %>\n</ul>', 'teas.ejs', false) +
        '<p>Three teas give three <code>li</code> elements. Mind the end: <code>})</code> closes both the function and the brackets of <code>forEach</code>.</p>' +
        '<p>Pages share pieces, such as a menu. Put the piece in its own file and include it.</p>' +
        codeBlock('<%- include("header") %>\n<h1>Our teas</h1>\n<%- include("footer") %>', 'teas.ejs', false) +
        '<p>Such a piece is called a <strong>partial</strong>. Change it once, and every page has the new one.</p>',

        '<p>This lesson has its own page. The template <code>books.ejs</code> stands in <code>index.html</code>, between the two <code>textarea</code> tags. The buttons fill it with two different lists.</p>' +
        task('Put in the real title.', 'In the template, change <code>My books</code> to <code>&lt;%= title %&gt;</code>. Run the preview and press <strong>Summer list</strong>, then <strong>Winter list</strong>.') +
        '<p>One template, two pages. Now misspell the name: <code>&lt;%= titel %&gt;</code>. Read the message, and put it right again.</p>' +
        '<p>In a real project:</p>' +
        codeBlock('npm install ejs\n\nmy-shop/\n  index.js\n  public/        style.css, pictures\n  views/         books.ejs, footer.ejs', 'terminal', false) +
        '<p>The line <code>app.use(express.static("public"));</code> lets visitors load your CSS and pictures from the folder public.</p>',

        '<p>The data has <code>name: "&lt;b&gt;Mina&lt;/b&gt;"</code>, typed by a visitor.</p>' +
        codeBlock('<p>Hello <%= name %></p>', 'hello.ejs', false) + '<p><strong>What does the page show?</strong></p>',

        '<h3>Using &lt;%- for a visitor’s words</h3>' + codeBlock('<p><%- comment %></p>    <!-- dangerous -->\n<p><%= comment %></p>    <!-- safe -->', 'post.ejs', false) +
        '<p>With the minus sign, a visitor could put a script into your page, and it would run for everyone. With the equals sign, it is only text.</p>' +
        '<h3>Forgetting to close</h3><p>Every <code>{</code> needs a <code>}</code> in its own tag. Write both first, then fill in the middle.</p>' +
        '<h3>Leaving out the equals sign</h3><p><code>&lt;% title %&gt;</code> runs, but writes nothing. There is no error, only a gap. Write <code>&lt;%= title %&gt;</code>.</p>' +
        '<h3>“is not defined”</h3><p>The template uses a name that <code>res.render</code> did not send. Check the spelling in both places.</p>' +
        '<h3>Losing the list at each visit</h3>' + codeBlock('app.post("/add", (req, res) => {\n  const items = [];          // a new, empty list every time\n  items.push(req.body.item);\n  res.redirect("/");\n});', 'index.js', false) +
        '<p>A variable made inside a function lives only there. This is its <strong>scope</strong>. Make <code>items</code> outside, at the top of the file. Even then, the list is empty again after a restart. The chapters on databases solve that.</p>',

        '<p>Make the template work for any list.</p>' +
        task('A list for every season', 'Use <code>title</code> for the heading. Show each book as such: <code>The Owl (120 pages)</code>, one <code>li</code> for each. When there are no books, show <code>&lt;p&gt;No books yet.&lt;/p&gt;</code> and no list. Keep the footer.', 'challenge') +
        hint('Give me a hint', '<p>Begin with the choice: <code>&lt;% if (books.length === 0) { %&gt;</code>, then the paragraph, then <code>&lt;% } else { %&gt;</code>. The whole <code>ul</code> goes in the second half.</p>') +
        hint('Show one possible answer', codeBlock(answer, 'index.html', false)) +
        '<p>Look at the third book in the summer list. Its name has HTML signs in it, and they show as text. That is what <code>&lt;%=</code> does for you.</p>',

        '<ul><li>A template is HTML with gaps. The server fills it and sends plain HTML.</li><li><code>&lt;%= %&gt;</code> writes a value safely. <code>&lt;% %&gt;</code> is for <code>if</code> and loops.</li><li><code>&lt;%- %&gt;</code> writes real HTML. Use it for <code>include</code>, never for a visitor’s words.</li><li><code>res.render("page.ejs", { … })</code> sends the data in.</li></ul>' +
        principle('Equals for values, nothing for logic, minus only for your own HTML.') +
        '<p>You can now build a site with a server, data from elsewhere, and pages made to order. What is missing is a place to keep things: a database.</p>'
      ],
      prediction: { options: ['Hello Mina, in bold', 'Hello <b>Mina</b>, with the signs', 'Only Hello'], answer: 1, correct: 'Yes. <%= turns the signs into text, so nobody can put HTML into your page.', wrong: 'Is the equals sign for text, or for real HTML?' },
      quiz: [
        { q: 'Which tag writes a value safely?', a: ['<% name %>', '<%= name %>', '<%- name %>'], correct: 1, why: 'The equals sign writes, and it turns HTML signs into text.' },
        { q: 'What does the browser get?', a: ['The .ejs file', 'The data and the template', 'Finished HTML'], correct: 2, why: 'The server fills the template first. The tags are gone by then.' },
        { q: 'Which ending closes <% teas.forEach((tea) => { %>?', a: ['<% }) %>', '<% } %>', '<%= } %>'], correct: 0, why: 'The curly bracket closes the function, and the round one closes forEach.' },
        { q: 'Why put the footer in its own file?', a: ['It loads faster', 'You change it once for all pages', 'EJS needs one'], correct: 1, why: 'Every page that includes it gets the new version.' },
        { q: 'The error says “price is not defined”. Where do you look?', a: ['In the CSS', 'In the browser’s settings', 'In the object given to res.render'], correct: 2, why: 'The template can only use names that were sent in.' }
      ]
    },

    drills: {
      match: { ask: 'Which tag do you need?', choices: ['<%= %>', '<% %>', '<%- %>'],
        rows: [{ term: 'show a price', answer: 0 }, { term: 'start an if', answer: 1 }, { term: 'include a footer', answer: 2 }],
        why: 'Equals writes text, the plain tag runs code, and the minus sign writes real HTML.' },
      drills: [
        { name: 'fill-the-gap', title: 'Fill the gap',
          concept: 'Names in <code>res.render</code> become <b>variables</b> in the template.',
          d1: { kind: 'Fill the blank', ask: 'The template hello.ejs shows <%= guest %>. Send the name in.', code: 'app.get("/hello", (req, res) => {\n  res.{{1}}("hello.ejs", { {{2}}: "Mina" });\n});',
            blanks: [{ a: 'render', lures: ['send'] }, { a: 'guest', lures: ['name'] }],
            why: 'The name must be the same in both places. <code>res.send</code> would not fill anything in.' },
          d2: { kind: 'Spot the bug', ask: 'The heading is empty, and there is no error. Why?', code: '<h1><% title %></h1>',
            options: ['title is a forbidden word.', 'The equals sign is missing.', 'h1 cannot hold EJS.'], answer: 1,
            why: 'Without it, the code runs but nothing is written. Use <code>&lt;%= title %&gt;</code>.' } },
        { name: 'repeat-and-choose', title: 'Repeat and choose',
          concept: 'Each line of code gets its <b>own tags</b>, and every <code>{</code> is <b>closed</b>.',
          d1: { kind: 'Fill the blank', ask: 'Show one list item for each song.', code: '<% songs.{{1}}((song) => { %>\n  <li><%= {{2}} %></li>\n<% {{3}} %>',
            blanks: [{ a: 'forEach', lures: ['include'] }, { a: 'song.name', lures: ['songs'] }, { a: '})', lures: ['}}'] }],
            why: 'Inside the loop, <code>song</code> is one song. <code>songs</code> is the whole list.' },
          d2: { kind: 'Spot the bug', ask: 'This template stops with an error. Why?', code: '<% if (songs.length > 0) { %>\n  <p>Listen!</p>',
            options: ['length needs brackets.', 'p is not allowed in an if.', 'The if is never closed.'], answer: 2,
            why: 'Add <code>&lt;% } %&gt;</code> after the paragraph.' } },
        { name: 'safe-words', title: 'Safe words',
          concept: 'A visitor’s words always go in <code>&lt;%= %&gt;</code>.',
          d1: { kind: 'Fill the blank', ask: 'Include your own menu, and show a visitor’s comment.', code: '{{1}} include("menu") %>\n<p>{{2}} comment %></p>',
            blanks: [{ a: '<%-', lures: ['<%#'] }, { a: '<%=', lures: ['<%'] }],
            why: 'The menu is your HTML. The comment could hold anything, so it is written as text.' },
          d2: { kind: 'Spot the bug', ask: 'A visitor wrote a script in a comment, and it ran for everyone. Which line let it in?', code: '1  <h2><%= post.title %></h2>\n2  <p><%- post.comment %></p>\n3  <p><%= post.date %></p>',
            options: ['Line 2', 'Line 1', 'Line 3'], answer: 0,
            why: 'The minus sign writes real HTML. Use the equals sign there.' } }
      ]
    },

    exercise: {
      id: 'ejs-reading-list', title: 'A list for every season',
      goal: 'In index.html, change the template between the textarea tags. Use title for the heading, and one li for each book, such as The Owl (120 pages). When there are no books, show <p>No books yet.</p> and no list. Keep the footer.',
      hints: [
        'The heading is <h1><%= title %></h1>.',
        'For the list: <% books.forEach((book) => { %>, then <li><%= book.name %> (<%= book.pages %> pages)</li>, then <% }) %>.',
        'Around the ul, write <% if (books.length === 0) { %> with the paragraph, then <% } else { %> with the ul, then <% } %>.'
      ],
      starter: { html: html('<h1>My books</h1>\n<ul>\n  <li>The Owl (120 pages)</li>\n</ul>\n<%- include("footer") %>\n'), css: css, js: js },
      solution: { html: html(answer), css: css, js: js },
      checks: [
        { id: 'title', sel: '.views #page h1', op: 'text', run: [['click', '#summer']], eq: 'Summer reads', expect: 'Summer reads', label: 'The heading comes from the data', why: 'Write <%= title %> with the equals sign. Without it, nothing is written.' },
        { id: 'books', sel: '.views #page li', op: 'count', n: 3, expect: '3 found', label: 'One item for each book', why: 'Use books.forEach around the li, and close it with <% }) %>.' },
        { id: 'safe', sel: '.views #page li:nth-child(3)', op: 'text', eq: '<b>Loud</b> Rain (90 pages)', expect: '<b>Loud</b> Rain (90 pages)', label: 'HTML signs in a name show as text', why: 'Use <%= book.name %>, not <%-. Check the brackets and the word pages too.' },
        { id: 'footer', sel: '.views #page footer', op: 'text', eq: 'Made at night', expect: 'Made at night', label: 'The footer is included', why: 'Keep <%- include("footer") %> at the end. It needs the minus sign, because the footer is your own HTML.' },
        { id: 'empty', sel: '.views #page p', op: 'text', run: [['click', '#winter']], eq: 'No books yet.', expect: 'No books yet.', label: 'An empty list gets a friendly line', why: 'Test books.length === 0 and put the paragraph in that half.' },
        { id: 'nolist', sel: '.views #page ul', op: 'count', n: 0, expect: '0 found', label: 'No empty list on the page', why: 'Put the whole ul, not only the li, in the else half.' }
      ],
      visualReview: 'Run the preview and press both buttons. Both pages should look finished, with nothing left over from the other one.'
    }
  });
})();
