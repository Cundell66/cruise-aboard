'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {projectRows,refreshSnapshot}=require('../scripts/cabin-preview.cjs');
const {mappingRow}=require('./approved20-fixtures.cjs');
const manifest=()=>require('../scripts/cabin-full-scope.json');
const rows=()=>manifest().keys.map(key=>({...mappingRow(),'Record Key':key,'Cabin Number':key.split(':')[1]}));
const scratch=process.env.TMPDIR;
test('explicit full2214 projects independent literal source scope; default remains strict twenty',()=>{
 const all=rows(), snapshot=projectRows(all,new Date(),{scope:'full2214'});
 assert.equal(snapshot.cabins.length,2214);
 assert.equal(new Set(manifest().keys).size,2214);
 assert.ok(manifest().keys.includes('msc-meraviglia:10064'));
 assert.throws(()=>projectRows(all),/scope/);
 for(const bad of [all.slice(1),[...all,all[0]],[...all.slice(1),all[1]],[...all.slice(1),{...all[0],'Record Key':'msc-meraviglia:99999','Cabin Number':'99999'}]]) assert.throws(()=>projectRows(bad,new Date(),{scope:'full2214'}),/scope/);
 assert.throws(()=>projectRows(all,new Date(),{scope:'typo'}),/scope/);
 assert.doesNotMatch(JSON.stringify(snapshot),/Private Notes|PRIVATE_SENTINEL|_creator/);
 require('../scripts/cabin-dev-publisher.cjs').validateSnapshot(snapshot,{scope:'full2214'});
 assert.throws(()=>require('../scripts/cabin-dev-publisher.cjs').validateSnapshot(snapshot));
});
test('full2214 refresh collects 1000/1000/214 pages with bounded fixed offsets before atomic promotion',async t=>{
 const dir=await fs.mkdtemp(path.join(scratch,'full-cabins-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,'snapshot.json');await fs.writeFile(file,'last-good');
 const all=rows(), offsets=[];
 const fetchImpl=async url=>({ok:true,json:async()=>{
  if(url.includes('app-access-token'))return {access_token:'SYNTHETIC',dtable_uuid:'9a105708-a986-409d-98d4-afba03595a01',workspace_id:119147};
  const offset=Number(new URL(url).searchParams.get('start'));offsets.push(offset);return {rows:all.slice(offset,offset+1000)};
 }});
 // Valid prior snapshot: stale clock guard must stay effective.
 await fs.writeFile(file,JSON.stringify({generatedAt:'2026-01-01T00:00:00.000Z',cabins:[]}));
 const result=await refreshSnapshot({token:'SYNTHETIC',file,fetchImpl,scope:'full2214'});
 assert.equal(result.count,2214);assert.deepEqual(offsets,[0,1000,2000]);
 assert.equal(JSON.parse(await fs.readFile(file)).cabins.length,2214);
 const restarted=await require('node:util').promisify(require('node:child_process').execFile)(process.execPath,['-e',"const s=JSON.parse(require('node:fs').readFileSync(process.argv[1]));require(process.argv[2]).assertApprovedKeys(s.cabins.map(c=>c.key),'full2214');process.stdout.write(String(s.cabins.length));",file,path.resolve(__dirname,'../scripts/cabin-approved-scope.cjs')],{env:{SYSTEMROOT:process.env.SYSTEMROOT},shell:false});
 assert.equal(restarted.stdout,'2214');assert.equal(restarted.stderr,'');
});
test('full2214 paginated refusal retains last-good bytes on truncated, repeated, malformed, substituted and failed pages',async t=>{
 const dir=await fs.mkdtemp(path.join(scratch,'full-cabins-refusal-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,'snapshot.json'), original=Buffer.from(JSON.stringify({generatedAt:'2026-01-01T00:00:00.000Z',cabins:[]})+'\n');
 const all=rows();
 for(const fault of ['truncated','repeated','malformed','oversized','extra','duplicate','replaced','schema','page-error','endless']){
  await fs.writeFile(file,original);let calls=0;
  const fetchImpl=async url=>{
   calls++;if(url.includes('app-access-token'))return {ok:true,json:async()=>({access_token:'SYNTHETIC',dtable_uuid:'9a105708-a986-409d-98d4-afba03595a01',workspace_id:119147})};
   const offset=Number(new URL(url).searchParams.get('start'));
   let page=all.slice(offset,offset+1000);
   if(offset===1000){
    if(fault==='page-error')throw Error('SECRET_PAGE_PAYLOAD');
    if(fault==='truncated')page=page.slice(0,200);
    if(fault==='repeated')page=all.slice(0,1000);
    if(fault==='malformed')return {ok:true,json:async()=>({rows:null})};
    if(fault==='oversized')page=all.slice(0,1001);
    if(fault==='duplicate')page[0]=all[0];
    if(fault==='replaced')page[0]={...page[0],'Record Key':'msc-meraviglia:99999','Cabin Number':'99999'};
    if(fault==='schema')page[0]={...page[0],Deck:'99'};
   }
   if(offset===2000&&fault==='extra')page.push(all[0]);
   if(fault==='endless')page=all.slice(0,1000);
   return {ok:true,json:async()=>({rows:page})};
  };
  await assert.rejects(refreshSnapshot({token:'SYNTHETIC',scope:'full2214',file,fetchImpl}),e=>!e.message.includes('SECRET'),fault);
  assert.deepEqual(await fs.readFile(file),original,fault);assert.ok(calls<=4,fault+' bounded');
  assert.deepEqual(await fs.readdir(dir),['snapshot.json']);
 }
});
module.exports={};
