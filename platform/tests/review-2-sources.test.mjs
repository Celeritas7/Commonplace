import {test} from 'node:test';
import assert from 'node:assert/strict';
import {review2Pins} from '../acceptance/review-2-pins.mjs';
test('Review 2 exact pinned application shells, controls and adapter bytes; no production config',async()=>{
 const files=await review2Pins();
 assert.match(files.get('/wf/index.html').toString(),/id="wishRows"/);
 assert.match(files.get('/wf/js/weekly-focus-app.js').toString(),/data-hact="pplanconfirm"/);
 assert.match(files.get('/ak/index.html').toString(),/aria-label="Review place and visits"/);
 assert.match(files.get('/ak/js/akatsuki-place-visit.js').toString(),/ga_place_visit_write/);
});
