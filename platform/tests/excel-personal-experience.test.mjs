import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {applyPersonalStudyExperience,PERSONAL_STUDY_PAGES} from "../excel-release/experience.mjs";

const APP="/Office_work/Excel_study/";
const source=async()=>new Map(await Promise.all(PERSONAL_STUDY_PAGES.map(async page=>
  [APP+page,await readFile(new URL("../../Office_work/Excel_study/"+page,import.meta.url))])));
const hiddenRegions=text=>[...text.matchAll(/<(section|details|div)\b[^>]*data-personal-session-only[^>]*>[\s\S]*?<\/\1>/g)].map(match=>match[0]);
const identifiers=text=>[...text.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]).filter(id=>id!=="personal-study-session-display").sort();

test("personal-study presentation replaces obsolete session claims while keeping all live controls and controller IDs",async()=>{
  const assets=await source(),original=new Map(assets);applyPersonalStudyExperience(assets,APP);
  assert.equal(PERSONAL_STUDY_PAGES.length,14);
  for(const [path,bytes] of assets){
    const before=original.get(path).toString(),text=bytes.toString();
    assert.deepEqual(identifiers(text),identifiers(before),path+" lost a controller node");
    const controls=value=>value.match(/<(?:button|input|select|textarea)\b[^>]*>/g)??[];
    assert.deepEqual(controls(text),controls(before),path+" changed a live control");
    const regions=hiddenRegions(text);
    assert.equal(regions.length,path.endsWith("Section_7_Refresh.html")?2:1,path);
    for(const region of regions){
      assert.match(region,/\shidden(?:\s|>)/);assert.match(region,/aria-hidden="true"/);
      assert.doesNotMatch(region,/<(?:button|input|select|textarea)\b/,path+" hid a live control");
    }
    let visible=text;
    for(const region of regions)visible=visible.replace(region,"");
    visible=visible.replace(/<(?:script|style)\b[\s\S]*?<\/(?:script|style)>/g,"").replace(/<[^>]+>/g," ");
    assert.doesNotMatch(visible,/session.only|this (?:open )?page session|this session|per session|reloading.{0,40}clears/i,path);
    assert.match(text,/\[data-personal-session-only\]\{display:none!important\}/);
    assert.deepEqual(original.get(path),await readFile(new URL("../.."+path,import.meta.url)),"Published source changed");
  }
});

test("personal-study presentation refuses a missing or changed lesson context",async()=>{
  const missing=await source();missing.delete(APP+"Section_6_Charts.html");
  assert.throws(()=>applyPersonalStudyExperience(missing,APP),/Missing personal-study lesson/);
  const changed=await source();changed.set(APP+"Section_1_Study.html",Buffer.from(changed.get(APP+"Section_1_Study.html").toString().replace("Guided progress lasts for this session.","Changed guide wording.")));
  assert.throws(()=>applyPersonalStudyExperience(changed,APP),/presentation context changed/);
});
