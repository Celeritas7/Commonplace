import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

// Decode a child-process stream continuously. Coercing each Buffer separately
// can replace a split UTF-8 code point with two or three U+FFFD characters.
export function captureUtf8(stream){
 stream.setEncoding('utf8');
 let text='';
 stream.on('data',chunk=>{text+=chunk});
 return ()=>text;
}
const digest=text=>({bytes:Buffer.byteLength(text,'utf8'),chars:text.length,
 sha256:createHash('sha256').update(text,'utf8').digest('hex')});
function describe(value){
 if(value===undefined)return {missing:true};
 if(value===null||typeof value==='boolean'||typeof value==='number')return value;
 const text=typeof value==='string'?value:JSON.stringify(value);
 return {...digest(text),replacementChars:[...text].filter(c=>c==='\ufffd').length};
}
// The original invariant is exact equality of the entire PostgreSQL JSONB
// snapshot, not parsed equality, selected fields or a truncated digest.
// Parsing is only used to explain a failure, never to permit one.
export function assertSharedEvidenceUnchanged(before,after,label){
 if(before===after)return;
 const differences=[];
 const add=(field,a,b)=>{if(!isDeepStrictEqual(a,b))differences.push({field,before:describe(a),after:describe(b)})};
 try{
  const expected=JSON.parse(before),actual=JSON.parse(after);
  const keys=new Set([...Object.keys(expected),...Object.keys(actual)]);
  for(const key of keys){
   const a=expected[key],b=actual[key];
   if(key==='row'&&a&&b&&typeof a==='object'&&typeof b==='object'){
    for(const field of new Set([...Object.keys(a),...Object.keys(b)]))add('row.'+field,a[field],b[field]);
   }else add(key,a,b);
  }
 }catch{
  // Invalid/truncated JSON is also a failure. Do not print database contents.
 }
 throw Error('Shared evidence changed: '+label+' '+JSON.stringify({
  fields:differences.slice(0,12),totalDifferingFields:differences.length,
  ...(!differences.length?{serializedSnapshot:{before:digest(before),after:digest(after)}}:{})
 }));
}
