import {test,expect} from '@playwright/test';
test('EA-2 reuses Admin Studio: only access and signup, trusted login status, exact leaf save',async({page})=>{
 await page.goto('/platform/admin/');
 await page.evaluate(async()=>{
  const {mountAdminStudio}=await import('/platform/admin/studio.mjs');
  const state=window.ea2Fixture={calls:[],members:[
   {user_id:'owner',display_name:'Owner',email:'owner@example.invalid',role:'administrator',status:'active',revision:'0',allowed:[],identity_verified:true,last_sign_in_at:'2026-12-01T00:00:00Z'},
   {user_id:'learner',display_name:'Sample learner',email:'learner@example.invalid',role:'learner',status:'suspended',revision:'0',allowed:[],identity_verified:true,last_sign_in_at:'2026-12-01T01:00:00Z'}
  ],rows:[{id:'pending',email:'next@example.invalid',state:'pending',revision:1,expires_at:'2027-01-01T00:00:00Z',last_sign_in_at:null,identity_verified:false}]};
  const api={
   async load(){return structuredClone({mode:'excel-online-v1',members:state.members,sections:[
    {id:'office',parent_id:null,title:'Office Work',kind:'hub'},{id:'office.excel',parent_id:'office',title:'Excel Study',kind:'section'}
   ]})},
   async signups(){return structuredClone(state.rows)},async signupStatus(){return 'paused'},
   async prepareSignup(email){state.calls.push({email});state.rows.push({id:'new',email,state:'pending',revision:1,expires_at:'2027-01-01T00:00:00Z',last_sign_in_at:null});},
   async save(draft){state.calls.push(structuredClone(draft));state.members[1]={...draft,revision:'1'};return '1'},
   onInvalidate(){return()=>{}},dispose(){}
  };
  const root=document.createElement('div');document.body.replaceChildren(root);mountAdminStudio(root,api);
 });
 await expect(page.getByRole('button',{name:'Material library'})).toBeHidden();
 await expect(page.getByRole('heading',{name:'Register a learner'})).toHaveCount(0);
 await page.getByRole('button',{name:/Sample learner/}).click();
 await expect(page.getByText('Original Google identity verified')).toBeVisible();
 await expect(page.getByText(/Last successful Auth sign-in:/)).toBeVisible();
 await expect(page.getByRole('button',{name:'Professional profile'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Tutorial prompts'})).toHaveCount(0);
 await expect(page.getByRole('checkbox',{name:'Excel Study',exact:true})).toBeVisible();
 await expect(page.getByRole('checkbox',{name:/VBA/})).toHaveCount(0);
 await page.getByLabel('Account status').selectOption('active');
 await page.getByRole('checkbox',{name:'Excel Study',exact:true}).check();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Review & save access'}).click();
 await expect(page.getByText('Access saved. The learner’s next online request uses these permissions.')).toBeVisible();
 expect(await page.evaluate(()=>window.ea2Fixture.calls[0].allowed)).toEqual(['office.excel']);
 await page.getByRole('button',{name:'Signup requests',exact:true}).click();
 await expect(page.getByRole('status',{name:'Signup availability'})).toContainText('Signup paused');
 await expect(page.getByText('Last successful Auth sign-in: not recorded')).toBeVisible();
 await expect(page.getByRole('button',{name:/enable signup/i})).toHaveCount(0);
 await page.getByLabel('Login email').fill('new@example.invalid');
 await page.getByRole('button',{name:'Prepare 24-hour request'}).click();
 await expect(page.getByRole('heading',{name:'new@example.invalid'})).toBeVisible();
 await expect(page.getByRole('status',{name:'Signup availability'})).toContainText('Signup paused');
});

test('EA-2 online-only login never offers saved study; direct landing requires the verified server grant',async({page})=>{
 await page.goto('/platform/auth/index.html');
 await page.evaluate(async()=>{
  const {mountLogin}=await import('/platform/auth/login.mjs');
  const root=document.querySelector('#app'),config={environment:'excel-online',origin:location.origin,project_ref:'abcdefghijklmnopqrst'};
  const auth={initialize:async()=>{},getSession:async()=>({data:{session:{}}}),getUser:async()=>({data:{user:{id:'synthetic-user',user_metadata:{role:'administrator'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};
  const client={auth,rpc:async name=>{if(name!=='cp_ea_access')throw Error('Wrong RPC');return {data:{state:'ready',user_id:'synthetic-user',role:'learner',section:'office.excel'}}}};
  const state=window.ea2Login={destination:null};
  const fakeLocation={href:location.origin+'/platform/auth/index.html?account&next=/other',replace:path=>{state.destination=path}};
  await mountLogin(root,{client,config,location:fakeLocation,history,storage:new Proxy({},{get(){throw Error('Unexpected offline storage')}}),online:()=>true});
 });
 await expect(page.getByRole('link',{name:'Continue to your workspace'})).toHaveAttribute('href',/\/excel\/index\.html$/);
 await expect(page.getByRole('link',{name:'Open saved study'})).toHaveCount(0);
 await expect(page.getByText('COMMONPLACE · EXCEL STUDY')).toBeVisible();
 await page.evaluate(async()=>{
  const {mountLogin}=await import('/platform/auth/login.mjs');
  await mountLogin(document.querySelector('#app'),{client:{auth:{}},config:{environment:'excel-online',origin:location.origin,project_ref:'abcdefghijklmnopqrst'},location,history,storage:new Proxy({},{get(){throw Error('Unexpected offline storage')}}),online:()=>false});
 });
 await expect(page.getByRole('status')).toContainText('Excel Study requires an internet connection.');
 await expect(page.getByRole('button',{name:'Continue with Google'})).toBeDisabled();
 await expect(page.getByRole('link',{name:'Open saved study'})).toHaveCount(0);
});
