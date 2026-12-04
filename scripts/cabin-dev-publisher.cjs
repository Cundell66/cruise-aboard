'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const execute=promisify(execFile);
const FILE='src/data/cabin-preview.json';
const BRANCH='prototype/meraviglia-cabin-10062';
const GH='C:/Program Files/GitHub CLI/gh.exe';
const URL='https://cruise-aboard-git-dev-paul-cundells-projects.vercel.app/meraviglia/cabins/';
const SHA=/^[0-9a-f]{40}$/;
const fail=()=>{throw Error('Dev publication refused; check repository state and secure configuration.');};
function createPublisher({root=path.resolve(__dirname,'..'),env=process.env,run=async(exe,args,opts)=>(await execute(exe,args,opts)).stdout,wait=ms=>new Promise(r=>setTimeout(r,ms)),pollAttempts=12}={}) {
 const childEnv={...env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'};
 for(const k of Object.keys(childEnv)) if(k.toUpperCase()==='SEATABLE_API_TOKEN') delete childEnv[k];
 const options={cwd:root,env:childEnv,shell:false,timeout:20000,maxBuffer:1024*1024,windowsHide:true};
 const git=(...args)=>run('git',['-c','credential.helper=','-c',`credential.helper=!"${GH}" auth git-credential`,'-c','user.name=Connor Lownds','-c','user.email=20345174+ConnorLownds@users.noreply.github.com',...args],options);
 const refs=async()=>{
  const text=await git('ls-remote','--refs','origin','refs/heads/main','refs/heads/dev'); const result={};
  for(const line of text.trim().split('\n')){const [sha,ref]=line.trim().split(/\s+/);if(!SHA.test(sha)) fail();result[ref]=sha;}
  if(!result['refs/heads/main']||!result['refs/heads/dev'])fail();return result;
 };
 return async()=>{
  if(env.CABIN_DEV_PUBLISH!=='1')return {status:'local-only'};
  let lock,lockPath;
  try{
   const gitDir=(await git('rev-parse','--absolute-git-dir')).trim();
   lockPath=path.join(gitDir,'cabin-dev-publisher.lock');lock=await fs.open(lockPath,'wx',0o600);
   const guard=async()=>{
    if((await git('symbolic-ref','--quiet','--short','HEAD')).trim()!==BRANCH)fail();
    const raw=(await git('remote','get-url','origin')).trim();
    const pushRemote=(await git('remote','get-url','--push','--all','origin')).trim();
    if(pushRemote!==raw)fail();
    let remote;try{remote=new globalThis.URL(raw.replace(/^git@github\.com:/,'ssh://git@github.com/'));}catch{fail();}
    if(!['https:','ssh:'].includes(remote.protocol)||remote.hostname!=='github.com'||remote.port||!['/Cundell66/cruise-aboard','/Cundell66/cruise-aboard.git'].includes(remote.pathname)||remote.search||remote.hash)fail();
    const status=await git('status','--porcelain=v1','-z','--untracked-files=all');
    for(const entry of status.split('\0').filter(Boolean))if(![' M ','M  ','MM ','?? '].some(prefix=>entry===prefix+FILE))fail();
   };
   await guard();
   const snapshot=JSON.parse(await fs.readFile(path.join(root,FILE),'utf8'));
   const keys=(value,allowed)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===allowed.sort().join(',');
   const {PUBLIC_FIELDS,V2_PUBLIC_FIELDS}=require('./cabin-preview.cjs');
   const CABIN_KEYS=snapshot.version===3 ? [...PUBLIC_FIELDS] : [...V2_PUBLIC_FIELDS];
   if(!keys(snapshot,['version','generatedAt','sourceVerification','cabins'])||![2,3].includes(snapshot.version)||snapshot.sourceVerification!=='Supplied CSV - not independently verified')fail();
   const age=Date.now()-Date.parse(snapshot.generatedAt);if(!Number.isFinite(age)||age < -60000||age>3600000||new Date(snapshot.generatedAt).toISOString()!==snapshot.generatedAt)fail();
   if(!Array.isArray(snapshot.cabins)||snapshot.cabins.length<1||snapshot.cabins.length>50)fail();
   const seen=new Set();
   for(const c of snapshot.cabins){
    if(!keys(c,CABIN_KEYS))fail();
    const match=/^msc-meraviglia:(\d{4,5})$/.exec(c.key);if(!match||c.number!==match[1]||c.ship!=='MSC Meraviglia')fail();
    if(seen.has(c.number))fail();seen.add(c.number);
    if(!Number.isInteger(c.deck)||c.deck<1||c.deck>19||!Number.isInteger(c.occupancy)||c.occupancy<1||c.occupancy>8)fail();
    for(const k of ['type','categoryCode','categoryName','balcony','bathroom','bedSetup','mainBedPosition','advice'])if(typeof c[k]!=='string'||c[k].length>4000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(c[k]))fail();
    if(snapshot.version===3)for(const k of ['label','configurationNotes','obstructedDetails','connectingDetails','accessibleDetails','whirlpoolDetails'])if(typeof c[k]!=='string'||c[k].length>4000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(c[k]))fail();
    for(const k of ['obstructed','connecting','accessible','whirlpool'])if(![true,false,null].includes(c[k]))fail();
    if(!['Unknown','By balcony','By bathroom'].includes(c.mainBedPosition)&&c.mainBedPosition.trim().toUpperCase()!=='N/A')fail();
   }
   if(!snapshot.cabins.some(c=>c.number==='10062'&&c.key==='msc-meraviglia:10062'))fail();
   const before=await refs();
   const head=(await git('rev-parse','HEAD')).trim();if(head!==before['refs/heads/dev'])fail();
   const previous=JSON.parse(await git('show',`HEAD:${FILE}`));
   const {isDeepStrictEqual}=require('node:util');
   if(previous&&previous.version===snapshot.version&&previous.sourceVerification===snapshot.sourceVerification&&isDeepStrictEqual(previous.cabins,snapshot.cabins))return {status:'unchanged',sha:head,url:URL};
   await guard();
   await git('add','--',FILE);
   await guard();
   await git('commit','--only','-m','Refresh dev cabin snapshot','--',FILE);
   const sha=(await git('rev-parse','HEAD')).trim();if(!SHA.test(sha))fail();
   const changedPaths=await git('diff-tree','--no-commit-id','--name-only','-r','-z',sha);
   if(changedPaths!==FILE+'\0')fail();
   await guard();
   try{await git('push','origin',`${sha}:refs/heads/dev`);}catch{/* Unknown transport outcome: read refs, never retry. */}
   let after;try{after=await refs();}catch{return {status:'push-unknown',sha,url:URL};}
   if(after['refs/heads/main']!==before['refs/heads/main'])return {status:'main-changed',sha,url:URL};
   if(after['refs/heads/dev']!==sha)return {status:'push-unknown',sha,url:URL};
   for(let i=0;i<pollAttempts;i++){
    try{
    const deployments=JSON.parse(await run(GH,['api',`repos/Cundell66/cruise-aboard/deployments?sha=${sha}`],options));
    const deployment=deployments.find(d=>d.sha===sha&&d.environment==='Preview'&&Number.isSafeInteger(d.id));
    if(deployment){const statuses=JSON.parse(await run(GH,['api',`repos/Cundell66/cruise-aboard/deployments/${deployment.id}/statuses`],options));if(statuses[0]?.state==='success')return {status:'ready',sha,url:URL};}
    }catch{/* Push verified; provider readiness remains unconfirmed. */}
    if(i+1<pollAttempts)await wait(5000);
   }
   return {status:'queued',sha,url:URL};
  }catch{fail();}
  finally{if(lock){await lock.close();await fs.rm(lockPath,{force:true});}}
 };
}
module.exports={createPublisher};
