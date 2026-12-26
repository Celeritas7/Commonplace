/* Node.js, modules and npm: course section 18. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * A browser page cannot run Node, so script.js starts with small stand-ins for require, fs and console.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="node-app">\n  <h1>Practice Node</h1>\n  <button type="button" id="run">node index.js seeds.txt</button>\n  <button type="button" id="missing">node index.js missing.txt</button>\n\n  <h2>What the terminal says</h2>\n  <pre id="terminal"></pre>\n\n  <h2>Files on the disk</h2>\n  <dl id="disk"></dl>\n</main>';
  const css = '.node-app button {\n  margin: 0 6px 8px 0;\n  padding: 8px 12px;\n  border: 1px solid #3d6b46;\n  border-radius: 6px;\n  background: #edf6ee;\n  color: #1e3d25;\n  font-family: monospace;\n}\n\nh2 {\n  font-size: 18px;\n}\n\n#terminal {\n  min-height: 24px;\n  padding: 12px;\n  border-radius: 8px;\n  background: #17202b;\n  color: #e6edf3;\n  white-space: pre-wrap;\n}\n\ndd {\n  margin: 0 0 12px;\n  white-space: pre-wrap;\n}';
  const js = body => String.raw`// ---- Your program: index.js ----
const fs = require("fs");

function makeReport(file) {
` + body + String.raw`}

// ---- Stand-ins for Node, so this runs in a page. Leave them as they are. ----
const disk = { "seeds.txt": "Beans\nPeas\nSunflowers" };

function require(name) {
  if (name !== "fs" && name !== "node:fs") { throw new Error("Cannot find module '" + name + "'"); }
  return {
    readFile(file, encoding, callback) {
      const found = file in disk;
      const error = found ? null : new Error("ENOENT: no such file or directory, open '" + file + "'");
      Promise.resolve().then(() => callback(error, found ? disk[file] : undefined));
    },
    writeFile(file, text, callback) {
      disk[file] = String(text);
      showDisk();
      Promise.resolve().then(() => callback(null));
    }
  };
}
function showDisk() {
  const list = document.querySelector("#disk");
  list.replaceChildren();
  Object.keys(disk).forEach((file) => {
    const name = document.createElement("dt"), text = document.createElement("dd");
    name.textContent = file;
    text.textContent = disk[file];
    text.dataset.file = file;
    list.append(name, text);
  });
}
// console.log writes in the page as well as in the Console below it.
const say = console.log;
console.log = (...words) => {
  say(...words);
  const line = document.createElement("div");
  line.textContent = words.join(" ");
  document.querySelector("#terminal").append(line);
};
showDisk();
document.querySelector("#run").addEventListener("click", () => makeReport("seeds.txt"));
document.querySelector("#missing").addEventListener("click", () => makeReport("missing.txt"));`;

  window.WebStudioLessons.add('node', {
    chapter: {
      file: 'js', track: 'server', name: 'Node.js', short: 'Node.js', marker: 'class="node-app"', focus: 'console.log(text);',
      label: '15 / NODE.JS', title: 'Run JavaScript without a page.',
      sampleTitle: 'Practice Node: a seed report',
      objective: 'Know what Node adds to JavaScript, read and write files, and use packages from npm.',
      sourceNote: 'Follows the topic list of course Section 18 and was checked against the Node.js and npm documentation. There is no separate study book for this section, so its transcript has not been reviewed. A web page cannot run Node. In the practice, small stand-ins play the parts of require and fs, with invented files, so your own files are never touched. The function you write there would also work in real Node.',
      sources: [
        { label: 'Node.js · File system', url: 'https://nodejs.org/api/fs.html' },
        { label: 'Node.js · CommonJS modules', url: 'https://nodejs.org/api/modules.html' },
        { label: 'Node.js · ECMAScript modules', url: 'https://nodejs.org/api/esm.html' },
        { label: 'npm · package.json', url: 'https://docs.npmjs.com/cli/configuring-npm/package-json' },
        { label: 'npm · npm install', url: 'https://docs.npmjs.com/cli/commands/npm-install' }
      ],
      taskTitle: 'Count the seeds.', taskText: 'In script.js, change console.log(text); to console.log(text.split("\\n").length); then run the preview and press the first button.',
      challengeTitle: 'Read, count and write.', challengeText: 'Read a file, write a one-line report about it, and answer calmly when the file is missing.',
      parts: [
        '<p>So far, your JavaScript has lived inside a web page. The browser ran it.</p>' +
        '<p><strong>Node.js</strong> is a program that runs JavaScript on its own, from the terminal.</p>' +
        codeBlock('// index.js\nconsole.log("Hello from the terminal");', 'index.js', false) +
        codeBlock('% node index.js\nHello from the terminal', 'terminal') +
        '<p>Without a page, it can do other work: read files, talk to a database, and answer when someone visits a website. That last job makes it a <strong>server</strong>, and it is what the next chapters are about.</p>' +
        principle('The language is the same. Only the things around it are different.') +
        '<p>A web page cannot run Node. Here you practise with stand-ins that behave the same way for one small program.</p>',

        '<p>The browser and Node both know variables, functions, loops and objects. Each also has its own extras.</p>' +
        model([['browser', 'document, buttons,<br>clicks, pages'], ['both', 'let, if, functions,<br>console.log'], ['Node', 'files, servers,<br>packages']]) +
        '<p>So <code>document.querySelector</code> fails in Node. There is no document.</p>' +
        '<p>Node’s extras come in <strong>modules</strong>. A module is a file of code that you ask for by name. There are two ways to ask.</p>' +
        codeBlock('const fs = require("fs");      // CommonJS, the older way\nimport fs from "fs";           // ES modules, the newer way', 'index.js', false) +
        '<p>You will see both. For <code>import</code>, add <code>"type": "module"</code> to the file package.json, which you will meet in a moment. Do not mix the two in one file.</p>' +
        '<p><strong>fs</strong> means file system. It comes with Node, so there is nothing to install.</p>',

        '<p>Reading a file takes time. So you hand over a callback, and Node calls it when the text is ready.</p>' +
        codeBlock('const fs = require("fs");\n\nfs.readFile("notes.txt", "utf8", (err, text) => {\n  if (err) {\n    console.log("Could not read notes.txt");\n    return;\n  }\n  console.log(text);\n});', 'index.js') +
        '<ol><li><code>"utf8"</code> asks for text. Without it, you get raw bytes.</li><li>The callback gets two values: first an error, then the text. If all went well, <code>err</code> is <code>null</code>.</li><li>Look at <code>err</code> first. The <code>return</code> stops there.</li></ol>' +
        '<p>Writing looks much the same. It replaces the file if there is one.</p>' +
        codeBlock('fs.writeFile("copy.txt", text, (err) => {\n  if (err) { console.log("Could not save"); return; }\n  console.log("Saved");\n});', 'index.js', false) +
        '<p>Other people’s modules are called <strong>packages</strong>. <strong>npm</strong> comes with Node and fetches them.</p>' +
        codeBlock('# Make package.json, a list about your project\nnpm init -y\n\n# Fetch a package and add it to the list\nnpm install some-package', 'terminal', false) +
        '<p>The packages land in a folder called <code>node_modules</code>. It is large, and anyone can make it again from the list with <code>npm install</code>. So put it in <code>.gitignore</code>.</p>',

        '<p>This lesson has its own page. Your program is at the top of <code>script.js</code>. The two buttons run it, once with a real file and once with a missing one.</p>' +
        task('Count the seeds.', 'Change <code>console.log(text);</code> to <code>console.log(text.split("\\n").length);</code>. Run the preview and press the first button.') +
        '<p><code>"\\n"</code> is the end of a line. <code>split</code> cuts the text there and gives an array, and <code>length</code> counts the pieces.</p>' +
        '<p>Then press the second button. The program stops with an error, because there is no text. You will repair that soon.</p>' +
        '<p>On your own computer, download Node from nodejs.org. Choose the version marked <strong>LTS</strong>, which gets repairs for longest. Type <code>node</code> alone to try single lines, and <code>.exit</code> to leave.</p>',

        '<p>Look at the order of the lines.</p>' +
        codeBlock('console.log("A");\nfs.readFile("notes.txt", "utf8", (err, text) => {\n  console.log("B");\n});\nconsole.log("C");', 'index.js', false) + '<p><strong>In which order do the letters appear?</strong></p>',

        '<h3>Using the text too early</h3>' + codeBlock('let saved;\nfs.readFile("notes.txt", "utf8", (err, text) => { saved = text; });\nconsole.log(saved);   // undefined: the file is not ready yet', 'index.js', false) +
        '<p>Do the work inside the callback.</p>' +
        '<h3>Not looking at err</h3><p>If the file is missing, <code>text</code> is <code>undefined</code>. Then <code>text.split</code> stops the whole program.</p>' +
        '<h3>Cannot find module</h3><p>You asked for a package that is not installed here. Check the spelling, and run <code>npm install</code> in the project’s own folder.</p>' +
        '<h3>Installing anything you see</h3><p>A package runs with the same power as your own program. Check the exact name, who makes it, and when it was last updated. A name with one wrong letter can be a trap.</p>' +
        '<h3>Putting node_modules in Git</h3><p>Commit <code>package.json</code> and <code>package-lock.json</code>. Leave the folder out.</p>',

        '<p>Turn the program into a small report writer.</p>' +
        task('Read, count and write', 'Count the lines in the file and write <code>3 packets to plant</code> into <code>report.txt</code>, with the real number. When it is saved, log <code>Report saved</code>. If the file cannot be read, log <code>Could not read missing.txt</code>, with the real file name, and write nothing.', 'challenge') +
        hint('Give me a hint', '<p>Deal with <code>err</code> first, and use <code>return</code>. The call to <code>fs.writeFile</code> goes inside the callback of <code>readFile</code>, after the count.</p>') +
        hint('Show one possible answer', codeBlock('fs.readFile(file, "utf8", (err, text) => {\n  if (err) {\n    console.log("Could not read " + file);\n    return;\n  }\n  const count = text.split("\\n").length;\n  fs.writeFile("report.txt", count + " packets to plant", (err) => {\n    if (err) { console.log("Could not save the report"); return; }\n    console.log("Report saved");\n  });\n});', 'script.js', false)) +
        '<p>With Node installed, you can put this in a real <code>index.js</code>, add a line <code>makeReport("seeds.txt");</code> at the end, and run it.</p>',

        '<ul><li>Node runs JavaScript outside the browser. It has files and servers, but no <code>document</code>.</li><li><code>require</code> or <code>import</code> brings in a module. <code>fs</code> works with files.</li><li>A callback gets the error first. Look at it before you use the result.</li><li>npm fetches packages. <code>package.json</code> lists them, and <code>node_modules</code> stays out of Git.</li></ul>' +
        principle('Ask for the file, then wait. Everything that needs the text goes inside the callback.') +
        '<p>Next, a few more lines turn Node into a web server, with a package called Express.</p>'
      ],
      prediction: { options: ['A, B, C', 'A, C, B', 'B, A, C'], answer: 1, correct: 'Yes. Node starts reading and carries on at once. B comes when the file is ready.', wrong: 'Does the program stand still while the file is being read?' },
      quiz: [
        { q: 'Which of these works in the browser but not in Node?', a: ['console.log("Hi")', 'document.querySelector("h1")', 'const x = 5'], correct: 1, why: 'Node has no page, so there is no document.' },
        { q: 'In a callback (err, text), what is err when all went well?', a: ['"ok"', 'The text', 'null'], correct: 2, why: 'null means there is no error, so if (err) is skipped.' },
        { q: 'What does npm install do with no name after it?', a: ['Fetches everything listed in package.json', 'Removes all packages', 'Installs Node'], correct: 0, why: 'That is how someone else gets the same packages from your list.' },
        { q: 'Which should stay out of Git?', a: ['package.json', 'node_modules', 'index.js'], correct: 1, why: 'It is large and can be made again from package.json.' },
        { q: 'Why does readFile take a callback?', a: ['To make the file smaller', 'To choose the folder', 'The text arrives later'], correct: 2, why: 'Node carries on with other work and calls your function when the text is ready.' }
      ]
    },

    drills: {
      match: { ask: 'Where does it work?', choices: ['Browser only', 'Node only', 'Both'],
        rows: [{ term: 'document', answer: 0 }, { term: 'fs.readFile', answer: 1 }, { term: 'array.length', answer: 2 }, { term: 'console.log', answer: 2 }],
        why: 'The language is shared. Pages belong to the browser, and files belong to Node.' },
      drills: [
        { name: 'ask-for-a-module', title: 'Ask for a module',
          concept: 'Bring in a module <b>by name</b> before you use it.',
          d1: { kind: 'Fill the blank', ask: 'Bring in the file system module and read a file as text.', code: 'const fs = {{1}}("fs");\nfs.{{2}}("song.txt", {{3}}, showSong);',
            blanks: [{ a: 'require', lures: ['document'] }, { a: 'readFile', lures: ['openPage'] }, { a: '"utf8"', lures: ['"song"'] }],
            why: '<code>"utf8"</code> makes the result text, not raw bytes.' },
          d2: { kind: 'Spot the bug', ask: 'Node says: document is not defined. Why?', code: '// index.js, run with: node index.js\nconst title = document.querySelector("h1");',
            options: ['There is no page in Node.', 'h1 needs a dot.', 'document must be installed with npm.'], answer: 0,
            why: 'Code that works with the page belongs in a browser script.' } },
        { name: 'error-first', title: 'The error comes first',
          concept: 'Check <code>err</code> <b>before</b> you use the result.',
          d1: { kind: 'Fill the blank', ask: 'Stop when the file cannot be read.', code: 'fs.readFile("list.txt", "utf8", ({{1}}, text) => {\n  if (err) { console.log("No list"); {{2}}; }\n  console.log({{3}});\n});',
            blanks: [{ a: 'err', lures: ['ok'] }, { a: 'return', lures: ['repeat'] }, { a: 'text', lures: ['file'] }],
            why: 'The error is always the first value. <code>return</code> keeps the last line from running without a text.' },
          d2: { kind: 'Spot the bug', ask: 'This prints null and never the text. Why?', code: 'fs.readFile("list.txt", "utf8", (text) => {\n  console.log(text);\n});',
            options: ['The file is empty.', 'The first value is the error, not the text.', 'utf8 should be utf9.'], answer: 1,
            why: 'Write <code>(err, text)</code>. The names are yours, but the order is fixed.' } },
        { name: 'packages-and-git', title: 'The list, not the folder',
          concept: 'Share <code>package.json</code>. Anyone can <b>install</b> the rest.',
          d1: { kind: 'Fill the blank', ask: 'You copied a project from GitHub. Fetch its packages and run it.', code: 'npm {{1}}\n{{2}} index.js',
            blanks: [{ a: 'install', lures: ['init'] }, { a: 'node', lures: ['git'] }],
            why: '<code>npm init</code> would start a new list. <code>npm install</code> reads the one that is there.' },
          d2: { kind: 'Spot the bug', ask: 'A friend gets “Cannot find module” when they run your project. What did they forget?', code: 'git clone (your project)\ncd your-project\nnode index.js',
            options: ['To rename index.js.', 'To delete package.json.', 'To run npm install first.'], answer: 2,
            why: 'The packages are not in Git, so each person installs them once.' } }
      ]
    },

    exercise: {
      id: 'node-seed-report', title: 'Read, count and write',
      goal: 'In script.js, finish makeReport. Read the file, count its lines and write a report such as 3 packets to plant into report.txt, then log Report saved. If the file cannot be read, log Could not read and the file name, and write nothing.',
      hints: [
        'First deal with the error: if (err) { console.log("Could not read " + file); return; }',
        'Count the lines with text.split("\\n").length and keep the number in a variable.',
        'Inside the same callback, call fs.writeFile("report.txt", count + " packets to plant", (err) => { … }); and log "Report saved" in there.'
      ],
      starter: { html: html, css: css, js: js('  fs.readFile(file, "utf8", (err, text) => {\n    // 1. If there is an error, say so and stop.\n    // 2. Count the lines.\n    // 3. Write report.txt, then log "Report saved".\n    console.log(text);\n  });\n') },
      solution: { html: html, css: css, js: js('  fs.readFile(file, "utf8", (err, text) => {\n    if (err) {\n      console.log("Could not read " + file);\n      return;\n    }\n    const count = text.split("\\n").length;\n    fs.writeFile("report.txt", count + " packets to plant", (err) => {\n      if (err) { console.log("Could not save the report"); return; }\n      console.log("Report saved");\n    });\n  });\n') },
      checks: [
        { id: 'missing', sel: '.node-app #terminal div:last-child', op: 'text', run: [['click', '#missing']], eq: 'Could not read missing.txt', expect: 'Could not read missing.txt', label: 'A missing file gets a clear message', why: 'Test err first. Join the words and the file name: "Could not read " + file.' },
        { id: 'nothing', sel: '.node-app [data-file="report.txt"]', op: 'count', n: 0, expect: '0 found', label: 'No report is written for a missing file', why: 'Use return after the message, so the rest of the callback does not run.' },
        { id: 'report', sel: '.node-app [data-file="report.txt"]', op: 'text', run: [['click', '#run']], eq: '3 packets to plant', expect: '3 packets to plant', label: 'report.txt after a real file', why: 'Count with text.split("\\n").length, then write the number and the words " packets to plant" with a space between them.' },
        { id: 'saved', sel: '.node-app #terminal div:last-child', op: 'text', eq: 'Report saved', expect: 'Report saved', label: 'The program says when it is done', why: 'Log Report saved inside the callback of writeFile, after the report is written.' }
      ],
      visualReview: 'Run the preview and press both buttons. The disk should show your report, and the missing file should give a message, not an error.'
    }
  });
})();
