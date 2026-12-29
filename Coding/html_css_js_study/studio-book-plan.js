/* studio-book-plan.js: the plan for the Web Studio learning book (Phase 5 shelf).
 * One chapter per course-index section that teaches a topic (data/course-index.js), grouped into parts.
 * A chapter with `lesson` points at an integrated lesson in studio-lessons.js (written); every other chapter is
 * planned: its title is the course section's title until the chapter is written. Boss Level sections are
 * projects. Course intro, one-entry overviews, the bonus Q&A and Next steps have no chapter.
 * State on the shelf: planned, written (open it), started (a part read or a saved place), read (Mark lesson read).
 * Check with: node Coding/html_css_js_study/tools/check-lessons.cjs */
window.WEB_STUDIO_BOOK = {
  parts: [
    { id: 'structure', title: 'Structure', subtitle: 'HTML', chapters: [
      { id: 'html-elements', section: 2, lesson: 'html' },
      { id: 'html-intermediate', section: 3, lesson: 'html-intermediate' }
    ] },
    { id: 'presentation', title: 'Presentation', subtitle: 'CSS', chapters: [
      { id: 'css-spacing', section: 4, lesson: 'css' },
      { id: 'css-intermediate', section: 5, lesson: 'css-intermediate' },
      { id: 'bootstrap', section: 6, lesson: 'bootstrap' },
      { id: 'bootstrap-intermediate', section: 7, lesson: 'bootstrap-intermediate' },
      { id: 'web-design', section: 8, lesson: 'web-design' }
    ] },
    { id: 'behaviour', title: 'Behaviour', subtitle: 'JavaScript', chapters: [
      { id: 'js-basics', section: 9, lesson: 'js-basics' },
      { id: 'js-intermediate', section: 10, lesson: 'js-intermediate' },
      { id: 'js-events', section: 11, lesson: 'js' },
      { id: 'js-dom-advanced', section: 13, lesson: 'js-dom-advanced' },
      { id: 'jquery', section: 14, lesson: 'jquery' }
    ] },
    { id: 'tools', title: 'Tools', subtitle: 'Command line and Git', chapters: [
      { id: 'command-line', section: 16, lesson: 'command-line' },
      { id: 'git', section: 21, lesson: 'git' }
    ] },
    { id: 'back-end', title: 'The back end', subtitle: 'Node, APIs and databases', chapters: [
      { id: 'node', section: 18, lesson: 'node' },
      { id: 'express', section: 19, lesson: 'express' },
      { id: 'apis', section: 20, lesson: 'apis' },
      { id: 'ejs', section: 22, lesson: 'ejs' },
      { id: 'sql', section: 25, lesson: 'sql' },
      { id: 'mongodb', section: 26, lesson: 'mongodb' },
      { id: 'mongoose', section: 27, lesson: 'mongoose' },
      { id: 'full-stack', section: 28, lesson: 'full-stack' },
      { id: 'deploying', section: 29, lesson: 'deploying' },
      { id: 'rest-api', section: 31, lesson: 'rest-api' },
      { id: 'auth', section: 32 }
    ] },
    { id: 'react', title: 'Interfaces', subtitle: 'React', chapters: [
      { id: 'react', section: 33 }
    ] },
    { id: 'projects', title: 'Projects', subtitle: 'The four Boss Level challenges', chapters: [
      { id: 'dicee', section: 12, project: true },
      { id: 'simon', section: 15, project: true },
      { id: 'blog', section: 23, project: true },
      { id: 'blog-upgrade', section: 30, project: true }
    ] }
  ]
};
