const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const path=require('node:path');
let lucide;
test.before(async()=>{lucide=await import('lucide-react')});
function load(){const filename=path.resolve('src/lib/cabin-directory.ts');assert.ok(fs.existsSync(filename),'source-backed directory module exists');const source=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,resolveJsonModule:true,esModuleInterop:true}}).outputText;const m={exports:{}};new Function('require','module','exports',source)(p=>require(path.resolve(path.dirname(filename),p)),m,m.exports);return m.exports;}
function renderModule(relative){const filename=path.resolve(relative);assert.ok(fs.existsSync(filename),'guarded page exists');const output=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;const m={exports:{}};new Function('require','module','exports',output)(p=>{if(p==='lucide-react')return lucide;if(p==='next/navigation')return {notFound(){throw Error('404')},useSearchParams(){return new URLSearchParams()},usePathname(){return '/meraviglia/cabins/'},useRouter(){return {replace(){}}}};if(p==='next/link')return {__esModule:true,default:({children,...props})=>require('react').createElement('a',props,children)};if(p.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})};if(p==='@/lib/cabin-reviews'||p==='@/lib/cabin-photos'||p==='@/lib/cabin-display')return renderModule('src/'+p.slice(2)+'.ts');if(p==='@/lib/cabin-directory')return load();if(p.startsWith('@/'))return renderModule('src/'+p.slice(2)+'.tsx');return require(p)},m,m.exports);return m.exports;}
test('shell resolves selected source records and denies unsupported numbers and production',async()=>{process.env.VERCEL_ENV='preview';const Page=renderModule('src/app/meraviglia/cabins/[cabinNumber]/page.tsx').default;for(const c of load().previewCabins.filter(c=>c.number!=='10062'&&c.number!=='10064')){const html=require('react-dom/server').renderToStaticMarkup(await Page({params:Promise.resolve({cabinNumber:c.number})}));assert.ok(html.includes('Cabin '+c.number));assert.ok(html.includes(c.category.replaceAll('&','&amp;')));assert.match(html,/0 guest reviews/);assert.match(html,/class="breadcrumb"/);assert.match(html,/class="lede"/);assert.match(html,/aria-label="Cabin overview"/);assert.match(html,/not independently verified/);assert.match(html,/id="cabin-information"/);assert.match(html,/aria-label="Supplied cabin features"/);assert.match(html,/class="emptyReviews"/);assert.match(html,/No rating until genuine guest feedback is approved/);assert.match(html,/class="supporting"/);assert.match(html,/id="sleeping"[^>]*aria-labelledby="sleeping-title"/);assert.match(html,/<summary>Location &amp; unknowns<\/summary>/);assert.match(html,/<details id="sources"[^>]*><summary>Photos, sources &amp; limitations<\/summary>/);assert.doesNotMatch(html,/<details open|<img|<form/);for(const value of [c.type,c.deck,c.balcony,c.obstructed,c.connecting,c.accessible,c.bathroom,c.whirlpool,c.beds])if(value.trim().toUpperCase()!=='N/A')assert.ok(html.includes(value.replaceAll('&','&amp;')),value);assert.doesNotMatch(html,/N\/A/);}await assert.rejects(()=>Page({params:Promise.resolve({cabinNumber:'99999'})}),/404/);process.env.VERCEL_ENV='production';process.env.CABIN_PROTOTYPE='1';await assert.rejects(()=>Page({params:Promise.resolve({cabinNumber:'5001'})}),/404/);delete process.env.VERCEL_ENV;delete process.env.CABIN_PROTOTYPE;});
test('directory renders twenty source cabins plus labelled demo behind the production-deny guard',()=>{process.env.VERCEL_ENV='preview';const Page=renderModule('src/app/meraviglia/cabins/page.tsx').default;const html=require('react-dom/server').renderToStaticMarkup(Page());assert.match(html,/Find your cabin/);assert.equal((html.match(/data-cabin-number=/g)||[]).length,21);assert.match(html,/Demo.*fictional/);assert.match(html,/21 preview records/);assert.match(html,/20 supplied/);assert.match(html,/Cabin 10064/);assert.match(html,/1 sample review/);assert.match(html,/Cabin number/);assert.match(html,/More filters/);process.env.VERCEL_ENV='production';process.env.CABIN_PROTOTYPE='1';assert.throws(()=>Page(),/404/);delete process.env.VERCEL_ENV;delete process.env.CABIN_PROTOTYPE;});
test('solo-capacity shell uses person rather than people',async(t)=>{const old=process.env.VERCEL_ENV;t.after(()=>{if(old===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old;});process.env.VERCEL_ENV='preview';const c=load().cabins.find(c=>c.capacity==='1');assert.ok(c,'sample includes a solo cabin');const Page=renderModule('src/app/meraviglia/cabins/[cabinNumber]/page.tsx').default;const html=require('react-dom/server').renderToStaticMarkup(await Page({params:Promise.resolve({cabinNumber:c.number})}));assert.match(html,/1 person/);assert.doesNotMatch(html,/1 people/);});
test('filters AND together, search by number and exclude unknown only for explicit predicates',()=>{const {cabins,filterCabins}=load();assert.equal(typeof filterCabins,'function');assert.equal(filterCabins(cabins,{}).length,20);assert.deepEqual(filterCabins(cabins,{q:'10062',type:'Balcony',deck:'10',capacity:'4'}).map(c=>c.number),['10062']);assert.equal(filterCabins(cabins,{q:'10062',type:'Interior'}).length,0);assert.equal(filterCabins(cabins,{q:'99999'}).length,0);const unknown={...cabins[0],connecting:'Unknown',accessible:'Unknown'};assert.equal(filterCabins([unknown],{}).length,1);assert.equal(filterCabins([unknown],{connecting:'No'}).length,0);assert.ok(filterCabins(cabins,{connecting:'Yes'}).every(c=>c.connecting.startsWith('Yes')));});
test('sample contains exactly twenty real cabins covering all decks and categories',()=>{const {cabins}=load();assert.equal(cabins.length,20);assert.equal(new Set(cabins.map(c=>c.number)).size,20);assert.ok(cabins.some(c=>c.number==='10062'));assert.ok(!cabins.some(c=>c.number==='10064'));assert.equal(new Set(cabins.map(c=>c.deck)).size,11);assert.equal(new Set(cabins.map(c=>c.type)).size,5);assert.equal(new Set(cabins.map(c=>c.category)).size,17);});

test('finder omits N/A card fields and filter choices, keeping the cabin and Unknown',()=>{
 const Finder=renderModule('src/components/cabins/cabin-finder.tsx').CabinFinder;
 const cabins=[{...load().cabins[0],type:' n/a ',category:'N/A',bathroom:'N/A'}, {...load().cabins[1],bathroom:'Unknown'}];
 const html=require('react-dom/server').renderToStaticMarkup(require('react').createElement(Finder,{cabins}));
 assert.doesNotMatch(html,/n\/a/i);assert.match(html,/Unknown/);assert.equal((html.match(/data-cabin-number=/g)||[]).length,2);
});
test('N/A display matching is exact and categories retain applicable parts',()=>{
 const {isNotApplicable,cabinCategoryLabel}=renderModule('src/lib/cabin-display.ts');
 for(const marker of ['N/A',' n/a ']) assert.equal(isNotApplicable(marker),true);
 for(const value of ['Unknown','No','',undefined,'N/A for balcony only','Not applicable'])assert.equal(isNotApplicable(value),false);
 assert.equal(cabinCategoryLabel('N/A','Interior'),'Interior');assert.equal(cabinCategoryLabel('IB',' n/a '),'IB');assert.equal(cabinCategoryLabel('N/A','N/A'),'N/A');
});
test('checked snapshot facts feed the finder without altering supplied source rows',()=>{
 const {cabins,filterCabins,applyCabinPreview}=load();
 assert.equal(typeof applyCabinPreview,'function','A checked-preview directory projection is required');
 const before=JSON.stringify(cabins);
 const checked={key:'msc-meraviglia:10062',number:'10062',deck:11,occupancy:1,type:'Interior',categoryCode:'TEST',categoryName:'Synthetic',balcony:'Unknown',obstructed:null,connecting:null,accessible:null,whirlpool:null,bathroom:'Unknown',bedSetup:'Unknown'};
 const records=applyCabinPreview(cabins,checked);
 assert.equal(records.length,20); assert.equal(JSON.stringify(cabins),before);
 assert.deepEqual(filterCabins(records,{q:'10062',deck:'11',capacity:'1',type:'Interior'}).map(c=>c.number),['10062']);
 assert.equal(filterCabins(records,{q:'10062',connecting:'No'}).length,0);
 assert.equal(records.find(c=>c.number==='10062').connecting,'Unknown');
 assert.equal(records.filter((c,i)=>c!==cabins[i]).length,1);
});
test('checked previews apply to every matching cabin without touching supplied rows',()=>{
 const {cabins,applyCabinPreviews}=load();
 const base={balcony:'Unknown',obstructed:null,connecting:null,accessible:null,whirlpool:null,bathroom:'Unknown',bedSetup:'Unknown',categoryName:'Synthetic'};
 const checked=[{...base,key:'msc-meraviglia:5001',number:'5001',deck:7,occupancy:3,type:'Suite',categoryCode:'T1'},{...base,key:'msc-meraviglia:8049',number:'8049',deck:9,occupancy:2,type:'Interior',categoryCode:'T2'}];
 const before=JSON.stringify(cabins);
 const records=applyCabinPreviews(cabins,checked);
 assert.equal(records.length,20);
 assert.equal(JSON.stringify(cabins),before);
 assert.equal(records.find(c=>c.number==='5001').deck,'7');
 assert.equal(records.find(c=>c.number==='5001').capacity,'3');
 assert.equal(records.find(c=>c.number==='8049').type,'Interior');
 assert.equal(records.find(c=>c.number==='5003').deck,cabins.find(c=>c.number==='5003').deck);
 assert.equal(records.filter((c,i)=>c!==cabins[i]).length,2);
 assert.throws(()=>applyCabinPreviews(cabins,[{...checked[0],key:'msc-meraviglia:5002'}]),/Invalid checked cabin preview/);
});
test('every checked snapshot cabin renders its own page from the snapshot record',async()=>{
 const {checkedCabins,previewCabins}=load();
 const {cabinCategoryLabel}=require('../src/lib/cabin-display.ts');
 assert.ok(checkedCabins.length>=9,'the checked snapshot carries the batch');
 process.env.VERCEL_ENV='preview'; delete process.env.CABIN_PROTOTYPE;
 const Page=renderModule('src/app/meraviglia/cabins/[cabinNumber]/page.tsx').default;
 for(const c of checkedCabins.filter(c=>c.number!=='10062')){
  const html=require('react-dom/server').renderToStaticMarkup(await Page({params:Promise.resolve({cabinNumber:c.number})}));
  const supplied=previewCabins.find(s=>s.number===c.number);
  assert.ok(html.includes('Cabin '+c.number),c.number);
  assert.ok(html.includes(cabinCategoryLabel(c.categoryCode,c.categoryName).replaceAll('&','&amp;')),c.number+' category');
  assert.ok(html.includes('<dt>Deck</dt><dd>'+c.deck+'</dd>'),c.number+' deck');
  assert.ok(html.includes('<dt>Main bed position</dt><dd>'+(c.mainBedPosition||'Unknown')+'</dd>'),c.number+' bed');
  assert.ok(html.includes(String(supplied.capacity)+' people')||supplied.capacity==='1'&&html.includes('1 person'),c.number+' capacity');
  assert.match(html,/0 guest reviews/);
  assert.doesNotMatch(html,/<form|<img|<details open/);
 }
 delete process.env.VERCEL_ENV;
});
