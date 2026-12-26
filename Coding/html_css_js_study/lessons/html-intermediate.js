/* Tables and forms: course section 3. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * One file per lesson: the chapter, its drills and its checked exercise. Saved records use the drill names,
 * the exercise ID and the order of parts and answers, so keep them once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const css = '.log {\n  max-width: 420px;\n}\n\ntable {\n  border-collapse: collapse;\n}\n\nth, td {\n  border: 1px solid #b9c7d3;\n  padding: 8px 12px;\n  text-align: left;\n}\n\nlabel, input {\n  display: block;\n  margin-bottom: 8px;\n}';
  const table = rows => '  <table>\n    <caption>Books this month</caption>\n    <thead>\n      <tr>\n        <th scope="col">Book</th>\n        <th scope="col">Pages</th>\n      </tr>\n    </thead>\n    <tbody>\n' + rows.map(([a, b]) => '      <tr>\n        <td>' + a + '</td>\n        <td>' + b + '</td>\n      </tr>\n').join('') + '    </tbody>\n  </table>\n';
  const form = '  <form>\n    <label for="email">Your email</label>\n    <input type="email" id="email" name="email" required>\n    <button type="submit">Send me the list</button>\n  </form>\n';
  const page = (rows, end) => '<main class="log">\n  <h1>Reading log</h1>\n' + table(rows) + end + '</main>';

  window.WebStudioLessons.add('html-intermediate', {
    chapter: {
      file: 'html', name: 'HTML', short: 'Tables and forms', marker: 'class="log"', focus: '<td>',
      label: '02 / HTML TABLES AND FORMS', title: 'Give data rows, and questions fields.',
      sampleTitle: 'Tables and forms',
      objective: 'Build a table people can read across, and a form whose fields know their own names.',
      sourceNote: 'Based on the Section 3 study-book topics on tables and forms, checked against MDN. The reading log and its exercises are original examples. Publishing a site is not covered here.',
      sources: [
        { label: 'Section 3 · Intermediate HTML (Drive PDF)', url: 'https://drive.google.com/file/d/18WJxoutwO56PurrZ1mArJsuI6AnQ0uEj/view' },
        { label: 'MDN · table', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/table' },
        { label: 'MDN · label', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/label' },
        { label: 'MDN · form', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form' }
      ],
      taskTitle: 'Add a second book.', taskText: 'Copy the tr inside tbody and change both cells. Run the preview and check that the new row lines up under the headings.',
      challengeTitle: 'Finish the reading log.', challengeText: 'Give the table two books, then add a form with a labelled email field and a button.',
      parts: [
        '<p>Two paragraphs can hold a book and its page count. They cannot line those numbers up.</p><p>A <strong>table</strong> can. It says which value belongs to which heading, for the eye and for a screen reader.</p>' +
        codeBlock('<tr>\n  <td>The Night Sky</td>\n  <td>212</td>\n</tr>', 'index.html') +
        '<p>A <strong>form</strong> does the opposite job. A table shows information; a form asks for it.</p>' +
        principle('Use a table when a value needs both a row and a column to make sense.') +
        '<p>In this chapter you build a reading log: a table of books, then a form that asks for an email address.</p>',

        '<p>HTML has no column element to fill. You write <strong>rows</strong>, from top to bottom, and put cells inside each row. Columns appear because the first cells line up, then the second cells.</p>' +
        model([['<tr>', 'Table row<br>Holds the cells'], ['<th>', 'Heading cell<br>Names a column or row'], ['<td>', 'Data cell<br>Holds one value']]) +
        '<p><code>thead</code> groups the heading row and <code>tbody</code> groups the data rows. The page looks the same without them, but they give CSS and assistive technology something to hold on to.</p>' +
        '<p>A form also has a pair that belongs together: a <code>label</code> and an <code>input</code>.</p>' +
        codeBlock('<label for="email">Your email</label>\n<input type="email" id="email" name="email">', 'index.html', false) +
        '<p>The label’s <code>for</code> matches the input’s <code>id</code>. That match is the connection. Standing next to each other is not enough.</p>',

        '<p>Read the table from the outside in.</p>' + codeBlock(table([['The Night Sky', '212']]).replace(/^ {2}/gm, ''), 'index.html') +
        '<ol><li><code>caption</code> is the table’s title. It comes first inside <code>table</code>.</li><li><code>scope="col"</code> says that a heading names the column below it.</li><li>Each <code>tr</code> has two cells, so the table has two columns.</li></ol><p>Now the form.</p>' +
        codeBlock(form.replace(/^ {2}/gm, ''), 'index.html') +
        '<ul><li><code>type="email"</code> asks for an email address. The browser can check its shape, and a phone can show a keyboard with @.</li><li><code>name</code> is the name the value travels under when the form is sent.</li><li><code>required</code> stops an empty field from being sent.</li></ul><p><code>input</code> has no closing tag. It is a void element, like <code>img</code>.</p>',

        '<p>This lesson has its own page. Open practice shows it, and keeps the study card you made earlier.</p>' +
        task('Add a second book.', 'Copy everything from <code>&lt;tr&gt;</code> to <code>&lt;/tr&gt;</code> inside <code>tbody</code>. Paste it underneath and change both cells.') +
        '<ol><li>Run the preview. The new row should line up with the first.</li><li>Now remove one <code>td</code> from your new row and run again.</li><li>Put it back.</li></ol><p>With a cell missing, the row has a gap at its end. The browser does not guess which value you left out.</p>',

        '<p>Count the rows and the cells before you answer.</p>' +
        codeBlock('<table>\n  <tr>\n    <td>Mon</td>\n    <td>20</td>\n    <td>Kitchen</td>\n  </tr>\n  <tr>\n    <td>Tue</td>\n    <td>35</td>\n    <td>Train</td>\n  </tr>\n</table>', 'prediction.html', false) +
        '<p><strong>What shape is this table?</strong></p>',

        '<h3>A placeholder instead of a label</h3>' + codeBlock('<!-- The hint disappears as soon as you type -->\n<input type="email" placeholder="Your email">\n\n<!-- The label stays, and a tap on it moves to the field -->\n<label for="email">Your email</label>\n<input type="email" id="email" name="email">', 'index.html', false) +
        '<h3>Forgetting name</h3><p>A field without a <code>name</code> looks fine. When the form is sent, its value is left out.</p>' +
        '<h3>Using a table to place things on the page</h3><p>Early websites did this because CSS layout did not exist yet. Today a table is for data. Use CSS to put a picture beside some text.</p>' +
        '<h3>Old styling attributes</h3><p>You may meet <code>border="1"</code> or <code>cellspacing</code> on a table. They are deprecated: browsers still read them, but new pages should use CSS.</p>',

        '<p>Finish the reading log with both halves: the table that shows, and the form that asks.</p>' +
        task('The complete log', 'Give the table two books. Under it, add a form with a label, an email field and a button. Tie the label to the field.', 'challenge') +
        '<p>Tap the label’s words in the preview. If the cursor lands in the field, the two are connected.</p><p>The button will not send anything here. The practice preview blocks sending forms, and a real form also needs somewhere to send its data. That comes with the back end chapters.</p>' +
        hint('Give me a hint', '<p>Choose one word, such as <code>email</code>. Use it in the label’s <code>for</code> and in the input’s <code>id</code>. Set <code>type</code>, <code>name</code> and <code>required</code> on the input too.</p>') +
        hint('Show one possible form', codeBlock(form.replace(/^ {2}/gm, ''), 'index.html', false)),

        '<ul><li>Build a table row by row: <code>tr</code> holds the cells, <code>th</code> names, <code>td</code> holds a value.</li><li><code>caption</code>, <code>thead</code>, <code>tbody</code> and <code>scope</code> say what each piece is for.</li><li>A label’s <code>for</code> must match its input’s <code>id</code>.</li><li><code>type</code> decides what kind of field you get. <code>name</code> decides what its value is called when it is sent.</li></ul>' +
        principle('Every field needs a visible label, and every label needs a field.') +
        '<p>Next, CSS decides how all of this looks.</p>'
      ],
      prediction: { options: ['2 columns and 3 rows', '3 columns and 2 rows', '6 columns and 1 row'], answer: 1, correct: 'Yes. Two tr elements make two rows, and three cells in each make three columns.', wrong: 'Each tr is one row across the page. Count the tr elements first, then the cells inside one of them.' },
      quiz: [
        { q: 'Where do a table’s columns come from?', a: ['A column element you fill from top to bottom', 'The cells in each row lining up', 'The caption'], correct: 1, why: 'You write rows. Columns appear because each row has its cells in the same order.' },
        { q: 'Which element names a column?', a: ['<th>', '<td>', '<tr>'], correct: 0, why: 'th is a heading cell. td holds a value and tr holds a row of cells.' },
        { q: 'What connects a label to its input?', a: ['Being next to each other', 'Having the same class', 'The label’s for matches the input’s id'], correct: 2, why: 'The matching for and id make the connection. A tap on the label then moves to the field.' },
        { q: 'An input has a label, an id and a type, but no name. What happens when the form is sent?', a: ['Its value is left out', 'Its value is sent as "email"', 'The browser shows an error'], correct: 0, why: 'name is what the value is called when it is sent. Without one, there is nothing to send it under.' },
        { q: 'You want a photo to sit beside a paragraph. What should place it?', a: ['A table with one row', 'CSS', 'A form'], correct: 1, why: 'Placing things on the page is CSS’s job. Tables are for data with rows and columns.' }
      ]
    },

    drills: {
      match: { ask: 'What is each element for?', choices: ['A row', 'A heading cell', 'A value', 'The title'],
        rows: [{ term: '<caption>', answer: 3 }, { term: '<tr>', answer: 0 }, { term: '<th>', answer: 1 }, { term: '<td>', answer: 2 }],
        why: 'A caption titles the table. Rows hold cells, and a cell is either a heading or a value.' },
      drills: [
        { name: 'rows-hold-cells', title: 'Rows hold cells',
          concept: 'Write a table one <b>row</b> at a time. Cells go inside the row, never the other way round.',
          d1: { kind: 'Fill the blank', ask: 'Add one row with a book and its pages.', code: '<{{1}}>\n  <{{2}}>The Night Sky</td>\n  <td>212</{{3}}>\n</tr>',
            blanks: [{ a: 'tr', lures: ['table'] }, { a: 'td', lures: ['th'] }, { a: 'td', lures: [] }],
            why: 'The row opens first, then each value gets its own <code>td</code>.' },
          d2: { kind: 'Spot the bug', ask: 'The heading row has two headings. What is wrong with this row?', code: '<tr>\n  <td>The Night Sky, 212</td>\n</tr>',
            options: ['Two values share one cell, so the Pages column is empty.', 'A td cannot hold a number.', 'Nothing: the comma makes a new column.'], answer: 0,
            why: 'Only a new cell makes a new column. Give 212 its own <code>td</code>.' } },
        { name: 'label-for-id', title: 'for points at id',
          concept: 'A label’s <code>for</code> holds the <b>id</b> of its field.',
          d1: { kind: 'Fill the blank', ask: 'Connect the label to the field.', code: '<label {{1}}="city">City</label>\n<input type="text" {{2}}="city" name="city">',
            blanks: [{ a: 'for', lures: ['name'] }, { a: 'id', lures: ['class'] }],
            why: '<code>for</code> on the label, <code>id</code> on the field, and the same word in both.' },
          d2: { kind: 'Spot the bug', ask: 'A tap on the label does nothing. Why?', code: '<label for="email">Your email</label>\n<input type="email" name="email">',
            options: ['The input needs a closing tag.', 'The input has a name but no id, so for="email" finds nothing.', 'Labels cannot be tapped.'], answer: 1,
            why: '<code>for</code> looks for an <code>id</code>, not a <code>name</code>. Add <code>id="email"</code>.' } },
        { name: 'input-type-name', title: 'type is the kind, name is the key',
          concept: '<code>type</code> chooses the kind of field. <code>name</code> is what its value is called when the form is sent.',
          d1: { kind: 'Fill the blank', ask: 'Ask for an email address and send it as "contact".', code: '<input {{1}}="email" id="contact" {{2}}="contact" {{3}}>',
            blanks: [{ a: 'type', lures: ['for'] }, { a: 'name', lures: ['label'] }, { a: 'required', lures: [] }],
            why: 'The type gives the browser’s email check, the name labels the value, and <code>required</code> refuses an empty field.' },
          d2: { kind: 'Spot the bug', ask: 'A password field shows what you type. What is wrong?', code: '<label for="pw">Password</label>\n<input type="text" id="pw" name="password">',
            options: ['The name should be hidden.', 'The label must come after the field.', 'type="text" shows the letters. It should be type="password".'], answer: 2,
            why: 'The name does not change how a field behaves. <code>type="password"</code> masks what is typed.' } }
      ]
    },

    exercise: {
      id: 'html-reading-log', title: 'Finish the reading log',
      goal: 'Give the table two books, with two cells each. Under it, add a form with a label tied to a required email field (id="email", with a name) and a button.',
      hints: [
        'Start with the table. Copy the whole tr inside tbody, paste it below and change the two values.',
        'The form goes after </table> and before </main>. It needs three things inside: a label, an input and a button.',
        'Use for="email" on the label. On the input use type="email" id="email" name="email" required. The button can say anything.'
      ],
      starter: { html: page([['The Night Sky', '212']], ''), css: css, js: '' },
      solution: { html: page([['The Night Sky', '212'], ['A Walk by the Sea', '148']], form), css: css, js: '' },
      checks: [
        { id: 'headings', sel: '.log thead th[scope="col"]', op: 'count', n: 2, expect: '2 found', label: 'Two column headings with scope="col"', why: 'Keep the heading row in thead. Each th names the column below it.' },
        { id: 'rows', sel: '.log tbody tr', op: 'count', n: 2, expect: '2 found', label: 'Two book rows in tbody', why: 'Each book is its own tr inside tbody.' },
        { id: 'cells', sel: '.log tbody tr > td:nth-child(2):last-child', op: 'count', n: 2, expect: '2 found', label: 'Two cells in each book row', why: 'One td for the book and one for its pages, so both columns are filled.' },
        { id: 'filled', sel: '.log tbody td', op: 'words', expect: 'Words in every cell', label: 'No empty cells', why: 'Every cell needs a value between its tags.' },
        { id: 'label', sel: '.log form label[for="email"]', op: 'words', expect: 'A label with words', label: 'A label for the email field', why: 'The label sits inside the form, has words, and its for says email.' },
        { id: 'type', sel: '.log form input#email', op: 'attr', name: 'type', eq: 'email', expect: 'type = email', label: 'An email field with id="email"', why: 'The id must match the label’s for, and type="email" makes it an email field.' },
        { id: 'name', sel: '.log form input#email', op: 'attr', name: 'name', expect: 'A name', label: 'The field has a name', why: 'Without a name, the value is left out when the form is sent.' },
        { id: 'required', sel: '.log form input#email[required]', op: 'exists', expect: 'Required', label: 'The field is required', why: 'Add the word required to the input. It needs no value.' },
        { id: 'button', sel: '.log form button', op: 'words', expect: 'A button with words', label: 'A button inside the form', why: 'A button inside a form submits it, so it needs to be inside and to say what it does.' }
      ],
      visualReview: 'Run the preview. Check that the numbers line up under Pages, and that a tap on the label puts the cursor in the field. The preview does not send forms.'
    }
  });
})();
