const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./quote-test-loader.cjs');
test('ISO date-only sailing display is deterministic UK format', () => {
  const {formatUKDate} = load('src/lib/quote/uk-date.ts');
  assert.equal(formatUKDate('2030-01-05'), '05/01/2030');
  assert.equal(formatUKDate('2028-02-29'), '29/02/2028');
  assert.equal(formatUKDate(''), '');
});
test('UK input parses real calendar dates only, preserving canonical ISO output', () => {
  const {parseUKDate} = load('src/lib/quote/uk-date.ts');
  assert.equal(parseUKDate('29/02/2028'), '2028-02-29');
  assert.equal(parseUKDate('05/01/2030'), '2030-01-05');
  for (const value of ['', '05/01/20', '2030-01-05', '31/04/2030', '29/02/2030', '00/01/2030', '01/13/2030', '01/01/0000']) assert.equal(parseUKDate(value), null, value);
});
