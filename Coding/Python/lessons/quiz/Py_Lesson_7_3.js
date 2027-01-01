/* Authored quiz bank — Lesson 7.3 · datetime. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 5, ask: "What does this print?", code: "from datetime import date\ngap = date(2026, 3, 1) - date(2026, 2, 1)\nprint(gap.days)", options: ["28", "30", "31", "1"], answer: 0, html: false, why: "February 2026 has 28 days. Python knows the calendar, so you do not have to." },
  { type: "mcq", sec: 2, ask: "What does this print?", code: "from datetime import date, timedelta\nprint(date(2026, 12, 30) + timedelta(days=3))", options: ["2027-01-02", "2026-12-33", "2027-01-03", "2026-01-02"], answer: 0, html: false, why: "The year changes by itself." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "from datetime import datetime\nt = datetime(2026, 3, 5, 14, 7)\nprint(t.strftime(\"%H:%M %d/%m\"))", options: ["14:07 05/03", "14:03 05/07", "02:07 05/03", "14:7 5/3"], answer: 0, html: false, why: "<code>%M</code> is minutes and <code>%m</code> is the month, both with two digits." },
  { type: "mcq", sec: 6, ask: "Why is there no <code>timedelta(months=1)</code>?", options: ["Months have different lengths", "It is called timemonth", "Months are only for date, not datetime", "It was removed from Python"], answer: 0, html: false, why: "Decide what you mean: 30 days, or the same day next month." },
  { type: "mcq", sec: 3, ask: "Which date format sorts correctly as a file name?", options: ["2026-03-05", "05-03-2026", "5 Mar 2026", "03/05/26"], answer: 0, html: false, why: "The biggest unit comes first, so the order of the letters is the order of the dates." },
  { type: "fill", sec: 3, ask: "Read the time from a log, and print the day and month.", code: "t = datetime.{{1}}(\"2026-03-05\", \"%Y-%m-%d\")\nprint(t.{{2}}(\"%d %b\"))", blanks: ["strptime", "strftime"] },
  { type: "match", sec: 3, ask: "Match each code to its meaning", pairs: {"%Y": "the year", "%m": "the month", "%M": "the minute", "%H": "the hour"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_7_3.js';   // questions that change each time
