const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const row = () => ({'Record Key':'msc-meraviglia:10062','Publication Status':'Draft',Ship:'MSC Meraviglia','Cabin Number':'10062',Deck:'10','Overall Occupancy':'4','Cabin Type':'Balcony','MSC Category Code':'BR1','MSC Category Name':'Deluxe Balcony','Balcony Type':'Glass','Obstructed View?':'No','Connecting Cabin':'Unknown','Accessible Cabin':'No','Bathroom Type':'Shower','Whirlpool?':'No','Bed Setup':'Bunk bed or convertible sofa bunks','Main Bed Position':'Unknown','Cruise Aboard Advice':'<script>alert(1)</script>','Private Notes':'PRIVATE_SENTINEL',_creator:'PRIVATE_SENTINEL','Configuration Notes':'ages 6+'});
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
  assert.deepEqual(result.changed,['msc-meraviglia:10062']); assert.equal(calls.length,2);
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
 assert.equal(snapshot.version,2);
 assert.equal(snapshot.cabins.length,1);
 const cabin = snapshot.cabins[0];
 assert.equal(cabin.key,'msc-meraviglia:10062');
 assert.equal(cabin.deck,10); assert.equal(cabin.occupancy,4);
 assert.equal(cabin.connecting,null); assert.equal(cabin.obstructed,false);
 assert.equal(cabin.mainBedPosition,'Unknown');
 assert.equal(cabin.advice,'<script>alert(1)</script>');
 assert.deepEqual(Object.keys(cabin).sort(),['accessible','advice','balcony','bathroom','bedSetup','categoryCode','categoryName','connecting','deck','key','mainBedPosition','number','obstructed','occupancy','ship','type','whirlpool']);
 assert.doesNotMatch(JSON.stringify(snapshot),/PRIVATE_SENTINEL|_creator|ages 6|Configuration Notes/);
});

test('missing null and empty balcony values serialize as publishable Unknown strings',()=>{
 const {projectRows}=require('../scripts/cabin-preview.cjs');
 for(const value of [null,undefined,'']){
  const input=row();
  if(value===undefined)delete input['Balcony Type'];else input['Balcony Type']=value;
  const saved=JSON.parse(JSON.stringify(projectRows([input])));
  assert.equal(saved.cabins[0].balcony,'Unknown');
  assert.equal(typeof saved.cabins[0].balcony,'string');
  assert.ok(Object.hasOwn(saved.cabins[0],'balcony'));
 }
});

const batchRow = (number, deck, extra = {}) => ({...row(), 'Record Key':'msc-meraviglia:' + number, 'Cabin Number':number, Deck:String(deck), ...extra});
test('projects a multi-cabin batch ordered by deck then number with unique keys', () => {
 const {projectRows}=require('../scripts/cabin-preview.cjs');
 const rows=[batchRow('18001',18),batchRow('5001',5),batchRow('10131',10),batchRow('5014',5)];
 const snapshot=projectRows(rows,new Date('2026-12-01T09:00:00Z'));
 assert.equal(snapshot.version,2);
 assert.deepEqual(snapshot.cabins.map(c=>c.number),['5001','5014','10131','18001']);
 assert.deepEqual(snapshot.cabins.map(c=>c.deck),[5,5,10,18]);
 assert.equal(snapshot.generatedAt,'2026-12-01T09:00:00.000Z');
});
test('rejects duplicate, oversized, non-draft, and mismatched multi-cabin batches', () => {
 const {projectRows}=require('../scripts/cabin-preview.cjs');
 const many=Array.from({length:51},(_,i)=>batchRow(String(10000+i),10));
 for(const rows of [
  [batchRow('5001',5),batchRow('5001',5)],
  [batchRow('5001',5),{...batchRow('5001',5),'Cabin Number':'5002'}],
  many,
  [batchRow('5001',5,{'Publication Status':'Published'})],
  [batchRow('5001',5,{'Record Key':'msc-meraviglia:5002'})],
  [batchRow('5001',5,{'Connecting Cabin':'maybe'})],
 ]) assert.throws(()=>projectRows(rows),/Invalid cabin data/);
 const linked=projectRows([batchRow('13245',13,{'Connecting Cabin':'Yes with Cabin 13247','Obstructed View?':'No'})]);
 assert.equal(linked.cabins[0].connecting,true);
});
test('batch projection keeps private notes and internal fields out of the public snapshot', () => {
 const {projectRows}=require('../scripts/cabin-preview.cjs');
 const snapshot=projectRows([batchRow('5001',5,{'Private Notes':'PRIVATE_SENTINEL','Configuration Notes':'ages 6+','_creator':'PRIVATE_SENTINEL'})]);
 const text=JSON.stringify(snapshot);
 assert.doesNotMatch(text,/PRIVATE_SENTINEL|_creator|ages 6|Configuration Notes/);
 assert.deepEqual(Object.keys(snapshot).sort(),['cabins','generatedAt','sourceVerification','version']);
});
test('committed snapshot holds the nine checked cabins with only allowlisted public fields', () => {
 const {PUBLIC_FIELDS}=require('../scripts/cabin-preview.cjs');
 const snapshot=JSON.parse(require('node:fs').readFileSync(path.resolve(__dirname,'../src/data/cabin-preview.json'),'utf8'));
 assert.equal(snapshot.version,2);
 assert.equal(snapshot.cabins.length,9);
 assert.deepEqual(snapshot.cabins.map(c=>c.number),['5001','5014','8049','8057','10062','10131','13245','15008','18001']);
 for(const c of snapshot.cabins){
  assert.deepEqual(Object.keys(c).sort(),[...PUBLIC_FIELDS].sort(),c.number);
  assert.equal(c.key,'msc-meraviglia:'+c.number);
  assert.equal(c.ship,'MSC Meraviglia');
  assert.equal(c.mainBedPosition,'Unknown');
  assert.equal(c.advice, c.number==='10062'?'Test note for advice':'');
  assert.ok(!('Private Notes' in c)&&!('Configuration Notes' in c));
 }
 assert.doesNotMatch(JSON.stringify(snapshot),/PRIVATE_SENTINEL|Configuration Notes|Private Notes|ages 6/);
});
