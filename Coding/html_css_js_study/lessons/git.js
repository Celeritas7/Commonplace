/* Git and GitHub: course section 21. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * A browser page cannot run Git, so script.js holds a small pretend one with an invented project.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = lines => '<main class="repo">\n  <h1>Practice Git</h1>\n\n  <!-- Write one command on each line, between the two pre tags. -->\n  <pre id="commands">\n' + lines.join('\n') + '\n</pre>\n\n  <h2>What the terminal says</h2>\n  <pre id="screen"></pre>\n\n  <h2>Commits on <span id="branch">no branch yet</span></h2>\n  <ol id="log" reversed></ol>\n\n  <h2>Files in the last commit</h2>\n  <ul id="files"></ul>\n\n  <h2>All branches</h2>\n  <ul id="branches"></ul>\n</main>';
  const css = '#commands {\n  display: none;\n}\n\nh2 {\n  font-size: 18px;\n}\n\n#screen {\n  padding: 12px;\n  border-radius: 8px;\n  background: #17202b;\n  color: #e6edf3;\n  white-space: pre-wrap;\n}\n\n#files, #branches {\n  font-family: monospace;\n}';
  const js = String.raw`// A small pretend Git. You do not need to change this file.
// It knows: git init, status, add, commit -m, log, branch, switch and merge,
// and also: ls, cat, touch, rm and echo "text" > file.
const work = {
  "index.html": "<h1>Bean diary</h1>",
  "style.css": "body { color: black; }",
  "passwords.txt": "my secret"
};
let ready = false, stage = {}, now = "main";
const commits = {}, branches = {};            // a branch is a name for one commit
let made = 0;

const last = () => commits[branches[now]] || { files: {}, parent: null };
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const names = (...sets) => [...new Set(sets.flatMap((s) => Object.keys(s)))].sort();
function ignored(file) {
  return (work[".gitignore"] || "").split("\n").map((l) => l.trim()).some((rule) => rule && !rule.startsWith("#") &&
    (rule === file || (rule.startsWith("*") && file.endsWith(rule.slice(1)))));
}
const untracked = () => names(work).filter((f) => !(f in stage) && !ignored(f));
const changed = () => names(stage).filter((f) => stage[f] !== work[f]);
const waiting = () => names(stage, last().files).filter((f) => stage[f] !== last().files[f]);
function history(id) { const list = []; while (id) { list.push(id); id = commits[id].parent; } return list; }

function status() {
  const said = ["On branch " + now];
  const part = (title, list) => { if (list.length) { said.push(title, ...list.map((f) => "  " + f)); } };
  part("Changes to be committed:", waiting());
  part("Changes not staged for commit:", changed());
  part("Untracked files:", untracked());
  if (said.length === 1) { said.push("nothing to commit, working tree clean"); }
  return said.join("\n");
}
function go(name) {                           // switch to another branch
  const from = last().files, to = commits[branches[name]].files;
  const moving = names(from, to).filter((f) => from[f] !== to[f]);
  if (moving.some((f) => work[f] !== from[f] || stage[f] !== from[f])) { return "error: commit your changes before you switch branches"; }
  moving.forEach((f) => { [work, stage].forEach((set) => { if (f in to) { set[f] = to[f]; } else { delete set[f]; } }); });
  now = name;
  return "Switched to branch '" + name + "'";
}
function git(words) {
  const [name, ...rest] = words;
  const make = rest.includes("-c") || rest.includes("-b");
  const args = rest.filter((w) => !w.startsWith("-"));
  if (!name) { return "git: write a command after git, such as git status"; }
  if (name === "init") { const again = ready; ready = true; return (again ? "Reinitialized existing" : "Initialized empty") + " Git repository"; }
  if (!ready) { return "fatal: not a git repository"; }
  if (name === "status") { return status(); }
  if (name === "add") {
    const all = args.includes(".") || rest.includes("-A");
    if (!all && !args.length) { return "Nothing specified, nothing added."; }
    const list = all ? [...names(stage), ...untracked()] : args;
    const wrong = list.find((f) => !(f in work) && !(f in stage));
    if (wrong) { return "fatal: pathspec '" + wrong + "' did not match any files"; }
    const secret = list.find((f) => !(f in stage) && ignored(f));
    if (secret) { return secret + " is ignored by .gitignore"; }
    list.forEach((f) => { if (f in work) { stage[f] = work[f]; } else { delete stage[f]; } });
    return "";
  }
  if (name === "commit") {
    const at = rest.findIndex((w) => /^-a?m$/.test(w)), message = at < 0 ? "" : rest[at + 1];
    if (!message) { return 'error: add a message: git commit -m "What changed"'; }
    if (rest[at] === "-am") { changed().forEach((f) => { if (f in work) { stage[f] = work[f]; } else { delete stage[f]; } }); }
    if (same(stage, last().files)) { return status() + (untracked().length || changed().length ? "\nno changes added to commit (use git add)" : ""); }
    made += 1;
    const id = "c" + made;
    commits[id] = { message: message, parent: branches[now] || null, files: Object.assign({}, stage) };
    branches[now] = id;
    return "[" + now + " " + id + "] " + message;
  }
  if (!branches[now]) { return "fatal: your current branch '" + now + "' does not have any commits yet"; }
  if (name === "log") { return history(branches[now]).map((id) => id + " " + commits[id].message).join("\n"); }
  if (name === "branch" && !args.length) { return names(branches).map((b) => (b === now ? "* " : "  ") + b).join("\n"); }
  if (name === "branch" || ((name === "switch" || name === "checkout") && make)) {
    if (!args[0]) { return "fatal: write a name for the branch"; }
    if (rest.some((w) => /^-[dDmM]$/.test(w))) { return "This practice Git cannot remove or rename branches."; }
    if (args[0] in branches) { return "fatal: a branch named '" + args[0] + "' already exists"; }
    branches[args[0]] = branches[now];
    return name === "branch" ? "" : go(args[0]).replace("to branch", "to a new branch");
  }
  if (name === "switch" || name === "checkout") {
    if (!(args[0] in branches)) { return "fatal: invalid reference: " + (args[0] || ""); }
    return args[0] === now ? "Already on '" + now + "'" : go(args[0]);
  }
  if (name === "merge") {
    const other = args[0];
    if (!(other in branches)) { return "merge: " + (other || "") + " - not something we can merge"; }
    if (history(branches[now]).includes(branches[other])) { return "Already up to date."; }
    if (!history(branches[other]).includes(branches[now])) { return "This practice Git can only merge when " + now + " has no new commits of its own."; }
    const target = now, answer = go(other);
    if (answer.startsWith("error")) { return answer; }
    now = target;
    branches[target] = branches[other];
    return "Fast-forward: " + target + " now has the commits from " + other;
  }
  return "This practice Git does not know: git " + name;
}
function run(line) {
  const words = (line.match(/"[^"]*"|'[^']*'|[^\s"']+/g) || []).map((w) => w.replace(/^["']|["']$/g, ""));
  const [name, ...args] = words;
  if (name === "git") { return git(args); }
  if (name === "ls") { return names(work).filter((f) => args.includes("-a") || !f.startsWith(".")).join("  "); }
  if (name === "cat") { return args[0] in work ? work[args[0]] : "cat: " + args[0] + ": No such file or directory"; }
  if (name === "touch" && args[0]) { args.forEach((f) => { work[f] = work[f] || ""; }); return ""; }
  if (name === "rm") { if (!(args[0] in work)) { return "rm: " + args[0] + ": No such file or directory"; } delete work[args[0]]; return ""; }
  if (name === "echo") {
    const at = args.findIndex((w) => w === ">" || w === ">>");
    if (at < 0) { return args.join(" "); }
    const file = args[at + 1], text = args.slice(0, at).join(" ");
    if (!file) { return "echo: write a file name after " + args[at]; }
    work[file] = args[at] === ">>" && work[file] ? work[file] + "\n" + text : text;
    return "";
  }
  return "command not found: " + name;
}

const screen = [];
document.querySelector("#commands").textContent.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).forEach((line) => {
  screen.push("% " + line);
  const answer = run(line);
  if (answer) { screen.push(answer); }
});
document.querySelector("#screen").textContent = screen.join("\n");
function item(list, text, name, value) {
  const li = document.createElement("li");
  li.textContent = text;
  li.dataset.name = name;
  if (value !== undefined) { li.dataset.text = value; }
  document.querySelector(list).append(li);
}
if (ready) { document.querySelector("#branch").textContent = now; }
history(branches[now]).forEach((id) => item("#log", commits[id].message, id));
names(last().files).forEach((f) => item("#files", f, f, last().files[f]));
names(branches).forEach((b) => item("#branches", b, b));`;
  const answer = ['echo "passwords.txt" > .gitignore', 'git init', 'git add .', 'git commit -m "First version"', 'git switch -c night', 'echo "body { background: navy; }" > style.css', 'git add style.css', 'git commit -m "Add night colours"', 'git switch main', 'git merge night', 'git log'];

  window.WebStudioLessons.add('git', {
    chapter: {
      file: 'html', track: 'server', name: 'Git', short: 'Git and GitHub', marker: 'class="repo"', focus: 'git status',
      label: '14 / GIT', title: 'Keep every version of your work.',
      sampleTitle: 'Practice Git',
      objective: 'Save versions of a project, keep secrets out of them, and try an idea on a branch before you merge it.',
      sourceNote: 'Follows the topic list of course Section 21 and was checked against Git’s own tutorial and command pages, and GitHub’s documentation. There is no separate study book for this section, so its transcript has not been reviewed. A web page cannot run Git. The practice uses a small pretend one with an invented project: it has short commit names, no folders, and only the simplest kind of merge. Nothing is sent to GitHub.',
      sources: [
        { label: 'Git · Tutorial', url: 'https://git-scm.com/docs/gittutorial' },
        { label: 'Git · gitignore', url: 'https://git-scm.com/docs/gitignore' },
        { label: 'Git · git switch', url: 'https://git-scm.com/docs/git-switch' },
        { label: 'GitHub · About Git', url: 'https://docs.github.com/en/get-started/using-git/about-git' },
        { label: 'GitHub · Removing sensitive data', url: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository' }
      ],
      taskTitle: 'Make a first commit.', taskText: 'In index.html, write git init, git add index.html and git commit -m "First page" on three lines above git status. Run the preview and read the status.',
      challengeTitle: 'Two commits and a branch.', challengeText: 'Save a first version without the passwords file, change the colours on a branch, and merge it into main.',
      parts: [
        '<p>You have probably seen a folder like this.</p>' +
        codeBlock('page.html\npage-new.html\npage-new-FINAL.html\npage-new-FINAL-2.html', 'terminal', false) +
        '<p>Which one is right? What changed between them? Nobody knows.</p>' +
        '<p><strong>Git</strong> keeps one <code>page.html</code>, and remembers every version you save. Each one has a date and a note about why.</p>' +
        principle('A commit is a saved version with a message. You can always look back at it.') +
        '<p>Git works on your own computer. <strong>GitHub</strong> is a website that keeps a copy online, so other people can work with it. They are two different things.</p>' +
        '<p>A web page cannot run Git, so here you practise with a small pretend one.</p>',

        '<p>A change passes through three places.</p>' +
        model([['working folder', 'Your files,<br>as they are now'], ['staging area', 'What will go into<br>the next version'], ['repository', 'All the versions<br>you saved']]) +
        codeBlock('edit a file  →  git add  →  git commit', 'terminal', false) +
        '<p>Why two steps? You may have changed five files, and only two belong together. <code>git add</code> lets you choose.</p>' +
        '<p>Think of posting a parcel. You put things in the box with <code>add</code>. You close it and write on it with <code>commit</code>.</p>' +
        '<p>A <strong>branch</strong> is a separate line of commits. The first one is usually called <code>main</code>. On another branch you can try something, and main stays as it was.</p>',

        '<p>First, save a version.</p>' +
        codeBlock('# Start using Git in this folder\ngit init\n\n# What has changed?\ngit status\n\n# Choose files (a dot means all)\ngit add index.html style.css\n\n# Save them\ngit commit -m "Add the first page"', 'terminal') +
        '<p>Write the message as a short instruction: “Add the menu”, not “stuff”.</p>' +
        '<p>Some files should never be saved, such as passwords. List them in a file called <code>.gitignore</code>, one on each line, <strong>before</strong> the first <code>add</code>.</p>' +
        codeBlock('passwords.txt\nnode_modules/\n*.log', '.gitignore', false) +
        '<p>To try an idea, make a branch. When you like the result, <strong>merge</strong> it.</p>' +
        codeBlock('# Make a branch and go to it\ngit switch -c new-menu\n\n# … edit, add, commit …\n\n# Go back, and bring the commits in\ngit switch main\ngit merge new-menu', 'terminal', false) +
        '<p>Older lessons write <code>git checkout -b new-menu</code>. It does the same.</p>' +
        '<p>To share it on GitHub, make an empty repository there. Then connect it and send your commits.</p>' +
        codeBlock('git remote add origin https://github.com/you/bean-diary.git\ngit push -u origin main', 'terminal', false),

        '<p>This lesson has its own page. Write commands in <code>index.html</code>, one on each line, between the two <code>pre</code> tags. The project has three files: <code>index.html</code>, <code>style.css</code> and <code>passwords.txt</code>.</p>' +
        task('Make a first commit.', 'Above <code>git status</code>, write <code>git init</code>, then <code>git add index.html</code>, then <code>git commit -m "First page"</code>. Run the preview. Which two files does Git say are untracked?') +
        '<p>To change a file here, use <code>echo</code>. This line replaces everything in style.css:</p>' +
        codeBlock('echo "body { color: green; }" > style.css', 'index.html', false) +
        '<p>On your own computer, install Git first. Then you edit files in your editor, as usual, and type only the Git lines.</p>' +
        '<p>With other people’s projects, <code>git clone</code> followed by an address copies a whole project from GitHub. If you may not change it directly, you make your own copy there, called a <strong>fork</strong>. A <strong>pull request</strong> then asks the owner to take your branch.</p>',

        '<p>You commit the page. Then you change it and commit again, without a <code>git add</code>.</p>' +
        codeBlock('git add index.html\ngit commit -m "First page"\n#  … now you change index.html …\ngit commit -m "Better heading"', 'terminal', false) + '<p><strong>How many commits are there?</strong></p>',

        '<h3>Forgetting git add</h3><p>Git saves only what you put in the staging area. When in doubt, type <code>git status</code>. It also tells you what to do next.</p>' +
        '<h3>Committing a password</h3><p>Removing the file later does not help. The old commit still holds it. If a password has been on GitHub, treat it as known and <strong>change it</strong>.</p>' +
        '<h3>Adding to .gitignore too late</h3><p>It works only for files that Git does not follow yet. For one that is already in, run <code>git rm --cached</code> with its name. The file stays in your folder.</p>' +
        '<h3>A merge conflict</h3><p>If both branches changed the same line, Git cannot choose. It marks the place in the file:</p>' +
        codeBlock('<<<<<<< HEAD\n<h1>Bean diary</h1>\n=======\n<h1>My beans</h1>\n>>>>>>> new-title', 'index.html', false) +
        '<p>This is not a disaster. Keep the line you want, delete the three marks, then <code>add</code> and <code>commit</code>.</p>' +
        '<h3>One giant commit</h3><p>Save small steps. “Add menu” and “Fix colours” are easier to understand, or to undo, than “Friday”.</p>',

        '<p>Take the project through a whole round.</p>' +
        task('Two commits and a branch', 'Keep <code>passwords.txt</code> out with a <code>.gitignore</code>. Commit the rest on main. On a branch called <code>night</code>, change style.css to <code>body { background: navy; }</code> and commit it. Then go back to main and merge.', 'challenge') +
        hint('Give me a hint', '<p>The first line makes the ignore file: <code>echo "passwords.txt" > .gitignore</code>. After that, <code>git add .</code> is safe.</p><p>On the branch you need all three steps again: change, add, commit.</p>') +
        hint('Show one possible answer', codeBlock(answer.join('\n'), 'index.html', false)) +
        '<p>Try taking out <code>git merge night</code>. Look at style.css on main then: <code>cat style.css</code>. Your idea waits on its branch.</p>',

        '<ul><li><code>git add</code> chooses. <code>git commit -m</code> saves, with a message.</li><li><code>git status</code> shows what is going on. <code>git log</code> shows the versions.</li><li><code>.gitignore</code> keeps files out. Write it first.</li><li><code>git switch -c</code> starts a branch. <code>git merge</code> brings it back.</li><li>Git is on your computer. GitHub keeps a copy online, and <code>git push</code> sends it.</li></ul>' +
        principle('Commit small steps, often. Each one is a place you can come back to.') +
        '<p>This app is kept with Git too. New lessons arrive as a branch, then a merge.</p>'
      ],
      prediction: { options: ['One', 'Two', 'None'], answer: 0, correct: 'Yes. The new heading was never added, so the second commit had nothing in it and Git refused.', wrong: 'What was in the staging area when you typed the second commit?' },
      quiz: [
        { q: 'What does git add do?', a: ['Saves a version', 'Puts changes in the staging area', 'Sends files to GitHub'], correct: 1, why: 'It chooses what goes into the next commit. commit saves it, and push sends it.' },
        { q: 'What is the difference between Git and GitHub?', a: ['They are the same', 'GitHub is the newer version', 'Git runs on your computer, GitHub is a website'], correct: 2, why: 'You can use Git without GitHub. GitHub keeps a copy online for sharing.' },
        { q: 'Which file lists what Git should leave out?', a: ['.gitignore', 'README.md', 'git.txt'], correct: 0, why: 'It holds one name or pattern on each line.' },
        { q: 'You want to try new colours without touching main. What do you do?', a: ['Copy the whole folder', 'Make a branch', 'Delete the old commits'], correct: 1, why: 'Commits on the branch do not change main until you merge.' },
        { q: 'A password was pushed to GitHub. What must you do?', a: ['Delete the file and commit', 'Rename the file', 'Change the password'], correct: 2, why: 'Old commits still show it, and others may have copied it. A new password makes the old one useless.' }
      ]
    },

    drills: {
      match: { ask: 'Where does each command put your work?', choices: ['Staging area', 'Repository', 'GitHub'],
        rows: [{ term: 'git add', answer: 0 }, { term: 'git commit', answer: 1 }, { term: 'git push', answer: 2 }],
        why: 'First choose, then save, then share. The first two work without internet.' },
      drills: [
        { name: 'choose-then-save', title: 'Choose, then save',
          concept: '<code>add</code> <b>chooses</b>. <code>commit</code> <b>saves</b> with a message.',
          d1: { kind: 'Fill the blank', ask: 'Save a new version of menu.html.', code: 'git {{1}} menu.html\ngit {{2}} {{3}} "Add the lunch menu"',
            blanks: [{ a: 'add', lures: ['save'] }, { a: 'commit', lures: ['push'] }, { a: '-m', lures: ['-c'] }],
            why: '<code>-m</code> stands for message. There is no <code>git save</code>.' },
          d2: { kind: 'Spot the bug', ask: 'The new prices are not in the last commit. Why?', code: 'git add menu.html\n#  … then you change the prices …\ngit commit -m "New prices"',
            options: ['The message is too short.', 'The change came after git add.', 'Prices cannot be saved.'], answer: 1,
            why: '<code>add</code> takes the file as it is at that moment. After a new change, add it again.' } },
        { name: 'keep-secrets-out', title: 'Keep secrets out',
          concept: 'Write <code>.gitignore</code> <b>before</b> the first <code>add</code>.',
          d1: { kind: 'Fill the blank', ask: 'Keep keys.txt and every .log file out of Git.', code: '# this file is called {{1}}\nkeys.txt\n{{2}}',
            blanks: [{ a: '.gitignore', lures: ['ignore.git'] }, { a: '*.log', lures: ['log'] }],
            why: 'The star stands for any name, so <code>*.log</code> covers all of them.' },
          d2: { kind: 'Spot the bug', ask: 'keys.txt is still in the project on GitHub. Why?', code: 'git add .\ngit commit -m "Start"\necho "keys.txt" > .gitignore',
            options: ['The dot adds nothing.', 'keys.txt needs a star.', 'It was committed before it was ignored.'], answer: 2,
            why: 'Ignoring works only for files Git does not follow yet. The key must also be changed.' } },
        { name: 'branch-and-merge', title: 'Out on a branch, and back',
          concept: 'Go to the branch that should <b>receive</b> the work, then <code>merge</code>.',
          d1: { kind: 'Fill the blank', ask: 'The work on the branch footer is finished. Bring it into main.', code: 'git {{1}} {{2}}\ngit {{3}} footer',
            blanks: [{ a: 'switch', lures: ['init'] }, { a: 'main', lures: ['-c'] }, { a: 'merge', lures: ['add'] }],
            why: '<code>merge</code> changes the branch you are on, so go to main first.' },
          d2: { kind: 'Spot the bug', ask: 'main did not get the new footer. Why?', code: 'git switch footer\ngit merge main',
            options: ['It merged main into footer, not footer into main.', 'merge needs a message.', 'footer is not a good name.'], answer: 0,
            why: 'Switch to main, then <code>git merge footer</code>.' } }
      ]
    },

    exercise: {
      id: 'git-night-branch', title: 'Two commits and a branch',
      goal: 'In index.html, write commands, one on each line. Put passwords.txt in a .gitignore, then commit the other files on main. On a branch called night, change style.css to body { background: navy; } and commit. Go back to main and merge night.',
      hints: [
        'Begin with echo "passwords.txt" > .gitignore, then git init, git add . and git commit -m "First version".',
        'git switch -c night makes the branch. Then echo "body { background: navy; }" > style.css changes the file. Add it and commit it.',
        'Finish with git switch main and git merge night. If a line seems to do nothing, put git status after it.'
      ],
      starter: { html: html(['ls', 'git status']), css: css, js: js },
      solution: { html: html(answer), css: css, js: js },
      checks: [
        { id: 'saved', sel: '.repo #files [data-name="index.html"]', op: 'exists', expect: 'Found', label: 'index.html is saved in a commit', why: 'You need git init, git add and git commit -m "…", in that order.' },
        { id: 'ignore', sel: '.repo #files [data-name=".gitignore"]', op: 'exists', expect: 'Found', label: '.gitignore is saved too', why: 'Make it with echo "passwords.txt" > .gitignore before git add . and commit it with the rest.' },
        { id: 'secret', sel: '.repo #files [data-name="passwords.txt"]', op: 'count', n: 0, expect: '0 found', label: 'The passwords stay out', why: 'Write .gitignore before you run git add, and check the spelling of passwords.txt inside it.' },
        { id: 'branch', sel: '.repo #branches [data-name="night"]', op: 'exists', expect: 'Found', label: 'There is a branch called night', why: 'Use git switch -c night after the first commit.' },
        { id: 'main', sel: '.repo #branch', op: 'text', eq: 'main', expect: 'main', label: 'You finish on main', why: 'Use git switch main before the merge.' },
        { id: 'merged', sel: '.repo #files [data-name="style.css"]', op: 'attr', name: 'data-text', eq: 'body { background: navy; }', expect: 'data-text = body { background: navy; }', label: 'main has the night colours', why: 'Commit the change on night, go to main, then run git merge night. Copy the CSS line exactly.' },
        { id: 'two', sel: '.repo #log li:nth-child(2)', op: 'words', expect: 'An older commit with a message', label: 'main has two commits', why: 'The first version and the new colours should be separate commits, each with its own message.' }
      ],
      visualReview: 'Run the preview and read the terminal from top to bottom. Could someone else tell from your two messages what you did?'
    }
  });
})();
