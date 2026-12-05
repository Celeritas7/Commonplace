// R4-3: source-sized comparison tokens for the existing U8 row. Hashing takes
// place before IndexedDB work; the transaction compares the exact hashed bytes.
// A token proves which local snapshot was displayed, never account authority.
import {SOURCE_BYTES} from "./legacy-source.mjs";

const encoder=new TextEncoder();
const verified=new WeakSet();
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const natural=n=>Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0);
const revision=r=>typeof r==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(r);
const fail=message=>{throw Error(message);};
const prefix="central-u8-v1:sha256:";
const fields=["version","source_key","local_version","base_revision","row_digest","canonical"];

// Keep this separate from the 32 KiB immutable-event canonicalizer: an old U8
// row contains complete pending/conflict/history envelopes, not one event.
// Unsupported JSON values fail closed; none are silently dropped or coerced.
export function canonicalCentralSource(value){
  const stack=new Set();let nodes=0,units=0;
  const string=s=>{
    units+=s.length;if(units>SOURCE_BYTES)fail("Central source exceeds capture bound; original retained.");
    return JSON.stringify(s);
  };
  function visit(v,depth){
    if(++nodes>2000000||depth>48)fail("Central source exceeds structure bound; original retained.");
    if(v===null||typeof v==="boolean")return JSON.stringify(v);
    if(typeof v==="string")return string(v);
    if(typeof v==="number"){
      if(!Number.isFinite(v)||Object.is(v,-0))fail("Non-lossless central source number.");
      return JSON.stringify(v);
    }
    if(typeof v!=="object"||stack.has(v))fail("Non-JSON central source evidence.");
    stack.add(v);
    const own=Reflect.ownKeys(v);
    const data=k=>{
      const d=Object.getOwnPropertyDescriptor(v,k);
      if(!d||!d.enumerable||!Object.hasOwn(d,"value"))fail("Non-data central source field.");
      return d.value;
    };
    let text;
    if(Array.isArray(v)){
      if(Object.getPrototypeOf(v)!==Array.prototype||own.length!==v.length+1||v.length>2000000)
        fail("Sparse or extended central source array.");
      const values=[];
      for(let i=0;i<v.length;i++)values.push(visit(data(String(i)),depth+1));
      text="["+values.join(",")+"]";
    }else{
      if(!plain(v)||own.some(k=>typeof k!=="string"||["__proto__","prototype","constructor"].includes(k)))
        fail("Non-JSON central source object.");
      text="{"+own.sort().map(k=>string(k)+":"+visit(data(k),depth+1)).join(",")+"}";
    }
    stack.delete(v);return text;
  }
  const text=visit(value,0);
  if(text.length>SOURCE_BYTES||encoder.encode(text).byteLength>SOURCE_BYTES)
    fail("Central source exceeds capture bound; original retained.");
  return text;
}

export async function centralSourceDigest(canonical){
  if(typeof canonical!=="string"||canonical.length>SOURCE_BYTES)
    fail("Invalid central source bytes.");
  const bytes=encoder.encode(canonical);
  if(bytes.byteLength>SOURCE_BYTES)fail("Central source exceeds capture bound; original retained.");
  const hash=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return prefix+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}

function rowFields(row){
  if(!plain(row)||Object.keys(row).sort().join(",")!=="data,key"||
      typeof row.key!=="string"||!row.key.length||row.key.length>1024||!plain(row.data)||
      !natural(row.data.local_version)||!revision(row.data.base_revision))
    fail("A complete U8 row and exact revisions are required for comparison.");
  return {version:1,source_key:row.key,local_version:row.data.local_version,base_revision:row.data.base_revision};
}

export async function prepareCentralComparisonToken(input){
  const canonical=canonicalCentralSource(input),row=JSON.parse(canonical),base=rowFields(row);
  const token=Object.freeze({...base,row_digest:await centralSourceDigest(canonical),canonical});
  verified.add(token);return token;
}

export async function verifyCentralComparisonToken(input){
  if(!plain(input)||Object.keys(input).length!==fields.length||!fields.every(k=>Object.hasOwn(input,k))||
      input.version!==1||typeof input.canonical!=="string"||input.canonical.length>SOURCE_BYTES||
      typeof input.row_digest!=="string"||!/^central-u8-v1:sha256:[0-9a-f]{64}$/.test(input.row_digest))
    fail("Invalid central comparison token.");
  // Snapshot before the asynchronous hash. A caller cannot mutate the expected
  // comparison or its digest while storage/ownership checks are pending.
  const token=Object.freeze({...input});
  let row;try{row=JSON.parse(token.canonical);}catch{fail("Invalid central comparison snapshot.");}
  const base=rowFields(row);
  if(canonicalCentralSource(row)!==token.canonical||
      Object.keys(base).some(k=>base[k]!==token[k])||
      await centralSourceDigest(token.canonical)!==token.row_digest)
    fail("Central comparison token integrity mismatch.");
  verified.add(token);return token;
}

export function assertCentralComparisonCurrent(row,token){
  if(!verified.has(token))fail("Verify the central comparison before starting its transaction.");
  let matches=false;
  try{
    const base=rowFields(row);
    matches=Object.keys(base).every(k=>base[k]===token[k])&&canonicalCentralSource(row)===token.canonical;
  }catch{}
  if(!matches){
    const error=Error("Saved worksheets changed. Refresh the comparison before choosing a worksheet.");
    error.code="STALE_CENTRAL_COMPARISON";throw error;
  }
  return true;
}
