// Explicit opt-in READ-ONLY live catalogue proof. Not part of fixture tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./quote-test-loader.cjs');
const {GET} = load('src/app/api/quote/cruises/route.ts');
(async()=>{
  const evidence={observedAt:new Date().toISOString(),kind:'Real GET route execution against original public catalogue; NOT Widgety stock proof',ships:[]};
  for (const ship of ['MSC Virtuosa','MSC Preziosa']) {
    const start=Date.now();
    const response=await GET(new Request('http://localhost/api/quote/cruises?ship='+encodeURIComponent(ship)));
    const body=await response.json();
    assert.equal(response.status,200,JSON.stringify(body));
    assert.equal(body.ship,ship);
    assert.ok(body.ports.length>0);
    assert.ok(body.sailings.length>0);
    assert.equal(new Set(body.sailings.map(s=>s.id)).size,body.sailings.length);
    const perPort=Object.fromEntries(body.ports.map(p=>[p,body.sailings.filter(s=>s.departurePort===p).length]));
    assert.equal(Object.values(perPort).reduce((a,b)=>a+b,0),body.sailings.length);
    for (const s of body.sailings) {
      assert.deepEqual(s.availability,{}); assert.deepEqual(s.gradeAvailability,{});
      assert.match(s.date,/^\d{4}-\d{2}-\d{2}$/);
    }
    evidence.ships.push({ship,status:response.status,complete:body.complete,ports:body.ports.length,sailings:body.sailings.length,uniqueDates:new Set(body.sailings.map(s=>s.date)).size,perPort,firstDate:body.sailings[0].date,lastDate:body.sailings.at(-1).date,elapsedMs:Date.now()-start,availabilityNotice:body.availabilityNotice});
  }
  const output=JSON.stringify(evidence,null,2);
  fs.writeFileSync(path.resolve(__dirname,'../../evidence/backend/live-catalogue-proof.json'),output+'\n');
  console.log(output);
})().catch(()=>{console.error('Live catalogue proof failed; no private upstream error printed.');process.exitCode=1;});
