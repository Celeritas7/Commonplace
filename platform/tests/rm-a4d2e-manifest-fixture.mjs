// Unit-test data only. Actual PostgreSQL before-images are qualified separately.
import {createHash} from 'node:crypto';
import {createPilotManifest} from '../acceptance/rm-a4d2e-pilot-manifest.mjs';
export const fixtureId=n=>'ed000000-0000-4000-8000-'+String(n).padStart(12,'0');
export const fixtureHash=value=>createHash('sha256').update(value,'utf8').digest('hex');
export function pilotUnitFixture({scope='disposable',action='preserve'}={}){
  const selection={ownerId:fixtureId(1),candidateId:fixtureId(2),anchorTaskId:fixtureId(3),linkId:fixtureId(4),eventSequence:'4321',
    sourceAddress:{board_id:'synthetic/a',item_key:'task:日本語/α',sub_id:'synthetic-one',opaque:{retain:['x/y',false,null]}}};
  const stamp='2026-12-03T12:00:00+00:00';
  const candidate={id:selection.candidateId,user_id:selection.ownerId,parent_id:fixtureId(5),kind:'task',title:'Synthetic private title',tags:['wf'],
    done:false,streak:0,streak_day:null,created_at:stamp,updated_at:stamp,position:2,expanded:true};
  const anchor={...candidate,id:selection.anchorTaskId,title:'Different synthetic anchor title',position:1};
  const link={id:selection.linkId,user_id:selection.ownerId,a_app:'wf',b_app:'rm',kind:'task.upsert',seq:4321,
    a_addr:structuredClone(selection.sourceAddress),b_addr:{id:selection.anchorTaskId},a_clock:stamp,orphaned_at:null,source:'wf'};
  const event={seq:4321,user_id:selection.ownerId,from_app:'wf',to_app:'rm',kind:'task.upsert',src_addr:structuredClone(selection.sourceAddress),
    src_clock:stamp,status:'delivered',created_at:stamp,delivered_at:stamp,reply:null,reply_seq:null,error:null,payload:{title:'Historical different title'},idempotency_key:'synthetic-private-key'};
  // This unit fixture supplies a synthetic digest; only the database acceptance
  // claims a real PostgreSQL full-row digest, never JavaScript normalization.
  const rowDigest=fixtureHash('synthetic-server-row-digest');
  const hold={decision_id:fixtureId(6),owner_id:selection.ownerId,task_id:selection.candidateId,row_digest:rowDigest,
    before_image:structuredClone(candidate),review_ref:'synthetic separate preserve decision',held_at:stamp,release_id:null,release_ref:null,released_at:null};
  const snapshot={selection:structuredClone(selection),identity:{id:selection.ownerId,confirmed:true,anonymous:false},candidate:{row:candidate,digest:rowDigest},
    anchor:{task:anchor,link,event,verified:true},dependenciesClear:true,
    projection:{owner_id:selection.ownerId,qualified:false,revision:fixtureHash('synthetic projection'),records:[
      {task_id:selection.candidateId,state:action==='release'?'held':'unresolved',row_digest:rowDigest},
      {task_id:selection.anchorTaskId,state:'paired-review-required',row_digest:fixtureHash('synthetic anchor')},
    ]},rows:{'public.roadmap_tasks':[candidate,anchor], 'public.akatsuki_links':[link], 'public.akatsuki_requests':[event],
      'ga_private.rm_recovery_hold_decisions':action==='release'?[hold]:[], 'ga_private.roadmap_control':[{id:true,paused:true}],
      'ga_private.roadmap_mirror_pairs':[]},sequences:{'public.akatsuki_seq':{last_value:'4321',is_called:true}},
    catalog:{syntheticUnitFixture:true,relations:['public.roadmap_tasks'],routines:['rm_hold_preserve','rm_hold_release']}};
  const input={scope,selection,action:{kind:action,decisionId:fixtureId(6),releaseId:action==='release'?fixtureId(7):null,reviewRef:'Synthetic review only'},
    capturedAt:'2026-12-03T12:00:00.000Z',evidence:{coverage:scope==='disposable'?'complete-disposable-reviewed-schemas':'approved-private-scope',
      canonicalText:JSON.stringify(snapshot,null,1),sha256:''}};
  input.evidence.sha256=fixtureHash(input.evidence.canonicalText);
  return {input,snapshot,manifest:createPilotManifest(input)};
}
