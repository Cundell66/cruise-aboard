const {completeRows,cabin}=require('./approved20-fixtures.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {projectRows,PUBLIC_FIELDS}=require('../scripts/cabin-preview.cjs');
const row=()=>({'Record Key':'msc-meraviglia:13245','Publication Status':'Draft','Cabin Label':'Original supplied label',Ship:'MSC Meraviglia','Cabin Number':'13245',Deck:'13','Cabin Type':'Balcony','MSC Category Code':'BR2','MSC Category Name':'Deluxe Balcony','Overall Occupancy':'4','Configuration Notes':'<script>CONFIG</script>\nThird berth only','Balcony Type':'Glass','Obstructed View?':'No — checked from plan','Connecting Cabin':'Yes with Cabin 13247','Accessible Cabin':'No (standard doorway)','Bathroom Type':'Shower','Whirlpool?':'Unknown','Bed Setup':'Edited bed setup','Private Notes':'PRIVATE_SENTINEL',NewColumn:'PRIVATE_SENTINEL'});
module.exports={row};
test('N/A remains explicit in optional source fields and never becomes false or an identity',()=>{
 for(const marker of ['N/A',' n/a ']) {
  const c=projectRows(completeRows({...row(),'Obstructed View?':marker,'Connecting Cabin':marker,'Accessible Cabin':marker,'Whirlpool?':marker,'Main Bed Position':marker})).cabins.find(c=>c.number==='13245');
  for(const field of ['obstructed','connecting','accessible','whirlpool'])assert.equal(c[field],null);
  for(const field of ['obstructedDetails','connectingDetails','accessibleDetails','whirlpoolDetails','mainBedPosition'])assert.equal(c[field],marker);
 }
 for(const field of ['Ship','Cabin Number','Deck','Overall Occupancy'])assert.throws(()=>projectRows(completeRows({...row(),[field]:'N/A'})));
});
test('identity edits fail clearly rather than silently moving a cabin to a different route',()=>{
 for(const edit of [{Ship:'Other ship'},{'Cabin Number':'13247'}])assert.throws(()=>projectRows(completeRows({...row(),...edit})),/Invalid cabin data: identity mismatch/);
});
test('all original columns retain their wording alongside typed predicates in strict v3 projection',()=>{
 const snapshot=projectRows(completeRows(row())); const c=snapshot.cabins.find(c=>c.number==='13245');
 assert.equal(snapshot.version,3);
 const mapping={'Cabin Label':'label',Ship:'ship','Cabin Number':'number','Cabin Type':'type','MSC Category Code':'categoryCode','MSC Category Name':'categoryName','Configuration Notes':'configurationNotes','Balcony Type':'balcony','Obstructed View?':'obstructedDetails','Connecting Cabin':'connectingDetails','Accessible Cabin':'accessibleDetails','Bathroom Type':'bathroom','Whirlpool?':'whirlpoolDetails','Bed Setup':'bedSetup'};
 for(const [source,target] of Object.entries(mapping)) assert.equal(c[target],row()[source],source);
 assert.equal(c.deck,13);assert.equal(c.occupancy,4);assert.equal(c.connecting,true);assert.equal(c.obstructed,false);assert.equal(c.accessible,false);assert.equal(c.whirlpool,null);
 assert.deepEqual(Object.keys(c).sort(),[...PUBLIC_FIELDS].sort());assert.doesNotMatch(JSON.stringify(snapshot),/PRIVATE_SENTINEL|NewColumn|Private Notes/);
});
test('new public text is bounded, nullable and rejects control characters and non-text',()=>{
 for(const source of ['Cabin Label','Configuration Notes','Obstructed View?','Connecting Cabin','Accessible Cabin','Whirlpool?']) {
  for(const value of [null,undefined,'']) {const c=projectRows(completeRows({...row(),[source]:value})).cabins.find(c=>c.number==='13245');assert.ok(Object.values(c).every(v=>v!==undefined));}
  for(const value of ['x'.repeat(4001),'Yes\u0001',{}]) assert.throws(()=>projectRows(completeRows({...row(),[source]:value})),/Invalid cabin data/);
 }
});
