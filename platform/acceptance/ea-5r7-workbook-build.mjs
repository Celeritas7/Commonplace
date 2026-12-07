// Build-only materialization from the already reviewed workbook-release pins.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {generateReviewedWorkbook} from './ea-5r6c-workbook-review.mjs';
import {restoreWorkbookTemplates} from './ea-5r7-workbook-runtime.mjs';
export async function buildWorkbookTemplatePack(){
 const pin=JSON.parse(await readFile(new URL('../tests/fixtures/excel-workbook-release-v1.json',import.meta.url),'utf8'));
 if(pin.schema!==1||pin.files.length!==80)throw Error('Reviewed workbook release required');
 const files=pin.files.map(p=>{
  const {bytes,receipt}=generateReviewedWorkbook(p.family,p.scenario,p.kind);
  return {family:p.family,scenario:p.scenario,kind:p.kind,file:{...receipt,data:bytes.toString('base64')}};
 });
 const bytes=Buffer.from(JSON.stringify({schema:1,files})),sha256=createHash('sha256').update(bytes).digest('hex');
 restoreWorkbookTemplates(bytes,sha256);return {bytes,sha256};
}
