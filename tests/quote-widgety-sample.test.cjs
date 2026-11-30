const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./quote-test-loader.cjs');
const run = (options) => load('src/lib/quote/widgety-sample.ts').getWidgetySample(options);
const credentials = {environment:'preview', token:'FAKE_TOKEN_ONLY', appId:'FAKE_APP_ONLY'};
const sailing = (extra={}) => ({ref:'sailing-1',vendor_id:'vendor-1',ship_title:'MSC Meraviglia',starts_on:'2027-05-29T17:00:00Z',starts_at:'Southampton',ends_at:'Southampton',cruise_nights:7,fare_sets:[],...extra});
const response = (cruises, next=null) => Response.json({cruises,_links:{next}});

test('documented exact filters and raw fare-set rows, with separate sailing identities', async () => {
  let calls=0;
  const result=await run({...credentials,fetch:async(url,init)=>{
    calls++;
    assert.equal(url.origin+url.pathname,'https://www.widgety.co.uk/api/cruises.json');
    for (const [key,value] of Object.entries({operator:'msc-cruises',ship_name:'MSC Meraviglia',start_date_range_beginning:'2027-05-29',start_date_range_end:'2027-05-30',start_from:'Southampton',limit:'25',page:'1'})) assert.equal(url.searchParams.get(key),value);
    assert.equal(init.headers.Accept,'application/json;api_version=2');
    assert.equal(init.redirect,'error'); assert.equal(init.cache,'no-store');
    return response([
      sailing({fare_sets:[{name:'Standard',fares:[{grade_code:'IB',grade_name:'Inside',availability:'Closed',price:0},{grade_code:'OB',availability:'Waitlist',price:null}]},{name:'Club',fares:[{grade_code:'IB',availability:'Available'},{grade_code:'X',availability:''},{grade_code:'Y'}]}]}),
      sailing({ref:'sailing-2',vendor_id:'vendor-2'}),
      sailing({ship_title:'MSC Virtuosa'}), sailing({starts_on:'2027-05-30'}), sailing({starts_at:'Liverpool'}), sailing({cruise_nights:8})
    ]);
  }});
  const data=await result.json();
  assert.equal(calls,1); assert.equal(data.connection,'connected'); assert.equal(data.outcome,'matched');
  assert.equal(data.inventoryVerified,false); assert.equal(data.complete,true);
  assert.equal(data.sailings.length,2); assert.equal(data.sailings[1].ref,'sailing-2');
  assert.deepEqual(data.sailings[0].gradeRows.map(r=>[r.fareSetIndex,r.gradeCode,r.availabilityRaw]),[[0,'IB','Closed'],[0,'OB','Waitlist'],[1,'IB','Available'],[1,'X',''],[1,'Y',null]]);
  assert.equal(data.sailings[0].gradeRows.some(row=>'price' in row),false);
  assert.equal(JSON.stringify(data).includes(credentials.token),false);
});

test('bounded pagination never follows credential links and reports partial coverage', async () => {
  let calls=0;
  const data=await (await run({...credentials,fetch:async(url,init)=>{
    calls++; assert.equal(url.origin,'https://www.widgety.co.uk');
    assert.equal(url.searchParams.get('page'),String(calls)); assert.ok(init.signal);
    return response(Array.from({length:25},()=>sailing({starts_at:'Liverpool'})), 'https://evil.invalid/?token=LEAK');
  }})).json();
  assert.equal(calls,3); assert.equal(data.outcome,'not_found'); assert.equal(data.complete,false);
  assert.equal(data.pagesFetched,3); assert.equal(data.recordsInspected,75);
  assert.equal(JSON.stringify(data).includes('LEAK'),false);
});

test('allowlisted output redacts URLs, credentials, objects and truncates visibly', async () => {
  const bad=sailing({ref:'https://evil.invalid/?token=LEAK',vendor_id:credentials.token,
    fare_sets:Array.from({length:31},(_,i)=>({name:i===0?'token=LEAK':'Fare',fares:Array.from({length:11},()=>({grade_code:'IB',grade_name:credentials.appId,availability:{secret:'LEAK'},price:123}))}))});
  const data=await (await run({...credentials,fetch:async()=>response([bad])})).json();
  assert.equal(data.complete,false); assert.equal(data.gradeRowCount,300);
  assert.equal(data.fareSetCount,30); assert.equal(data.sailings[0].ref,null);
  assert.equal(data.sailings[0].vendorId,null);
  assert.equal(data.sailings[0].gradeRows[0].gradeName,null);
  assert.equal(data.sailings[0].gradeRows[0].availabilityRaw,null);
  assert.equal(JSON.stringify(data).includes('LEAK'),false);
});

test('failure, malformed response and oversized body return safe incomplete diagnostics', async () => {
  const fakes=[async()=>{throw Error(credentials.token);},async()=>new Response('',{status:401}),async()=>Response.json({error:credentials.token}),async()=>new Response('x'.repeat(2_000_001))];
  for (const fetch of fakes) {
    const result=await run({...credentials,fetch}); const data=await result.json();
    assert.equal(result.status,200); assert.equal(data.connection,'unavailable');
    assert.equal(data.complete,false); assert.equal(data.inventoryVerified,false);
    assert.equal(JSON.stringify(data).includes(credentials.token),false);
  }
});

test('unknown pagination is incomplete; absent fares never imply stock', async () => {
  const data=await (await run({...credentials,fetch:async()=>Response.json({cruises:[sailing({fare_sets:null})]})})).json();
  assert.equal(data.complete,false); assert.equal(data.outcome,'matched');
  assert.equal(data.sailings[0].gradeRows.length,0); assert.equal(data.inventoryVerified,false);
});

test('route is dynamic node preview-only and distinguishes confirmed reference occupancy', async () => {
  const previous=process.env.VERCEL_ENV;
  process.env.VERCEL_ENV='production';
  try {
    const route=load('src/app/api/quote/provider-sample/route.ts');
    assert.equal(route.runtime,'nodejs'); assert.equal(route.dynamic,'force-dynamic');
    assert.equal((await route.GET()).status,404);
  } finally {if(previous===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous;}
  const data=await (await run({...credentials,fetch:async()=>response([sailing({fare_sets:null})])})).json();
  assert.deepEqual(data.referenceOccupancy,{adults:2,children:0});
  assert.equal(data.providerOccupancyBasis,'unverified');
  assert.equal(data.sailings[0].gradeData,'no_grade_data');
  assert.equal(data.connection,'connected');
});

test('malformed timestamp is not an exact sailing match', async () => {
  const data=await (await run({...credentials,fetch:async()=>response([sailing({starts_on:'2027-05-29T99:99secret'})])})).json();
  assert.equal(data.outcome,'not_found'); assert.equal(data.sailings.length,0);
});

test('hung response stream is aborted within per-request deadline', async () => {
  let cancelled=false;
  const data=await (await run({...credentials,fetch:async()=>new Response(new ReadableStream({cancel(){cancelled=true;}}))})).json();
  assert.equal(cancelled,true); assert.equal(data.connection,'unavailable'); assert.equal(data.complete,false);
});

test('production and absent credentials never fetch', async () => {
  let calls=0; const fetch=async()=>{calls++; throw Error('must not fetch');};
  assert.equal((await run({...credentials,environment:'production',fetch})).status,404);
  const result=await run({environment:'development',fetch});
  assert.equal((await result.json()).connection,'not_configured');
  assert.equal(result.headers.get('cache-control'),'no-store');
  assert.equal(calls,0);
});
