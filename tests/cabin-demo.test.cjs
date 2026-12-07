const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '..');
function load(relative) {
  const file = path.join(root, relative);
  assert.ok(fs.existsSync(file), `Missing demo feature: ${relative}`);
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const ts = require('typescript');
  const mod = new Module(file, module); mod.filename = file; mod.paths = Module._nodeModulePaths(path.dirname(file));
  mod.require = function(name) {
    // Installed Lucide exposes a CommonJS .js under type:module; load its real ESM entry on Node 26.
    if (name === 'lucide-react') return require(path.join(root, 'node_modules/lucide-react/dist/esm/lucide-react.js'));
    if (name.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => key === '__esModule' ? false : String(key) });
    if (name.startsWith('@/')) {
      const target = 'src/' + name.slice(2);
      for (const ext of ['', '.tsx', '.ts']) if (fs.existsSync(path.join(root, target + ext))) return load(target + ext);
    }
    return Module.prototype.require.call(this, name);
  };
  mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true, resolveJsonModule: true }, fileName: file }).outputText, file);
  return mod.exports;
}
test('second cabin renders explicitly fictional full record without genuine review claims', () => {
  process.env.CABIN_PROTOTYPE = '1'; delete process.env.VERCEL_ENV;
  const page = load('src/app/meraviglia/cabins/design-demo/page.tsx');
  const html = renderToStaticMarkup(React.createElement(page.default));
  assert.deepEqual(page.metadata.robots, { index: false, follow: false });
  for (const text of ['Demo cabin — fictional details and sample review. Photos are illustrative, not cabin 10064.', 'Cabin 10064', 'MSC Meraviglia', '1 sample review', '4/5 sample rating', 'Bathroom', 'Connecting', 'Lifts', 'Above', 'Below', 'Berths', 'Bed by balcony', 'What worked well', 'What could be better', 'Sample display name', 'Sailing details']) assert.ok(html.includes(text), text);
  assert.ok(html.includes(load('src/data/cabin-demo-photos.json').photos.length ? 'Cabin photos' : 'Photos pending'));
  assert.match(html, /href="\/meraviglia\/cabins\/10062\/?"/);
  assert.doesNotMatch(html, /aggregateRating|<form|type="submit"|verified guest|1 guest review/);
  process.env.VERCEL_ENV = 'production';
  assert.throws(() => page.default(), error => error.digest === 'NEXT_HTTP_ERROR_FALLBACK;404');
  delete process.env.VERCEL_ENV; delete process.env.CABIN_PROTOTYPE;
  assert.throws(() => page.default(), error => error.digest === 'NEXT_HTTP_ERROR_FALLBACK;404');
  process.env.VERCEL_ENV = 'preview'; assert.doesNotThrow(() => page.default()); delete process.env.VERCEL_ENV;
});
module.exports = { load };

test('completed demo includes two credited illustrative photos, not exact-cabin uploads', () => {
  const manifest = load('src/data/cabin-demo-photos.json');
  assert.equal(manifest.photos.length, 2, 'Two licensed photos must be integrated before release');
  process.env.VERCEL_ENV = 'preview';
  const page = load('src/app/meraviglia/cabins/design-demo/page.tsx');
  const html = renderToStaticMarkup(React.createElement(page.default));
  for (const photo of manifest.photos) {
    assert.ok(photo.src.startsWith('/images/cabin-demo/'));
    assert.ok(fs.existsSync(path.join(root, 'public', photo.src)));
    for (const field of ['alt', 'caption', 'credit', 'sourceUrl', 'licence', 'licenceUrl']) assert.ok(photo[field]);
    assert.ok(html.includes(photo.src));
    assert.ok(html.includes(photo.sourceUrl));
    assert.ok(html.includes(photo.licenceUrl));
    assert.match(photo.caption, /[Ii]llustrative/);
  }
  assert.equal((html.match(/<img /g) || []).length, 4, 'Two mosaic photos plus the same two in the expandable full gallery');
  assert.equal(new Set([...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map(match => match[1])).size, 2, 'Never invent extra photo material');
  assert.doesNotMatch(html, /Photos pending|aggregateRating|verified guest/);
  delete process.env.VERCEL_ENV;
});
