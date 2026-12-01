const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const root = path.resolve(__dirname, '..');
function load(file, mocks = {}) {
  const output = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX, target:ts.ScriptTarget.ES2022}}).outputText;
  const module = {exports:{}};
  new Function('require','module','exports', output)(name => name in mocks ? mocks[name] : name === '@/lib/quote/uk-date' ? require('./quote-test-loader.cjs')('src/lib/quote/uk-date.ts') : require(name), module, module.exports);
  return module.exports;
}
test('diagnostic renders explicit non-booking safety and user initiated check', () => {
  const {AvailabilityCheck} = load('src/components/quote/availability-check.tsx');
  const html = renderToStaticMarkup(React.createElement(AvailabilityCheck));
  assert.match(html, /Diagnostic only/);
  assert.match(html, /Current stock unverified/);
  assert.match(html, /not a booking guarantee/);
  assert.match(html, /Check Meraviglia sample/);
  assert.doesNotMatch(html, /sold out/i);
});
test('page rejects production before rendering and is noindex', () => {
  const previous = process.env.VERCEL_ENV;
  let renders = 0;
  const page = load('src/app/quote/availability-check/page.tsx', {'next/navigation': {notFound() {throw new Error('NOT_FOUND');}}, '@/components/quote/availability-check': {AvailabilityCheck() {renders++; return null;}}});
  try {
    process.env.VERCEL_ENV = 'production';
    assert.throws(() => page.default(), /NOT_FOUND/);
    assert.equal(renders, 0);
    process.env.VERCEL_ENV = 'preview';
    assert.match(renderToStaticMarkup(page.default()), /<main/);
    assert.deepEqual(page.metadata.robots, {index:false, follow:false});
  } finally { if (previous === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = previous; }
});
test('no matching provider sailing has an honest empty-state message', () => {
  const {diagnosticResultMessage} = load('src/components/quote/availability-check.tsx');
  assert.match(diagnosticResultMessage({connection:'connected',outcome:'not_found',mapping:null}), /No matching sailing/);
});

test('diagnostic dates use the existing UK-date formatter', () => {
  const source=fs.readFileSync(path.join(root,'src/components/quote/availability-check.tsx'),'utf8');
  assert.match(source, /formatUKDate\(result\.target\.date\)/);
  assert.match(source, /formatUKDate\(sailing\.startDate\)/);
});

module.exports = {load};
