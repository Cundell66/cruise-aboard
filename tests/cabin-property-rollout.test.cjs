const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const root=path.resolve(__dirname,'..');
function load(relative){
 const file=path.join(root,relative);
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));
 mod.require=function(name){
  if(name==='lucide-react')return require(path.join(root,'node_modules/lucide-react/dist/esm/lucide-react.js'));
  if(name.endsWith('.module.css'))return new Proxy({},{get:(_,k)=>k==='__esModule'?false:path.basename(name,'.module.css')+'-'+String(k)});
  if(name.startsWith('@/'))for(const ext of ['', '.tsx','.ts']){const target='src/'+name.slice(2)+ext;if(fs.existsSync(path.join(root,target)))return load(target);}
  return Module.prototype.require.call(this,name);
 };
 mod._compile(require('typescript').transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:4,module:1,esModuleInterop:true},fileName:file}).outputText,file);
 return mod.exports;
}
async function render(number){process.env.VERCEL_ENV='preview';const Page=load(number==='10062'?'src/app/meraviglia/cabins/10062/page.tsx':'src/app/meraviglia/cabins/[cabinNumber]/page.tsx').default;return renderToStaticMarkup(number==='10062'?React.createElement(Page):await Page({params:Promise.resolve({cabinNumber:number})}));}
test('every existing real record uses the property overview, feature grid, jump navigation and plain enquiry',async()=>{
 const records=load('src/data/cabin-directory.json');assert.equal(records.length,20);
 for(const record of records){const html=await render(record.number);
  assert.match(html,/aria-label="Cabin overview"/,record.number);
  assert.match(html,/aria-label="Supplied cabin features"/);
  assert.match(html,/<aside[^>]*aria-labelledby="enquiry-title"/);
  assert.match(html,/href="https:\/\/quote.cruiseaboard.co.uk\/"/);
  for(const id of ['cabin-information','guest-reviews','sources']){assert.ok(html.includes(`href="#${id}"`));assert.ok(html.includes(`id="${id}"`));}
  assert.match(html,/0 guest reviews/);assert.match(html,/not independently verified/);
  assert.doesNotMatch(html,/Alex Example|sample rating|role="meter"|<img|<form|illustrative sleeping/i);
 }
 delete process.env.VERCEL_ENV;
});
test('real property reviews contain only genuine empty state, never demonstration review content',async()=>{
 const html=await render('10062');
 assert.match(html,/No guest reviews yet/);
 assert.doesNotMatch(html,/Demonstration only|Guest contribution layout|Approved guest feedback would appear here/);
});
test('real property inherits the reference base typography and centred page container',async()=>{
 const html=await render('10062');
 assert.match(html,/<main[^>]*class="cabin-page real-cabin-property-page"/);
 delete process.env.VERCEL_ENV;
});
module.exports={load,render};
