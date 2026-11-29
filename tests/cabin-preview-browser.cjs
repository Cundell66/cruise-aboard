// Local-only real Chrome proof. SeaTable responses are explicitly synthetic.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createControl}=require('../scripts/cabin-preview-control.cjs');
const {refreshSnapshot}=require('../scripts/cabin-preview.cjs');
const {chromium}=require('C:/Users/conno/AppData/Local/hermes/workspaces/website-skills-install/quality-testing/node_modules/playwright');
const out=path.resolve('../../cabin-review-planning/backend-development/implementation-evidence');
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const temp=await fs.mkdtemp(path.join(process.env.TMPDIR || process.env.TEMP,'cabin-browser-'));
 let fail=false; let call=0;
 const synthetic={'Record Key':'msc-meraviglia:10062',Ship:'MSC Meraviglia','Cabin Number':'10062',Deck:'10','Overall Occupancy':'4','Cabin Type':'Balcony','MSC Category Code':'BR1','MSC Category Name':'Deluxe Balcony','Balcony Type':'Glass','Obstructed View?':'No','Connecting Cabin':'Unknown','Accessible Cabin':'No','Bathroom Type':'Shower','Whirlpool?':'No','Bed Setup':'Synthetic bunks','Main Bed Position':'Unknown','Cruise Aboard Advice':'Synthetic advice for local test only','Private Notes':'PRIVATE_SENTINEL'};
 const server=createControl({refresh:()=>refreshSnapshot({token:'SYNTHETIC',file:path.join(temp,'snapshot.json'),fetchImpl:async()=>{if(fail) throw Error('SYNTHETIC_SECRET');call++;return {ok:true,json:async()=>call%2?{access_token:'SYNTHETIC_BASE',dtable_uuid:'9a105708-a986-409d-98d4-afba03595a01',workspace_id:119147}:{rows:[synthetic]}};}})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext(); await context.tracing.start({screenshots:true,snapshots:true});
 const receipt={browser:browser.version(),syntheticSeaTable:true,states:[],errors:[]};
 try {
  await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  const page=await context.newPage(); page.on('pageerror',e=>receipt.errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.getByRole('button',{name:'Refresh dev preview'}).click();
  await page.locator('[role=status]').filter({hasText:'generatedAt'}).waitFor();
  assert.match(await page.locator('[role=status]').innerText(),/advice/);
  assert.doesNotMatch(await fs.readFile(path.join(temp,'snapshot.json'),'utf8'),/PRIVATE_SENTINEL|SECRET/);
  await page.screenshot({path:path.join(out,'control-success.png'),fullPage:true});
  receipt.states.push('Browser button → synthetic SeaTable adapter → atomic temp snapshot → timestamp/changed fields');
  fail=true;await page.getByRole('button',{name:'Refresh dev preview'}).click();
  await page.locator('[role=status]').filter({hasText:'last good snapshot retained'}).waitFor();
  await page.screenshot({path:path.join(out,'control-failure.png'),fullPage:true});
  receipt.states.push('Refresh failure displayed with redacted error');
  for(const width of [390,1365]) {
   await page.setViewportSize({width,height:844});
   const response=await page.goto('http://127.0.0.1:9016/meraviglia/cabins/10062/',{waitUntil:'networkidle'});
   assert.equal(response.status(),200); const decline=page.getByRole('button',{name:'Decline',exact:true}); if(await decline.isVisible()) await decline.click(); assert.match(await page.locator('main').innerText(),/0 guest reviews/);
   assert.equal(await page.locator('main details[open], main img').count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.addScriptTag({path:'C:/Users/conno/AppData/Local/hermes/workspaces/website-skills-install/quality-testing/node_modules/axe-core/axe.min.js'});
   const axe=await page.evaluate(()=>axe.run(document.querySelector('main')));
   await fs.writeFile(path.join(out,`axe-${width}.json`),JSON.stringify(axe,null,2));assert.equal(axe.violations.length,0);
   await page.screenshot({path:path.join(out,`cabin-${width}.png`),fullPage:true});
   receipt.states.push({width,page:'actual Next compiled route, initial fallback snapshot',axeViolations:axe.violations.length});
  }
  assert.deepEqual(receipt.errors,[]);receipt.pass=true;
 } catch(e) {receipt.failure=e.stack;throw e;}
 finally {
  await fs.writeFile(path.join(out,'browser-receipt.json'),JSON.stringify(receipt,null,2));
  await context.tracing.stop({path:path.join(out,'browser-trace.zip')});await browser.close();await new Promise(r=>server.close(r));await fs.rm(temp,{recursive:true,force:true});console.log(JSON.stringify(receipt,null,2));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
