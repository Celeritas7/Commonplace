/* Authored quiz bank — Lesson 7.4 · collections. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 2, ask: "What does this print?", code: "from collections import Counter\nc = Counter([\"bolt\", \"nut\", \"bolt\"])\nprint(c[\"bolt\"], c[\"pin\"])", options: ["2 0", "2 None", "KeyError", "1 0"], answer: 0, html: false, why: "A missing key counts as 0 in a <code>Counter</code>." },
  { type: "mcq", sec: 5, ask: "What does this print?", code: "from collections import defaultdict\nd = defaultdict(list)\nd[\"x\"]\nprint(len(d))", options: ["1", "0", "KeyError", "None"], answer: 0, html: false, why: "Reading a missing key creates it." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "from collections import deque\nq = deque(maxlen=2)\nfor n in [1, 2, 3]:\n    q.append(n)\nprint(list(q))", options: ["[2, 3]", "[1, 2]", "[1, 2, 3]", "IndexError"], answer: 0, html: false, why: "The oldest falls off when the third one comes in." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "from collections import Counter\nprint(dict(Counter(a=5, b=2) - Counter(a=3, b=4)))", options: ["{'a': 2}", "{'a': 2, 'b': -2}", "{'a': 2, 'b': 0}", "TypeError"], answer: 0, html: false, why: "Subtracting counters keeps only what is above zero." },
  { type: "mcq", sec: 6, ask: "Why does <code>defaultdict(list())</code> fail?", options: ["It gets a finished list, not the way to make one", "list() is always empty", "defaultdict only takes int", "The brackets must be square"], answer: 0, html: false, why: "Pass <code>list</code> alone, with no brackets." },
  { type: "fill", sec: 3, ask: "Group files by ending.", code: "groups = {{1}}(list)\nfor f in files:\n    groups[f.split(\".\")[-1]].{{2}}(f)", blanks: ["defaultdict", "append"] },
  { type: "match", sec: 2, ask: "Match the job to the container", pairs: {"how many of each": "Counter", "put things in groups": "defaultdict(list)", "keep the last ten": "deque(maxlen=10)"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_7_4.js';   // questions that change each time
