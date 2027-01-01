/* Authored quiz bank — Lesson 7.7 · Scripts that behave. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 2, ask: "What does this print?", code: "import argparse\np = argparse.ArgumentParser()\np.add_argument(\"folder\")\np.add_argument(\"--width\", type=int, default=800)\na = p.parse_args([\"photos\"])\nprint(a.folder, a.width)", options: ["photos 800", "photos None", "photos 0", "An error, because --width is missing"], answer: 0, html: false, why: "An option that is left out gets its default." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "import argparse\np = argparse.ArgumentParser()\np.add_argument(\"--dry-run\", action=\"store_true\")\nprint(p.parse_args([]).dry_run)", options: ["False", "True", "None", "It raises an error"], answer: 0, html: false, why: "A switch is False unless it is there. The dash becomes an underscore." },
  { type: "mcq", sec: 5, ask: "The level is WARNING. Which messages are shown?", code: "logging.debug(\"one\")\nlogging.info(\"two\")\nlogging.error(\"three\")", options: ["three", "one and two", "one, two and three", "none of them"], answer: 0, html: false, why: "The level is a lower limit, and error is above warning." },
  { type: "mcq", sec: 6, ask: "Which exit code means that the script worked?", options: ["0", "1", "-1", "200"], answer: 0, html: false, why: "Anything else means that it failed." },
  { type: "mcq", sec: 6, ask: "You are inside an <code>except</code>. Which call also writes the traceback?", options: ["log.exception(\"it failed\")", "log.error(\"it failed\")", "print(\"it failed\")", "log.debug(\"it failed\")"], answer: 0, html: false, why: "It logs at error level and adds the full traceback." },
  { type: "fill", sec: 3, ask: "The last lines of a script that can also be imported.", code: "if __name__ == \"{{1}}\":\n    sys.{{2}}(main())", blanks: ["__main__", "exit"] },
  { type: "match", sec: 2, ask: "Match each module to its job", pairs: {"argparse": "reads and checks the options", "logging": "messages with a level", "sys": "the exit code and the raw command line"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_7_7.js';   // questions that change each time
