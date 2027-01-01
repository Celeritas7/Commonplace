/* Authored quiz bank — Lesson 7.6 · Regular expressions. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 2, ask: "What does this print?", code: "import re\nprint(re.findall(r\"\\d+\", \"M8 x 40, 12 pcs\"))", options: ["['8', '40', '12']", "['8', '4', '0', '1', '2']", "[8, 40, 12]", "['M8', '40', '12']"], answer: 0, html: false, why: "<code>+</code> takes all the digits in a row. They are still strings." },
  { type: "mcq", sec: 5, ask: "What does this print?", code: "import re\nprint(re.findall(r\"<.+>\", \"<a> and <b>\"))", options: ["['<a> and <b>']", "['<a>', '<b>']", "['a', 'b']", "[]"], answer: 0, html: false, why: "<code>+</code> is greedy, so it runs to the last bracket." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "import re\nm = re.search(r\"(\\d+)-(\\d+)\", \"pages 12-15\")\nprint(m.group(2))", options: ["15", "12", "12-15", "2"], answer: 0, html: false, why: "Groups are counted from the left, starting at 1." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "import re\nprint(re.sub(r\"\\s+\", \"-\", \"a  b   c\"))", options: ["a-b-c", "a--b---c", "a-b   c", "abc"], answer: 0, html: false, why: "One or more spaces in a row are replaced by a single dash." },
  { type: "mcq", sec: 6, ask: "What does <code>re.search</code> give when nothing fits?", options: ["None", "An empty string", "False", "It raises ValueError"], answer: 0, html: false, why: "So check with <code>if m:</code> before you use it." },
  { type: "fill", sec: 3, ask: "Find the year in a file name, if there is one.", code: "m = re.{{1}}(r\"(\\d{4})\", name)\nif m:\n    print(m.{{2}}(1))", blanks: ["search", "group"] },
  { type: "match", sec: 2, ask: "Match each symbol to its meaning", pairs: {"\\d": "one digit", "\\s": "one space, tab or newline", "+": "one or more", "?": "none or one"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_7_6.js';   // questions that change each time
