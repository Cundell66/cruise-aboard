const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const row = () => ({'Record Key':'msc-meraviglia:10062',Ship:'MSC Meraviglia','Cabin Number':'10062',Deck:'10','Overall Occupancy':'4','Cabin Type':'Balcony','MSC Category Code':'BR1','MSC Category Name':'Deluxe Balcony','Balcony Type':'Glass','Obstructed View?':'No','Connecting Cabin':'Unknown','Accessible Cabin':'No','Bathroom Type':'Shower','Whirlpool?':'No','Bed Setup':'Bunk bed or convertible sofa bunks','Main Bed Position':'Unknown','Cruise Aboard Advice':'<script>alert(1)</script>','Private Notes':'PRIVATE_SENTINEL',_creator:'PRIVATE_SENTINEL','Configuration Notes':'ages 6+'});
module.exports.row = row;
test('refresh refuses a token for any other base or workspace before reading rows', async()=>{
 const {refreshSnapshot}=require('../scripts/cabin-preview.cjs');
 for(const auth of [{dtable_uuid:'12345678-1234-1234-1234-123456789abc',workspace_id:119147},{dtable_uuid:'9a105708-a986-409d-98d4-afba03595a01',workspace_id:1}]) {
  let count=0;
  await assert.rejects(refreshSnapshot({token:'test',fetchImpl:async()=>{count++;return {ok:true,json:async()=>({...auth,access_token:'test'})};}}));
  assert.equal(count,1);
 }
});
test('local control denies foreign hosts/origins/nonce, exposes no publishing route or secrets', async () => {
 const {createControl}=require('../scripts/cabin-preview-control.cjs');
 let count=0; const server=createControl({refresh:async()=>{count++;return {generatedAt:'2026-11-29T12:00:00Z',changed:['advice']};}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const base=`http://127.0.0.1:${server.address().port}`;
 try {
  const html=await (await fetch(base)).text(); const nonce=html.match(/name="nonce" value="([a-f0-9]+)"/)[1];
  assert.match(html,/Refresh dev preview/); assert.doesNotMatch(html,/SECRET|SEATABLE_API_TOKEN/);
  const raw=(route,method,headers)=>new Promise((resolve,reject)=>{const req=require('node:http').request(base+route,{method,headers},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});req.on('error',reject);req.end();});
  for(const headers of [{},{Origin:'https://evil.test'},{Origin:base},{Origin:base,'X-CSRF-Nonce':nonce,Host:'evil.test'}]) assert.equal(await raw('/refresh','POST',headers),403);
  assert.equal(count,0);
  const response=await fetch(base+'/refresh',{method:'POST',headers:{Origin:base,'X-CSRF-Nonce':nonce}});
  assert.equal(response.status,200); assert.deepEqual((await response.json()).changed,['advice']); assert.equal(count,1);
  assert.equal((await fetch(base+'/publish',{method:'POST',headers:{Origin:base,'X-CSRF-Nonce':nonce}})).status,404);
  assert.equal(await raw('/','GET',{Host:'evil.test'}),403);
 } finally {await new Promise(r=>server.close(r));}
});
test('refresh uses bounded fixed SeaTable GETs and atomically preserves last good snapshot on failures/stale clock', async () => {
 const {refreshSnapshot, SNAPSHOT_PATH}=require('../scripts/cabin-preview.cjs');
 assert.match(SNAPSHOT_PATH,/src[\\/]data[\\/]cabin-preview.json$/);
 const dir=await fs.mkdtemp(path.join(process.env.TMPDIR || os.tmpdir(),'cabin-preview-')); const file=path.join(dir,'snapshot.json');
 const calls=[]; const fake=async(url,options)=>{ calls.push({url,options}); return {ok:true,json:async()=>calls.length%2===1?{access_token:'BASE_SECRET',dtable_uuid:'9a105708-a986-409d-98d4-afba03595a01',workspace_id:119147}:{rows:[row()]}}; };
 try {
  const result=await refreshSnapshot({token:'API_SECRET',fetchImpl:fake,file,now:new Date('2026-11-29T12:00:00Z')});
  assert.ok(result.changed.includes('advice')); assert.equal(calls.length,2);
  assert.equal(calls[0].url,'https://cloud.seatable.io/api/v2.1/dtable/app-access-token/');
  assert.match(calls[1].url,/api-gateway\/api\/v2\/dtables\/9a105708-a986-409d-98d4-afba03595a01\/rows\/\?table_name=Cabins&convert_keys=true&start=0&limit=1000/);
  for(const c of calls) { assert.equal(c.options.redirect,'error'); assert.ok(c.options.signal); assert.equal(c.options.method,'GET'); }
  const good=await fs.readFile(file,'utf8'); assert.doesNotMatch(good,/SECRET|PRIVATE_SENTINEL/);
  const rename=fs.rename;
  try {
   fs.rename=async()=>{throw Error('SIMULATED_ATOMIC_RENAME_FAILURE');};
   await assert.rejects(refreshSnapshot({token:'API_SECRET',fetchImpl:fake,file,now:new Date('2026-11-29T12:30:00Z')}));
   assert.equal(await fs.readFile(file,'utf8'),good);
   assert.deepEqual(await fs.readdir(dir),['snapshot.json']);
  } finally {fs.rename=rename;}
  for(const opts of [{fetchImpl:async()=>{throw Error('API_SECRET')}},{now:new Date('2026-11-28T12:00:00Z')},{fetchImpl:async()=>({ok:false,json:async()=>({secret:'API_SECRET'})})}]) {
   await assert.rejects(refreshSnapshot({token:'API_SECRET',fetchImpl:fake,file,now:new Date('2026-11-29T13:00:00Z'),...opts}),e=>!e.message.includes('SECRET'));
   assert.equal(await fs.readFile(file,'utf8'),good);
  }
  assert.deepEqual(await fs.readdir(dir),['snapshot.json']);
 } finally {await fs.rm(dir,{recursive:true,force:true});}
});
test('rejects missing, duplicate, unrelated and mistyped records instead of silently publishing', () => {
 const {projectRows}=require('../scripts/cabin-preview.cjs');
 for(const rows of [[],[row(),row()],[{...row(),'Record Key':'other'}],[{...row(),Ship:'Other'}],[null],{},[{...row(),Deck:'99'}],[{...row(),Deck:'10.5'}],[{...row(),'Overall Occupancy':'0'}],[{...row(),'Connecting Cabin':'maybe'}],[{...row(),'Main Bed Position':{}}],[{...row(),'Cruise Aboard Advice':[]}],[{...row(),'Cabin Type':undefined}]]) assert.throws(()=>projectRows(rows),/Invalid cabin data/);
});
test('projects one explicitly allowed public cabin with typed unknowns and no private/source-policy fields', () => {
 const { projectRows } = require('../scripts/cabin-preview.cjs');
 const snapshot = projectRows([row()],new Date('2026-11-29T12:00:00Z'));
 assert.equal(snapshot.cabin.key,'msc-meraviglia:10062');
 assert.equal(snapshot.cabin.deck,10); assert.equal(snapshot.cabin.occupancy,4);
 assert.equal(snapshot.cabin.connecting,null); assert.equal(snapshot.cabin.obstructed,false);
 assert.equal(snapshot.cabin.mainBedPosition,'Unknown');
 assert.equal(snapshot.cabin.advice,'<script>alert(1)</script>');
 assert.doesNotMatch(JSON.stringify(snapshot),/PRIVATE_SENTINEL|_creator|ages 6|Configuration Notes/);
});

test('missing null and empty balcony values serialize as publishable Unknown strings',()=>{
 const {projectRows}=require('../scripts/cabin-preview.cjs');
 for(const value of [null,undefined,'']){
  const input=row();
  if(value===undefined)delete input['Balcony Type'];else input['Balcony Type']=value;
  const saved=JSON.parse(JSON.stringify(projectRows([input])));
  assert.equal(saved.cabin.balcony,'Unknown');
  assert.equal(typeof saved.cabin.balcony,'string');
  assert.ok(Object.hasOwn(saved.cabin,'balcony'));
 }
});
