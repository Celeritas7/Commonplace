import {test} from 'node:test';
import assert from 'node:assert/strict';
import {capacityCallers} from '../acceptance/review-capacity-pins.mjs';
import {reviewedCallers} from '../acceptance/review-1r-local.mjs';
test('R1R-CAP pins exact merged callers alongside unchanged historical qualification fixtures',async()=>{
 const [cap,historical,previous]=await Promise.all([capacityCallers(),reviewedCallers(),reviewedCallers(true)]);
 assert.equal(cap.size,6);assert.equal(historical.size,6);assert.equal(previous.size,6);
 for(const [file,bytes] of cap){
  assert.equal(bytes.equals(previous.get(file)),file.endsWith('adapter.js'),file);
 }
});
