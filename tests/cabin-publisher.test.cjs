const {NUMBERS}=require('./approved20-fixtures.cjs');
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const A='a'.repeat(40), B='b'.repeat(40), M='c'.repeat(40);
const singleSnapshot=()=>({version:3,generatedAt:new Date().toISOString(),sourceVerification:'Supplied CSV - not independently verified',cabins:[{key:'msc-meraviglia:10062',ship:'MSC Meraviglia',number:'10062',deck:10,occupancy:4,type:'Balcony',categoryCode:'BR1',categoryName:'Deluxe',balcony:'Glass',obstructed:false,connecting:null,accessible:false,whirlpool:false,bathroom:'Shower',bedSetup:'Double',mainBedPosition:'Unknown',advice:'Advice',label:'Source label',configurationNotes:'Original configuration',connectingDetails:'Unknown',obstructedDetails:'No',accessibleDetails:'No',whirlpoolDetails:'No'}]});
const snapshot=()=>({...singleSnapshot(),cabins:NUMBERS.map(number=>({...singleSnapshot().cabins[0],key:'msc-meraviglia:'+number,number}))});
async function fixture(options={}) {
 const root=await fs.mkdtemp(path.join(process.env.TMPDIR,'publisher-'));
 await fs.mkdir(path.join(root,'src/data'),{recursive:true}); await fs.mkdir(path.join(root,'.git'));
 await fs.writeFile(path.join(root,'src/data/cabin-preview.json'),JSON.stringify(options.snapshot||snapshot()));
 let pushed=false,committed=false;const calls=[];
 const run=async(exe,args,opts)=>{
  calls.push({exe,args,opts}); const a=args.slice(args.indexOf('--')+1); const text=args.join(' ');
  if(exe.endsWith('gh.exe')) {if(options.apiError)throw Error('SECRET');return JSON.stringify(text.includes('/statuses')?[{state:options.pending?'pending':'success'}]:[{id:1,sha:options.wrongDeployment?A:B,environment:'Preview'}]);}
  if(text.includes('rev-parse --absolute-git-dir')) return path.join(root,'.git');
  if(text.includes('symbolic-ref')) return options.branch||'prototype/meraviglia-cabin-10062';
  if(text.includes('remote get-url')) return text.includes('--push')&&options.pushRemote?'https://evil.test/steal.git':options.remote||'https://github.com/Cundell66/cruise-aboard.git';
  if(text.includes('status --porcelain')) return options.dirty||' M src/data/cabin-preview.json\0';
  if(text.includes('ls-remote')) return `${pushed?B:A}\trefs/heads/dev\n${pushed&&options.mainChanged?B:M}\trefs/heads/main\n`;
  if(text.includes('rev-parse HEAD')) return committed?B:A;
  if(text.includes('show HEAD:')) return JSON.stringify({...snapshot(),cabins:snapshot().cabins.map(c=>({...c,advice:options.unchanged?'Advice':'Old'}))});
  if(text.includes('commit --only')) {committed=true;return '';}
  if(text.includes('push ')){pushed=!options.pushUnknown; if(options.pushTimeout||options.pushUnknown)throw Error('SECRET failure');return '';}
  if(text.includes('diff-tree')) return options.commitOther?'package.json\0':'src/data/cabin-preview.json\0';
  return '';
 };
 const {createPublisher}=require('../scripts/cabin-dev-publisher.cjs');
 return {calls,root,publish:createPublisher({root,run,env:{CABIN_DEV_PUBLISH:'1',CABIN_LISTING_SCOPE:'approved20',SEATABLE_API_TOKEN:'SECRET'},wait:async()=>{},pollAttempts:1}),cleanup:()=>fs.rm(root,{recursive:true,force:true})};
}
test('publishes only fixed snapshot to dev and verifies deployment; strips SeaTable secret',async()=>{
 const f=await fixture();try{
  assert.deepEqual(await f.publish(),{status:'ready',sha:B,url:'https://cruise-aboard-git-dev-paul-cundells-projects.vercel.app/meraviglia/cabins/'});
  const writes=f.calls.filter(c=>c.args.some(a=>['add','commit','push'].includes(a)));
  assert.equal(writes.length,3);
  assert.ok(writes[0].args.join(' ').endsWith('add -- src/data/cabin-preview.json'));
  assert.ok(writes[1].args.join(' ').includes('commit --only'));
  assert.ok(writes[2].args.includes(`${B}:refs/heads/dev`));
  for(const c of f.calls){assert.equal(c.opts.env.SEATABLE_API_TOKEN,undefined);assert.equal(c.opts.env.GIT_TERMINAL_PROMPT,'0');assert.equal(c.opts.shell,false);}
 }finally{await f.cleanup();}
});
test('refuses dangerous branch, remote, dirty or staged code and private/stale snapshot before writes',async()=>{
 for(const options of [{branch:'main'},{remote:'https://evil.test/Cundell66/cruise-aboard.git'},{remote:'https://github.com/other/repo.git'},{dirty:'?? scripts/evil.cjs\0'},{dirty:'M  package.json\0'},{snapshot:{...snapshot(),private:'SECRET'}},{snapshot:{...snapshot(),generatedAt:'bad'}},{snapshot:{...snapshot(),cabins:snapshot().cabins.map((c,i)=>i===0?{...c,private:'SECRET'}:c)}},{snapshot:{version:1,generatedAt:new Date().toISOString(),sourceVerification:'Supplied CSV - not independently verified',cabin:snapshot().cabins[0]}},{snapshot:{...snapshot(),cabins:[...snapshot().cabins,...snapshot().cabins]}},{snapshot:{...snapshot(),cabins:[{...snapshot().cabins[0],key:'msc-meraviglia:5001',number:'5001'}]}},{snapshot:{...snapshot(),cabins:[]}}]) {
  const f=await fixture(options);try{await assert.rejects(f.publish(),/Dev publication refused/);assert.equal(f.calls.filter(c=>c.args.some(a=>['add','commit','push'].includes(a))).length,0);}finally{await f.cleanup();}
 }
});
test('timestamp-only refresh does not create a commit',async()=>{
 const f=await fixture({unchanged:true});try{assert.equal((await f.publish()).status,'unchanged');assert.equal(f.calls.filter(c=>c.args.includes('add')).length,0);}finally{await f.cleanup();}
});
test('timed-out push reads exact refs once without retry; main change is reported',async()=>{
 for(const options of [{pushTimeout:true},{pushUnknown:true},{mainChanged:true}]){
 const f=await fixture(options);try{
  const result=await f.publish();assert.equal(result.status,options.mainChanged?'main-changed':options.pushUnknown?'push-unknown':'ready');
  assert.equal(f.calls.filter(c=>c.args.includes('push')).length,1);
 }finally{await f.cleanup();}}
});
test('verifies commit scope before pushing and holds exclusive publisher lock',async()=>{
 const f=await fixture({commitOther:true});try{await assert.rejects(f.publish());assert.equal(f.calls.filter(c=>c.args.includes('push')).length,0);await fs.writeFile(path.join(f.root,'.git/cabin-dev-publisher.lock'),'locked');await assert.rejects(f.publish());assert.equal(await fs.readFile(path.join(f.root,'.git/cabin-dev-publisher.lock'),'utf8'),'locked');}finally{await f.cleanup();}
});
test('control calls injected publisher only after authenticated refresh and preserves local-only labeling',async()=>{
 const {createControl}=require('../scripts/cabin-preview-control.cjs');let n=0;
 const s=createControl({refresh:async()=>({generatedAt:'now',changed:[]}),publish:async()=>{n++;return {status:'queued'};}});await new Promise(r=>s.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${s.address().port}`;
 try{const html=await(await fetch(base)).text();assert.match(html,/Laptop-only/);assert.match(html,/cruise-aboard-git-dev-paul-cundells-projects\.vercel\.app/);const nonce=html.match(/name="nonce" value="([a-f0-9]+)"/)[1];assert.equal((await fetch(base+'/refresh',{method:'POST'})).status,403);assert.equal(n,0);const r=await fetch(base+'/refresh',{method:'POST',headers:{Origin:base,'X-CSRF-Nonce':nonce}});assert.equal((await r.json()).publication.status,'queued');assert.equal(n,1);}finally{await new Promise(r=>s.close(r));}
});
test('deployment errors and pending/wrong-SHA previews never claim readiness',async()=>{
 for(const options of [{pending:true},{wrongDeployment:true},{apiError:true}]){const f=await fixture(options);try{assert.equal((await f.publish()).status,'queued');}finally{await f.cleanup();}}
});
test('rejects mismatched push URL before any write',async()=>{const f=await fixture({pushRemote:true});try{await assert.rejects(f.publish());assert.equal(f.calls.filter(c=>c.args.includes('add')).length,0);}finally{await f.cleanup();}});
test('strict publisher accepts v3 mapped text but rejects missing, private or mistyped additions',async()=>{
 const v3=()=>({...snapshot(),version:3,cabins:snapshot().cabins.map(c=>({...c,label:'Source label',configurationNotes:'Original configuration',connectingDetails:'Unknown',obstructedDetails:'No',accessibleDetails:'No',whirlpoolDetails:'No'}))});
 const valid=await fixture({snapshot:v3()});try{assert.equal((await valid.publish()).status,'ready');}finally{await valid.cleanup();}
 for(const edit of [{configurationNotes:undefined},{label:{}},{connectingDetails:'Yes\u0001'},{configurationNotes:'x'.repeat(4001)},{private:'PRIVATE_SENTINEL'}]){
  const s=v3();s.cabins[0]={...s.cabins[0],...edit};const f=await fixture({snapshot:s});
  try{await assert.rejects(f.publish(),/Dev publication refused/);assert.equal(f.calls.filter(c=>c.args.includes('add')).length,0);}finally{await f.cleanup();}
 }
});
test('publisher accepts N/A main-bed markers without relaxing other enum validation',async()=>{
 for(const marker of ['N/A',' n/a ','not-a-valid-position']) {
  const s=snapshot();s.cabins[0].mainBedPosition=marker;
  const f=await fixture({snapshot:s});
  try {if(marker==='not-a-valid-position')await assert.rejects(f.publish());else assert.equal((await f.publish()).status,'ready');}finally{await f.cleanup();}
 }
});
test('publisher is local-only unless explicitly enabled',async()=>{
 const {createPublisher}=require('../scripts/cabin-dev-publisher.cjs');
 const publish=createPublisher({env:{},run:async()=>{throw Error('must not execute');}});
 assert.deepEqual(await publish(),{status:'local-only'});
});
