/* Authored quiz bank — Web Studio · HTML: Tables and forms. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['html-intermediate'] = [
  { type: 'mcq', ask: 'How many columns does this table have?', code: '<table>\n  <tr><td>Mon</td><td>20</td></tr>\n  <tr><td>Tue</td><td>35</td></tr>\n  <tr><td>Wed</td><td>15</td></tr>\n</table>',
    options: ['2', '3', '6', 'None: there is no column element'], answer: 0, html: false,
    why: 'Three rows with two cells each. The columns are the cells that line up.' },
  { type: 'mcq', ask: 'Which data is a good fit for a table?',
    options: ['Bus times by stop and hour', 'A photo beside a paragraph', 'A page menu', 'One long story'], answer: 0, html: false,
    why: 'A bus time needs both its stop and its hour to make sense. Placing a photo or a menu is a job for CSS.' },
  { type: 'mcq', ask: 'A tap on the words "Your name" does not move to the field. What fixes it?', code: '<label>Your name</label>\n<input type="text" id="name" name="name">',
    options: ['Add for="name" to the label', 'Add id="name" to the label', 'Move the label below the field', 'Add a placeholder to the input'], answer: 0, html: false,
    why: 'The label’s <code>for</code> must hold the field’s <code>id</code>. An id may appear only once on a page, so the label cannot use it too.' },
  { type: 'mcq', ask: 'What does type="email" give you that type="text" does not?',
    options: ['A check that the text is shaped like an email address', 'Proof that the address exists', 'An email sent when the form is submitted', 'A hidden field'], answer: 0, html: false,
    why: 'The browser checks the shape only. It cannot know if anyone reads mail at that address.' },
  { type: 'mcq', ask: 'Why use a label as well as a placeholder?',
    options: ['The placeholder disappears when you type', 'Placeholders are not allowed in forms', 'A label makes the field required', 'The label sets the field’s name'], answer: 0, html: false,
    why: 'Once there is text in the field, a placeholder is gone and nobody can check what the field was for.' },
  { type: 'fill', ask: 'Complete the heading row.', code: '<thead>\n  <{{1}}>\n    <{{2}} scope="col">Book</th>\n    <th {{3}}="col">Pages</th>\n  </tr>\n</thead>',
    blanks: ['tr', 'th', 'scope'] },
  { type: 'fill', ask: 'Connect the label and the field.', code: '<label {{1}}="email">Your email</label>\n<input type="{{2}}" {{3}}="email" name="email">',
    blanks: ['for', 'email', 'id'] },
  { type: 'match', ask: 'Match each piece to its job',
    pairs: { 'caption': 'the title of a table', 'tbody': 'the group of data rows', 'label': 'the visible name of a field', 'name': 'what a value is called when it is sent' } }
];
