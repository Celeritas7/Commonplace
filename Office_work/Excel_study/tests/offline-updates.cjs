/* O4/F6C: historical-worker compatibility, interrupted updates and document pins.
 * Isolated profiles use verified O4/F6A/F6B releases and local synthetic A/B/C packs. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createRequire } = require('node:module');
const { gunzipSync } = require('node:zlib');
const repo = path.resolve(__dirname, '../../..');
const app = path.resolve(__dirname, '..');
const { chromium } = createRequire(path.join(repo, 'platform/package.json'))('playwright');
const inventory = JSON.parse(fs.readFileSync(path.join(app, 'offline-assets.json'), 'utf8'));
const appPath = '/Office_work/Excel_study/';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const types = {'.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png'};
const pass = label => console.log('PASS ' + label);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'excel-o4-updates-'));
const workerSource = fs.readFileSync(path.join(app, 'sw.js'), 'utf8');

function historicalRelease() {
  const compressed = Buffer.from(fs.readFileSync(path.join(__dirname, 'fixtures/o4-six-section-release.json.gz.b64'), 'utf8'), 'base64');
  assert.equal(hash(compressed), 'c21b68acca9d8c076bee03a98cd8551f409ffbbff30f45492e597e47ade5a20f', 'historical snapshot digest');
  const snapshot = JSON.parse(gunzipSync(compressed, {maxOutputLength:2 * 1024 * 1024}));
  assert.equal(snapshot.sourceCommit, '865da4b6a996395842ef9777468d7d36a576655a');
  assert.equal(hash(snapshot.worker), 'e81e7cc5b124e50c53ffc6d857782a31096501030faf6b418a71351989742750', 'unchanged O4 worker source');
  const manifest = snapshot.manifest;
  assert.equal(manifest.version, 1);
  assert.equal(manifest.revision, '938bfa0a51004952cd88c74828d1635930a2d907703793e2033b4acc8b6d304b');
  assert.equal(hash(JSON.stringify(manifest.files)), manifest.revision);
  assert.equal(manifest.files.length, 58);
  assert.equal(manifest.files.filter(file => /^Section_.*\.html$/.test(file.url)).length, 10);
  assert.equal(manifest.bytes, 1078459);
  assert.deepEqual(Object.keys(snapshot.bodies).sort(), manifest.files.map(file => file.url).sort());
  const bodies = new Map();
  for (const file of manifest.files) {
    const body = snapshot.bodies[file.url];
    assert.equal(Object.keys(body).length, 1);
    const bytes = typeof body.text === 'string' ? Buffer.from(body.text) : Buffer.from(body.base64, 'base64');
    assert.equal(bytes.length, file.bytes, 'historical size: ' + file.url);
    assert.equal(hash(bytes), file.sha256, 'historical digest: ' + file.url);
    bodies.set(new URL(file.url, 'http://example.test' + appPath).pathname, bytes);
  }
  assert.equal(manifest.files.reduce((sum, file) => sum + file.bytes, 0), manifest.bytes);
  return {label:'O4', worker:snapshot.worker, bodies, manifest};
}

function importRelease(base) {
  const compressed = Buffer.from(fs.readFileSync(path.join(__dirname, 'fixtures/f6a-seven-section-release-delta.json.gz.b64'), 'utf8'), 'base64');
  assert.equal(hash(compressed), '39bc89e5e082c4820e4f41cfb59f446ec013a16be2db6fead2bfc62218463d39', 'F6A delta snapshot digest');
  const snapshot = JSON.parse(gunzipSync(compressed, {maxOutputLength:512 * 1024}));
  assert.equal(snapshot.sourceCommit, 'afbe5db3b10a979dbb9dcde0a67d733f3f7e710d');
  assert.equal(snapshot.baseSourceCommit, '865da4b6a996395842ef9777468d7d36a576655a');
  assert.equal(snapshot.baseRevision, base.manifest.revision);
  assert.equal(hash(snapshot.worker), '0a4ee8984366020a01a5d0bcc50ea305c01b9ad67189fd16187be9a40fe70516', 'unchanged F6A worker source');
  const manifest = snapshot.manifest;
  assert.equal(manifest.version, 2);
  assert.equal(manifest.revision, 'c650902527884960b5fdcfc0afedc149f0af7485d4f23be9039c308fedac3773');
  assert.equal(hash(JSON.stringify(manifest.files)), manifest.revision);
  assert.equal(manifest.files.length, 62);
  assert.equal(manifest.files.filter(file => /^Section_.*\.html$/.test(file.url)).length, 11);
  assert.equal(manifest.bytes, 1139084);
  assert.deepEqual(Object.keys(snapshot.bodies).sort(), ['Section_6_Charts.html', 'Section_7_Study.html',
    'excel-curriculum.js', 'excel-import-foundations.js', 'excel-import-page.js', 'excel-import.css', 'excel-offline.js', 'index.html'].sort());
  const bodies = new Map();
  for (const file of manifest.files) {
    const pathname = new URL(file.url, 'http://example.test' + appPath).pathname;
    const changed = snapshot.bodies[file.url];
    let bytes = base.bodies.get(pathname);
    if (changed) {
      assert.equal(Object.keys(changed).length, 1);
      bytes = typeof changed.text === 'string' ? Buffer.from(changed.text) : Buffer.from(changed.base64, 'base64');
      assert.notDeepEqual(bytes, base.bodies.get(pathname), 'the F6A delta contains changed or new files only');
    }
    assert.ok(bytes, 'F6A file exists in the delta or its verified O4 base: ' + file.url);
    assert.equal(bytes.length, file.bytes, 'F6A size: ' + file.url);
    assert.equal(hash(bytes), file.sha256, 'F6A digest: ' + file.url);
    bodies.set(pathname, bytes);
  }
  assert.equal(manifest.files.reduce((sum, file) => sum + file.bytes, 0), manifest.bytes);
  return {label:'F6A', worker:snapshot.worker, bodies, manifest};
}

function transformRelease(base) {
  const compressed = Buffer.from(fs.readFileSync(path.join(__dirname, 'fixtures/f6b-seven-section-release-delta.json.gz.b64'), 'utf8'), 'base64');
  assert.equal(hash(compressed), '3cf5db76f449c504e656484435409c1edf54c71b5cf515040bbe62cf20b78f72', 'F6B delta snapshot digest');
  const snapshot = JSON.parse(gunzipSync(compressed, {maxOutputLength:512 * 1024}));
  assert.equal(snapshot.sourceCommit, '79ac41d0466b0d6713a334b54ca1b73387ddbd9a');
  assert.equal(snapshot.baseSourceCommit, 'afbe5db3b10a979dbb9dcde0a67d733f3f7e710d');
  assert.equal(snapshot.baseRevision, base.manifest.revision);
  assert.equal(hash(snapshot.worker), 'c1e49f960ea291e3b93f8f6f0fa8a4ff38e5cdf44cb88455980fa8921ba68ce1', 'unchanged F6B worker source');
  const manifest = snapshot.manifest;
  assert.equal(manifest.version, 3);
  assert.equal(manifest.revision, 'f88fbe5c1a8fee28564e5925062977ff36efe3dece14962aaf5ced386441d300');
  assert.equal(hash(JSON.stringify(manifest.files)), manifest.revision);
  assert.equal(manifest.files.length, 66);
  assert.equal(manifest.files.filter(file => /^Section_.*\.html$/.test(file.url)).length, 12);
  assert.equal(manifest.bytes, 1215105);
  assert.deepEqual(Object.keys(snapshot.bodies).sort(), ['Section_7_Study.html', 'Section_7_Transform.html',
    'excel-curriculum.js', 'excel-transform-foundations.js', 'excel-transform-page.js', 'excel-transform.css', 'index.html'].sort());
  const bodies = new Map();
  for (const file of manifest.files) {
    const pathname = new URL(file.url, 'http://example.test' + appPath).pathname;
    const changed = snapshot.bodies[file.url];
    let bytes = base.bodies.get(pathname);
    if (changed) {
      assert.equal(Object.keys(changed).length, 1);
      bytes = typeof changed.text === 'string' ? Buffer.from(changed.text) : Buffer.from(changed.base64, 'base64');
      assert.notDeepEqual(bytes, base.bodies.get(pathname), 'the F6B delta contains changed or new files only');
    }
    assert.ok(bytes, 'F6B file exists in the delta or its verified F6A base: ' + file.url);
    assert.equal(bytes.length, file.bytes, 'F6B size: ' + file.url);
    assert.equal(hash(bytes), file.sha256, 'F6B digest: ' + file.url);
    bodies.set(pathname, bytes);
  }
  assert.equal(manifest.files.reduce((sum, file) => sum + file.bytes, 0), manifest.bytes);
  return {label:'F6B', worker:snapshot.worker, bodies, manifest};
}

// Exact F6C delta, stored as UTF-8 JSON because each changed asset is text.
function combineRelease(base) {
  const raw=fs.readFileSync(path.join(__dirname,'fixtures/f6c-seven-section-release-delta.json'));
  assert.equal(hash(raw),'5938160b9f15c31a0f876d14637bd5ffa0c5c506cde28f9efb385f8efde1dca6','F6C fixture digest');
  const snapshot=JSON.parse(raw);
  assert.equal(snapshot.sourceCommit,'c0860c4fe075e37c9645ebde84d9efdfb338ed16');
  assert.equal(snapshot.baseRevision,base.manifest.revision);
  assert.equal(hash(snapshot.worker),'ad67a46672abd0b501f5a48e8d1bfd5e4e5dc07775f7503b9fd841d8834d1728','unchanged F6C worker source');
  const manifest=snapshot.manifest;
  assert.equal(manifest.version,4);assert.equal(manifest.revision,'69e4a3622fc42a2b15d33d513a3bc4a15997f7c718c99c3219207b61acbd9c49');
  assert.equal(hash(JSON.stringify(manifest.files)),manifest.revision);
  assert.equal(manifest.files.length,70);assert.equal(manifest.bytes,1296920);
  const changed=manifest.files.filter(f=>!base.manifest.files.some(p=>p.url===f.url&&p.sha256===f.sha256));
  assert.deepEqual(Object.keys(snapshot.bodies).sort(),changed.map(f=>f.url).sort());
  const bodies=new Map();
  for(const file of manifest.files){
    const pathname=new URL(file.url,'http://example.test'+appPath).pathname;
    const bytes=Object.hasOwn(snapshot.bodies,file.url)?Buffer.from(snapshot.bodies[file.url]):base.bodies.get(pathname);
    assert.ok(bytes,'F6C exact asset '+file.url);assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);
    bodies.set(pathname,bytes);
  }
  assert.equal(manifest.files.reduce((sum,file)=>sum+file.bytes,0),manifest.bytes);
  return {label:'F6C',worker:snapshot.worker,bodies,manifest};
}

// Exact merged F6D delta (all changed assets are UTF-8 text).
function queryRelease(base) {
  const raw=fs.readFileSync(path.join(__dirname,'fixtures/f6d-seven-section-release-delta.json'));
  assert.equal(hash(raw),'8f14a59a690e7ab7b2c481ca9983752f41c42895086641c78820387c92233c3e','F6D fixture digest');
  const snapshot=JSON.parse(raw);
  assert.equal(snapshot.sourceCommit,'4f50d53827cd44031b857b6e92d0076f47dba8a3');
  assert.equal(snapshot.baseRevision,base.manifest.revision);
  assert.equal(hash(snapshot.worker),'eafd1a553083f9fd0efa4d9ac23c58c4cb17d93afd4db8978f65bdb309589f72','unchanged F6D worker source');
  const manifest=snapshot.manifest;
  assert.equal(manifest.version,5);assert.equal(manifest.revision,'2971a72d0d35c2f05bd148f87d45a1856d4e37340a15d0f1452d1dae2b9ae340');
  assert.equal(hash(JSON.stringify(manifest.files)),manifest.revision);
  assert.equal(manifest.files.length,74);assert.equal(manifest.bytes,1328930);
  const changed=manifest.files.filter(f=>!base.manifest.files.some(p=>p.url===f.url&&p.sha256===f.sha256));
  assert.deepEqual(Object.keys(snapshot.bodies).sort(),changed.map(f=>f.url).sort());
  const bodies=new Map();
  for(const file of manifest.files){
    const pathname=new URL(file.url,'http://example.test'+appPath).pathname;
    const bytes=Object.hasOwn(snapshot.bodies,file.url)?Buffer.from(snapshot.bodies[file.url]):base.bodies.get(pathname);
    assert.ok(bytes,'F6D exact asset '+file.url);assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);
    bodies.set(pathname,bytes);
  }
  assert.equal(manifest.files.reduce((sum,file)=>sum+file.bytes,0),manifest.bytes);
  return {label:'F6D',worker:snapshot.worker,bodies,manifest};
}

// Exact F6E release, reconstructed against the verified F6D inventory.
function outputRelease(base) {
  const raw=fs.readFileSync(path.join(__dirname,'fixtures/f6e-seven-section-release-delta.json'));
  assert.equal(hash(raw),'35b7fbf9f7b429e160186d06eedb84066d30f4c8d229b53dc2103ea8015efb1a','F6E fixture digest');
  const snapshot=JSON.parse(raw);
  assert.equal(snapshot.sourceCommit,'8f428cf00a3b532b9cb2d333a2c24c9ffe78ff12');
  assert.equal(snapshot.baseRevision,base.manifest.revision);
  assert.equal(hash(snapshot.worker),'2dc45553aee016ced652c895fcdcc8c11ee0f2b151cc146386a56d668df548c3','unchanged F6E worker');
  const manifest=snapshot.manifest;
  assert.equal(manifest.version,6);
  assert.equal(manifest.revision,'f7d205ba90c6026176e22ded905f1a293c3565b7465892f8be6caafaab7a4b34');
  assert.equal(hash(JSON.stringify(manifest.files)),manifest.revision);
  assert.equal(manifest.files.length,75);assert.equal(manifest.bytes,1341962);
  const changed=manifest.files.filter(f=>!base.manifest.files.some(p=>p.url===f.url&&p.sha256===f.sha256));
  assert.deepEqual(Object.keys(snapshot.bodies).sort(),changed.map(f=>f.url).sort());
  const bodies=new Map();
  for(const file of manifest.files){
    const pathname=new URL(file.url,'http://example.test'+appPath).pathname;
    const bytes=Object.hasOwn(snapshot.bodies,file.url)?Buffer.from(snapshot.bodies[file.url]):base.bodies.get(pathname);
    assert.ok(bytes,'F6E exact asset '+file.url);assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);
    bodies.set(pathname,bytes);
  }
  assert.equal(manifest.files.reduce((sum,file)=>sum+file.bytes,0),manifest.bytes);
  return {label:'F6E',worker:snapshot.worker,bodies,manifest};
}
function reviewedRelease() {
  const bodies=new Map();
  for(const file of inventory.files){
    const bytes=fs.readFileSync(path.resolve(app,file.url));
    assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);
    bodies.set(new URL(file.url,'http://example.test'+appPath).pathname,bytes);
  }
  assert.equal(hash(JSON.stringify(inventory.files)),inventory.revision);
  return {label:'Review',worker:workerSource,bodies,manifest:inventory};
}

// Each release contains the entire real study pack. Only inert, test-local
// HTML/JavaScript markers differ; all descriptors and revisions are recomputed.
function release(label) {
  const bodies = new Map();
  const files = inventory.files.map(entry => {
    let bytes = fs.readFileSync(path.resolve(app, entry.url));
    if (['index.html', 'Section_2_Study.html'].includes(entry.url))
      bytes = Buffer.from(bytes.toString().replace('<html ', '<html data-o4-release="' + label + '" '));
    if (entry.url === 'excel-offline.js')
      bytes = Buffer.concat([bytes, Buffer.from('\nwindow.__excelO4PageScript = "' + label + '";\n')]);
    if (entry.url === 'excel-curriculum.js')
      bytes = Buffer.concat([bytes, Buffer.from('\nwindow.__excelO4LessonScript = "' + label + '";\n')]);
    bodies.set(new URL(entry.url, 'http://example.test' + appPath).pathname, bytes);
    return {url:entry.url, bytes:bytes.length, sha256:hash(bytes)};
  });
  return {label, bodies, manifest:{version:inventory.version, revision:hash(JSON.stringify(files)),
    bytes:files.reduce((sum, file) => sum + file.bytes, 0), files}};
}
const o4 = historicalRelease();
const f6a = importRelease(o4);
const f6b=transformRelease(f6a);
const f6c=combineRelease(f6b);
const f6d=queryRelease(f6c);
const releases = {...Object.fromEntries(['A','B','C'].map(label => [label, release(label)])), O4:o4, F6A:f6a, F6B:f6b, F6C:f6c, F6D:f6d, F6E:outputRelease(f6d), Review:reviewedRelease()};
const controls = {release:'A', worker:'A', workerRequests:0, holdNextManifest:false, heldManifest:null, holdFile:null, heldFiles:0, wrongFile:null, manifestOverride:null};
const held = new Set();
const server = http.createServer((request, response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch (_) { response.writeHead(400).end(); return; }
  if (pathname === appPath) pathname += 'index.html';
  const current = releases[controls.release];
  const send = (body, type = types[path.extname(pathname)] || 'application/octet-stream') =>
    response.writeHead(200, {'Content-Type':type, 'Cache-Control':'no-store'}).end(body);
  if (pathname === appPath + 'offline-assets.json') {
    const body = Buffer.from(JSON.stringify(controls.manifestOverride || current.manifest));
    if (controls.holdNextManifest) {
      controls.holdNextManifest = false;
      controls.heldManifest = {response, started:Date.now(), revision:current.manifest.revision,
        release:() => send(body, 'application/json')};
      held.add(response); response.on('close', () => held.delete(response));
      return;
    }
    send(body, 'application/json'); return;
  }
  if (pathname === appPath + 'sw.js') {
    controls.workerRequests++;
    send(releases[controls.worker].worker || workerSource + '\nself.__excelO4WorkerGeneration = "' + controls.worker + '";\n', 'application/javascript'); return;
  }
  if (pathname === controls.holdFile) {
    controls.heldFiles++;
    held.add(response); response.on('close', () => held.delete(response));
    return;
  }
  const body = current.bodies.get(pathname);
  if (!body) { response.writeHead(404).end(); return; }
  send(pathname === controls.wrongFile ? Buffer.concat([body, Buffer.from('invalid release bytes')]) : body);
});
async function stopServer() {
  for (const response of held) response.destroy();
  if (!server.listening) return;
  await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
}
async function until(condition, label) {
  const deadline = Date.now() + 15000;
  while (!condition() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
  assert.ok(condition(), label);
}
async function state(page, expected) {
  await page.waitForFunction(value => document.getElementById('excel-offline')?.dataset.state === value, expected);
}
async function meta(page, name) {
  return page.evaluate(async name => {
    const cache = await caches.open('cp-excel-study-offline-v1');
    const response = await cache.match(new URL('__offline/' + name + '.json', location.href));
    return response ? response.json() : null;
  }, name);
}
async function fetched(page, file) {
  return page.evaluate(async file => {
    const response = await fetch(file, {cache:'no-store'});
    const bytes = await response.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return {status:response.status, hash:Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')};
  }, file);
}
function expectedHash(label, file) {
  return releases[label].manifest.files.find(entry => entry.url === file).sha256;
}
async function homeVersion(page, label) {
  assert.equal(await page.locator('html').getAttribute('data-o4-release'), label);
  assert.equal(await page.evaluate(() => window.__excelO4PageScript), label);
}
async function preserve(page) {
  assert.equal(await page.evaluate(async () =>
    localStorage.getItem('cp-excel-o4-study-record') === 'keep' &&
    await (await (await caches.open('cp-excel-o4-unrelated')).match(new URL('o4-sentinel', location.href))).text() === 'keep'), true);
}
async function launch(profilePath = profile) {
  return chromium.launchPersistentContext(profilePath, {headless:true, viewport:{width:820,height:1180},
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
}

async function manifestContracts(page, legacy) {
  const imports = ['Section_7_Study.html', 'excel-import-foundations.js', 'excel-import-page.js', 'excel-import.css',
    'excel-curriculum.js', 'excel-scenarios.js', 'formula-syntax.js', 'excel-curriculum.css'];
  const transforms = ['Section_7_Transform.html', 'excel-transform-foundations.js', 'excel-transform-page.js', 'excel-transform.css'];
  const combines = ['Section_7_Combine.html', 'excel-combine-foundations.js', 'excel-combine-page.js', 'excel-combine.css'];
  const queries = ['Section_7_Refresh.html','excel-query-foundations.js','excel-query-page.js','excel-query.css'];
  const outputs = ['excel-query-export.js','excel-tutorial-workbooks.js'];
  for (const [label, required] of [['F6A', imports], ['F6B', [...imports, ...transforms]], ['F6C', [...imports, ...transforms, ...combines]], ['F6D', [...imports, ...transforms, ...combines, ...queries]], ['A', [...imports, ...transforms, ...combines, ...queries, ...outputs]]]) {
    for (const omitted of required) {
      const manifest = releases[label].manifest;
      const files = manifest.files.filter(file => file.url !== omitted);
      controls.manifestOverride = {...manifest, files,
        bytes:files.reduce((sum, file) => sum + file.bytes, 0), revision:hash(JSON.stringify(files))};
      const error = await page.evaluate(() => ExcelOffline.status().then(() => null, error => error.message));
      assert.match(error, /missing the (?:data-(?:import|transform|combine|query)|query-output) lesson or a required dependency/,
        'version ' + manifest.version + ' requires ' + omitted + ' even with a valid list digest');
      assert.deepEqual(await meta(page, 'candidate'), legacy);
      assert.deepEqual(await meta(page, 'complete'), legacy);
    }
  }
  // Add one otherwise valid new lesson to each older inventory. Testing a full
  // v4 inventory under v1/v2 alone could stop at an earlier new page instead of
  // exercising the Combine guard itself.
  for (const [label, pageName] of [['O4', imports[0]], ['O4', transforms[0]], ['F6A', transforms[0]],
    ['O4', combines[0]], ['F6A', combines[0]], ['F6B', combines[0]], ['O4', queries[0]], ['F6A', queries[0]], ['F6B', queries[0]], ['F6C', queries[0]], ...['O4','F6A','F6B','F6C','F6D'].map(label=>[label,outputs[0]])]) {
    const manifest = releases[label].manifest;
    const files = [...manifest.files, releases.A.manifest.files.find(file => file.url === pageName)];
    controls.manifestOverride = {...manifest, files,
      bytes:files.reduce((sum, file) => sum + file.bytes, 0), revision:hash(JSON.stringify(files))};
    assert.match(await page.evaluate(() => ExcelOffline.status().then(() => null, error => error.message)), /outside its app version/);
    assert.deepEqual(await meta(page, 'candidate'), legacy);
    assert.deepEqual(await meta(page, 'complete'), legacy);
  }
  controls.manifestOverride = null;
  pass('versions 2, 3, 4, 5 and 6 require each lesson dependency; newer pages cannot evade validation through an older manifest version');
}

async function historicalTransition(root, port, watch, label) {
  const legacyProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'excel-f6c-' + label.toLowerCase() + '-upgrade-'));
  const legacy = releases[label].manifest;
  const sectionCount = label === 'O4' ? 6 : 7;
  const nextPage = label === 'O4' ? 'Section_7_Study.html' : label === 'F6A' ? 'Section_7_Transform.html' : label === 'F6B' ? 'Section_7_Combine.html' : label === 'F6C' ? 'Section_7_Refresh.html' : 'Section_7_Refresh.html#f6e-export';
  const newDependency = label === 'O4' ? 'excel-import-foundations.js' : label === 'F6A' ? 'excel-transform-foundations.js' : label === 'F6B' ? 'excel-combine-foundations.js' : label === 'F6C' ? 'excel-query-foundations.js' : 'excel-query-export.js';
  let context;
  try {
    controls.release = controls.worker = label;
    context = await launch(legacyProfile);
    let page = context.pages()[0] || await context.newPage(); watch(page);
    await page.goto(root);
    await state(page, 'available');
    assert.match(await page.locator('#excel-offline-message').innerText(), new RegExp('all ' + sectionCount + ' sections', 'i'));
    await page.evaluate(async () => {
      localStorage.setItem('cp-excel-o4-study-record', 'keep');
      await (await caches.open('cp-excel-o4-unrelated')).put(new URL('o4-sentinel', location.href), new Response('keep'));
    });
    await page.locator('#excel-offline-download').click();
    await state(page, 'ready');
    await page.locator('#excel-offline-reload').click();
    await state(page, 'ready');
    assert.deepEqual(await meta(page, 'complete'), legacy);

    const oldLesson = await context.newPage(); watch(oldLesson);
    await oldLesson.goto(root + 'Section_2_Study.html');
    await oldLesson.getByRole('tab', {name:'Practice', exact:true}).click();
    await oldLesson.locator('#f1-value-1').fill('2468');
    const requestsBefore = controls.workerRequests;
    controls.release = controls.worker = 'A';
    await page.locator('#excel-offline-check').click();
    await state(page, 'error');
    await until(() => controls.workerRequests > requestsBefore, 'the historical Check saved files control requests the new worker');
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration(location.href)).waiting?.state === 'installed');
    await page.locator('#excel-offline-worker-update').waitFor({state:'visible'});
    assert.deepEqual(await meta(page, 'complete'), legacy,
      'the historical worker cannot understand version 6 and must retain the complete ' + label + ' pack');
    assert.equal(await oldLesson.locator('#f1-value-1').inputValue(), '2468');
    assert.deepEqual(await fetched(oldLesson, 'excel-curriculum.js'), {status:200, hash:expectedHash(label, 'excel-curriculum.js')});
    await preserve(page);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.clearBrowserCache');
    await context.close(); context = null;
    await stopServer();
    pass('the exact ' + label + ' worker retains its complete pack and open draft while the version-6 replacement waits');

    context = await launch(legacyProfile);
    await context.setOffline(true);
    page = context.pages()[0] || await context.newPage(); watch(page);
    const response = await page.goto(root);
    assert.ok(response.ok() && response.fromServiceWorker());
    await state(page, 'ready');
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    assert.deepEqual(await meta(page, 'complete'), legacy);
    assert.equal(await context.serviceWorkers().find(worker => worker.url() === root + 'sw.js')
      .evaluate(() => self.__excelO4WorkerGeneration), 'A', 'the F6E worker activated after all historical windows closed');
    assert.match(await page.locator('#excel-offline-message').innerText(),
      label === 'O4' ? /all 6 sections/i : /saved lessons are verified.*reopen Excel Study/i);
    const legacyStatus = await page.evaluate(() => ExcelOffline.status());
    assert.ok(legacyStatus.ready && legacyStatus.completeReady && legacyStatus.total === legacy.files.length);
    assert.equal(await page.evaluate(() => fetch('/__f6c_uncached_probe').then(() => false, () => true)), true);
    await preserve(page);
    const lesson = await context.newPage(); watch(lesson);
    const lessonResponse = await lesson.goto(root + 'Section_2_Study.html');
    assert.ok(lessonResponse.ok() && lessonResponse.fromServiceWorker());
    await lesson.getByRole('tab', {name:'Practice', exact:true}).click();
    await lesson.locator('#f1-value-1').fill('9876');
    assert.deepEqual(await fetched(lesson, 'excel-curriculum.js'), {status:200, hash:expectedHash(label, 'excel-curriculum.js')});
    pass('a fresh offline browser verifies all ' + legacy.files.length + ' historical ' + label + ' files under the F6E worker');

    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
    await context.setOffline(false);
    if (label === 'F6D') await manifestContracts(page, legacy);
    await page.locator('#excel-offline-check').click();
    await state(page, 'update');
    const heldBefore = controls.heldFiles;
    // Pause before any new export controller can enter the verified cache;
    // it must still be fetched during the corrupt-byte resume below.
    controls.holdFile = appPath + 'excel-query-export.js';
    await page.locator('#excel-offline-download').click();
    await until(() => controls.heldFiles > heldBefore, 'the new runtime is interrupted before F6E promotion');
    await page.locator('#excel-offline-pause').click();
    await state(page, 'paused');
    assert.deepEqual(await meta(page, 'complete'), legacy);
    assert.match(await page.locator('#excel-offline-message').innerText(), /saved version.*ready offline/i);
    controls.holdFile = null;
    controls.wrongFile = appPath + 'excel-query-page.js';
    await page.locator('#excel-offline-download').click();
    await state(page, 'error');
    assert.deepEqual(await meta(page, 'complete'), legacy);
    assert.match(await page.locator('#excel-offline-message').innerText(), /previous saved version.*ready offline/i);
    controls.wrongFile = null;
    pass('paused transfers and corrupt query-workspace bytes retain the exact complete ' + label + ' pack');

    await page.locator('#excel-offline-download').click();
    await state(page, 'ready');
    assert.equal((await meta(page, 'complete')).revision, releases.A.manifest.revision);
    assert.equal((await meta(page, 'complete')).version, 6);
    assert.equal(await page.locator('a[href="' + nextPage + '"]').count(), 0, 'the open historical home document is unchanged');
    assert.equal(await page.locator('#excel-offline-reload').isVisible(), true);
    assert.equal(await lesson.locator('#f1-value-1').inputValue(), '9876');
    assert.deepEqual(await fetched(page, 'excel-offline.js'), {status:200, hash:expectedHash(label, 'excel-offline.js')});
    assert.deepEqual(await fetched(lesson, 'excel-curriculum.js'), {status:200, hash:expectedHash(label, 'excel-curriculum.js')});
    assert.equal((await fetched(lesson, newDependency)).status, 503,
      'an old document cannot mix its dependencies with a newly completed runtime');
    assert.deepEqual(await meta(page, 'revisions/' + legacy.revision), legacy);
    assert.equal(await page.evaluate(async files => {
      const cache = await caches.open('cp-excel-study-downloads-v1');
      return (await Promise.all(files.map(file => {
        const url = new URL(file.url, location.href); url.searchParams.set('__cp_sha256', file.sha256);
        return cache.match(url);
      }))).filter(Boolean).length;
    }, legacy.files), legacy.files.length, 'every historical content-addressed file remains saved');
    await preserve(page);
    await page.locator('#excel-offline-reload').click();
    await state(page, 'ready');
    await homeVersion(page, 'A');
    assert.ok(await page.locator('a[href="Section_7_Study.html"]').count() > 0);
    assert.equal(releases.A.manifest.files.filter(file => /^Section_.*\.html$/.test(file.url)).length, 14);
    await preserve(page);
    pass('the ' + label + ' upgrade promotes only complete F6E bytes while historical document pins, draft and all old files survive');

    const clear = await context.newCDPSession(page);
    await clear.send('Network.enable');
    await clear.send('Network.clearBrowserCache');
    await context.close(); context = null;
    await stopServer();
    context = await launch(legacyProfile);
    await context.setOffline(true);
    page = context.pages()[0] || await context.newPage(); watch(page);
    const queryResponse = await page.goto(root + 'Section_7_Refresh.html');
    assert.ok(queryResponse.ok() && queryResponse.fromServiceWorker());
    await page.getByRole('tab', {name:'Practice', exact:true}).click();
    assert.ok((await page.locator('#f6d-source').inputValue()).length > 0);
    await page.locator('#f6d-create').click();
    assert.match(await page.locator('#f6d-counts').innerText(),/Original: 3 rows/);
    assert.equal(await page.evaluate(() => CommonplaceExcelQueryFoundations.runtime.version), 1);
    assert.equal(await page.evaluate(() => CommonplaceExcelQueryOutput.runtime.version), 1);
    await page.getByRole('tab', {name:'Files', exact:true}).click();
    assert.equal(await page.locator('#f6e-download').isEnabled(),true);
    assert.deepEqual(await fetched(page,'excel-query-export.js'),{status:200,hash:expectedHash('A','excel-query-export.js')});
    assert.deepEqual(await fetched(page, 'excel-query-foundations.js'), {status:200, hash:expectedHash('A', 'excel-query-foundations.js')});
    assert.deepEqual(await fetched(page, 'excel-curriculum.js'), {status:200, hash:expectedHash('A', 'excel-curriculum.js')});
    assert.equal(await page.evaluate(() => fetch('/__f6c_uncached_probe').then(() => false, () => true)), true);
    await preserve(page);
    pass('the ' + label + ' upgrade cold-opens the query and export workspace with network off and source server stopped');
    await context.close(); context = null;
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  } finally {
    if (context) await context.close();
    controls.release = controls.worker = 'A';
    controls.manifestOverride = controls.holdFile = controls.wrongFile = null;
    fs.rmSync(legacyProfile, {recursive:true, force:true});
  }
}

// This is a content-only revision update, not a new worker/version contract.
async function reviewTransition(root,port,watch){
  const profilePath=fs.mkdtempSync(path.join(os.tmpdir(),'excel-pq-review-v6-'));
  const legacy=releases.F6E.manifest,next=releases.Review.manifest;
  let context;
  try{
    assert.equal(legacy.version,next.version);
    assert.equal(releases.F6E.worker,releases.Review.worker,'review does not change the worker');
    assert.deepEqual(next.files.filter(f=>!legacy.files.some(p=>p.url===f.url&&p.sha256===f.sha256)).map(f=>f.url),
      // The Power Query review changed three guidance pages; the later UI pass (Continue card,
      // compact offline panel, compact Section 2 choices) is the same kind of content-only update.
      ['Section_2_Study.html','Section_7_Study.html','Section_7_Transform.html','excel-offline.css','index.html']);
    controls.release=controls.worker='F6E';
    context=await launch(profilePath);
    let page=context.pages()[0]||await context.newPage();watch(page);
    await page.goto(root);await state(page,'available');
    await page.evaluate(async()=>{
      localStorage.setItem('cp-excel-o4-study-record','keep');
      await (await caches.open('cp-excel-o4-unrelated')).put(new URL('o4-sentinel',location.href),new Response('keep'));
    });
    await page.locator('#excel-offline-download').click();await state(page,'ready');
    await page.locator('#excel-offline-reload').click();await state(page,'ready');
    assert.deepEqual(await meta(page,'complete'),legacy);
    assert.match(await page.locator('body').textContent(),/Repeatable queries, refresh and query export follow in later phases/);
    const lesson=await context.newPage();watch(lesson);
    await lesson.goto(root+'Section_7_Study.html#f6a-practice-view');
    const edited='Code,Description,Group,Amount\n00123,keep my open draft,Manila,0';
    await lesson.locator('#f6a-source').fill(edited);
    controls.release=controls.worker='Review';
    await page.locator('#excel-offline-check').click();await state(page,'update');
    const heldBefore=controls.heldFiles;
    controls.holdFile=appPath+'Section_7_Transform.html';
    await page.locator('#excel-offline-download').click();
    await until(()=>controls.heldFiles>heldBefore,'hold a changed review page before promotion');
    await page.locator('#excel-offline-pause').click();await state(page,'paused');
    assert.deepEqual(await meta(page,'complete'),legacy);
    controls.holdFile=null;controls.wrongFile=appPath+'index.html';
    await page.locator('#excel-offline-download').click();await state(page,'error');
    assert.deepEqual(await meta(page,'complete'),legacy);
    assert.equal(await lesson.locator('#f6a-source').inputValue(),edited);
    assert.deepEqual(await fetched(lesson,'Section_7_Study.html'),{status:200,hash:expectedHash('F6E','Section_7_Study.html')});
    await preserve(page);
    controls.wrongFile=null;
    await page.locator('#excel-offline-download').click();await state(page,'ready');
    assert.deepEqual(await meta(page,'complete'),next);
    assert.deepEqual(await meta(page,'revisions/'+legacy.revision),legacy);
    assert.equal(await lesson.locator('#f6a-source').inputValue(),edited);
    assert.deepEqual(await fetched(lesson,'Section_7_Study.html'),{status:200,hash:expectedHash('F6E','Section_7_Study.html')});
    assert.match(await page.locator('body').textContent(),/Repeatable queries, refresh and query export follow in later phases/);
    await page.locator('#excel-offline-reload').click();await state(page,'ready');
    assert.match(await page.locator('body').textContent(),/repeatable queries, refresh and typed XLSX output/);
    await preserve(page);
    pass('exact F6E same-version content update retains complete files, pinned open drafts and unrelated data through pause/corruption and successful promotion');
    const cdp=await context.newCDPSession(page);
    await cdp.send('Network.enable');await cdp.send('Network.clearBrowserCache');
    await context.close();context=null;await stopServer();
    context=await launch(profilePath);await context.setOffline(true);
    page=context.pages()[0]||await context.newPage();watch(page);
    const response=await page.goto(root);
    assert.ok(response.ok()&&response.fromServiceWorker());await state(page,'ready');
    assert.deepEqual(await meta(page,'complete'),next);
    const importPage=await page.goto(root+'Section_7_Study.html');
    assert.ok(importPage.ok()&&importPage.fromServiceWorker());
    const link=page.locator('#f6a-study a[href="Section_7_Refresh.html#f6e-export"]');
    assert.equal(await link.count(),1);await link.click();
    await page.locator('#f6e-export').waitFor({state:'visible'});
    await page.getByRole('tab',{name:'Practice',exact:true}).click();
    await page.locator('#f6d-create').click();
    await page.getByRole('tab',{name:'Files',exact:true}).click();
    assert.equal(await page.locator('#f6e-download').isEnabled(),true);
    await preserve(page);
    pass('cold offline review pack follows the new import-to-output guidance and opens the actual export controls');
    await context.close();context=null;
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  }finally{
    if(context)await context.close();
    controls.release=controls.worker='A';controls.holdFile=controls.wrongFile=controls.manifestOverride=null;
    fs.rmSync(profilePath,{recursive:true,force:true});
  }
}

(async () => {
  let context;
  const errors = [];
  const watch = page => { page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message)); };
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const port = server.address().port;
    const root = 'http://127.0.0.1:' + port + appPath;
    assert.equal(inventory.version, 6, 'the current seven-section pack uses manifest version 6');
    await historicalTransition(root, port, watch, 'O4');
    await historicalTransition(root, port, watch, 'F6A');
    await historicalTransition(root, port, watch, 'F6B');
    await historicalTransition(root, port, watch, 'F6C');
    await historicalTransition(root, port, watch, 'F6D');
    await reviewTransition(root,port,watch);
    context = await launch();
    let page = context.pages()[0] || await context.newPage(); watch(page);
    await page.goto(root);
    await state(page, 'available');
    await page.evaluate(async () => {
      localStorage.setItem('cp-excel-o4-study-record', 'keep');
      await (await caches.open('cp-excel-o4-unrelated')).put(new URL('o4-sentinel', location.href), new Response('keep'));
    });
    await page.locator('#excel-offline-download').click();
    await state(page, 'ready');
    assert.equal(await page.locator('#excel-offline-reload').isVisible(), true,
      'the first online document has no verified revision and must offer a reload');
    assert.equal((await fetched(page, 'excel-curriculum.js')).status, 503,
      'an unpinned online document must not silently adopt newly saved dependencies');
    await page.locator('#excel-offline-reload').click();
    await state(page, 'ready');
    await homeVersion(page, 'A');
    assert.equal((await meta(page, 'complete')).revision, releases.A.manifest.revision);
    pass('first download offers an explicit reload and only the saved navigation establishes its document revision');

    const lesson = await context.newPage(); watch(lesson);
    await lesson.goto(root + 'Section_2_Study.html');
    assert.equal(await lesson.evaluate(() => window.__excelO4LessonScript), 'A');
    await lesson.getByRole('tab', {name:'Practice', exact:true}).click();
    await lesson.locator('#f1-value-1').fill('9876');
    const late = await context.newPage(); watch(late);
    await late.goto(root);
    await state(late, 'ready');
    controls.release = 'B';
    await page.locator('#excel-offline-check').click();
    await state(page, 'update');
    await homeVersion(page, 'A');
    assert.equal((await meta(page, 'complete')).revision, releases.A.manifest.revision);
    const heldBeforeB = controls.heldFiles;
    controls.holdFile = appPath + 'excel-curriculum.js';
    await page.locator('#excel-offline-download').click();
    await until(() => controls.heldFiles > heldBeforeB, 'the changed release B dependency is held');
    await page.locator('#excel-offline-pause').click();
    await state(page, 'paused');
    assert.match(await page.locator('#excel-offline-message').innerText(), /saved version.*ready offline/i);
    assert.equal((await meta(page, 'complete')).revision, releases.A.manifest.revision);
    assert.deepEqual(await fetched(lesson, 'excel-curriculum.js'), {status:200, hash:expectedHash('A', 'excel-curriculum.js')});
    controls.holdFile = null;
    controls.wrongFile = appPath + 'excel-offline.js';
    await page.locator('#excel-offline-download').click();
    await state(page, 'error');
    assert.equal((await meta(page, 'complete')).revision, releases.A.manifest.revision);
    assert.match(await page.locator('#excel-offline-message').innerText(), /previous saved version.*ready offline/i);
    pass('paused transfers and wrong release bytes retain a verified release A and never promote incomplete B');

    // Hold A only across B's final successful resume. Starting this request
    // before the pause/error cases could let the 25-second worker timeout turn
    // the intended late-response regression into an unrelated fallback pass.
    controls.release = 'A';
    controls.holdNextManifest = true;
    await late.locator('#excel-offline-check').click();
    await until(() => !!controls.heldManifest, 'old release A response is held before the newer download request');
    assert.equal(controls.heldManifest.revision, releases.A.manifest.revision);
    controls.release = 'B';
    controls.wrongFile = null;
    await page.locator('#excel-offline-download').click();
    await state(page, 'ready');
    assert.equal((await meta(page, 'complete')).revision, releases.B.manifest.revision);
    await homeVersion(page, 'A');
    assert.equal(await page.locator('#excel-offline-reload').isVisible(), true);
    assert.equal(await lesson.locator('#f1-value-1').inputValue(), '9876');
    assert.deepEqual(await fetched(page, 'excel-offline.js'), {status:200, hash:expectedHash('A', 'excel-offline.js')});
    assert.deepEqual(await fetched(lesson, 'excel-curriculum.js'), {status:200, hash:expectedHash('A', 'excel-curriculum.js')});
    pass('complete B waits for an explicit reload while both open A documents retain their exact dependencies and draft');

    assert.equal(await late.locator('#excel-offline').getAttribute('data-state'), 'checking',
      'the older check must still be waiting when its response is released');
    assert.ok(!controls.heldManifest.response.destroyed && !controls.heldManifest.response.writableEnded,
      'the held A response must still have a live connection');
    assert.ok(Date.now() - controls.heldManifest.started < 20000,
      'release the held response with a margin before the 25-second worker timeout');
    controls.heldManifest.release();
    await state(late, 'ready');
    assert.equal((await meta(page, 'complete')).revision, releases.B.manifest.revision,
      'a late check of complete A must not roll the saved pack back from B');
    assert.equal((await meta(page, 'candidate')).revision, releases.B.manifest.revision,
      'an older request that arrives late must not replace the newer candidate');
    pass('an out-of-order older manifest response cannot roll candidate or complete pointers back');

    const cdp = await context.newCDPSession(page);
    await cdp.send('ServiceWorker.enable');
    await cdp.send('ServiceWorker.stopAllWorkers');
    assert.deepEqual(await fetched(lesson, 'excel-curriculum.js'), {status:200, hash:expectedHash('A', 'excel-curriculum.js')});
    assert.equal((await meta(page, 'complete')).revision, releases.B.manifest.revision);
    pass('document revision pins survive an actual service-worker process stop and restart');
    await page.locator('#excel-offline-reload').click();
    await state(page, 'ready');
    await homeVersion(page, 'B');
    await lesson.close(); await late.close();

    // A changed worker must wait while study windows are open. A partial C pack
    // remains distinct from the complete B release when that worker activates.
    const workerRequestsBefore = controls.workerRequests;
    controls.release = 'C'; controls.worker = 'B';
    await page.locator('#excel-offline-check').click();
    await state(page, 'update');
    await until(() => controls.workerRequests > workerRequestsBefore, 'Check saved files discovers an updated worker without a reload');
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration(location.href)).waiting?.state === 'installed');
    await page.locator('#excel-offline-worker-update').waitFor({state:'visible'});
    const heldBefore = controls.heldFiles;
    controls.holdFile = appPath + 'excel-curriculum.js';
    await page.locator('#excel-offline-download').click();
    await until(() => controls.heldFiles > heldBefore, 'release C is interrupted with the new worker waiting');
    await page.locator('#excel-offline-pause').click();
    await state(page, 'paused');
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration(location.href)).waiting), true);
    await homeVersion(page, 'B');
    assert.equal((await meta(page, 'complete')).revision, releases.B.manifest.revision);
    await preserve(page);
    const cdpClear = await context.newCDPSession(page);
    await cdpClear.send('Network.enable');
    await cdpClear.send('Network.clearBrowserCache');
    await context.close(); context = null;
    controls.holdFile = null;
    await stopServer();
    pass('a changed worker waits for open study windows and preserves complete B through an interrupted C update');

    context = await launch();
    await context.setOffline(true);
    page = context.pages()[0] || await context.newPage(); watch(page);
    const response = await page.goto(root);
    assert.ok(response.ok() && response.fromServiceWorker(), 'fresh browser startup is served by the saved worker');
    await state(page, 'update');
    await homeVersion(page, 'B');
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    assert.equal((await meta(page, 'complete')).revision, releases.B.manifest.revision);
    assert.equal(await context.serviceWorkers().find(worker => worker.url() === root + 'sw.js')
      .evaluate(() => self.__excelO4WorkerGeneration), 'B', 'the replacement worker really activated after the old windows closed');
    await preserve(page);
    assert.equal(await page.evaluate(() => fetch('/__o4_uncached_probe').then(() => false, () => true)), true);
    pass('a full browser restart with network off and source server stopped reopens complete B under the replacement worker');

    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
    await context.setOffline(false);
    await page.locator('#excel-offline-check').click();
    await state(page, 'update');
    await page.locator('#excel-offline-download').click();
    await state(page, 'ready');
    await homeVersion(page, 'B');
    assert.equal((await meta(page, 'complete')).revision, releases.C.manifest.revision);
    await page.locator('#excel-offline-reload').click();
    await state(page, 'ready');
    await homeVersion(page, 'C');
    assert.equal((await meta(page, 'revisions/' + releases.A.manifest.revision)).revision, releases.A.manifest.revision);
    assert.equal((await meta(page, 'revisions/' + releases.B.manifest.revision)).revision, releases.B.manifest.revision);
    await preserve(page);
    pass('the replacement worker resumes C after reconnecting, promotes only complete bytes and retains earlier packs and study data');
    assert.deepEqual(errors, [], 'no uncaught errors across release transitions');
  } finally {
    if (context) await context.close();
    await stopServer();
    fs.rmSync(profile, {recursive:true, force:true});
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
