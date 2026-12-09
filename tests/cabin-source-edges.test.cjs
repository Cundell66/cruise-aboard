'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {NUMBERS,completeRows,cabin,mappingRow}=require('./approved20-fixtures.cjs');
const {projectRows,projectRow,PUBLIC_FIELDS}=require('../scripts/cabin-preview.cjs');
const {APPROVED_KEYS}=require('../scripts/cabin-approved-scope.cjs');
const {validateSnapshot}=require('../scripts/cabin-dev-publisher.cjs');
const target=number=>({...mappingRow(),'Record Key':'msc-meraviglia:'+number,'Cabin Number':number});
test('synthetic fixture keys equal the literal approved twenty-key runtime contract',()=>{
 assert.equal(NUMBERS.length,20);assert.deepEqual(NUMBERS.map(n=>'msc-meraviglia:'+n).sort(),[...APPROVED_KEYS]);
});
test('actual-source 14034 literal Partially means obstructed while wording and input remain exact',()=>{
 const row={...target('14034'),'Obstructed View?':'Partially'},rows=completeRows(row),before=structuredClone(rows);
 const c=cabin(projectRows(rows),'14034');assert.equal(c.obstructed,true);assert.equal(c.obstructedDetails,'Partially');assert.deepEqual(rows,before);
 for(const field of ['Connecting Cabin','Accessible Cabin','Whirlpool?'])assert.throws(()=>projectRow({...row,[field]:'Partially'}),/Invalid cabin data/);
 for(const text of ['partially','Partially ','Partially obstructed'])assert.throws(()=>projectRow({...row,'Obstructed View?':text}),/Invalid cabin data/);
});
test('actual-source 9273 absent null and blank unconfirmed code stays empty without guessing category',()=>{
 for(const value of [undefined,null,'']){
  const row={...target('9273'),'MSC Category Name':'Premium Balcony','MSC Category Code':value};
  if(value===undefined)delete row['MSC Category Code'];
  const before=structuredClone(row),c=cabin(projectRows(completeRows(row)),'9273');
  assert.equal(c.categoryCode,'');assert.equal(c.categoryName,'Premium Balcony');assert.deepEqual(row,before);
 }
 for(const value of [0,false,{},[],'x'.repeat(4001),'BR\u0001'])assert.throws(()=>projectRow({...target('9273'),'MSC Category Code':value}),/Invalid cabin data/);
});
test('strict twenty scope rejects one nine nineteen extra duplicate and same-count substituted identities',()=>{
 const rows=completeRows();
 const swapped=structuredClone(rows);swapped[0]={'Record Key':'msc-meraviglia:10064',...swapped[0],'Cabin Number':'10064'};swapped[0]['Record Key']='msc-meraviglia:10064';
 for(const invalid of [rows.slice(0,1),rows.slice(0,9),rows.slice(0,19),[...rows,rows[0]],[...rows.slice(1),rows[1]],swapped])assert.throws(()=>projectRows(invalid),/Invalid cabin data/);
});
test('publisher exact v3 public-field guard rejects malformed complete-scope payloads and v2',()=>{
 const valid=projectRows(completeRows());validateSnapshot(valid);
 assert.deepEqual(Object.keys(valid.cabins[0]).sort(),[...PUBLIC_FIELDS].sort());
 const v2={...valid,version:2};assert.throws(()=>validateSnapshot(v2));
 for(const edit of [{configurationNotes:undefined},{label:{}},{connectingDetails:'Yes\u0001'},{configurationNotes:'x'.repeat(4001)},{private:'PRIVATE_SENTINEL'}]){
  const s=structuredClone(valid);s.cabins[0]={...s.cabins[0],...edit};assert.throws(()=>validateSnapshot(s));
 }
});
