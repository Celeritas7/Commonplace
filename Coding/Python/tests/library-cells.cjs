/* Every code cell of the library books runs, in order, in the page's own Python. The data files come from
   raw.githubusercontent.com; here small files with the same columns stand in for them, so the test needs no internet.
   Run: node Coding/Python/tests/library-cells.cjs   (LIVE=1 uses the real files) */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), BOOKS = { numpy: 57, pandas: 85, pandas_practice: 4, matplotlib: 24 };
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' }); r.end(e ? '' : b); }); });
const films = { Vertigo: 4, 'Raging Bull': 3, Goodfellas: 4.5, Scarface: 3, 'Roman Holiday': 3 }, FILES = {
  'HR_comma_sep.csv.txt': 'satisfaction_level,last_evaluation,number_project,average_montly_hours,time_spend_company,Work_accident,left,promotion_last_5years,sales,salary\n' + '0.38,0.53,2,157,3,0,1,0,sales,low\n0.8,0.86,5,262,6,0,1,0,hr,medium\n'.repeat(6),
  'movie.json.txt': JSON.stringify({ 'David Smith': { ...films, Vertigo: 4.5 }, 'Bill Duffy': { Vertigo: 4.5, Goodfellas: 4.5, Scarface: 5 }, 'Adam Cohen': films }),
  'titanic-train.csv.txt': 'PassengerId,Survived,Pclass,Name,Sex,Age,SibSp,Parch,Ticket,Fare,Cabin,Embarked\n1,0,3,"Braund, Mr. Owen",male,22,1,0,A/5,7.25,,S\n2,1,1,"Cumings, Mrs. John",female,38,1,0,PC,71.28,C85,C\n3,1,3,"Heikkinen, Miss. Laina",female,,0,0,STON,7.92,,S\n4,0,3,"Moran, Mr. James",male,8,0,0,33,8.45,,Q\n5,1,1,"Icard, Miss. Amelie",female,38,0,0,11,80,B28,\n',
  'adult.data.txt': '39, State-gov, 77516, Bachelors, 13, Never-married, Adm-clerical, Not-in-family, White, Male, 2174, 0, 40, United-States, <=50K\n50, Private, 83311, HS-grad, 9, Divorced, Sales, Husband, White, Male, 0, 0, 13, Cuba, <=50K\n' };
const XLSX = `import openpyxl, io, base64
w=openpyxl.Workbook(); s=w.active
for r in [['Account','Name','Rep','Manager','Product','Quantity','Price','Status'],[1,'A','Craig','Debra','CPU',1,30000,'won'],[2,'B','Daniel','Debra','Software',1,10000,'won'],[3,'C','Cedric','Fred','CPU',2,5000,'lost']]: s.append(r)
b=io.BytesIO(); w.save(b); base64.b64encode(b.getvalue()).decode()`;

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ORIGIN = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true }); let xlsx = null;
  const run = (p, code) => p.evaluate(async code => {
    const c = code.replace(/^[ \t]*(%%?[a-zA-Z_]+\b|!(pip|python|conda|ls|cat)\b).*$/gm, '');   // as the player does
    try { const r = await NotebookPlayer.engine.run(0, c); return { repr: r.repr, figures: r.figures.length }; } catch (e) { return { bad: String(e.traceback || e).trim().split('\n').pop() }; }
  }, code);
  async function open(f) {
    const c = await browser.newContext({ serviceWorkers: 'block' }), asked = [];
    await c.route(u => !u.href.startsWith(ORIGIN), r => {
      const u = new URL(r.request().url()), name = u.pathname.split('/').pop();
      if (process.env.LIVE && u.host === 'raw.githubusercontent.com') return r.continue();
      asked.push(u.host); const h = { 'access-control-allow-origin': '*', 'content-type': 'text/plain' };
      if (u.host !== 'raw.githubusercontent.com') return r.abort();
      if (name === 'sales-funnel.xlsx') return r.fulfill({ headers: h, body: Buffer.from(xlsx, 'base64') });
      return FILES[name] ? r.fulfill({ headers: h, body: FILES[name] }) : name === 'gone.csv' ? r.fulfill({ status: 404, headers: h, body: 'no' }) : r.abort();
    });
    const p = await c.newPage(); await p.goto(`${ORIGIN}/Coding/Python/libraries/${f}.html`); await p.waitForSelector('.np-cell');
    await p.evaluate(() => NotebookPlayer.load()); await p.waitForFunction(() => NotebookPlayer.state().status === 'ready', null, { timeout: 60000 }); return { p, asked };
  }
  async function book(f) {
    const { p, asked } = await open(f);
    if (f === 'pandas') {
      const made = await run(p, XLSX); assert.ok(!made.bad, made.bad); xlsx = made.repr.replace(/'/g, '');
      /* what the reader sees when a file cannot be reached */
      assert.match((await run(p, "import pandas as pd\npd.read_csv('https://raw.githubusercontent.com/x/offline.csv')")).bad || '', /check your internet connection/);
      assert.match((await run(p, "pd.read_csv('https://raw.githubusercontent.com/x/gone.csv')")).bad || '', /404/);
    }
    const cells = await p.evaluate(() => JSON.parse(document.getElementById('nbdata').textContent).filter(c => c.t === 'code').map(c => c.s)), bad = []; let figures = 0;
    assert.equal(cells.length, BOOKS[f]);
    for (const [i, code] of cells.entries()) { const r = await run(p, code); figures += r.figures || 0; if (r.bad) bad.push(`In [${i + 1}] ${r.bad}`); }
    assert.deepEqual(bad, [], f + ': cells that fail'); if (f === 'matplotlib') assert.ok(figures >= 7, 'plots: ' + figures);
    assert.ok(!asked.some(h => /jsdelivr|pypi/.test(h)), f + ': a package is not bundled: ' + [...new Set(asked)]);
    console.log(`PASS ${f}: ${cells.length} cells run, ${figures} plots`); await p.context().close();
  }
  await Promise.all(Object.keys(BOOKS).map(book)); await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
