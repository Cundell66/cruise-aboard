const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const React = require('react');
let lucide;
let previewFixture;
const project = path.resolve(__dirname, '..');
function snapshotFixture() {
  return { version: 2, generatedAt: '2026-11-29T12:00:00.000Z', cabins: [{ key: 'msc-meraviglia:10062', ship: 'MSC Meraviglia', number: '10062', deck: 10, occupancy: 4, type: 'Balcony', categoryCode: 'BR1', categoryName: 'Deluxe Balcony', balcony: 'Glass', obstructed: false, connecting: false, accessible: false, whirlpool: false, bathroom: 'Shower', bedSetup: 'Synthetic bunks', mainBedPosition: 'Unknown', advice: '' }] };
}
function load(relative) {
  const filename = path.join(project, relative);
  assert.ok(fs.existsSync(filename), `Missing cabin feature: ${relative}`);
  const ts = require('typescript');
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true }, fileName: filename,
  });
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod.require = function(name) {
    if (name.endsWith('cabin-preview.json') && previewFixture) return previewFixture;
    if (name === 'lucide-react') return lucide;
    if (name.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => key === '__esModule' ? false : String(key) });
    if (name.startsWith('@/')) {
      for (const ext of ['.tsx', '.ts']) {
        const target = 'src/' + name.slice(2) + ext;
        if (fs.existsSync(path.join(project, target))) return load(target);
      }
    }
    return Module.prototype.require.call(this, name);
  };
  mod._compile(compiled.outputText, filename);
  return mod.exports;
}
test('snapshot facts and plain-text advice render without changing genuine reviews or leaking HTML', async () => {
 lucide=await import('lucide-react'); process.env.CABIN_PROTOTYPE='1'; delete process.env.VERCEL_ENV;
 previewFixture={version:2,generatedAt:'2026-11-29T12:00:00Z',cabins:[{key:'msc-meraviglia:10062',ship:'MSC Meraviglia',number:'10062',deck:11,occupancy:3,type:'Balcony',categoryCode:'TEST',categoryName:'Synthetic',balcony:'Glass',obstructed:null,connecting:null,accessible:false,whirlpool:false,bathroom:'Shower',bedSetup:'Synthetic bunks',mainBedPosition:'By balcony',advice:'<script>EVIL</script>'}]};
 try {
  const html=require('react-dom/server').renderToStaticMarkup(React.createElement(load('src/app/meraviglia/cabins/10062/page.tsx').default));
  assert.match(html,/Main bed position: By balcony/); assert.match(html,/TEST \/ Synthetic/); assert.match(html,/3 people/); assert.match(html,/Cruise Aboard Advice/); assert.match(html,/&lt;script&gt;EVIL&lt;\/script&gt;/); assert.doesNotMatch(html,/<script>EVIL/); assert.match(html,/0 guest reviews/); assert.match(html,/Unknown/);
 } finally {previewFixture=undefined;}
});
test('private cabin route renders sourced facts separately from zero guest reviews', async () => {
  lucide = await import('lucide-react');
  process.env.CABIN_PROTOTYPE = '1';
  const page = load('src/app/meraviglia/cabins/10062/page.tsx');
  assert.deepEqual(page.metadata.robots, { index: false, follow: false });
  const { renderToStaticMarkup } = require('react-dom/server');
  const html = renderToStaticMarkup(React.createElement(page.default));
  for (const text of ['Private prototype', 'Cabin 10062', 'MSC Meraviglia', 'Cabin information', 'Supplied by Charlie', 'not independently verified', 'Guest reviews', 'No guest reviews yet', '0 guest reviews', 'No cabin photos or videos supplied', 'Not yet confirmed', 'Shower', 'BR1']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /<form|type="submit"|aggregateRating|0 out of 5|ages 6|6\+/);
});

test('approved exact-cabin photos render a credited hero; all other photos leave no placeholder', () => {
  const { CabinPhotoHero } = load('src/components/cabins/cabin-photo-hero.tsx');
  const { selectCabinHeroPhoto } = load('src/lib/cabin-photos.ts');
  const { renderToStaticMarkup } = require('react-dom/server');
  const fixture = { id: 'synthetic-test-only', ship: 'msc-meraviglia', cabin: '10062', scope: 'exact-cabin', status: 'approved', permissionConfirmed: true, kind: 'guest-photo', src: '/synthetic-test-only.svg', alt: 'Synthetic test image, not a cabin photograph', caption: 'Synthetic TEST fixture only', credit: 'Test fixture' };
  const render = photos => renderToStaticMarkup(React.createElement(CabinPhotoHero, { photos, ship: 'msc-meraviglia', cabin: '10062' }));
  assert.equal(render([]), '');
  for (const invalid of [{ status: 'pending' }, { status: 'rejected' }, { permissionConfirmed: false }, { scope: 'category' }, { scope: 'sister-ship' }, { cabin: '10063' }, { ship: 'other-ship' }, { kind: 'admin-photo' }, { alt: '' }, { credit: '' }]) {
    assert.equal(render([{ ...fixture, ...invalid }]), '', JSON.stringify(invalid));
  }
  assert.equal(selectCabinHeroPhoto([fixture], 'msc-meraviglia', '10062'), fixture);
  const html = render([{ ...fixture, src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675"><rect width="1200" height="675" fill="#e6eaee"/><text x="70" y="330" font-size="32">SYNTHETIC TEST IMAGE — NOT A CABIN PHOTO</text></svg>') }]);
  if (process.env.CABIN_FIXTURE_HTML) fs.writeFileSync(process.env.CABIN_FIXTURE_HTML, html);
  assert.match(html, /<figure/); assert.match(html, /<img/);
  for (const text of [fixture.alt, fixture.caption, fixture.credit]) assert.ok(html.includes(text), text);
  assert.match(html, /width="1200"/); assert.match(html, /height="675"/);
});

test('compact record keeps supporting notes and demo collapsed while preserving facts', async () => {
  lucide = await import('lucide-react');
  process.env.CABIN_PROTOTYPE = '1';
  const { renderToStaticMarkup } = require('react-dom/server');
  const page = load('src/app/meraviglia/cabins/10062/page.tsx');
  const html = renderToStaticMarkup(React.createElement(page.default));
  assert.match(html, /<details[^>]*><summary[^>]*>Sleeping arrangements/);
  assert.match(html, /<details[^>]*><summary[^>]*>Location &amp; unknowns/);
  assert.match(html, /<details[^>]*><summary[^>]*>Design preview/);
  assert.doesNotMatch(html, /<details[^>]* open/);
  assert.doesNotMatch(html, /<figure|<img/);
  for (const fact of ['Glass', 'Shower', 'BR1', 'Whirlpool', 'bunks', 'above', 'below', 'lifts', 'age guidance', 'live availability']) assert.ok(html.includes(fact), fact);
});

test('route wiring enables hosted preview without opt-in and blocks production even with opt-in', async () => {
  lucide = await import('lucide-react');
  const page = load('src/app/meraviglia/cabins/10062/page.tsx');
  process.env.VERCEL_ENV = 'production'; process.env.CABIN_PROTOTYPE = '1';
  assert.throws(() => page.default(), error => error.digest === 'NEXT_HTTP_ERROR_FALLBACK;404');
  process.env.VERCEL_ENV = 'preview'; delete process.env.CABIN_PROTOTYPE;
  assert.doesNotThrow(() => page.default());
  delete process.env.VERCEL_ENV;
});

test('prototype route is unavailable unless explicitly enabled', () => {
  delete process.env.CABIN_PROTOTYPE;
  const page = load('src/app/meraviglia/cabins/10062/page.tsx');
  assert.throws(() => page.default(), error => error.digest === 'NEXT_HTTP_ERROR_FALLBACK;404');
});

test('snapshot occupancy of one renders singular person', async () => {
  lucide = await import('lucide-react'); process.env.VERCEL_ENV = 'preview';
  previewFixture = snapshotFixture();
  previewFixture.cabins[0].occupancy = 1;
  try {
    const html = require('react-dom/server').renderToStaticMarkup(React.createElement(load('src/app/meraviglia/cabins/10062/page.tsx').default));
    assert.match(html, /1 person/);
    assert.doesNotMatch(html, /1 people/);
  } finally { previewFixture = undefined; delete process.env.VERCEL_ENV; }
});

test('known main-bed position is not contradicted by the unknowns list', async () => {
  lucide = await import('lucide-react'); process.env.VERCEL_ENV = 'preview';
  previewFixture = snapshotFixture();
  previewFixture.cabins[0].mainBedPosition = 'By balcony';
  try {
    const html = require('react-dom/server').renderToStaticMarkup(React.createElement(load('src/app/meraviglia/cabins/10062/page.tsx').default));
    assert.match(html, /Main bed position: By balcony/);
    assert.doesNotMatch(html, /<dt>Bed or sofa by the balcony<\/dt><dd>Unknown<\/dd>/);
  } finally { previewFixture = undefined; delete process.env.VERCEL_ENV; }
});
