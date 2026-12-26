/* Authored quiz bank — Web Studio · Command line. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['command-line'] = [
  { type: 'mcq', ask: 'Which command tells you the folder you are in?',
    options: ['pwd', 'ls', 'mkdir', 'cat'], answer: 0, html: false,
    why: 'It is short for “print working directory”.' },
  { type: 'mcq', ask: 'You are in ~/site. Where is ../music/song.mp3?',
    options: ['In ~/music', 'In ~/site/music', 'In ~/site', 'In ~/music/site'], answer: 0, html: false,
    why: 'Two dots go up from <code>site</code> to your home folder. From there the path goes into <code>music</code>.' },
  { type: 'mcq', ask: 'How many folders does this make?', code: 'mkdir summer photos',
    options: ['Two', 'One', 'None', 'Three'], answer: 0, html: false,
    why: 'A space separates names. For one folder, write <code>"summer photos"</code> in quotes.' },
  { type: 'mcq', ask: 'Which one can you not undo?',
    options: ['rm draft.txt', 'ls draft.txt', 'cat draft.txt', 'pwd'], answer: 0, html: false,
    why: '<code>rm</code> removes the file for good. The other three only look.' },
  { type: 'mcq', ask: 'notes.txt holds ten lines. What is in it after this?', code: 'echo "Hello" > notes.txt',
    options: ['Only Hello', 'The ten lines and Hello', 'The ten lines', 'Nothing'], answer: 0, html: false,
    why: 'One <code>&gt;</code> replaces what was there. Two, <code>&gt;&gt;</code>, add at the end.' },
  { type: 'fill', ask: 'Make a folder, go into it, and make an empty file.', code: '{{1}} blog\n{{2}} blog\n{{3}} index.html',
    blanks: ['mkdir', 'cd', 'touch'] },
  { type: 'fill', ask: 'Rename a.txt to b.txt, then remove the folder old and all it holds.', code: '{{1}} a.txt b.txt\nrm {{2}} old',
    blanks: ['mv', '-r'] },
  { type: 'match', ask: 'Match each sign to its place',
    pairs: { '~': 'your home folder', '..': 'one folder up', '.': 'the folder you are in', '/': 'separates the names in a path' } }
];
