/* Authored quiz bank — Lesson 1.1 · Variables and names. Format: _lib/quiz/README.md */
window.CP_QUIZ_BANK = [
  { type: 'mcq', sec: 5, ask: 'What does this print?', code: 'a = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)',
    options: ['[1, 2, 3, 4]', '[1, 2, 3]', '[4]', 'NameError'], answer: 0, html: false,
    why: '<code>b = a</code> ties a second name to the <i>same</i> list; append changes it in place, so both names see it.' },
  { type: 'mcq', sec: 7, ask: 'What does this print?', code: 'a = [1, 2]\nb = a\na = [9, 9]\nprint(b)',
    options: ['[1, 2]', '[9, 9]', '[1, 2, 9, 9]', 'None'], answer: 0, html: false,
    why: '<code>a = [9, 9]</code> re-ties <code>a</code> to a new list. <code>b</code> still points at the old one.' },
  { type: 'mcq', sec: 2, ask: 'Where does the <b>type</b> live in Python?', options: ['On the object', 'On the name', 'On both, and they must agree', 'Nowhere until runtime checks it'], answer: 0,
    why: 'A name has no type; <code>type(x)</code> asks the object the name currently points to.' },
  { type: 'mcq', sec: 6, ask: 'After <code>list = [1, 2, 3]</code>, why does <code>list(range(5))</code> fail?',
    options: ["The name <code>list</code> now points at your list, shadowing the built-in", 'range cannot be converted to a list', 'Lists cannot hold ranges', 'Python forbids reusing names'], answer: 0,
    why: "It raises <code>TypeError: 'list' object is not callable</code>. Avoid naming variables list, str, sum, type or id." },
  { type: 'mcq', sec: 6, ask: 'Which of these leaves two names pointing at two <i>different</i> lists with equal contents?',
    options: ['a = [1, 2]; b = a.copy()', 'a = [1, 2]; b = a', 'a = b = [1, 2]', 'a = [1, 2]; b = a; b += []'], answer: 0, html: false,
    why: '<code>copy()</code> makes a new list. The others all share one list (<code>+=</code> on a list mutates in place).' },
  { type: 'fill', sec: 3, ask: 'Ask the object what it is.', code: 'name = 42\nprint({{1}}(name))   # <class \'int\'>', blanks: ['type'] },
  { type: 'fill', sec: 5, ask: 'Make b a separate list, not a second tag.', code: 'a = [1, 2, 3]\nb = a.{{1}}()\nb.append(4)\nprint(a)   # [1, 2, 3]', blanks: [{ a: 'copy' }] },
  { type: 'fill', sec: 2, ask: 'Complete the mental model.', text: 'A name has no {{1}}; the object does. b = a does not {{2}} — it ties a second tag to the same object.', blanks: ['type', { a: 'copy', alt: ['duplicate', 'clone'] }] },
  { type: 'mcq', sec: 3, ask: 'What does this print?', code: 'x = 5\ny = x\nx = 7\nprint(y)',
    options: ['5', '7', 'None', 'NameError'], answer: 0, html: false,
    why: '<code>x = 7</code> re-ties <code>x</code> to a new object. <code>y</code> was tied to 5 and is untouched.' },
  { type: 'match', sec: 3, ask: 'Match each line to what it does',
    pairs: { 'x = 5': 'tie x to the integer 5', 'y = x': 'tie y to the same object as x', 'nums.append(4)': 'add 4 to the list nums, in place', 'type(x)': 'ask the object x points to for its type' } },
  { type: 'match', sec: 6, ask: 'Match the mistake to its symptom',
    pairs: { 'Expecting b = a to copy a list': 'changing b also changes a', 'Shadowing a built-in like list': "'list' object is not callable",
      'Defining a name only inside an if': 'NameError when the branch did not run', '"3" + 4': 'TypeError' } }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_1_1.js';   // questions that change each time
