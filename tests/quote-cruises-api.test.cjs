const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./quote-test-loader.cjs');
const adapterPath = 'src/lib/quote/widgety.ts';
const routePath = 'src/app/api/quote/cruises/route.ts';
const ship = 'MSC Virtuosa';
const json = value => new Response(JSON.stringify(value), {headers:{'content-type':'application/json'}});
const row = (id, date='2027-04-20', extra={}) => ({id, departureDate:date, durationNights:7, title:'Barcelona round trip', itineraryCode:`CODE${id}`, ...extra});

test('normalizes real calendar dates and deduplicates identities, never same-day departures', async () => {
  const {getQuoteCruises} = load(adapterPath);
  const rows = [row(1),row(1),row(2),row(null,'2028-02-29',{itineraryCode:'LEAP',durationNights:0}),
    row(null,'2028-02-29',{itineraryCode:'LEAP',durationNights:0}),
    row(3,'2027-02-29'),row(4,'2027-04-31'),row(5,'2027-01-01JUNK'),
    row(6,'2027-04-20T23:00:00Z'),row(7,'2027-04-20',{durationNights:-3,price:0,availability:{Balcony:'sold_out'},gradeAvailability:{Suite:'available'},secret:'do not expose'}), null];
  const result = await getQuoteCruises(ship,{fetch:async u => json(new URL(u).pathname==='/api/ports' ? {ports:['Barcelona']} : {dates:rows})});
  assert.equal(result.sailings.length,5);
  assert.equal(new Set(result.sailings.map(s=>s.id)).size,5);
  assert.equal(result.sailings.find(s=>s.id==='6').date,'2027-04-20');
  assert.equal(result.sailings.find(s=>s.id==='7').nights,null);
  assert.equal(result.sailings.find(s=>s.date==='2028-02-29').nights,0);
  assert.equal(result.complete,false);
  for (const sailing of result.sailings) {
    assert.deepEqual(Object.keys(sailing).sort(),['id','date','departurePort','nights','itinerary','availability','gradeAvailability'].sort());
    assert.deepEqual(sailing.availability,{});
    assert.deepEqual(sailing.gradeAvailability,{});
    assert.notEqual(sailing.id,'null');
  }
});

test('bounded concurrent port coverage reports failures, limits and unverified pagination honestly', async () => {
  const {getQuoteCruises} = load(adapterPath);
  let active=0, peak=0, calls=0;
  const ports=Array.from({length:40},(_,i)=>`Port ${i}`);
  const result = await getQuoteCruises(ship,{fetch:async u => {
    if(new URL(u).pathname==='/api/ports') return json({ports});
    calls++; active++; peak=Math.max(peak,active);
    await new Promise(resolve=>setTimeout(resolve,5)); active--;
    if (new URL(u).searchParams.get('port')==='Port 0') throw Error('provider secret');
    return json({dates:[row(new URL(u).searchParams.get('port'))], has_more:true, next:'https://evil.example/steal'});
  }});
  assert.ok(peak>1 && peak<=4);
  assert.equal(calls,32);
  assert.equal(result.ports.length,40);
  assert.equal(result.sailings.length,31);
  assert.equal(result.complete,false);
  assert.match(result.availabilityNotice,/incomplete/i);
});

test('all port failures fail safely; successful empty is honest; unknown metadata is never complete', async () => {
  const {getQuoteCruises} = load(adapterPath);
  await assert.rejects(getQuoteCruises(ship,{fetch:async u => new URL(u).pathname==='/api/ports' ? json({ports:['Barcelona']}) : new Response('private',{status:500})}));
  const empty = await getQuoteCruises(ship,{fetch:async()=>json({ports:[]})});
  assert.equal(empty.complete,true); assert.deepEqual(empty.sailings,[]);
  const paged = await getQuoteCruises(ship,{fetch:async u=>json(new URL(u).pathname==='/api/ports' ? {ports:['Barcelona']} : {dates:[],total:50})});
  assert.equal(paged.complete,false);
  const invalidPorts = await getQuoteCruises(ship,{fetch:async u=>json(new URL(u).pathname==='/api/ports' ? {ports:[null,'Barcelona','']} : {dates:[]})});
  assert.equal(invalidPorts.complete,false);
  await assert.rejects(getQuoteCruises(ship,{fetch:async()=>json({ports:[null,'']})}));
  await assert.rejects(getQuoteCruises(ship,{fetch:async()=>new Response('x'.repeat(2_000_001))}));
});

test('per-request timeout aborts a hung catalogue without leaking provider errors', async () => {
  const {getQuoteCruises} = load(adapterPath);
  const start=Date.now();
  const keepAlive=setTimeout(()=>{},5500);
  try { await assert.rejects(getQuoteCruises(ship,{fetch:async (u,init)=>new Promise((resolve,reject)=>{
    init.signal.addEventListener('abort',()=>reject(Error('secret timeout URL')),{once:true});
  })})); } finally { clearTimeout(keepAlive); }
  assert.ok(Date.now()-start<5500);
});

test('GET validates exact supported ship before any network; errors stay public', async () => {
  const {GET} = load(routePath);
  const original = global.fetch;
  let requests=0;
  global.fetch = async () => {requests++; throw Error('secret provider query');};
  try {
    for (const query of ['', '?ship=https://evil.example', '?ship=MSC%20Virtuosa&ship=MSC%20Preziosa']) {
      const response = await GET(new Request(`http://localhost/api/quote/cruises${query}`));
      assert.equal(response.status,400);
      assert.deepEqual(await response.json(),{error:'Choose a supported MSC ship.'});
    }
    assert.equal(requests,0);
    const failed = await GET(new Request(`http://localhost/api/quote/cruises?ship=${encodeURIComponent(ship)}`));
    assert.equal(failed.status,503);
    assert.deepEqual(await failed.json(),{error:'Sailing lookup is temporarily unavailable. Please try again.'});
    assert.match(failed.headers.get('cache-control'), /no-store/);
  } finally {global.fetch=original;}
});

test('public catalogue fans out individual ports with unknown stock and exact contract', async () => {
  const {getQuoteCruises, SUPPORTED_QUOTE_SHIPS} = load(adapterPath);
  assert.equal(SUPPORTED_QUOTE_SHIPS.length,25);
  assert.ok(SUPPORTED_QUOTE_SHIPS.includes('MSC World Atlantic'));
  const seen=[];
  const result = await getQuoteCruises(ship, {fetch:async (url,init) => {
    const u=new URL(url); seen.push(u);
    assert.equal(u.origin,'https://quote.cruiseaboard.co.uk');
    assert.equal(init.method,'GET');
    assert.equal(init.redirect,'error');
    assert.equal(init.credentials,'omit');
    assert.equal(init.next.revalidate,60);
    assert.ok(init.signal);
    if (u.pathname==='/api/ports') return json({ports:['Barcelona','Santos','Barcelona','All']});
    assert.equal(u.pathname,'/api/departure-dates');
    assert.notEqual(u.searchParams.get('port'),'All');
    return json({dates:u.searchParams.get('port')==='Barcelona' ? [] : [row(2)]});
  }});
  assert.equal(seen.length,3);
  assert.deepEqual(result.ports,['Barcelona','Santos']);
  assert.equal(result.sailings.length,1);
  assert.deepEqual(result.sailings[0],{id:'2',date:'2027-04-20',departurePort:'Santos',nights:7,itinerary:'Barcelona round trip',availability:{},gradeAvailability:{}});
  assert.equal(result.complete,true);
  assert.match(result.availabilityNotice,/existing sailing feed/i);
  assert.match(result.availabilityNotice,/stock.*not verified/i);
  assert.match(result.availabilityNotice,/freshness.*not verified/i);
});
