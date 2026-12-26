/* Authored quiz bank — Web Studio · Git and GitHub. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['git'] = [
  { type: 'mcq', ask: 'What is a commit?',
    options: ['A saved version with a message', 'A copy on GitHub', 'A list of passwords', 'An unsaved change'], answer: 0, html: false,
    why: 'It records the chosen files as they were, with a note about why.' },
  { type: 'mcq', ask: 'Which command shows what has changed and what will be saved?',
    options: ['git status', 'git log', 'git init', 'git push'], answer: 0, html: false,
    why: '<code>git log</code> shows the versions you already saved.' },
  { type: 'mcq', ask: 'What will the commit hold?', code: 'git add a.html\ngit commit -m "Update"\n# b.html was changed too',
    options: ['Only a.html', 'Both files', 'Only b.html', 'Nothing'], answer: 0, html: false,
    why: 'Only a change that was added goes in. <code>b.html</code> waits for its own <code>git add</code>.' },
  { type: 'mcq', ask: 'You are on main and type git merge menu. Which branch changes?',
    options: ['main', 'menu', 'Both', 'Neither'], answer: 0, html: false,
    why: 'A merge brings the other branch into the one you are on.' },
  { type: 'mcq', ask: 'What is a pull request?',
    options: ['A question: will you take my branch?', 'A download of a project', 'A lost file', 'A new password'], answer: 0, html: false,
    why: 'On GitHub, others can read and discuss the change before it is merged.' },
  { type: 'fill', ask: 'Start using Git, choose all files, and save them.', code: 'git {{1}}\ngit {{2}} .\ngit {{3}} -m "Start"',
    blanks: ['init', 'add', 'commit'] },
  { type: 'fill', ask: 'Make a branch called footer and go to it. Later, go back to main.', code: 'git switch {{1}} footer\ngit {{2}} main',
    blanks: ['-c', 'switch'] },
  { type: 'match', ask: 'Match each word to its meaning',
    pairs: { 'staging area': 'what goes into the next version', 'branch': 'a separate line of versions', 'clone': 'a full copy of a project on your computer', 'conflict': 'two changes to the same line' } }
];
