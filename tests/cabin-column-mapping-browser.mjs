// Owned loopback production build; read-only browser, no external writes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import {spawn,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const root=path.resolve(import.meta.dirname,'..');
const runtime='C:/Users/conno/AppData/Local/hermes/workspaces/website-skills-install/quality-testing';
const {chromium}=require(runtime+'/node_modules/playwright');
const out=path.resolve(process.env.CABIN_BROWSER_OUTPUT || path.resolve(root,'../../cabin-review-planning/column-mapping-2026-12-04/browser-final'));
await fs.mkdir(out,{recursive:true});
const probe=net.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const base=`http://127.0.0.1:${port}`;
const child=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'start','-H','127.0.0.1','-p',String(port)],{cwd:root,env:{...process.env,NEXT_TELEMETRY_DISABLED:'1',VERCEL_ENV:'preview',CABIN_PROTOTYPE:'1'},stdio:['ignore','pipe','pipe']});
let log='';child.stdout.on('data',d=>{log+=d});child.stderr.on('data',d=>{log+=d});
const receipt={ownedPID:child.pid,snapshotVersion:JSON.parse(await fs.readFile(path.join(root,'src/data/cabin-preview.json'),'utf8')).version,states:[],writes:[],errors:[],pass:false};
let browser,failure;
try {
 for(let i=0;i<80;i++){try{if((await fetch(base+'/meraviglia/cabins/10062/',{signal:AbortSignal.timeout(2000)})).ok)break;}catch{}if(i===79)throw Error('Owned server readiness failed');await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});receipt.browser=browser.version();
 for(const width of [390,1365]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  await context.tracing.start({screenshots:true,snapshots:true});
  await context.route('**/*',route=>{const req=route.request();if(!['GET','HEAD','OPTIONS'].includes(req.method())){receipt.writes.push(req.method()+' '+req.url());return route.abort();}return new URL(req.url()).origin===base?route.continue():route.fulfill({status:200,body:'',contentType:req.resourceType()==='stylesheet'?'text/css':'application/javascript'});});
  const page=await context.newPage();page.on('pageerror',e=>receipt.errors.push(e.message));
  try {
   for(const number of ['10062','13245','5001','design-demo']){
    const response=await page.goto(base+'/meraviglia/cabins/'+number+'/',{waitUntil:'networkidle'});assert.equal(response.status(),200);
    const decline=page.getByRole('button',{name:'Decline',exact:true});if(await decline.isVisible())await decline.click();
    const main=page.locator('main');const text=await main.innerText();
    assert.match(text,number==='design-demo'?/0 genuine guest reviews/:/0 guest reviews/);
    assert.doesNotMatch(await page.content(),/PRIVATE_SENTINEL|Private Notes|_creator|SEATABLE_API_TOKEN/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    if(number!=='design-demo'){
     assert.equal(await main.locator('img, form').count(),0);assert.equal(await main.locator('dl[class*="facts"] svg').count(),7);
     assert.equal(await main.locator('details[open]').count(),0);
     const config=main.locator('details').filter({has:page.getByText('Configuration notes',{exact:true})});
     await config.locator('summary').focus();await page.keyboard.press('Enter');assert.equal(await config.evaluate(el=>el.open),true);
     assert.match(await config.innerText(),/Supplied cabin notes, not a guest review/);
     await main.locator('details').filter({has:page.getByText('Sleeping arrangements',{exact:true})}).locator('summary').click();
    }else{
     assert.equal(await main.getByRole('meter').count(),4);assert.match(text,/fictional|Fictional/);
    }
    await page.addScriptTag({path:runtime+'/node_modules/axe-core/axe.min.js'});
    const axe=await page.evaluate(()=>axe.run(document.querySelector('main')));await fs.writeFile(path.join(out,`axe-${number}-${width}.json`),JSON.stringify(axe,null,2));
    assert.deepEqual(axe.violations.map(v=>v.id),[]);
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:path.join(out,`${number}-${width}.png`),fullPage:true});
    receipt.states.push({number,width,axeViolations:0,unknowns:axe.incomplete.map(v=>v.id),data:receipt.snapshotVersion===2?'Existing v2 snapshot: backward compatibility, new fields await real API refresh':'Refreshed v3 source projection'});
   }
  }finally{await context.tracing.stop({path:path.join(out,`trace-${width}.zip`)});await context.close();}
 }
 assert.deepEqual(receipt.errors,[]);assert.deepEqual(receipt.writes,[]);receipt.pass=true;
}catch(e){failure=e;receipt.failure=e.stack;}
finally{
 if(browser)await browser.close();if(child.exitCode===null)execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'pipe'});
 await fs.writeFile(path.join(out,'server.log'),log);await fs.writeFile(path.join(out,'receipt.json'),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
}
if(failure)throw failure;
