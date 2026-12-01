const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./quote-test-loader.cjs');
const sample = require('./fixtures/meraviglia-provider-sample.json');
const {mapMeravigliaGradeAvailability} = load('src/lib/quote/grade-availability.ts');
const map = (input = sample, now = '2026-12-01T12:00:00Z') => mapMeravigliaGradeAvailability(input, {now, maxAgeMs: 3600000});
const group = (result, preference) => result.sailings[0].groups.find(g => g.preference === preference);

test('projection is deeply immutable, detached and retains completeness', () => {
  const input = structuredClone(sample);
  const before = JSON.stringify(input);
  const result = map(input);
  assert.equal(result.complete, true);
  assert.equal(map({...input, complete: false}).complete, false);
  function assertFrozen(value) {
    if (value && typeof value === 'object') {
      assert.equal(Object.isFrozen(value), true);
      for (const child of Object.values(value)) assertFrozen(child);
    }
  }
  assertFrozen(result);
  assert.equal(JSON.stringify(input), before);
  assert.equal(Object.isFrozen(input), false);
  input.sailings[0].gradeRows[0].availabilityRaw = 'closed';
  input.target.port = 'changed';
  assert.equal(result.sailings[0].rows[0].availabilityRaw, 'available');
  assert.equal(result.target.port, 'Southampton');
});

test('freshness is explicit and never promotes a diagnostic into current stock', () => {
  assert.equal(map().freshness, 'stale');
  const fresh = map(sample, '2026-11-30T18:00:00Z');
  assert.equal(fresh.freshness, 'recent');
  assert.ok(fresh.sailings[0].groups.every(g => g.availability === 'unknown' && g.selectable));
  assert.equal(map(sample, '2026-11-29T18:00:00Z').freshness, 'unknown');
  assert.equal(map({...sample, observedAt: 'invalid'}).freshness, 'unknown');
  assert.equal(mapMeravigliaGradeAvailability(sample, {now: 'invalid', maxAgeMs: 10}).freshness, 'unknown');
  assert.equal(mapMeravigliaGradeAvailability(sample, {now: sample.observedAt, maxAgeMs: -1}).freshness, 'unknown');
});

test('offer disagreements, missing statuses and unknown codes remain honest and selectable', () => {
  const input = structuredClone(sample);
  input.sailings[0].gradeRows = [
    {fareSetIndex: 0, fareSetName: 'A', gradeCode: 'IR1', availabilityRaw: 'closed'},
    {fareSetIndex: 1, fareSetName: 'B', gradeCode: 'IR2', availabilityRaw: 'available'},
    {fareSetIndex: 2, fareSetName: 'C', gradeCode: 'IR1'},
    {fareSetIndex: 3, fareSetName: 'D', gradeCode: 'IB', availabilityRaw: 'waitlist'},
    {fareSetIndex: 4, fareSetName: 'E', gradeCode: 'NEW', gradeName: 'Deluxe Interior', availabilityRaw: 'available'},
    {fareSetIndex: 4, gradeCode: '__proto__', availabilityRaw: 'closed'},
  ];
  const result = map(input);
  const deluxe = group(result, 'Deluxe Interior');
  assert.equal(deluxe.rows.length, 3);
  assert.equal(deluxe.observedAvailability, 'available');
  assert.equal(deluxe.selectable, true);
  assert.equal(group(result, 'Bella Interior').observedAvailability, 'unknown');
  assert.equal(group(result, 'Bella Balcony').observedAvailability, 'unknown');
  assert.deepEqual(result.sailings[0].unmappedRows.map(r => r.gradeCode), ['NEW', '__proto__']);
  assert.equal(deluxe.rows[2].availabilityRaw, undefined);
  assert.ok(result.sailings[0].groups.every(g => g.availability === 'unknown' && g.selectable));
});

test('multiple sailing identities stay separate and other ships are never mapped as Meraviglia', () => {
  const input = structuredClone(sample);
  const second = {...structuredClone(input.sailings[0]), ref: 'OTHER', startDate: '2027-05-30', gradeRows: [{fareSetIndex: 0, gradeCode: 'IB', availabilityRaw: 'closed'}]};
  const unsupported = {...structuredClone(second), ref: 'VIRTUOSA', ship: 'MSC Virtuosa'};
  input.sailings.push(second, unsupported);
  const result = map(input);
  assert.equal(result.sailings.length, 3);
  assert.equal(result.sailings[0].matchesTarget, true);
  assert.equal(result.sailings[1].matchesTarget, false);
  assert.equal(result.sailings[2].matchesTarget, false);
  assert.equal(group(result, 'Bella Interior').rows.length, 2);
  assert.equal(result.sailings[1].groups.find(g => g.preference === 'Bella Interior').observedAvailability, 'unknown');
  assert.deepEqual(result.sailings[2].groups, []);
  assert.equal(result.sailings[2].unmappedRows.length, 1);
  for (const [field, value] of [['startPort', 'Dover'], ['nights', 8], ['ship', 'MSC Virtuosa']]) {
    const changed = structuredClone(sample);
    changed.sailings[0][field] = value;
    assert.equal(map(changed).sailings[0].matchesTarget, false);
  }
});

test('uploaded diagnostic preserves every row and maps only explicit named Meraviglia codes', () => {
  const result = map();
  assert.equal(result.sailings.length, 1);
  assert.equal(result.sailings[0].ref, 'MSCMR20270529SOUSOU');
  assert.equal(result.sailings[0].rows.length, 54);
  assert.equal(new Set(result.sailings[0].rows.map(r => r.gradeCode)).size, 27);
  assert.equal(new Set(result.sailings[0].rows.map(r => r.fareSetIndex)).size, 2);
  assert.deepEqual(group(result, 'Deluxe Interior').gradeCodes, ['IR1', 'IR2']);
  assert.equal(group(result, 'Deluxe Interior').rows.length, 4);
  assert.deepEqual(group(result, 'Deluxe Balcony').gradeCodes, ['BP', 'BR1', 'BR3', 'BR2']);
  assert.equal(group(result, 'Deluxe Balcony').rows.length, 8);
  assert.deepEqual(result.sailings[0].unmappedRows.map(r => r.gradeCode), ['BS', 'YCJ', 'YLJ', 'YJD', 'IS', 'BS', 'YCJ', 'YLJ', 'YJD', 'IS']);
  assert.equal(group(result, 'Interior Suite').gradeCodes[0], 'YIN');
  assert.equal(group(result, 'Deluxe Suite').gradeCodes[0], 'YC1');
  assert.equal(group(result, 'Royal Suite').gradeCodes[0], 'YC3');
  assert.equal(group(result, 'Duplex Suite').rows.length, 0);
  assert.equal(group(result, 'Duplex Suite').mappingBasis, 'unknown');
  assert.equal(result.observedAt, sample.observedAt);
  assert.deepEqual(result.target, sample.target);
  assert.deepEqual(result.referenceOccupancy, {adults: 2, children: 0});
  assert.equal(result.providerOccupancyBasis, 'unverified');
  assert.equal(result.occupancySuitability, 'unknown');
  assert.equal(result.currentStockVerified, false);
  assert.ok(result.sailings[0].groups.every(g => g.selectable && g.availability === 'unknown'));
  assert.equal(group(result, 'Premium Balcony').observedAvailability, 'unknown');
  assert.ok(group(result, 'Premium Balcony').rows.every(r => r.availabilityRaw === 'closed'));
  assert.equal(group(result, 'Bella Interior').observedAvailability, 'available');
});
