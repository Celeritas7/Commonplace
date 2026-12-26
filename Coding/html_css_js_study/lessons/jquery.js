/* jQuery: course section 14. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview runs the real jQuery from vendor/jquery.min.js whenever a script uses $( ).
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="packing">\n  <h1>Packing list</h1>\n  <label for="item">Something to pack</label>\n  <input type="text" id="item" value="Socks">\n  <button id="add" type="button">Add it</button>\n  <div id="list">\n    <button type="button">Toothbrush</button>\n  </div>\n  <p id="count">1 on the list</p>\n</main>';
  const css = '.packing {\n  max-width: 320px;\n}\n\nlabel, input {\n  display: block;\n  margin-bottom: 8px;\n}\n\n#list {\n  margin-top: 16px;\n}\n\n#list button {\n  display: block;\n  width: 100%;\n  margin-bottom: 6px;\n  border: 1px solid #8a7a55;\n  background: #fdf8ea;\n  color: #3a3220;\n  text-align: left;\n}\n\n#list .packed {\n  background: #dcebdd;\n  text-decoration: line-through;\n}';
  const js = c => '// jQuery is ready to use here. $("#add") finds the button with id="add".\n$("#add").on("click", () => {\n  const name = $("#item").val();\n' + c.add + '});\n\n' + c.toggle;

  window.WebStudioLessons.add('jquery', {
    chapter: {
      file: 'js', name: 'JavaScript', short: 'jQuery', marker: 'class="packing"', focus: '$("#item").val()',
      label: '12 / JQUERY', title: 'Say the same thing in fewer words.',
      sampleTitle: 'jQuery: a packing list',
      objective: 'Find elements with $( ), change their text, style and classes, answer events, and add new elements to the page.',
      sourceNote: 'Follows the topic list of course Section 14 and was checked against the jQuery documentation. There is no separate study book for this section, so its transcript has not been reviewed. The packing list is an original example. The preview runs the real jQuery 3.8.0, stored with this app.',
      sources: [
        { label: 'jQuery · .on()', url: 'https://api.jquery.com/on/' },
        { label: 'jQuery · .text()', url: 'https://api.jquery.com/text/' },
        { label: 'jQuery · .append()', url: 'https://api.jquery.com/append/' },
        { label: 'jQuery · .toggleClass()', url: 'https://api.jquery.com/toggleClass/' },
        { label: 'jQuery · .ready()', url: 'https://api.jquery.com/ready/' },
        { label: 'jQuery · .fadeToggle()', url: 'https://api.jquery.com/fadeToggle/' }
      ],
      taskTitle: 'Change the count.', taskText: 'In script.js, inside the click function, add $("#count").text("Adding " + name); then run the preview and press Add it.',
      challengeTitle: 'A list you can tick off.', challengeText: 'Add new items to the list, show how many there are, and mark any item as packed when it is pressed.',
      parts: [
        '<p>You can already find an element, listen to it and change it. The lines are long.</p>' +
        codeBlock('// Plain JavaScript\ndocument.querySelector("#title").textContent = "Ready";\n\n// jQuery\n$("#title").text("Ready");', 'script.js') +
        '<p><strong>jQuery</strong> is a library: JavaScript someone else wrote, that you add to your page. It gives you short names for common jobs.</p>' +
        principle('jQuery is still JavaScript. It is a shorter way to say things you already know.') +
        '<p>Browsers have improved since it was made, so new projects often do without it. Many older sites still use it, and you should be able to read it.</p>',

        '<p>Almost every line has the same shape: <strong>find something, then do something</strong>.</p>' +
        model([['$("li")', 'Find every match,<br>as in CSS'], ['.text("Hi")', 'Change<br>the words'], ['.on("click", …)', 'Answer<br>an event']]) +
        '<p><code>$</code> is an ordinary name. It is short for <code>jQuery</code>, so <code>$("li")</code> and <code>jQuery("li")</code> are the same.</p>' +
        '<p>Two things differ from what you know.</p><ul><li>It finds <strong>all</strong> the matches, and one command changes all of them. You need no loop.</li><li>The same name reads or writes. <code>.text()</code> reads. <code>.text("Hi")</code> writes.</li></ul>' +
        '<p>What you get back is a jQuery object, not an element. It has <code>.text()</code>, but no <code>.textContent</code>.</p>',

        '<p>Add jQuery before your own script, near the end of the body.</p>' +
        codeBlock('  <script src="…/jquery.min.js"></script>\n  <script src="script.js"></script>\n</body>', 'index.html', false) +
        '<p><code>min</code> means <strong>minified</strong>: the spaces and long names are gone, so the file is smaller. It works the same. If your script is in the head, wrap it in <code>$(function () { … });</code>, which waits until the page is ready.</p>' +
        '<p>These cover most of what you will meet.</p>' +
        codeBlock('$("h1").css("color", "green");      // one style\n$("h1").addClass("big");            // better: a class from your CSS\n$("h1").removeClass("big");\n$("h1").text("Good evening");       // words\n$("a").attr("href", "#top");        // an attribute\n$("#name").val();                   // what is in a text box', 'script.js') +
        '<p>For events, name the event and hand over a function.</p>' +
        codeBlock('$("button").on("click", function () {\n  $(this).toggleClass("packed");\n});', 'script.js', false) +
        '<p>Inside <code>function () { }</code>, <code>this</code> is the element that was pressed. <code>toggleClass</code> adds the class if it is missing and removes it if it is there.</p>' +
        '<p>To make something new, put a tag in the brackets.</p>' +
        codeBlock('$("#list").append($("<button>").text("Socks"));', 'script.js', false),

        '<p>This lesson has its own page. In the preview, jQuery is loaded for you as soon as your script uses <code>$( )</code>. You do not need the script line here.</p>' +
        task('Change the count.', 'Under <code>const name</code>, add <code>$("#count").text("Adding " + name);</code>. Run the preview and press Add it.') +
        '<p>Now try an animation. Put this line after it:</p>' +
        codeBlock('$("#list").fadeToggle();', 'script.js', false) +
        '<p>Each press fades the list out or in. <code>slideToggle()</code> folds it. <code>hide()</code> and <code>show()</code> do it at once. Take the line out again when you have seen it.</p>',

        '<p>The page has a list with three items: Tea, Milk and Bread.</p>' +
        codeBlock('$("li").text("Done");', 'script.js', false) + '<p><strong>What does the list show?</strong></p>',

        '<h3>$ is not defined</h3><p>Your script ran before jQuery, or jQuery did not load. Its script line must come first.</p>' +
        '<h3>Mixing the two styles</h3>' + codeBlock('$("#title").textContent = "Hi";                    // does nothing\n$("#title").text("Hi");                            // jQuery\ndocument.querySelector("#title").textContent = "Hi"; // plain', 'script.js', false) +
        '<h3>New items that do not answer</h3><p><code>$("#list button").on(…)</code> reaches only the buttons that exist at that moment. Listen on the list, and name the buttons as the second value:</p>' +
        codeBlock('$("#list").on("click", "button", function () {\n  $(this).toggleClass("packed");\n});', 'script.js', false) +
        '<p>The list was there from the start, so it hears presses on items added later too.</p>' +
        '<h3>An arrow function and this</h3><p>In an arrow function, <code>this</code> is not the pressed element. Use <code>function () { }</code> when you need <code>$(this)</code>.</p>' +
        '<h3>Text from a visitor inside .html()</h3><p><code>.html()</code> treats what it gets as HTML, so someone could type code into your page. Use <code>.text()</code> for words.</p>',

        '<p>Finish the list.</p>' +
        task('A list you can tick off', 'Add it should put a new button on the list, empty the text box, and show the number of items, such as <code>2 on the list</code>. Pressing any item turns the class <code>packed</code> on or off, for new items too.', 'challenge') +
        hint('Give me a hint', '<p>Three lines go inside the click function. For the number, <code>$("#list button").length</code> counts the matches. The packed part goes outside, after it.</p>') +
        hint('Show one possible answer', codeBlock('$("#add").on("click", () => {\n  const name = $("#item").val();\n  $("#list").append($("<button>").text(name));\n  $("#item").val("");\n  $("#count").text($("#list button").length + " on the list");\n});\n\n$("#list").on("click", "button", function () {\n  $(this).toggleClass("packed");\n});', 'script.js', false)) +
        '<p>Then write one of these lines again in plain JavaScript. You can do both now.</p>',

        '<ul><li><code>$( )</code> finds every match. Then a method does something to all of them.</li><li><code>.text()</code>, <code>.val()</code>, <code>.css()</code> and <code>.attr()</code> read or write, depending on what you put in the brackets.</li><li><code>.on("click", function)</code> listens. Add a selector to hear elements that come later.</li><li><code>.append()</code> adds to the page. <code>.toggleClass()</code> switches a class on and off.</li></ul>' +
        principle('Find something, then do something. When a line fails, check the finding part first.') +
        '<p>That ends the part of the book about behaviour. You can now build a page, style it and make it answer.</p>'
      ],
      prediction: { options: ['Done, Milk, Bread', 'Tea, Milk, Bread', 'Done, Done, Done'], answer: 2, correct: 'Yes. $("li") holds all three, and .text() changes every one.', wrong: 'How many elements does $("li") find? The command goes to all of them.' },
      quiz: [
        { q: 'Which line finds every element with the class note?', a: ['$("note")', '$(".note")', '$("#note")'], correct: 1, why: 'The selector is the same as in CSS: a dot for a class.' },
        { q: 'What does $("#name").val() give you?', a: ['The words in the text box', 'The box’s id', 'The number of boxes'], correct: 0, why: 'With empty brackets it reads. With a value inside, it would write.' },
        { q: 'Why load jQuery before your own script?', a: ['It is alphabetical', 'It makes the page blue', 'Your script uses $, so it must exist first'], correct: 2, why: 'Scripts run in order. Otherwise you get “$ is not defined”.' },
        { q: 'What does toggleClass("open") do to an element that has the class open?', a: ['Removes the class', 'Adds it a second time', 'Nothing'], correct: 0, why: 'Toggle means switch: on if it is off, off if it is on.' },
        { q: 'Which one also works for items added later?', a: ['$("li").on("click", f)', '$("ul").on("click", "li", f)', '$("ul li").click(f)'], correct: 1, why: 'The ul was there from the start. It hears presses on any li inside it, old or new.' }
      ]
    },

    drills: {
      match: { ask: 'Does it read or write?', choices: ['Reads', 'Writes'],
        rows: [{ term: '$("h1").text()', answer: 0 }, { term: '$("h1").text("Hi")', answer: 1 }, { term: '$("#age").val()', answer: 0 }, { term: '$("#age").val("9")', answer: 1 }],
        why: 'A new value in the brackets writes. Without one, you get back what is there.' },
      drills: [
        { name: 'find-then-do', title: 'Find, then do',
          concept: '<code>$( )</code> <b>finds</b>. The method after the dot <b>does</b>.',
          d1: { kind: 'Fill the blank', ask: 'Change the words of the element with id="status".', code: '{{1}}("{{2}}").{{3}}("Saved");',
            blanks: [{ a: '$', lures: ['find'] }, { a: '#status', lures: ['.status'] }, { a: 'text', lures: ['textContent'] }],
            why: 'A hash finds an id, as in CSS. <code>textContent</code> belongs to plain elements, not to jQuery.' },
          d2: { kind: 'Spot the bug', ask: 'The heading does not change, and there is no error. Why?', code: '$("h1").textContent = "Welcome";',
            options: ['A jQuery object uses .text( ) for this.', 'h1 needs a hash.', 'The words are too long.'], answer: 0,
            why: 'The line only stores a value on the jQuery object. Write <code>$("h1").text("Welcome");</code>.' } },
        { name: 'switch-a-class', title: 'Switch a class',
          concept: 'Keep the look in <b>CSS</b>, and let jQuery turn the <b>class</b> on and off.',
          d1: { kind: 'Fill the blank', ask: 'Each press on a card should open or close it.', code: '$(".card").{{1}}("click", function () {\n  $({{2}}).{{3}}("open");\n});',
            blanks: [{ a: 'on', lures: ['when'] }, { a: 'this', lures: ['".card"'] }, { a: 'toggleClass', lures: ['addClass'] }],
            why: '<code>$(this)</code> is only the pressed card. <code>$(".card")</code> would switch them all.' },
          d2: { kind: 'Spot the bug', ask: 'The class is never added. Why?', code: '$("#menu").addClass(".open");',
            options: ['addClass needs two values.', 'There should be no dot in addClass.', 'The menu must be a list.'], answer: 1,
            why: 'The dot belongs in a selector. Here you give only the name: <code>addClass("open")</code>.' } },
        { name: 'items-added-later', title: 'Items that come later',
          concept: 'Listen on a <b>parent</b> that is already there, and name the <b>children</b>.',
          d1: { kind: 'Fill the blank', ask: 'Remove any list item when it is pressed, new ones too.', code: '$("{{1}}").on("click", "{{2}}", function () {\n  $(this).remove();\n});',
            blanks: [{ a: 'ul', lures: ['body ul li'] }, { a: 'li', lures: ['click'] }],
            why: 'The <code>ul</code> hears the press, and jQuery checks whether it came from an <code>li</code>.' },
          d2: { kind: 'Spot the bug', ask: 'The first two items can be ticked. Items added later cannot. Why?', code: '$("#list li").on("click", tick);\n$("#list").append("<li>New</li>");',
            options: ['append makes a copy.', 'The word New is not allowed.', 'The listener reached only the items that existed then.'], answer: 2,
            why: 'Use <code>$("#list").on("click", "li", tick);</code>.' } }
      ]
    },

    exercise: {
      id: 'jquery-packing-list', title: 'A list you can tick off',
      goal: 'In script.js, make Add it put a new button in #list, empty the text box and show the number of items, such as 2 on the list. Pressing any item must turn the class packed on or off, for new items too.',
      hints: [
        'To add the item: $("#list").append($("<button>").text(name)); inside the click function.',
        'Then $("#item").val(""); empties the box, and $("#count").text($("#list button").length + " on the list"); shows the number.',
        'Outside the first function, write $("#list").on("click", "button", function () { $(this).toggleClass("packed"); }); so new items answer too.'
      ],
      starter: { html: html, css: css, js: js({ add: '\n  // 1. Add a button with this name to #list.\n  // 2. Empty the text box.\n  // 3. Show how many items there are.\n', toggle: '// 4. Pressing an item in #list turns the class "packed" on or off.\n' }) },
      solution: { html: html, css: css, js: js({ add: '  $("#list").append($("<button>").text(name));\n  $("#item").val("");\n  $("#count").text($("#list button").length + " on the list");\n', toggle: '$("#list").on("click", "button", function () {\n  $(this).toggleClass("packed");\n});\n' }) },
      checks: [
        { id: 'add', sel: '.packing #list button:nth-child(2)', op: 'text', run: [['type', '#item', 'Warm coat'], ['click', '#add']], eq: 'Warm coat', expect: 'Warm coat', label: 'A new item joins the list', why: 'Make a button with $("<button>"), give it the name with .text(name), and append it to #list.' },
        { id: 'empty', sel: '.packing #item', op: 'value', eq: '', expect: 'Empty', label: 'The text box is empty again', why: 'Use .val("") after you have read the name.' },
        { id: 'count', sel: '.packing #count', op: 'text', run: [['type', '#item', 'Map'], ['click', '#add']], eq: '3 on the list', expect: '3 on the list', label: 'The count after a second item', why: 'Count the buttons in the list after adding: $("#list button").length.' },
        { id: 'pack', sel: '.packing #list button.packed', op: 'text', run: [['click', '#list button:nth-child(2)']], eq: 'Warm coat', expect: 'Warm coat', label: 'A new item can be packed', why: 'Listen on #list and name "button" as the second value, so items added later answer too. Use $(this) to change only the pressed one.' },
        { id: 'unpack', sel: '.packing #list button.packed', op: 'count', n: 0, run: [['click', '#list button:nth-child(2)']], expect: '0 found', label: 'A second press unpacks it', why: 'addClass only switches on. toggleClass switches both ways. Put this listener outside the Add it function, or it is added again each time.' }
      ],
      visualReview: 'Run the preview, add three things and pack two of them. Check that packed items are easy to tell apart, and that the words inside are still readable.'
    }
  });
})();
