/* APIs, JSON and fetch: course section 20. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview has no network, so script.js holds a stand-in for fetch with an invented weather service.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="weather">\n  <h1>Weather desk</h1>\n  <label for="city">City</label>\n  <input type="text" id="city" value="Kyoto">\n  <button type="button" id="go">Show the weather</button>\n  <button type="button" id="network" aria-pressed="false">Cut the connection</button>\n  <p id="result">Nothing yet.</p>\n  <p>The service knows Kyoto, Lisbon and Rock &amp; Sea.</p>\n</main>';
  const css = '.weather label, .weather input {\n  display: block;\n  margin-bottom: 8px;\n}\n\n.weather button {\n  margin: 0 6px 8px 0;\n  padding: 8px 12px;\n  border: 1px solid #2f6381;\n  border-radius: 6px;\n  background: #ebf5fb;\n  color: #173a4e;\n}\n\n#network[aria-pressed="true"] {\n  background: #2f6381;\n  color: #ffffff;\n}\n\n#result {\n  font-size: 20px;\n  font-weight: bold;\n}';
  const js = body => String.raw`// ---- Your code ----
function show(text) {
  document.querySelector("#result").textContent = text;
}

async function showWeather(city) {
` + body + String.raw`}

// ---- A stand-in for fetch and the weather service. Leave it as it is. ----
// The address and the numbers are invented. Nothing is sent anywhere.
let connected = true;

async function fetch(address) {
  if (!connected) { throw new TypeError("Failed to fetch"); }
  const url = new URL(address);
  const answer = (status, data) => ({ status, ok: status >= 200 && status < 300, json: async () => JSON.parse(JSON.stringify(data)) });
  if (url.hostname !== "weather.example" || url.pathname !== "/today") { return answer(404, { message: "No such address" }); }
  const known = {
    "Kyoto": { city: "Kyoto", temperature: 21, sky: "clear" },
    "Lisbon": { city: "Lisbon", temperature: 24, sky: "sunny" },
    "Rock & Sea": { city: "Rock & Sea", temperature: 12, sky: "windy" }
  };
  const city = url.searchParams.get("city");
  return Object.hasOwn(known, city) ? answer(200, known[city]) : answer(404, { message: "Unknown city" });
}
document.querySelector("#go").addEventListener("click", () => {
  const city = document.querySelector("#city").value;
  Promise.resolve().then(() => showWeather(city)).catch((error) => {
    console.log("Nobody caught this error: " + error.message);
    show("(The program stopped.)");
  });
});
document.querySelector("#network").addEventListener("click", (event) => {
  connected = !connected;
  event.currentTarget.setAttribute("aria-pressed", String(!connected));
});`;
  const answer = '  try {\n    const response = await fetch("https://weather.example/today?city=" + encodeURIComponent(city));\n    if (!response.ok) {\n      show("No weather for " + city);\n      return;\n    }\n    const data = await response.json();\n    show(data.city + ": " + data.temperature + " degrees, " + data.sky);\n  } catch (error) {\n    show("Could not reach the service");\n  }\n';

  window.WebStudioLessons.add('apis', {
    chapter: {
      file: 'js', track: 'server', name: 'APIs', short: 'APIs', marker: 'class="weather"', focus: 'encodeURIComponent',
      label: '17 / APIS', title: 'Ask another program for help.',
      sampleTitle: 'APIs: a weather desk',
      objective: 'Ask a service for data, read its JSON answer, and stay calm when it says no or does not answer.',
      sourceNote: 'Follows the topic list of course Section 20 and was checked against MDN. There is no separate study book for this section, so its transcript has not been reviewed. The preview has no network, so a stand-in plays the part of fetch and of an invented weather service. The course uses Node’s older https module and a mailing service; this lesson uses fetch, which works the same way in browsers and in Node.',
      sources: [
        { label: 'MDN · Using the Fetch API', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch' },
        { label: 'MDN · Response.ok', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Response/ok' },
        { label: 'MDN · await', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await' },
        { label: 'MDN · encodeURIComponent()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent' }
      ],
      taskTitle: 'Add the sky.', taskText: 'In script.js, add + ", " + data.sky to the end of the text in show(…). Run the preview and press Show the weather.',
      challengeTitle: 'Three endings.', challengeText: 'Show the weather for any city name, say so when the city is unknown, and say something else when the service cannot be reached.',
      parts: [
        '<p>Your program does not know the weather. Another program does. So you ask it.</p>' +
        codeBlock('const response = await fetch("https://weather.example/today?city=Kyoto");\nconst data = await response.json();\n\ndata.temperature   // 21', 'script.js') +
        '<p>An <strong>API</strong> is the set of questions a program will answer, and the way to ask them. The letters stand for Application Programming Interface.</p>' +
        '<p>Maps, payments, translations: a website often gets them through somebody’s API.</p>' +
        principle('An API is a menu. You may order what is on it, in the way it says.') +
        '<p>The preview has no network. A stand-in with invented weather answers you here.</p>',

        '<p>The address of a question has pieces.</p>' +
        model([['https://weather.example', 'Who you ask'], ['/today', 'The path:<br>what you ask for'], ['?city=Kyoto', 'The query:<br>the details']]) +
        '<p>A second detail follows an <code>&amp;</code>, as in <code>?city=Kyoto&amp;units=metric</code>.</p>' +
        '<p>The answer usually comes as <strong>JSON</strong>. It is text that looks like a JavaScript object.</p>' +
        codeBlock('{\n  "city": "Kyoto",\n  "temperature": 21,\n  "sky": "clear"\n}', 'the answer', false) +
        '<p>In JSON, names always have double quotes, and there are no functions or comments. <code>JSON.parse</code> turns such text into an object. <code>JSON.stringify</code> does the opposite. <code>response.json()</code> reads and parses in one step.</p>' +
        '<p>Many services want to know who is asking. They give you an <strong>API key</strong>, a long secret text you send with each question.</p>',

        '<p>An answer takes time to arrive. In the last chapters you handed over a callback. Here is a newer way.</p>' +
        codeBlock('async function showWeather(city) {\n  const response = await fetch(address);\n  const data = await response.json();\n  show(data.city + ": " + data.temperature + " degrees");\n}', 'script.js') +
        '<ol><li><code>fetch</code> gives a <strong>promise</strong>: an answer that will come later.</li><li><code>await</code> waits for it, then carries on with the next line. The rest of the page keeps working.</li><li>You may use <code>await</code> inside a function marked <code>async</code>.</li></ol>' +
        '<p>Two different things can go wrong.</p>' +
        codeBlock('try {\n  const response = await fetch(address);\n  if (!response.ok) {\n    show("The service said no");     // it answered, for example 404\n    return;\n  }\n  // … use the data …\n} catch (error) {\n  show("No answer at all");          // no connection\n}', 'script.js', false) +
        '<p><code>response.ok</code> is true for status codes from 200 to 299. <strong>fetch does not treat a 404 as an error.</strong> You must look.</p>' +
        '<p>Last, a city may have a space or an <code>&amp;</code> in its name. <code>encodeURIComponent(city)</code> makes it safe to put in an address.</p>',

        '<p>This lesson has its own page. <code>showWeather</code> works for Kyoto, and only when all goes well.</p>' +
        task('Add the sky.', 'At the end of the text in <code>show(…)</code>, add <code>+ ", " + data.sky</code>. Run the preview and press <strong>Show the weather</strong>. You should see <code>Kyoto: 21 degrees, clear</code>.') +
        '<ol><li>Type <code>Atlantis</code>. What does the page say?</li><li>Type <code>Rock &amp; Sea</code>, which the service does know. What happens?</li><li>Press <strong>Cut the connection</strong> and try Kyoto.</li></ol>' +
        '<p>All three go wrong in their own way. You will repair them in a moment.</p>' +
        '<p>To send something with <code>fetch</code>, such as a new order, name the method:</p>' +
        codeBlock('await fetch("/orders", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ tea: "mint" })\n});', 'script.js', false),

        '<p>The service does not know this city, and answers with status 404.</p>' +
        codeBlock('try {\n  const response = await fetch("https://weather.example/today?city=Atlantis");\n  console.log("A");\n} catch (error) {\n  console.log("B");\n}', 'script.js', false) + '<p><strong>Which letter is logged?</strong></p>',

        '<h3>Forgetting await</h3>' + codeBlock('const data = response.json();\ndata.temperature   // undefined: data is still a promise', 'script.js', false) +
        '<h3>Trusting every answer</h3><p>Without a look at <code>response.ok</code>, your page may say “undefined degrees”.</p>' +
        '<h3>Putting a secret key in the page</h3><p>Everything in <code>script.js</code> can be read by any visitor. Call the service from <strong>your server</strong> when the key must stay secret. Keep the key in a file that Git ignores, or in the settings of the server.</p>' +
        '<h3>Blocked by CORS</h3><p>A browser lets a page read answers from another site only if that site allows it. This rule is called CORS. Asking from your own server avoids it.</p>' +
        '<h3>Asking too often</h3><p>Services count your questions, and some cost money. Read the limits, and save an answer you will need again.</p>',

        '<p>Give the weather desk three endings.</p>' +
        task('Three endings', 'For a known city, show such as <code>Kyoto: 21 degrees, clear</code>. This must work for <code>Rock &amp; Sea</code> too. For an unknown one, show <code>No weather for Atlantis</code>. When there is no connection, show <code>Could not reach the service</code>.', 'challenge') +
        hint('Give me a hint', '<p>Put everything in a <code>try</code>. After the fetch, test <code>!response.ok</code>, show the message and <code>return</code>. The last message belongs in <code>catch</code>.</p>') +
        hint('Show one possible answer', codeBlock('async function showWeather(city) {\n' + answer + '}', 'script.js', false)) +
        '<p>Every program that uses the internet needs these three endings.</p>',

        '<ul><li>An API is a way for one program to ask another.</li><li>The address has a host, a path and a query. Use <code>encodeURIComponent</code> for values.</li><li>JSON is text. <code>response.json()</code> turns it into an object, after <code>await</code>.</li><li>Look at <code>response.ok</code> for a “no”. Use <code>try</code> and <code>catch</code> for no answer.</li><li>Secret keys stay on the server.</li></ul>' +
        principle('Plan for three endings: yes, no, and silence.') +
        '<p>Next, you will put data like this into pages that the server makes.</p>'
      ],
      prediction: { options: ['A', 'B', 'Neither'], answer: 0, correct: 'Yes. The service did answer, so fetch worked. A 404 shows only in response.ok and response.status.', wrong: 'catch runs when there is no answer at all. Was there an answer here?' },
      quiz: [
        { q: 'What is JSON?', a: ['A programming language', 'Text that holds data', 'A web server'], correct: 1, why: 'It looks like an object, but it is text until you parse it.' },
        { q: 'In https://shop.example/teas?sort=price, what is sort=price?', a: ['The path', 'The host', 'The query'], correct: 2, why: 'The query comes after the question mark and holds the details.' },
        { q: 'The service answers with status 404. What does fetch do?', a: ['It gives you a response with ok set to false', 'It throws an error', 'It tries again'], correct: 0, why: 'It counts as an answer. You must check response.ok yourself.' },
        { q: 'Where should a secret API key live?', a: ['In script.js', 'On your server', 'In the page’s HTML'], correct: 1, why: 'Visitors can read everything the browser gets.' },
        { q: 'What does await do?', a: ['It freezes the whole page', 'It repeats the line', 'It waits for a promise, inside an async function'], correct: 2, why: 'Only that function waits. Buttons and other code keep working.' }
      ]
    },

    drills: {
      match: { ask: 'Which ending is it?', choices: ['Yes', 'No', 'Silence'],
        rows: [{ term: 'status 200', answer: 0 }, { term: 'status 404', answer: 1 }, { term: 'no connection', answer: 2 }],
        why: 'Yes: response.ok is true. No: it is false. Silence: fetch throws, and catch runs.' },
      drills: [
        { name: 'wait-for-the-answer', title: 'Wait for the answer',
          concept: '<code>await</code> each promise, inside an <code>async</code> function.',
          d1: { kind: 'Fill the blank', ask: 'Get a list of books and use it.', code: '{{1}} function loadBooks() {\n  const response = {{2}} fetch("/books");\n  const books = await response.{{3}}();\n  return books;\n}',
            blanks: [{ a: 'async', lures: ['wait'] }, { a: 'await', lures: ['return'] }, { a: 'json', lures: ['parse'] }],
            why: 'Both the answer and its text take time, so there are two waits.' },
          d2: { kind: 'Spot the bug', ask: 'This logs undefined. Why?', code: 'const response = await fetch("/user");\nconst user = response.json();\nconsole.log(user.name);',
            options: ['name is not allowed in JSON.', 'fetch needs a full address.', 'await is missing before response.json().'], answer: 2,
            why: 'Without it, <code>user</code> is a promise, which has no name.' } },
        { name: 'yes-no-silence', title: 'Check for a no',
          concept: '<code>response.ok</code> for a <b>no</b>. <code>catch</code> for <b>silence</b>.',
          d1: { kind: 'Fill the blank', ask: 'Tell the two problems apart.', code: 'try {\n  const response = await fetch("/teas/9");\n  if (!response.{{1}}) { show("No such tea"); return; }\n  show("Found it");\n} {{2}} (error) {\n  show("No connection");\n}',
            blanks: [{ a: 'ok', lures: ['yes'] }, { a: 'catch', lures: ['else'] }],
            why: '<code>else</code> belongs to <code>if</code>. A <code>try</code> is followed by <code>catch</code>.' },
          d2: { kind: 'Spot the bug', ask: 'For an unknown tea, the page shows “undefined euros”. Why?', code: 'const response = await fetch("/teas/coffee");\nconst tea = await response.json();\nshow(tea.price + " euros");',
            options: ['The answer was not checked with response.ok.', 'euros should be a number.', 'await is used twice.'], answer: 0,
            why: 'The service said 404 and sent a message with no price in it.' } },
        { name: 'safe-address', title: 'A safe address',
          concept: 'Wrap every value in <code>encodeURIComponent</code>.',
          d1: { kind: 'Fill the blank', ask: 'Search for whatever the visitor typed.', code: 'const address = "/search{{1}}q=" + {{2}}(words);',
            blanks: [{ a: '?', lures: ['#'] }, { a: 'encodeURIComponent', lures: ['JSON.parse'] }],
            why: 'The query starts with a question mark. Spaces and signs in the words are made safe.' },
          d2: { kind: 'Spot the bug', ask: 'A search for “fish & chips” finds only fish. Why?', code: 'fetch("/search?q=" + "fish & chips");',
            options: ['The shop has no chips.', 'The & starts a new detail, so the rest is cut off.', 'fetch allows one word.'], answer: 1,
            why: 'Encoded, the sign becomes <code>%26</code> and stays part of the words.' } }
      ]
    },

    exercise: {
      id: 'api-weather-desk', title: 'Three endings',
      goal: 'In script.js, finish showWeather. Show such as Kyoto: 21 degrees, clear, also for the city Rock & Sea. For an unknown city, show No weather for and its name. With no connection, show Could not reach the service.',
      hints: [
        'In the address, write encodeURIComponent(city) in place of city. Then Rock & Sea arrives whole.',
        'Right after the fetch: if (!response.ok) { show("No weather for " + city); return; }',
        'Put all of it inside try { … } catch (error) { show("Could not reach the service"); }'
      ],
      starter: { html: html, css: css, js: js('  const response = await fetch("https://weather.example/today?city=" + city);\n  const data = await response.json();\n  show(data.city + ": " + data.temperature + " degrees");\n').replace('// ---- Your code ----', '// ---- Your code ----\n// Useful here: encodeURIComponent, response.ok, try and catch.') },
      solution: { html: html, css: css, js: js(answer) },
      checks: [
        { id: 'known', sel: '.weather #result', op: 'text', run: [['type', '#city', 'Lisbon'], ['click', '#go']], eq: 'Lisbon: 24 degrees, sunny', expect: 'Lisbon: 24 degrees, sunny', label: 'A city the service knows', why: 'Join data.city, data.temperature and data.sky. Mind the colon, the comma and the spaces.' },
        { id: 'signs', sel: '.weather #result', op: 'text', run: [['type', '#city', 'Rock & Sea'], ['click', '#go']], eq: 'Rock & Sea: 12 degrees, windy', expect: 'Rock & Sea: 12 degrees, windy', label: 'A name with a sign in it', why: 'The & cuts the address in two. Use encodeURIComponent(city).' },
        { id: 'unknown', sel: '.weather #result', op: 'text', run: [['type', '#city', 'Atlantis'], ['click', '#go']], eq: 'No weather for Atlantis', expect: 'No weather for Atlantis', label: 'A city it does not know', why: 'fetch does not throw for a 404. Test !response.ok, show the message, and return.' },
        { id: 'silence', sel: '.weather #result', op: 'text', run: [['click', '#network'], ['type', '#city', 'Kyoto'], ['click', '#go']], eq: 'Could not reach the service', expect: 'Could not reach the service', label: 'No connection', why: 'Put the await fetch line inside try, and show this message in catch.' },
        { id: 'again', sel: '.weather #result', op: 'text', run: [['click', '#network'], ['click', '#go']], eq: 'Kyoto: 21 degrees, clear', expect: 'Kyoto: 21 degrees, clear', label: 'It works again afterwards', why: 'After a failure, the next question should go through as usual.' }
      ],
      visualReview: 'Run the preview and try all three endings. Would a visitor know what to do next after each message?'
    }
  });
})();
