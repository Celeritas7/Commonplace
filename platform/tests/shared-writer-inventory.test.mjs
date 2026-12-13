import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {scanRepository,scanText,verifyInventory} from '../tools/shared-writer-inventory.mjs';

const catalogSQL=await readFile(new URL('../operations/general-apps/24_shared_writer_catalog.sql',import.meta.url),'utf8');
test('source verification rejects new, changed, missing and unpinned references without authorizing release',async t=>{
  const root=await mkdtemp(join(tmpdir(),'writer-source-'));
  const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
  try {
    git('init','-q');git('config','user.email','synthetic@example.test');git('config','user.name','Synthetic');
    await writeFile(join(root,'caller.js'),"hub.put('task_tags','rm',key,value);\n");
    await writeFile(join(root,'ignored.test.js'),"from('akatsuki_state')\n");
    git('add','.');git('commit','-qm','Synthetic source');
    const source={repository:'synthetic/app',commit:git('rev-parse','HEAD'),exclude:['ignored.test.js']};
    Object.assign(source,await scanRepository(root,source));
    const manifest={version:1,sources:[source]},roots={'synthetic/app':root};
    const verify=()=>verifyInventory(manifest,roots);
    await t.test('unchanged source reports evidence only',async()=>{
      const r=await verify();assert.deepEqual(r.failures,[]);assert.equal(r.authorization,'none');assert.equal(r.deployment,'unverified');
      assert.deepEqual(source.files.map(f=>f.path),['caller.js']);assert.deepEqual(source.excluded,['ignored.test.js']);
    });
    await t.test('same reference with changed value fails the full file hash',async()=>{
      await writeFile(join(root,'caller.js'),"hub.put('task_tags','rm',key,stale);\n");
      assert.match((await verify()).failures.join('\n'),/Source changed/);git('checkout','--','caller.js');
    });
    await t.test('a newly tracked writer cannot be omitted from the inventory',async()=>{
      await writeFile(join(root,'new.js'),"rpc('akatsuki_place_here')");git('add','new.js');
      assert.match((await verify()).failures.join('\n'),/Unreviewed reference/);git('reset','-q','HEAD','--','new.js');await rm(join(root,'new.js'));
    });
    await t.test('removed references and missing files require review',async()=>{
      await writeFile(join(root,'caller.js'),'// removed\n');assert.match((await verify()).failures.join('\n'),/Reference removed/);
      await rm(join(root,'caller.js'));assert.match((await verify()).failures.join('\n'),/ENOENT/);git('checkout','--','caller.js');
    });
    await t.test('missing repositories, unknown repositories and changed commits fail',async()=>{
      assert.match((await verifyInventory(manifest,{})).failures.join('\n'),/Missing checkout/);
      assert.match((await verifyInventory(manifest,{...roots,unknown:root})).failures.join('\n'),/Unknown source/);
      git('commit','--allow-empty','-qm','New revision');assert.match((await verify()).failures.join('\n'),/Commit changed/);
    });
    await t.test('symlinked source is refused',async()=>{
      await rm(join(root,'caller.js'));await symlink('ignored.test.js',join(root,'caller.js'));
      await assert.rejects(()=>scanRepository(root,source),/regular file/);
    });
    await t.test('discovery includes indirect callers and headers; comments remain references',()=>{
      const matches=scanText("calHub.syncSukkiri(sk);\n// akatsuki_restore_state\nheaders['x-akatsuki-app']='cal';\n");
      assert.deepEqual(matches.map(m=>m.rule),['routine','caller','actor']);
    });
  } finally {await rm(root,{recursive:true,force:true});}
});

test('catalog collector distinguishes effective privileges from row admission and discovers indirect paths',async t=>{
  const db=new PGlite();
  try {
    await db.exec(`
      create role anon;create role authenticated;create role service_role bypassrls;create role inherited_writer;
      grant inherited_writer to authenticated;
      create table akatsuki_state(id int primary key,value text);
      create table akatsuki_places(id int primary key,label text);
      create table calendar_app_sukkiri(id int primary key,payload jsonb);
      create table synthetic_ingress(id int);
      insert into akatsuki_state values(1,'retained');
      alter table akatsuki_state enable row level security;
      create policy deny_rows on akatsuki_state for all to authenticated using(false) with check(false);
      grant select on akatsuki_state to authenticated;
      grant truncate,maintain on akatsuki_state to inherited_writer;
      grant update(label) on akatsuki_places to authenticated;
      create function synthetic_write() returns void language sql security definer as $$update akatsuki_state set value='changed'$$;
      revoke execute on function synthetic_write() from anon;
      create function synthetic_wrapper() returns void language sql as $$select synthetic_write()$$;
      create function synthetic_outer() returns void language sql as $$select synthetic_wrapper()$$;
      create function synthetic_trigger() returns trigger language plpgsql as $$begin perform synthetic_outer();return new;end$$;
      create trigger ingress before insert on synthetic_ingress for each row execute function synthetic_trigger();
      create function synthetic_dynamic() returns void language plpgsql as $$begin execute 'select * from akatsuki_places';end$$;
      create view synthetic_read as select * from akatsuki_state;
    `);
    await db.exec('begin read only');
    const report=(await db.query(catalogSQL)).rows[0].shared_writer_catalog;
    await db.exec('rollback');
    const state=report.tables.find(t=>t.relation==='public.akatsuki_state');
    const places=report.tables.find(t=>t.relation==='public.akatsuki_places');
    await t.test('inherited TRUNCATE is visible despite deny-all RLS',async()=>{
      assert.equal(state.rls,true);assert.equal(state.privileges.authenticated.truncate,true);
      assert.equal(state.privileges.authenticated.maintain,true);
      assert.equal(state.privileges.authenticated.update,false);
      await db.exec('set role authenticated');assert.equal((await db.query('select * from akatsuki_state')).rows.length,0);
      // Disposable fixture only: demonstrates that an RLS filter is not a TRUNCATE filter.
      await db.exec('begin;truncate akatsuki_state;reset role');assert.equal((await db.query('select count(*)::int n from akatsuki_state')).rows[0].n,0);
      await db.exec('rollback;reset role');assert.equal((await db.query('select value from akatsuki_state')).rows[0].value,'retained');
    });
    await t.test('column-only mutation rights are not lost by table-level checks',()=>{
      assert.equal(places.privileges.authenticated.update,false);assert.equal(places.privileges.authenticated.column_update,true);
    });
    await t.test('revoking anon alone does not remove inherited PUBLIC execution',()=>{
      const fn=report.routines.find(r=>r.identity.startsWith('public.synthetic_write('));
      assert.equal(fn.privileges.anon.execute,true);assert.equal(fn.security_definer,true);assert.match(fn.definition_md5,/^[0-9a-f]{32}$/);
    });
    await t.test('recursive wrappers, external trigger bindings, views and dynamic SQL are reported',()=>{
      for(const name of ['synthetic_write','synthetic_wrapper','synthetic_outer','synthetic_trigger','synthetic_dynamic'])assert.ok(report.routines.some(r=>r.identity.startsWith('public.'+name+'(')),name);
      assert.ok(report.triggers.some(r=>r.relation==='synthetic_ingress'&&r.name==='ingress'));
      assert.ok(report.views.some(r=>r.relation==='public.synthetic_read'));
      assert.equal(report.routines.find(r=>r.identity.startsWith('public.synthetic_dynamic(')).dynamic_sql_hint,true);
    });
    await t.test('collector executes in a read-only transaction and never samples application rows',async()=>{
      assert.equal(report.activation,'hold');assert.equal(report.application_rows_read,false);
      assert.deepEqual(report.missing_roles,[]);assert.deepEqual(report.missing_relations,[]);
      assert.ok(!JSON.stringify(report).includes('retained'));
      assert.equal((await db.query('select value from akatsuki_state')).rows[0].value,'retained');
    });
    await t.test('missing objects are explicit, not silently treated as safe',async()=>{
      await db.exec('drop table calendar_app_sukkiri');
      const r=(await db.query(catalogSQL)).rows[0].shared_writer_catalog;
      assert.deepEqual(r.missing_relations,['calendar_app_sukkiri']);assert.equal(r.activation,'hold');
    });
  } finally {await db.close();}
});
