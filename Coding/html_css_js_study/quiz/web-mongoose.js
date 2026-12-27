/* Authored quiz bank — Web Studio · Mongoose. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['mongoose'] = [
  { type: 'mcq', ask: 'What does Mongoose add to MongoDB?',
    options: ['A plan for your data, checked on the way in', 'A faster disk', 'A page design', 'A second language'], answer: 0, html: false,
    why: 'MongoDB takes anything. A schema says which fields, types and rules you want.' },
  { type: 'mcq', ask: 'Which collection belongs to this model?', code: 'const Song = mongoose.model("Song", songSchema);',
    options: ['songs', 'Song', 'songSchema', 'mongoose'], answer: 0, html: false,
    why: 'Mongoose makes the name small and plural.' },
  { type: 'mcq', ask: 'The schema says seconds: Number. You create a song with seconds: "90". What is saved?',
    options: ['The number 90', 'The text "90"', 'Nothing', '0'], answer: 0, html: false,
    why: 'Mongoose turns a value into the right type when it can. For <code>"long"</code> it would refuse.' },
  { type: 'mcq', ask: 'You send a field that is not in the schema. What happens?',
    options: ['It is left out', 'It is saved anyway', 'The program stops', 'The schema grows'], answer: 0, html: false,
    why: 'Add it to the schema if you want to keep it.' },
  { type: 'mcq', ask: 'How do you make updateOne check the rules too?',
    options: ['Add { runValidators: true }', 'Write the rule twice', 'Restart the server', 'It always does'], answer: 0, html: false,
    why: 'By default, rules such as <code>min</code> are checked only when you create or save.' },
  { type: 'fill', ask: 'A name must be there, and a score starts at 0.', code: 'name: { type: String, {{1}}: true },\nscore: { type: Number, {{2}}: 0 }',
    blanks: ['required', 'default'] },
  { type: 'fill', ask: 'Show the reason when a song is refused.', code: '{{1}} {\n  await Song.create(form);\n} {{2}} (error) {\n  show(error.errors.name.{{3}});\n}',
    blanks: ['try', 'catch', 'message'] },
  { type: 'match', ask: 'Match each word to its meaning',
    pairs: { 'schema': 'the plan', 'model': 'the tool made from the plan', 'enum': 'only values from a list', 'embedding': 'one thing kept inside another' } }
];
