/* Many listeners, callbacks, objects, switch and the keyboard: course section 13. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="sounds">\n  <h1>Night sounds</h1>\n  <button type="button" data-key="o">Owl (o)</button>\n  <button type="button" data-key="r">Rain (r)</button>\n  <button type="button" data-key="t">Train (t)</button>\n  <p id="now">Press a button or a key.</p>\n</main>';
  const css = '.sounds button {\n  margin: 0 4px 8px 0;\n  padding: 8px 14px;\n  border: 2px solid #35507a;\n  border-radius: 8px;\n  background: #eef3fb;\n  color: #1c2f4d;\n}\n\n#now {\n  font-size: 20px;\n  font-weight: bold;\n}';
  const js = body => '// One object for each sound, found by its key.\nconst sounds = {\n  o: { name: "Owl", says: "hoo" },\n  r: { name: "Rain", says: "patter" },\n  t: { name: "Train", says: "clack" }\n};\n\n// Show one sound. This function is finished: call it with a key, such as play("o").\nfunction play(key) {\n  const sound = sounds[key];\n  if (sound) {\n    document.querySelector("#now").textContent = sound.name + ": " + sound.says;\n  }\n}\n\nconst buttons = document.querySelectorAll(".sounds button");\n\n' + body;

  window.WebStudioLessons.add('js-dom-advanced', {
    chapter: {
      file: 'js', name: 'JavaScript', short: 'Keys and callbacks', marker: 'class="sounds"', focus: 'buttons[0]',
      label: '11 / JAVASCRIPT AND THE PAGE', title: 'Hand a function to the browser.',
      sampleTitle: 'Buttons, keys and callbacks',
      objective: 'Give many buttons one behaviour, answer key presses, and keep related facts together in an object.',
      sourceNote: 'Follows the topic list of course Section 13 and was checked against MDN. There is no separate study book for this section, so its transcript has not been reviewed. The course builds a drum kit; Night sounds is an original example. It shows words in place of audio, because the preview cannot load sound files.',
      sources: [
        { label: 'MDN · addEventListener', url: 'https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener' },
        { label: 'MDN · querySelectorAll', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelectorAll' },
        { label: 'MDN · keydown', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Element/keydown_event' },
        { label: 'MDN · Object basics', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Object_basics' },
        { label: 'MDN · switch', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/switch' },
        { label: 'MDN · setTimeout', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout' }
      ],
      taskTitle: 'Give Rain its sound.', taskText: 'In script.js, copy the buttons[0] line and change it for Rain: buttons[1] and play("r"). Run the preview and press both.',
      challengeTitle: 'Every button, every key.', challengeText: 'Use one loop for all the buttons, and let the keys o, r and t play the same sounds.',
      parts: [
        '<p>One button needs one listener. What about ten buttons, or the whole keyboard?</p><p>Copying the same lines ten times works, until you have to change them.</p>' +
        codeBlock('for (let i = 0; i < buttons.length; i++) {\n  buttons[i].addEventListener("click", handleClick);\n}', 'script.js') +
        '<p>Look at <code>handleClick</code>. It is a function, but there are no brackets after it. You are not running it. You are handing it over.</p>' +
        principle('A function is a value too. You can store it, pass it on, and let something else call it later.') +
        '<p>In this chapter you finish a small board of night sounds.</p>',

        '<p>A function you hand over, to be called later, is a <strong>callback</strong>.</p>' +
        model([['greet', 'The function itself,<br>handed over'], ['greet()', 'Runs it now and<br>gives its answer']]) +
        '<p>A function that receives another function is called a <strong>higher-order function</strong>. <code>addEventListener</code> is one. You already use it.</p>' +
        '<p>When the browser calls your function, it passes in an <strong>event object</strong> that says what happened.</p>' +
        '<ul><li><code>event.currentTarget</code> is the element you put the listener on.</li><li><code>event.key</code> is the key that was pressed, such as <code>"a"</code> or <code>"Enter"</code>.</li></ul>' +
        '<p>An <strong>object</strong> keeps facts about one thing together. Each fact is a <strong>property</strong>, and you reach it with a dot.</p>' +
        codeBlock('const owl = {\n  name: "Owl",\n  says: "hoo",\n  call: function () { return "Hoo, hoo"; }\n};\n\nowl.name    // "Owl"\nowl.call()  // "Hoo, hoo"', 'script.js', false) +
        '<p>A function inside an object is a <strong>method</strong>. So <code>document.querySelector()</code> is a method of the object <code>document</code>.</p>',

        '<p>First, find every button and give each one the same callback.</p>' +
        codeBlock('const buttons = document.querySelectorAll(".sounds button");\n\nfor (let i = 0; i < buttons.length; i++) {\n  buttons[i].addEventListener("click", (event) => {\n    play(event.currentTarget.dataset.key);\n  });\n}', 'script.js') +
        '<ol><li><code>querySelectorAll</code> gives a list of all matches. <code>querySelector</code> gives only the first.</li><li>The loop puts one listener on each button.</li><li><code>dataset.key</code> reads the attribute <code>data-key</code> from the HTML. So each button knows its own sound.</li></ol>' +
        '<p>For the keyboard, listen to the whole document.</p>' +
        codeBlock('document.addEventListener("keydown", (event) => {\n  play(event.key);\n});', 'script.js', false) +
        '<p>To choose between several exact values, you can use <code>switch</code>. It reads more easily than a long chain of <code>else if</code>.</p>' +
        codeBlock('switch (event.key) {\n  case "o":\n    text = "Owl";\n    break;\n  case "r":\n    text = "Rain";\n    break;\n  default:\n    text = "No sound";\n}', 'script.js', false) +
        '<p><code>break</code> leaves the switch. <code>default</code> catches everything else.</p>',

        '<p>This lesson has its own page. The function <code>play</code> is finished. Only the Owl button is connected.</p>' +
        task('Give Rain its sound.', 'Copy the <code>buttons[0]</code> line. In the copy, use <code>buttons[1]</code> and <code>play("r")</code>. Run the preview and press Owl, then Rain.') +
        '<p>It works, but a third button needs a third copy. You will replace all of them with one loop.</p>' +
        '<p>Two things you can add on a real page:</p>' +
        codeBlock('// Play a sound file\nconst audio = new Audio("owl.mp3");\naudio.play();\n\n// Light a button up for a moment\nbutton.classList.add("lit");\nsetTimeout(() => {\n  button.classList.remove("lit");\n}, 200);', 'script.js', false) +
        '<p><code>setTimeout</code> takes a callback too, and calls it after 200 milliseconds. The preview here cannot load sound files, so this page shows words.</p>',

        '<p>Look closely at the last line. Nobody presses the button.</p>' +
        codeBlock('function greet() {\n  console.log("Hello");\n}\n\nbutton.addEventListener("click", greet());', 'script.js', false) + '<p><strong>What happens when the page loads?</strong></p>',

        '<h3>Calling it by accident</h3>' + codeBlock('button.addEventListener("click", play("o"));        // runs now\nbutton.addEventListener("click", () => play("o"));  // runs on a click', 'script.js', false) +
        '<p>When the function needs a value, wrap the call in a small function.</p>' +
        '<h3>One listener on a whole list</h3><p><code>buttons.addEventListener</code> is not a function. The list is not a button. Go through it with a loop.</p>' +
        '<h3>Forgetting break</h3><p>Without <code>break</code>, a <code>switch</code> carries on into the next case and runs that as well.</p>' +
        '<h3>Capital letters</h3><p>With Shift or Caps Lock on, <code>event.key</code> is <code>"O"</code>, not <code>"o"</code>. Use <code>event.key.toLowerCase()</code> if both should work.</p>' +
        '<h3>Keys with no other way</h3><p>A phone or tablet may have no keyboard. Always keep a button that does the same.</p>',

        '<p>Connect the whole board.</p>' +
        task('Every button, every key', 'Replace the single listener with a loop, so every button plays its own <code>data-key</code>. Then let the keys o, r and t do the same. Any other key should change nothing.', 'challenge') +
        hint('Give me a hint', '<p>Both callbacks do one thing: call <code>play</code> with a key. Only the place it comes from is different. One reads <code>event.currentTarget.dataset.key</code>, the other <code>event.key</code>.</p>') +
        hint('Show one possible answer', codeBlock('for (let i = 0; i < buttons.length; i++) {\n  buttons[i].addEventListener("click", (event) => {\n    play(event.currentTarget.dataset.key);\n  });\n}\n\ndocument.addEventListener("keydown", (event) => {\n  play(event.key);\n});', 'script.js', false)) +
        '<p>To try the keys yourself, press inside the result first, so the keyboard belongs to that page. On a tablet without a keyboard, <strong>Check exercise</strong> tries the keys for you.</p>',

        '<ul><li><code>greet</code> is the function. <code>greet()</code> runs it now.</li><li><code>querySelectorAll</code> gives a list. Loop over it to add a listener to each.</li><li>The event object tells you which element and which key.</li><li>An object groups facts under names. <code>switch</code> chooses between exact values.</li></ul>' +
        principle('Write what should happen once. Then connect it to as many buttons and keys as you like.') +
        '<p>To add a fourth sound now, you need one line in the object and one button in the HTML.</p>'
      ],
      prediction: { options: ['Hello appears once, straight away', 'Nothing, until a click', 'Hello appears on every click'], answer: 0, correct: 'Yes. The brackets run greet at once. Its answer, undefined, is handed over, so clicks do nothing.', wrong: 'Look at the brackets after greet. Who is calling it, and when?' },
      quiz: [
        { q: 'Which line runs save on each click?', a: ['b.addEventListener("click", save());', 'b.addEventListener("click", save);', 'b.addEventListener(save, "click");'], correct: 1, why: 'Hand over the function by its name. Brackets would run it straight away.' },
        { q: 'What does querySelectorAll("li") give you?', a: ['The first li', 'The number of li elements', 'A list of every li'], correct: 2, why: 'It gives a list you can go through with a loop.' },
        { q: 'const book = { title: "Sea", pages: 90 }; How do you read the pages?', a: ['book.pages', 'pages.book', 'book(pages)'], correct: 0, why: 'The object comes first, then a dot, then the name of the property.' },
        { q: 'In a keydown callback, what is event.key?', a: ['The element that was pressed', 'The key that was pressed', 'The time of the press'], correct: 1, why: 'It is text such as "a", "Enter" or "ArrowUp".' },
        { q: 'What does break do in a switch?', a: ['It stops the whole script', 'It goes to the next case', 'It leaves the switch'], correct: 2, why: 'Without it, the next case would run too.' }
      ]
    },

    drills: {
      match: { ask: 'Hand it over, or run it now?', choices: ['Hands the function over', 'Runs it now'],
        rows: [{ term: 'play', answer: 0 }, { term: 'play("o")', answer: 1 }, { term: '() => play("o")', answer: 0 }, { term: 'play()', answer: 1 }],
        why: 'Brackets after the name run it. The arrow form is a new small function, so it waits too.' },
      drills: [
        { name: 'no-brackets', title: 'Hand it over without brackets',
          concept: 'A callback is given by its <b>name</b>. The browser adds the brackets later.',
          d1: { kind: 'Fill the blank', ask: 'Call openMenu when the button is clicked.', code: 'button.{{1}}("{{2}}", {{3}});',
            blanks: [{ a: 'addEventListener', lures: ['querySelector'] }, { a: 'click', lures: [] }, { a: 'openMenu', lures: ['openMenu()'] }],
            why: '<code>openMenu()</code> would open the menu while the page loads.' },
          d2: { kind: 'Spot the bug', ask: 'The message appears at once, not after two seconds. Why?', code: 'setTimeout(showMessage(), 2000);',
            options: ['2000 is too short.', 'The brackets run showMessage straight away.', 'setTimeout needs a button.'], answer: 1,
            why: 'Write <code>setTimeout(showMessage, 2000);</code>.' } },
        { name: 'every-button', title: 'One loop for every button',
          concept: 'Get the <b>list</b>, then add a listener to <b>each one</b>.',
          d1: { kind: 'Fill the blank', ask: 'Give every card the same callback.', code: 'const cards = document.{{1}}(".card");\nfor (let i = 0; i < cards.length; i++) {\n  {{2}}.addEventListener("click", openCard);\n}',
            blanks: [{ a: 'querySelectorAll', lures: ['querySelector'] }, { a: 'cards[i]', lures: ['cards'] }],
            why: '<code>cards</code> is the whole list. <code>cards[i]</code> is one card.' },
          d2: { kind: 'Spot the bug', ask: 'Only the first button works. Why?', code: 'const button = document.querySelector(".key");\nbutton.addEventListener("click", handleKey);',
            options: ['querySelector finds only the first match.', 'handleKey needs brackets.', 'Classes cannot be clicked.'], answer: 0,
            why: 'Use <code>querySelectorAll</code> and a loop.' } },
        { name: 'which-key', title: 'Which key was it?',
          concept: 'The browser passes in an <b>event</b>. Its <code>key</code> says which one.',
          d1: { kind: 'Fill the blank', ask: 'Close the window when Escape is pressed.', code: 'document.addEventListener("{{1}}", (event) => {\n  if ({{2}} === "Escape") {\n    closeWindow();\n  }\n});',
            blanks: [{ a: 'keydown', lures: ['click'] }, { a: 'event.key', lures: ['key.event'] }],
            why: '<code>keydown</code> fires when a key goes down, and <code>event.key</code> holds its name.' },
          d2: { kind: 'Spot the bug', ask: 'Pressing u shows "Down". Why?', code: 'switch (event.key) {\n  case "u":\n    text = "Up";\n  case "d":\n    text = "Down";\n}',
            options: ['The keys are in the wrong order.', 'switch works only with numbers.', 'A break is missing after "Up".'], answer: 2,
            why: 'Without <code>break</code> it falls into the next case and changes the text again.' } }
      ]
    },

    exercise: {
      id: 'js-night-sounds', title: 'Every button, every key',
      goal: 'In script.js, use one loop so every button plays its own data-key. Then let the keys o, r and t play the same sounds. Any other key must change nothing.',
      hints: [
        'Write for (let i = 0; i < buttons.length; i++) and add the listener to buttons[i] inside it. Remove the single buttons[0] line.',
        'In the click callback, take the event: (event) => { … }. The key for that button is event.currentTarget.dataset.key.',
        'For the keyboard, use document.addEventListener("keydown", (event) => { play(event.key); }); outside the loop. play already ignores keys it does not know.'
      ],
      starter: { html: html, css: css, js: js('// Only the owl works. Replace this line with one loop for every button.\nbuttons[0].addEventListener("click", () => play("o"));\n\n// Then listen for keys here.\n') },
      solution: { html: html, css: css, js: js('for (let i = 0; i < buttons.length; i++) {\n  buttons[i].addEventListener("click", (event) => {\n    play(event.currentTarget.dataset.key);\n  });\n}\n\ndocument.addEventListener("keydown", (event) => {\n  play(event.key);\n});\n') },
      checks: [
        { id: 'ready', sel: '.sounds #now', op: 'text', eq: 'Press a button or a key.', expect: 'Press a button or a key.', label: 'The board waits', why: 'If a sound shows before any press, a function was called instead of handed over. Look for brackets.' },
        { id: 'rain', sel: '.sounds #now', op: 'text', run: [['click', '.sounds [data-key="r"]']], eq: 'Rain: patter', expect: 'Rain: patter', label: 'The Rain button', why: 'Every button needs a listener. Use the loop, and read the data-key of the button that was pressed.' },
        { id: 'train', sel: '.sounds #now', op: 'text', run: [['click', '.sounds [data-key="t"]']], eq: 'Train: clack', expect: 'Train: clack', label: 'The Train button', why: 'The loop must reach the last button: i < buttons.length.' },
        { id: 'key', sel: '.sounds #now', op: 'text', run: [['key', 'o']], eq: 'Owl: hoo', expect: 'Owl: hoo', label: 'The key o', why: 'Listen for keydown on document, and call play with event.key.' },
        { id: 'other', sel: '.sounds #now', op: 'text', run: [['key', 'r'], ['key', 'x']], eq: 'Rain: patter', expect: 'Rain: patter', label: 'The key r, then a key with no sound', why: 'r should show the rain. x has no sound, so the rain should stay. Pass event.key to play, not a fixed letter.' }
      ],
      visualReview: 'Run the preview and press each button. If you have a keyboard, press inside the result and try o, r and t. The words should change at once.'
    }
  });
})();
