/* The command line: course section 16. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * A browser page cannot open a real terminal, so script.js holds a small pretend one with invented folders.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = lines => '<main class="shell">\n  <h1>Practice terminal</h1>\n\n  <!-- Write one command on each line, between the two pre tags. -->\n  <pre id="commands">\n' + lines.join('\n') + '\n</pre>\n\n  <h2>What the terminal says</h2>\n  <pre id="screen"></pre>\n  <p>You are now in <strong id="where"></strong></p>\n\n  <h2>Your folders</h2>\n  <ul id="tree"></ul>\n</main>';
  const css = '#commands {\n  display: none;\n}\n\n#screen {\n  padding: 12px;\n  border-radius: 8px;\n  background: #17202b;\n  color: #e6edf3;\n  white-space: pre-wrap;\n}\n\n#tree {\n  padding: 0;\n  list-style: none;\n  font-family: monospace;\n}';
  const js = String.raw`// A small pretend terminal. You do not need to change this file.
// It knows: pwd, ls, cd, mkdir, touch, echo, cat, cp, mv and rm.
const HOME = "/home/sam";
const disk = {
  "/home/sam/Documents": null,
  "/home/sam/Documents/notes.txt": "Water the beans",
  "/home/sam/Downloads": null,
  "/home/sam/Downloads/old.txt": "Not needed",
  "/home/sam/Downloads/photo.jpg": "(a photo)"
};
disk["/home"] = disk[HOME] = null;            // null means a folder
let here = HOME;

function full(path) {
  if (path === "~" || path.startsWith("~/")) { path = HOME + path.slice(1); }
  const parts = path.startsWith("/") ? [] : here.split("/").filter(Boolean);
  path.split("/").forEach((part) => {
    if (part === "..") { parts.pop(); }
    else if (part && part !== ".") { parts.push(part); }
  });
  return "/" + parts.join("/");
}
const exists = (path) => path === "/" || path in disk;
const isFolder = (path) => path === "/" || disk[path] === null;
const parent = (path) => path.slice(0, path.lastIndexOf("/")) || "/";
const base = (path) => path.slice(path.lastIndexOf("/") + 1);
const inside = (path) => Object.keys(disk).filter((p) => p.startsWith(path + "/"));
const short = (path) => path === HOME || path.startsWith(HOME + "/") ? "~" + path.slice(HOME.length) : path;

function copy(from, to, move) {
  const a = full(from);
  let b = full(to);
  if (!exists(a)) { return from + ": No such file or directory"; }
  if (exists(b) && isFolder(b)) { b = (b === "/" ? "" : b) + "/" + base(a); }
  if (!exists(parent(b)) || !isFolder(parent(b))) { return to + ": No such file or directory"; }
  if (a === b) { return from + ": is already there"; }
  if (b.startsWith(a + "/")) { return from + ": cannot go inside itself"; }
  if (exists(b) && isFolder(a)) { return to + ": already exists"; }
  [a, ...inside(a)].forEach((p) => {
    disk[b + p.slice(a.length)] = disk[p];
    if (move) { delete disk[p]; }
  });
  return "";
}

function run(line) {
  const words = (line.match(/"[^"]*"|'[^']*'|[^\s"']+/g) || []).map((w) => w.replace(/^["']|["']$/g, ""));
  const name = words[0];
  const flags = words.slice(1).filter((w) => w.startsWith("-")).join("");
  const args = words.slice(1).filter((w) => !w.startsWith("-"));
  const said = [];
  const each = (action) => {
    if (!args.length) { said.push(name + ": missing name"); }
    args.forEach((arg) => { const problem = action(arg, full(arg)); if (problem) { said.push(name + ": " + problem); } });
  };
  if (name === "pwd") { said.push(here); }
  else if (name === "ls") {
    const path = full(args[0] || ".");
    if (!exists(path)) { said.push("ls: " + args[0] + ": No such file or directory"); }
    else if (!isFolder(path)) { said.push(args[0]); }
    else {
      const names = Object.keys(disk).filter((p) => parent(p) === path && p !== path).map(base);
      said.push(names.filter((n) => flags.includes("a") || !n.startsWith(".")).sort().join("  "));
    }
  }
  else if (name === "cd") {
    const path = full(args[0] || "~");
    if (!exists(path)) { said.push("cd: " + args[0] + ": No such file or directory"); }
    else if (!isFolder(path)) { said.push("cd: " + args[0] + ": Not a directory"); }
    else { here = path; }
  }
  else if (name === "mkdir") {
    each((arg, path) => {
      if (exists(path)) { return arg + ": File exists"; }
      if (!exists(parent(path)) || !isFolder(parent(path))) { return arg + ": No such file or directory"; }
      disk[path] = null;
    });
  }
  else if (name === "touch") {
    each((arg, path) => {
      if (!exists(parent(path)) || !isFolder(parent(path))) { return arg + ": No such file or directory"; }
      if (!exists(path)) { disk[path] = ""; }
    });
  }
  else if (name === "echo") {
    const at = words.findIndex((w) => w === ">" || w === ">>");
    if (at < 0) { said.push(words.slice(1).join(" ")); }
    else if (!words[at + 1]) { said.push("echo: write a file name after " + words[at]); }
    else {
      const path = full(words[at + 1]), text = words.slice(1, at).join(" ");
      if (!isFolder(parent(path)) || (exists(path) && isFolder(path))) { said.push("echo: cannot write to " + words[at + 1]); }
      else { disk[path] = words[at] === ">>" && disk[path] ? disk[path] + "\n" + text : text; }
    }
  }
  else if (name === "cat") {
    each((arg, path) => {
      if (!exists(path)) { return arg + ": No such file or directory"; }
      if (isFolder(path)) { return arg + ": Is a directory"; }
      said.push(disk[path]);
    });
  }
  else if (name === "cp" || name === "mv") {
    if (args.length !== 2) { said.push(name + ": give two names: from, then to"); }
    else if (name === "cp" && exists(full(args[0])) && isFolder(full(args[0])) && !/r/i.test(flags)) { said.push("cp: " + args[0] + " is a directory (use cp -r)"); }
    else { const problem = copy(args[0], args[1], name === "mv"); if (problem) { said.push(name + ": " + problem); } }
  }
  else if (name === "rm") {
    each((arg, path) => {
      if (!exists(path)) { return arg + ": No such file or directory"; }
      if (path === here || here.startsWith(path + "/") || path === "/") { return arg + ": you are inside this folder"; }
      if (isFolder(path) && !/r/i.test(flags)) { return arg + ": is a directory"; }
      [path, ...inside(path)].forEach((p) => { delete disk[p]; });
    });
  }
  else { said.push("command not found: " + name); }
  return said.filter(Boolean).join("\n");
}

const lines = document.querySelector("#commands").textContent.split("\n").map((l) => l.trim());
const screen = [];
lines.filter((l) => l && !l.startsWith("#")).forEach((line) => {
  screen.push(short(here) + " % " + line);
  const answer = run(line);
  if (answer) { screen.push(answer); }
});
document.querySelector("#screen").textContent = screen.join("\n");
document.querySelector("#where").textContent = short(here);
Object.keys(disk).filter((p) => p.startsWith(HOME + "/")).sort().forEach((path) => {
  const item = document.createElement("li");
  item.dataset.path = path.slice(HOME.length + 1);
  item.style.paddingLeft = (path.split("/").length - 4) * 20 + "px";
  item.textContent = base(path) + (isFolder(path) ? "/" : "");
  document.querySelector("#tree").append(item);
});`;

  window.WebStudioLessons.add('command-line', {
    chapter: {
      file: 'html', track: 'server', name: 'Command line', short: 'Command line', marker: 'class="shell"', focus: 'pwd',
      label: '13 / COMMAND LINE', title: 'Tell the computer in words.',
      sampleTitle: 'A practice terminal',
      objective: 'Move between folders, and make, move and remove files, by typing commands.',
      sourceNote: 'Follows the topic list of course Section 16 and was checked against MDN’s command line guide. There is no separate study book for this section, so its transcript has not been reviewed. A web page cannot open a real terminal. The practice uses a small pretend one with invented folders, so nothing on your device can change. The exact words of its error messages differ a little between computers.',
      sources: [{ label: 'MDN · Command line crash course', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Environment_setup/Command_line' }],
      taskTitle: 'Look inside a folder.', taskText: 'In index.html, add two lines under ls: cd Downloads, and then ls. Run the preview and read what the terminal says.',
      challengeTitle: 'Set up a project folder.', challengeText: 'Make a folder with two files in it, move a photo there, and remove a file you do not need.',
      parts: [
        '<p>You normally open a folder by pressing on it. You can also type its name.</p>' +
        codeBlock('~ % cd Documents\n~/Documents % ls\nnotes.txt', 'terminal') +
        '<p>The window where you type is the <strong>terminal</strong>. The line you type is a <strong>command</strong>.</p>' +
        '<p>Why learn it? Many tools for web developers have no buttons at all. Git and Node, the next two chapters, are used this way.</p>' +
        principle('A command is a short sentence: do this, to that.') +
        '<p>A web page cannot open a real terminal. Here you practise in a pretend one, with invented folders. You cannot break anything.</p>',

        '<p>The terminal is always <strong>in one folder</strong>. That is the current folder. Every command starts from there.</p>' +
        model([['pwd', 'Where am I?<br>print working directory'], ['ls', 'What is here?<br>list'], ['cd name', 'Go there<br>change directory']]) +
        '<p>Most commands have up to three pieces.</p>' +
        codeBlock('rm  -r  old-photos\n│   │   └─ what to act on\n│   └───── an option: how to do it\n└───────── the command', 'terminal', false) +
        '<p>A <strong>path</strong> is the way to a file. Three signs are worth learning.</p>' +
        '<ul><li><code>~</code> is your home folder.</li><li><code>..</code> is the folder above this one.</li><li><code>.</code> is this folder.</li></ul>' +
        '<p>So <code>../Downloads/photo.jpg</code> means: go up one, into Downloads, and take photo.jpg.</p>',

        '<p>Here is a short visit, one step at a time.</p>' +
        codeBlock('~ % mkdir recipes\n~ % cd recipes\n~/recipes % touch soup.txt bread.txt\n~/recipes % ls\nbread.txt  soup.txt\n~/recipes % mv soup.txt dinner.txt\n~/recipes % rm bread.txt\n~/recipes % cd ..', 'terminal') +
        '<ol><li><code>mkdir</code> makes a folder.</li><li><code>touch</code> makes an empty file. You can give several names.</li><li><code>mv</code> moves a file. In the same folder, moving it to a new name <strong>renames</strong> it.</li><li><code>rm</code> removes a file.</li><li><code>cd ..</code> goes back up.</li></ol>' +
        '<p>When a command works, it often says nothing. Silence is good news.</p>' +
        '<p><code>cp a.txt b.txt</code> copies. <code>cat notes.txt</code> shows what is in a file. <code>echo "Hello" > hi.txt</code> writes a line into one, and replaces what was there.</p>' +
        '<p>Before each command you see a <strong>prompt</strong>, such as <code>~ %</code> or <code>$</code>. You do not type that part.</p>',

        '<p>This lesson has its own page. You write commands in <code>index.html</code>, one on each line, between the two <code>pre</code> tags. When you run the preview, the pretend terminal runs them from top to bottom.</p>' +
        task('Look inside a folder.', 'Under <code>ls</code>, add <code>cd Downloads</code> and then <code>ls</code>. Run the preview. What is in there?') +
        '<p>Then add <code>cd Pictures</code>. There is no such folder, so read the message.</p>' +
        '<p>To try a real one:</p><ul><li><strong>Mac:</strong> open the app Terminal.</li><li><strong>Windows:</strong> many of these names do not work in the old Command Prompt. Use the Windows Subsystem for Linux, or Git Bash, which comes with Git.</li><li><strong>iPad:</strong> it has no terminal of its own.</li></ul>' +
        '<p>In a real terminal, press <strong>Tab</strong> to finish a name, and the up arrow to bring back the last command.</p>',

        '<p>You start in your home folder.</p>' +
        codeBlock('~ % mkdir trip\n~ % cd trip\n~/trip % mkdir day-one\n~/trip % cd ..', 'terminal', false) + '<p><strong>Which folder are you in at the end?</strong></p>',

        '<h3>rm is final</h3><p>A removed file does not go to the bin. It is gone. Run <code>ls</code> first, and read the name twice.</p>' +
        '<h3>Copying commands you do not understand</h3><p><code>rm -r</code> removes a folder and everything in it. Never run a line from a web page until you know what each piece does.</p>' +
        '<h3>Being in the wrong folder</h3>' + codeBlock('~ % ls soup.txt\nls: soup.txt: No such file or directory', 'terminal', false) +
        '<p>The file may be fine. You are just looking in another place. Type <code>pwd</code>.</p>' +
        '<h3>Spaces in names</h3>' + codeBlock('# Two folders: my, and trip\nmkdir my trip\n\n# One folder\nmkdir "my trip"\n\n# One folder, and easier to type\nmkdir my-trip', 'terminal', false) +
        '<h3>Forgetting the space</h3><p><code>cd..</code> may not work. Write <code>cd ..</code> with a space.</p>',

        '<p>Set up the folder for a small website.</p>' +
        task('Set up a project folder', 'Make a folder <code>garden</code> in your home folder and go into it. Make the files <code>index.html</code> and <code>style.css</code>. Move <code>photo.jpg</code> from Downloads into garden, and remove <code>old.txt</code> from Downloads. Finish inside garden.', 'challenge') +
        hint('Give me a hint', '<p>From inside garden, the photo is at <code>../Downloads/photo.jpg</code>. The place to put it is this folder, which is a single dot.</p>') +
        hint('Show one possible answer', codeBlock('mkdir garden\ncd garden\ntouch index.html style.css\nmv ../Downloads/photo.jpg .\nrm ../Downloads/old.txt\nls', 'index.html', false)) +
        '<p>There is more than one good answer. You could move the photo before you go into the folder.</p>',

        '<ul><li><code>pwd</code>: where am I? <code>ls</code>: what is here? <code>cd</code>: go there.</li><li><code>mkdir</code> and <code>touch</code> make things. <code>cp</code> copies, and <code>mv</code> moves or renames.</li><li><code>rm</code> removes for good.</li><li><code>~</code> is home, <code>..</code> is up one, <code>.</code> is here.</li></ul>' +
        principle('Lost? Type pwd, then ls. Those two never change anything.') +
        '<p>Next comes Git. You will use it from the same terminal.</p>'
      ],
      prediction: { options: ['~ (home)', '~/trip', '~/trip/day-one'], answer: 0, correct: 'Yes. You went into trip once and came up once. Making day-one did not move you.', wrong: 'Follow only the cd lines. mkdir makes a folder, but it does not take you there.' },
      quiz: [
        { q: 'Which command shows what is in the current folder?', a: ['pwd', 'ls', 'cd'], correct: 1, why: 'ls lists files and folders. pwd shows where you are.' },
        { q: 'You are in ~/site/images. Where does cd .. take you?', a: ['~', '~/site/images', '~/site'], correct: 2, why: 'Two dots mean the folder directly above.' },
        { q: 'What does mv plan.txt ideas.txt do?', a: ['Renames plan.txt to ideas.txt', 'Makes a copy', 'Joins two files'], correct: 0, why: 'Moving a file to a new name in the same folder renames it. cp would keep the first one.' },
        { q: 'You remove a file with rm. How do you get it back?', a: ['From the bin', 'You cannot, without a backup', 'With cd ..'], correct: 1, why: 'rm does not use the bin.' },
        { q: 'mkdir runs and nothing is printed. What does that usually mean?', a: ['It failed', 'It is still working', 'It worked'], correct: 2, why: 'Many commands speak only when something is wrong.' }
      ]
    },

    drills: {
      match: { ask: 'Does it only look, or does it change something?', choices: ['Only looks', 'Changes files'],
        rows: [{ term: 'ls', answer: 0 }, { term: 'rm a.txt', answer: 1 }, { term: 'pwd', answer: 0 }, { term: 'mv a b', answer: 1 }, { term: 'cat a.txt', answer: 0 }],
        why: 'Use the ones that only look as often as you like. Read the others twice before you press Return.' },
      drills: [
        { name: 'go-and-look', title: 'Go there, then look',
          concept: '<code>cd</code> <b>moves</b> you. <code>ls</code> <b>shows</b> what is there.',
          d1: { kind: 'Fill the blank', ask: 'Go into the folder songs, list it, and come back up.', code: '{{1}} songs\n{{2}}\ncd {{3}}',
            blanks: [{ a: 'cd', lures: ['mkdir'] }, { a: 'ls', lures: ['pwd'] }, { a: '..', lures: ['~~'] }],
            why: '<code>mkdir songs</code> would try to make a new folder. Two dots mean one folder up.' },
          d2: { kind: 'Spot the bug', ask: 'photo.jpg is in ~/Pictures. Why does this fail?', code: '~ % ls photo.jpg\nls: photo.jpg: No such file or directory',
            options: ['The photo was removed.', 'The terminal is looking in the home folder.', 'ls cannot find pictures.'], answer: 1,
            why: 'Go there first with <code>cd Pictures</code>, or write <code>ls Pictures/photo.jpg</code>.' } },
        { name: 'move-or-copy', title: 'Move, or copy?',
          concept: '<code>mv</code> leaves <b>one</b> file. <code>cp</code> leaves <b>two</b>.',
          d1: { kind: 'Fill the blank', ask: 'Keep a spare copy, then rename the first file.', code: '{{1}} page.html spare.html\n{{2}} page.html index.html',
            blanks: [{ a: 'cp', lures: ['touch'] }, { a: 'mv', lures: ['rm'] }],
            why: 'The first name is always where it comes from. The second is where it goes.' },
          d2: { kind: 'Spot the bug', ask: 'You wanted two files, but only b.txt is left. Why?', code: 'mv a.txt b.txt\nls\nb.txt',
            options: ['b.txt was too long.', 'ls hides the first file.', 'mv renamed the file. cp makes a copy.'], answer: 2,
            why: 'Write <code>cp a.txt b.txt</code> to keep both.' } },
        { name: 'remove-with-care', title: 'Remove with care',
          concept: '<code>rm</code> has <b>no undo</b>. Look first.',
          d1: { kind: 'Fill the blank', ask: 'Look in the folder drafts, then remove the whole folder.', code: '{{1}} drafts\nrm {{2}} drafts',
            blanks: [{ a: 'ls', lures: ['mv'] }, { a: '-r', lures: ['-a'] }],
            why: 'Without <code>-r</code>, <code>rm</code> refuses to remove a folder.' },
          d2: { kind: 'Spot the bug', ask: 'The plan was to remove the folder “old site”. What will really happen?', code: 'rm -r old site',
            options: ['It tries to remove two things: old, and site.', 'It removes “old site”, as planned.', 'It moves them to the bin.'], answer: 0,
            why: 'A space separates names. Use quotes: <code>rm -r "old site"</code>.' } }
      ]
    },

    exercise: {
      id: 'shell-garden-folder', title: 'Set up a project folder',
      goal: 'In index.html, write commands, one on each line. Make a folder garden in the home folder, with index.html and style.css inside. Move photo.jpg from Downloads into garden, remove old.txt from Downloads, and finish inside garden.',
      hints: [
        'Start with mkdir garden and cd garden. Then touch index.html style.css makes both files.',
        'From inside garden, the photo is at ../Downloads/photo.jpg. Write mv, then that path, then a space and a dot.',
        'To remove the other file from where you are: rm ../Downloads/old.txt. Read the terminal’s answers from top to bottom to find the first problem.'
      ],
      starter: { html: html(['pwd', 'ls']), css: css, js: js },
      solution: { html: html(['mkdir garden', 'cd garden', 'touch index.html style.css', 'mv ../Downloads/photo.jpg .', 'rm ../Downloads/old.txt', 'ls']), css: css, js: js },
      checks: [
        { id: 'page', sel: '.shell [data-path="garden/index.html"]', op: 'exists', expect: 'Found', label: 'garden/index.html', why: 'Make the folder in your home folder, go into it, and use touch index.html. Check the spelling of both names.' },
        { id: 'style', sel: '.shell [data-path="garden/style.css"]', op: 'exists', expect: 'Found', label: 'garden/style.css', why: 'touch can make several files: touch index.html style.css.' },
        { id: 'photo', sel: '.shell [data-path="garden/photo.jpg"]', op: 'exists', expect: 'Found', label: 'The photo is in garden', why: 'From inside garden, use mv ../Downloads/photo.jpg . with a space before the dot.' },
        { id: 'moved', sel: '.shell [data-path="Downloads/photo.jpg"]', op: 'count', n: 0, expect: '0 found', label: 'The photo is no longer in Downloads', why: 'cp leaves the first file where it was. Use mv to move it.' },
        { id: 'removed', sel: '.shell [data-path="Downloads/old.txt"]', op: 'count', n: 0, expect: '0 found', label: 'old.txt is removed', why: 'Use rm with the right path. From inside garden it is ../Downloads/old.txt.' },
        { id: 'where', sel: '.shell #where', op: 'text', eq: '~/garden', expect: '~/garden', label: 'You finish inside garden', why: 'The last cd decides where you are. Remove a cd .. at the end, or add cd garden.' }
      ],
      visualReview: 'Run the preview and read the terminal from top to bottom. Every line should make sense to you, and no line should start with an error.'
    }
  });
})();
