/* O3: real download events for every released workbook, with independent
 * published-byte pins and OOXML checks. Native Excel acceptance remains separate. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { readFile } = require('node:fs/promises');
const { setTimeout: pause } = require('node:timers/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '../../..');
const platform = createRequire(path.join(repo, 'platform/package.json'));
const { unzipSync, strFromU8 } = platform('fflate');
const { XMLParser, XMLValidator } = platform('fast-xml-parser');
const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false });
const release = JSON.parse(fs.readFileSync(path.join(repo, 'platform/tests/fixtures/excel-workbook-release-v1.json'), 'utf8'));
const chartRelease = JSON.parse(fs.readFileSync(path.join(repo, 'platform/tests/fixtures/excel-chart-workbook-release-v2.json'), 'utf8'));
const list = value => Array.isArray(value) ? value : value == null ? [] : [value];
const sheetCounts = { D2:5, F1:6, F2:5, F3:6, F4:5, F5D1:4, F5D2:4, F5D3:4 };
const sourceTotals = {
  'general-office':[25,27,29], 'jp-ph-trade':[19,22,21], 'ph-customer-quote':[5950,6250,4550],
  'mechanical-engineering':[42,46,62], 'monthly-expenses':[70000,72000,112000]
};
const routes = [
  { family:'D2', path:'Section_1_Study.html', selector:'#scenario-picker', prefix:null, draft:'#b3', history:'[data-assessment-history]', anchor:'excel-tutorials' },
  { family:'F1', path:'Section_2_Study.html', selector:'#f1-workbook-scenario', prefix:'f1', draft:'#f1-value-1', history:'#f1-history', anchor:'f1-tutorial' },
  { family:'F2', path:'Section_3_Study.html', selector:'#f2-scenario', prefix:'f2', draft:'#f2-source-formula', history:'#f2-history', anchor:'f2-workbook-title' },
  { family:'F3', path:'Section_4_Study.html', selector:'#f3-scenario', prefix:'f3', draft:'#f3-table-name', history:'#f3-history', anchor:'f3-workbook-title' },
  { family:'F4', path:'Section_5_Study.html', selector:'#f4a-scenario', prefix:'f4', draft:'#f4a-B2', history:'#f4a-history', anchor:'f4-workbook-title' },
  { family:'F5D1', path:'Section_6_Study.html', selector:'#f5a-scenario', prefix:'f5d1', draft:'#f5a-D2', history:'#f5a-history', anchor:'f5d1-workbook-title' },
  { family:'F5D2', path:'Section_6_PivotTables.html', selector:'#f5b-scenario', prefix:'f5d2', draft:'#f5b-D2', history:'#f5b-history', anchor:'f5d2-workbook-title' },
  { family:'F5D3', path:'Section_6_Charts.html', selector:'#f5c-scenario', prefix:'f5d3', draft:'#f5c-D2', history:'#f5c-history', anchor:'f5d3-workbook-title', versions:[1,2] }
];

function cell(parts, sheet, address) {
  const rows = list(parser.parse(parts[`xl/worksheets/sheet${sheet}.xml`]).worksheet.sheetData.row);
  return rows.flatMap(row => list(row.c)).find(value => value['@_r'] === address) || {};
}
function cellText(value) {
  const text = value.is?.t;
  return text?.['#text'] ?? text;
}
function validatePackage(bytes, pin, family, version) {
  assert.equal(bytes.readUInt32LE(0), 0x04034b50, pin.filename + ': XLSX ZIP signature');
  const archive = unzipSync(bytes);
  const parts = Object.fromEntries(Object.entries(archive).map(([name, value]) => [name, strFromU8(value)]));
  for (const required of ['[Content_Types].xml','_rels/.rels','xl/workbook.xml','xl/_rels/workbook.xml.rels','xl/styles.xml'])
    assert.ok(parts[required], pin.filename + ': missing ' + required);
  for (const [name, xml] of Object.entries(parts)) {
    assert.equal(XMLValidator.validate(xml), true, pin.filename + ': malformed XML in ' + name);
    assert.ok(!/vba|externalLink|activeX/i.test(name), pin.filename + ': unexpected executable/external part');
    if (!name.endsWith('.rels')) continue;
    const rels = list(parser.parse(xml).Relationships.Relationship);
    assert.equal(new Set(rels.map(rel => rel['@_Id'])).size, rels.length, pin.filename + ': duplicate relationship IDs');
    const sourceDirectory = name === '_rels/.rels' ? '' : path.posix.dirname(name.replace('/_rels/', '/').replace(/\.rels$/, ''));
    for (const rel of rels) {
      assert.notEqual(rel['@_TargetMode'], 'External', pin.filename + ': external relationship');
      const target = path.posix.normalize(path.posix.join(sourceDirectory, rel['@_Target']));
      assert.ok(Object.hasOwn(parts, target), pin.filename + ': broken relationship to ' + target);
    }
  }
  const workbook = parser.parse(parts['xl/workbook.xml']).workbook;
  const sheets = list(workbook.sheets.sheet);
  assert.equal(sheets.length, sheetCounts[family], pin.filename + ': sheet count');
  assert.equal(new Set(sheets.map(sheet => sheet['@_name'])).size, sheets.length, pin.filename + ': duplicate sheet names');
  assert.equal(sheets[0]['@_name'], 'Read me', pin.filename + ': instruction sheet');
  assert.equal(cellText(cell(parts, 1, 'B2')), release.scenarios.find(scenario => scenario.id === pin.scenario).title, pin.filename + ': correct scenario identity');
  const worksheets = Object.entries(parts).filter(([name]) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  assert.equal(worksheets.length, sheets.length, pin.filename + ': declared and actual sheets agree');
  for (const [name] of worksheets)
    assert.ok(parts['[Content_Types].xml'].includes('PartName="/' + name + '"'), pin.filename + ': missing worksheet content type');
  const joined = worksheets.map(([,xml]) => xml).join('\n');
  for (const marker of ['987654321','O3DraftTable','B3*C3+17'])
    assert.ok(!joined.includes(marker), pin.filename + ': downloads must not export the edited browser draft');
  if (pin.kind === 'practice') assert.ok(!joined.includes('<f>'), pin.filename + ': practice answers stay blank');

  if (family === 'D2') {
    for (let i = 0; i < 3; i++) {
      const answer = cell(parts, i + 2, 'B5');
      if (pin.kind === 'solution') {
        assert.equal(answer.f, 'SUM(B2:B4)');
        assert.equal(Number(answer.v), sourceTotals[pin.scenario][i], pin.filename + ': reviewed source/revise/copy total');
      } else assert.equal(answer.v, undefined);
    }
  } else if (family === 'F1') {
    for (const [index, fn] of ['SUM','AVERAGE','COUNT','MIN','MAX'].entries()) {
      const answer = cell(parts, index + 2, 'B5');
      assert.equal(answer.f, pin.kind === 'solution' ? fn + '(B2:B4)' : undefined);
      if (pin.kind === 'solution') assert.ok(Number.isFinite(Number(answer.v)), pin.filename + ': cached formula result');
    }
    for (const sheet of [3,4]) assert.equal(cell(parts, sheet, 'B3').v, undefined, pin.filename + ': deliberate blank stays blank');
    if (pin.kind === 'solution') assert.equal(Number(cell(parts, 4, 'B5').v), 2, pin.filename + ': COUNT excludes the blank');
  } else if (family === 'F2' && pin.kind === 'solution') {
    for (const formula of ['B3*C3','B4*C4','B3*$F$2','B5*$F$2','$B3*C$2','$B4*D$2','B3/C3','B5/C5'])
      assert.ok(joined.includes('<f>' + formula + '</f>'), pin.filename + ': copied reference ' + formula);
  } else if (family === 'F3') {
    const tables = Object.entries(parts).filter(([name]) => /^xl\/tables\/table\d+\.xml$/.test(name)).map(([,xml]) => parser.parse(xml).table);
    assert.equal(tables.length, pin.kind === 'solution' ? 4 : 3, pin.filename + ': native tables');
    assert.ok(tables.every(table => table['@_ref'] === 'A1:G7'));
    assert.equal(new Set(tables.map(table => table['@_name'])).size, tables.length);
    const rules = list(parser.parse(parts['xl/worksheets/sheet6.xml']).worksheet.dataValidations?.dataValidation);
    assert.equal(rules.length, pin.kind === 'solution' ? 2 : 0, pin.filename + ': native entry validation');
    if (pin.kind === 'solution') {
      assert.deepEqual(rules.map(rule => [rule['@_type'],rule['@_sqref']]).sort(), [['list','C2:C7'],['whole','D2:D7']]);
      assert.ok(rules.every(rule => rule['@_errorStyle'] === 'stop'));
      const records = list(parser.parse(parts['xl/worksheets/sheet5.xml']).worksheet.sheetData.row).filter(row => Number(row['@_r']) >= 2 && Number(row['@_r']) <= 7);
      assert.equal(records.length, 6, pin.filename + ': filtered records retained');
      assert.equal(records.filter(row => String(row['@_hidden']) === '1').length, 4);
    }
  } else if (family === 'F4') {
    const conditional = parser.parse(parts['xl/worksheets/sheet3.xml']).worksheet.conditionalFormatting;
    if (pin.kind === 'solution') {
      assert.equal(cell(parts, 2, 'D2').f, 'IF(B2>=C2,"Ready","Review")');
      assert.equal(conditional['@_sqref'], 'B2:B4');
      assert.equal(conditional.cfRule['@_operator'], 'lessThan');
      assert.equal(cell(parts, 4, 'F2').f, '_xlfn.XLOOKUP(E2,A2:A4,C2:C4)');
      assert.equal(cell(parts, 5, 'F2').f, 'VLOOKUP(E2,A2:C4,3,FALSE)');
    } else assert.equal(conditional, undefined, pin.filename + ': starter has no answer rule');
  } else if (family === 'F5D1') {
    for (const [index, formula] of ['SUMIF(B2:B7,F2,D2:D7)','SUMIFS(D2:D7,B2:B7,F2,C2:C7,F3)','COUNTIF(B2:B7,F2)'].entries())
      assert.equal(cell(parts, index + 2, 'G2').f, pin.kind === 'solution' ? formula : undefined);
    if (pin.kind === 'solution') assert.equal(Number(cell(parts, 4, 'G2').v), 3, pin.filename + ': matching zero-amount record counts');
  } else if (family === 'F5D2') {
    const pivots = Object.keys(parts).filter(name => /^xl\/pivotTables\/pivotTable\d+\.xml$/.test(name));
    assert.equal(pivots.length, pin.kind === 'solution' ? 3 : 0, pin.filename + ': native PivotTables');
    if (pin.kind === 'solution') {
      for (let i = 1; i <= 3; i++) {
        const pivot = parser.parse(parts[`xl/pivotTables/pivotTable${i}.xml`]).pivotTableDefinition;
        assert.equal(pivot.dataFields.dataField['@_subtotal'], i === 2 ? 'count' : 'sum');
        const records = parser.parse(parts[`xl/pivotCache/pivotCacheRecords${i}.xml`]).pivotCacheRecords;
        assert.equal(Number(records['@_count']), 6, pin.filename + ': six source records in native pivot cache');
      }
      assert.ok(parts['xl/pivotTables/pivotTable3.xml'].includes('<pageField fld="1"'), pin.filename + ': Ready filter field');
    }
  } else if (family === 'F5D3') {
    const charts = Object.keys(parts).filter(name => /^xl\/charts\/chart\d+\.xml$/.test(name));
    assert.equal(charts.length, pin.kind === 'solution' ? 3 : 0, pin.filename + ': native chart count');
    if (pin.kind === 'solution') {
      for (let i = 1; i <= 3; i++) {
        const sheet = i + 1, last = i === 2 ? 6 : 5;
        const source = Array.from({ length:6 }, (_,index) => ({
          status:cellText(cell(parts, sheet, 'B' + (index + 2))),
          group:cellText(cell(parts, sheet, 'C' + (index + 2))),
          amount:Number(cell(parts, sheet, 'D' + (index + 2)).v)
        }));
        const field = i === 2 ? 'status' : 'group';
        const labels = [...new Set(source.map(row => row[field]))].sort();
        const included = source.filter(row => i !== 3 || row.status === 'Ready');
        const values = labels.map(label => included.filter(row => row[field] === label).reduce((sum,row) => sum + (i === 2 ? 1 : row.amount), 0));
        const chart = parser.parse(parts[`xl/charts/chart${i}.xml`])['c:chartSpace']['c:chart']['c:plotArea']['c:barChart'];
        assert.equal(chart['c:barDir']['@_val'], i === 1 ? 'col' : 'bar');
        assert.equal(chart['c:grouping']['@_val'], 'clustered');
        const categories = chart['c:ser']['c:cat']['c:strRef'], numbers = chart['c:ser']['c:val']['c:numRef'];
        assert.equal(categories['c:f'], "'" + sheets[sheet - 1]['@_name'] + "'!$F$4:$F$" + last);
        assert.equal(numbers['c:f'], "'" + sheets[sheet - 1]['@_name'] + "'!$G$4:$G$" + last);
        assert.deepEqual(list(categories['c:strCache']['c:pt']).map(point => point['c:v']), labels);
        assert.deepEqual(list(numbers['c:numCache']['c:pt']).map(point => Number(point['c:v'])), values, pin.filename + ': independently summed native chart cache');
        assert.equal(Number(cell(parts, sheet, 'G9').v), values.reduce((sum,value) => sum + value, 0));
        assert.equal(Number(cell(parts, sheet, 'G10').v), included.length);
        assert.equal(cell(parts, sheet, 'G9').f, 'SUM(G4:G' + last + ')');
        assert.equal(cell(parts, sheet, 'G10').f, version === 2 && i !== 2 ? 'SUM(H4:H5)' : i === 3 ? 'COUNTIF(B2:B7,"Ready")' : 'COUNTA(A2:A7)');
        assert.equal(cell(parts, sheet, 'G4').f, i === 1 ? 'SUMIF(C2:C7,F4,D2:D7)' : i === 2 ? 'COUNTIFS(B2:B7,F4,A2:A7,"<>")' : 'SUMIFS(D2:D7,C2:C7,F4,B2:B7,"Ready")');
      }
      assert.ok(parts['xl/charts/chart3.xml'].includes('Ready only'), pin.filename + ': filtered report caption');
    }
    for (const sheet of [2,4]) for (const row of [4,5]) {
      const helper = cell(parts, sheet, 'H' + row);
      assert.equal(helper.f, version === 2 && pin.kind === 'solution' ? 'COUNTIFS(C2:C7,F' + row + ',A2:A7,"<>"' + (sheet === 4 ? ',B2:B7,"Ready"' : '') + ')' : undefined, pin.filename + ': corrected amount reports count represented categories');
      if (pin.kind === 'practice') assert.equal(helper.v, undefined, pin.filename + ': corrected helper answers start blank');
    }
    assert.equal(pin.filename.includes('workbook-v2'), version === 2, pin.filename + ': explicit legacy/corrected release choice');
  }
}

async function reveal(locator) {
  const details = locator.locator('xpath=ancestor::details[not(@open)]');
  while (await details.count()) await details.first().locator(':scope > summary').click();
}
async function collectRoute({ page, route, scenarios, navigate, check, mode, records, pace }) {
  await navigate(route.path);
  await page.getByRole('tab', { name:'Workbooks', exact:true }).click();
  if (route.family === 'F5D3') assert.equal(await page.locator('#f5d3-version').inputValue(), '2', 'Corrected chart workbook is the default');
  const lessonBefore = route.family === 'F1' ? [await page.locator('#f1-scenario').inputValue(),await page.locator('#f1-lesson').inputValue()] : null;
  for (const scenario of scenarios) {
    await page.locator(route.selector).selectOption(scenario.id);
    if (route.family === 'D2') await page.locator('#scenario-apply').click();
    await page.getByRole('tab', { name:'Practice', exact:true }).click();
    const draft = page.locator(route.draft);
    await reveal(draft);
    const marker = route.family === 'F2' ? '=B3*C3+17' : route.family === 'F3' ? 'O3DraftTable' : '987654321';
    await draft.fill(marker);
    const historyBefore = await page.locator(route.history).textContent();
    await page.getByRole('tab', { name:'Workbooks', exact:true }).click();
    for (const version of route.versions || [1]) {
      if (route.family === 'F5D3') await page.locator('#f5d3-version').selectOption(String(version));
      for (const kind of ['practice','solution']) {
        const pins = version === 2 ? chartRelease.files : release.files;
        const pin = pins.find(item => item.scenario === scenario.id && item.kind === kind && (version === 2 || item.family === route.family));
        assert.ok(pin, 'Published release pin exists for ' + route.family + '/' + version + '/' + scenario.id + '/' + kind);
        const button = route.prefix ? page.locator('#' + route.prefix + (kind === 'practice' ? '-download' : '-solution')) : page.locator('[data-tutorial-' + kind + ']');
        await reveal(button);
        await pace();
        let download;
        try {
          [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
        } catch (error) {
          const status = page.locator(route.prefix ? '#' + route.prefix + '-download-status' : '[data-tutorial-status]');
          const detail = await status.count() ? await status.textContent() : 'No download status';
          throw new Error(mode + ': ' + pin.filename + ': ' + detail, { cause:error });
        }
        assert.equal(await download.failure(), null, pin.filename + ': successful download event');
        const bytes = await readFile(await download.path());
        const sha256 = createHash('sha256').update(bytes).digest('hex');
        assert.equal(download.suggestedFilename(), pin.filename, mode + ': suggested filename');
        assert.equal(bytes.length, pin.bytes, mode + ': pinned size for ' + pin.filename);
        assert.equal(sha256, pin.sha256, mode + ': pinned SHA-256 for ' + pin.filename);
        validatePackage(bytes, pin, route.family, version);
        records.push({ key:[route.path,route.family,version,scenario.id,kind].join('/'), filename:pin.filename, bytes:bytes.length, sha256 });
        await download.delete();
      }
    }
    assert.equal(await draft.inputValue(), marker, mode + ': workbook download retains current draft');
    assert.equal(await page.locator(route.history).textContent(), historyBefore, mode + ': downloads do not submit attempts');
    if (lessonBefore) assert.deepEqual([await page.locator('#f1-scenario').inputValue(),await page.locator('#f1-lesson').inputValue()], lessonBefore, 'Workbook-only example selection does not change the formula lesson');
  }
  check(true, `${mode} ${route.path}: ${scenarios.length * 2 * (route.versions?.length || 1)} pinned workbook downloads, native parts and draft retention`);
}

module.exports = async function collectWorkbooks({ page, root, navigate, check, offline }) {
  const mode = offline ? 'offline' : 'online';
  const records = [];
  // Unpaced Chromium 148 runs completed 30 files in about 3 seconds, then
  // suppressed the next download before CDP emitted downloadWillBegin, despite
  // a trusted click and active user gesture. F3 passed when run on its own.
  // Keep a human click pace; still require every real event without retries.
  let lastClick = 0;
  const pace = async () => {
    const remaining = 500 - (Date.now() - lastClick);
    if (remaining > 0) await pause(remaining);
    lastClick = Date.now();
  };
  assert.equal(release.files.length, 80, 'The original workbook release contains 80 files');
  assert.equal(chartRelease.files.length, 10, 'The corrected chart release contains 10 files');
  await navigate('index.html');
  assert.equal(await page.evaluate(() => navigator.onLine), !offline, mode + ': expected browser network state');
  await page.getByRole('tab', { name:'Workbooks', exact:true }).click();
  assert.deepEqual(await page.locator('#workbooks .task a').evaluateAll(links => links.map(link => link.getAttribute('href'))), routes.map(route => route.path + '#' + route.anchor), mode + ': eight workbook launcher destinations');
  for (const route of routes) await collectRoute({ page, route, scenarios:release.scenarios, navigate, check, mode, records, pace });
  // F4 is also offered by the other two Section 5 lessons. Exercise both roles
  // at those entry points, then compare their bytes to the same published pins.
  for (const [filename, prefix] of [['Section_5_Conditional_Formatting.html','f4b'],['Section_5_Lookups.html','f4c']]) {
    const route = { family:'F4', path:filename, selector:'#' + prefix + '-scenario', prefix:'f4',
      draft:'#' + prefix + '-B2', history:'#' + prefix + '-history' };
    await collectRoute({ page, route, scenarios:release.scenarios.filter(s => s.id === 'mechanical-engineering'), navigate, check, mode, records, pace });
  }
  check(records.length === 94 && new Set(records.map(record => record.filename)).size === 90, mode + ' workbook matrix covers 90 unique released files through all 10 lesson panels');
  return records;
};
