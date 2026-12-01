const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./quote-test-loader.cjs');
const fixture = require('./fixtures/meraviglia-provider-sample.json');
const get = () => load('src/lib/quote/widgety-grade-check.ts').getWidgetyGradeCheck;
const providerBody = () => ({cruises: fixture.sailings.map(s => ({ref:s.ref,vendor_id:s.vendorId,ship_title:s.ship,starts_on:s.startDate,starts_at:s.startPort,ends_at:s.endPort,cruise_nights:s.nights,fare_sets:[0,1].map(index=>({name:s.gradeRows.find(r=>r.fareSetIndex===index).fareSetName,fares:s.gradeRows.filter(r=>r.fareSetIndex===index).map(r=>({grade_code:r.gradeCode,grade_name:r.gradeName,availability:r.availabilityRaw}))}))})),_links:{next:null}});
test('grade check refuses production before provider access and handles missing configuration', async()=>{
 let calls=0;
 const fetch=async()=>{calls++;throw Error('must not fetch');};
 const rejected=await get()({environment:'production',token:'secret-token',appId:'secret-app',fetch});
 assert.equal(rejected.status,404);assert.equal(calls,0);
 const absent=await get()({environment:'preview',fetch});
 const result=await absent.json();assert.equal(result.connection,'not_configured');assert.equal(result.mapping,null);assert.equal(calls,0);
});
test('real sample-shaped response maps all rows without turning closed into sold out',async()=>{
 const response=await get()({environment:'preview',token:'secret-token',appId:'secret-app',fetch:async()=>Response.json(providerBody())});
 assert.equal(response.status,200);
 const result=await response.json();
 assert.equal(result.connection,'connected');assert.equal(result.outcome,'matched');
 assert.equal(result.mapping.sailings[0].rows.length,54);
 assert.equal(new Set(result.mapping.sailings[0].rows.map(r=>r.gradeCode)).size,27);
 assert.ok(result.mapping.sailings[0].groups.every(g=>g.selectable&&g.availability==='unknown'));
 assert.equal(result.mapping.currentStockVerified,false);
 assert.equal(result.occupancyNotes.gradeCode,'IS');assert.equal(result.occupancyNotes.referenceSuitability,'not_suitable');
 assert.equal(result.occupancyNotes.bookingCheckRequired,true);
 assert.equal(result.providerOccupancyBasis,'unverified');
 assert.ok(!JSON.stringify(result).includes('secret-token'));assert.ok(!JSON.stringify(result).includes('secret-app'));
 assert.equal(response.headers.get('cache-control'),'no-store');
});
test('mismatched sailing identity never produces a mapping', async()=>{
 const body=providerBody();body.cruises[0].starts_at='Dover';
 const response=await get()({environment:'preview',token:'secret-token',appId:'secret-app',fetch:async()=>Response.json(body)});
 const result=await response.json();
 assert.equal(result.connection,'connected');assert.equal(result.outcome,'not_found');assert.equal(result.mapping,null);
});

test('provider failure produces no mapping or inventory claim',async()=>{
 const response=await get()({environment:'preview',token:'secret-token',appId:'secret-app',fetch:async()=>{throw Error('private failure secret-token');}});
 const result=await response.json();assert.equal(result.connection,'unavailable');assert.equal(result.mapping,null);assert.equal(result.inventoryVerified,false);
 assert.ok(!JSON.stringify(result).includes('private failure'));
});
