// Private staging only; no deploy command, database connection or credentials.
import {stageHostedCandidate} from './ea-5r4-hosted-package.mjs';
const [destination,sourceCommit,from,target,...extra]=process.argv.slice(2);
if(extra.length||!destination||!sourceCommit||!from||!target){
 process.stderr.write('Usage: node ea-5r7-stage.mjs /absolute/private/new-directory EXACT_COMMIT baseline packages|online (or packages online|preauthorized, or preauthorized online, or online submissions, or submissions images, or images original-learning)\n');process.exitCode=2;
}else{
 try{
  const m=await stageHostedCandidate({destination,sourceCommit,upgrade:{from,target}});
  process.stdout.write(JSON.stringify({status:m.status,sourceCommit:m.sourceCommit,upgrade:m.upgrade,schemaSha256:m.schemaSha256,rollbackSha256:m.rollbackSha256,files:m.inventory.length,hostedInstallationAuthorized:false,deploymentAllowed:false},null,2)+'\n');
 }catch{process.stderr.write('EA-5R7 staging refused or failed. No hosted action was attempted.\n');process.exitCode=1;}
}
