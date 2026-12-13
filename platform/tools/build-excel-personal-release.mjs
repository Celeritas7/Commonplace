#!/usr/bin/env node
import {buildPersonalStudyRelease,personalStudyReleaseReport,writePersonalStudyRelease} from "../excel-release/build.mjs";

const args=process.argv.slice(2);
try{
  if(args.length===1&&args[0]==="--check"){
    const report=personalStudyReleaseReport(await buildPersonalStudyRelease());
    process.stdout.write(JSON.stringify(report,null,2)+"\n");
  }else if(args.length===2&&args[0]==="--output"){
    const result=await writePersonalStudyRelease({output:args[1]});
    process.stdout.write(JSON.stringify(result,null,2)+"\n");
  }else throw Error("Usage: node platform/tools/build-excel-personal-release.mjs --check | --output <new-directory-outside-repository>");
}catch(error){
  process.stderr.write("Personal study release not completed: "+error.message+"\n");process.exitCode=1;
}
