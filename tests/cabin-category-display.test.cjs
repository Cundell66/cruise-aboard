'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Transpile the real TS helper rather than reimplementing its formatting.
function loadHelper() {
  const ts = require('../node_modules/typescript');
  const file = path.join(__dirname, '../src/lib/cabin-display.ts');
  const source = fs.readFileSync(file, 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const module = { exports: {} };
  Function('exports', 'require', 'module', output)(module.exports, require, module);
  return module.exports.cabinCategoryLabel;
}

test('unconfirmed blank category code does not become a leading separator', () => {
  const label = loadHelper();
  assert.equal(label('', 'Premium Balcony'), 'Premium Balcony');
  for (const value of ['', '   ']) assert.equal(label(value, 'Premium Balcony'), 'Premium Balcony');
  assert.equal(label('BR1', 'Deluxe Balcony'), 'BR1 / Deluxe Balcony');
  for (const value of ['', '   ']) assert.equal(label(value, ''), 'N/A');
});
