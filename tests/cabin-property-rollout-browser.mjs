// Owned loopback Next + installed Chrome. No live forms, external writes or commits.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const runtime = 'C:/Users/conno/AppData/Local/hermes/workspaces/website-skills-install/quality-testing';
const { chromium } = require(path.join(runtime, 'node_modules/playwright'));
const out = path.resolve(process.env.CABIN_BROWSER_OUTPUT || path.resolve(root, '../../cabin-review-planning/property-layout-rollout'));
await fs.mkdir(out, { recursive: true });
const mode = process.env.CABIN_SERVER_MODE || 'start';
const productionGuard = process.argv.includes('--production-guard');
const directory = JSON.parse(await fs.readFile(path.join(root, 'src/data/cabin-directory.json'), 'utf8'));
const preview = JSON.parse(await fs.readFile(path.join(root, 'src/data/cabin-preview.json'), 'utf8'));
const checked = new Map((preview.cabins || []).map(cabin => [cabin.number, cabin]));
assert.equal(directory.length, 20, 'Twenty existing real cabin records');
assert.equal(preview.version, 3);
assert.equal(preview.cabins.length, 20, 'All twenty listings now have mapped source data');
assert.deepEqual([...checked.keys()].sort(), directory.map(c=>c.number).sort(), 'Exact directory/source identity coverage');
const blank = value => typeof value === 'string' && value.trim().toUpperCase() === 'N/A';
const visible = value => !blank(value) && value !== undefined && value !== null && value !== '';
const probe = net.createServer();
await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
const base = `http://127.0.0.1:${port}`;
const childEnv = {
  PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
  TEMP: process.env.TEMP, TMP: process.env.TMP, NEXT_TELEMETRY_DISABLED: '1', CABIN_PROTOTYPE: '1', VERCEL_ENV: productionGuard ? 'production' : 'preview',
};
const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), mode, '-H', '127.0.0.1', '-p', String(port)], { cwd: root, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'] });
const logFile = path.join(out, productionGuard ? 'server-production.log' : 'server-start.log');
await fs.writeFile(logFile, '');
let log = '';
child.stdout.on('data', data => { log += data; void fs.appendFile(logFile, data); });
child.stderr.on('data', data => { log += data; void fs.appendFile(logFile, data); });
console.log(`Owned Next ${mode} PID ${child.pid} on ${base}`);
const receipt = { mode, productionGuard, port, ownedPID: child.pid, startedAt: new Date().toISOString(), snapshotVersion: preview.version, snapshotRecords: preview.cabins.length, snapshotSha256: createHash('sha256').update(await fs.readFile(path.join(root, 'src/data/cabin-preview.json'))).digest('hex'), routes: [], states: [], writes: [], blocked: [], errors: [], consoleErrors: [] };
let browser;
let failure;
const waitPortClosed = () => new Promise(resolve => { const socket = net.connect({ host: '127.0.0.1', port }); socket.on('error', () => resolve(true)); socket.on('connect', () => { socket.destroy(); resolve(false); }); });
async function ready() {
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw Error(`Owned Next exited ${child.exitCode}: ${log}`);
    try { const response = await fetch(base + '/meraviglia/cabins/10062/', { signal: AbortSignal.timeout(10000) }); if ([200, 404].includes(response.status)) return response; } catch {}
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw Error('Owned Next did not become ready: ' + log);
}
const pages = [
  { number: '10062', label: 'dedicated real route' },
  { number: '5001', label: 'dynamic real route' },
  { number: '5014', label: 'solo capacity' },
  { number: '13245', label: 'connecting partner reference' },
  { number: '9273', label: 'new source record with unconfirmed category code' },
  { number: '14034', label: 'new source record with partial obstruction' },
  { number: '11002', label: 'new source record with connecting partner' },
  { number: 'design-demo', label: 'accepted fictional reference' },
];
try {
  const initial = await ready();
  if (productionGuard) {
    assert.equal(initial.status, 404, 'Actual Next production denies dedicated route even with local opt-in');
    assert.ok(!(await initial.text()).includes('id="cabin-content"'));
    for (const number of ['5001', '13245', '10064']) {
      const response = await fetch(`${base}/meraviglia/cabins/${number}/`, { signal: AbortSignal.timeout(10000) });
      assert.equal(response.status, 404, 'Actual Next production denies dynamic route ' + number);
    }
    receipt.states.push({ productionActual404: true, CABIN_PROTOTYPE: '1', VERCEL_ENV: 'production', routes: ['10062', '5001', '13245', '10064'] });
  } else {
    for (const entry of directory) {
      const response = await fetch(`${base}/meraviglia/cabins/${entry.number}/`, { signal: AbortSignal.timeout(30000) });
      receipt.routes.push({ number: entry.number, status: response.status });
      assert.equal(response.status, 200, `HTTP route ${entry.number}`);
    }
    assert.equal(new Set(receipt.routes.map(route => route.number)).size, 20);
    browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
    receipt.browser = browser.version();
    receipt.playwright = require(path.join(runtime, 'node_modules/playwright/package.json')).version;
    receipt.axe = require(path.join(runtime, 'node_modules/axe-core/package.json')).version;
    const fontdir = path.resolve(root, '../../cabin-review-planning/prototype-evidence/fonts');
    const manifest = JSON.parse(await fs.readFile(path.join(fontdir, 'manifest.json'), 'utf8'));
    for (const width of [390, 768, 1365]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
      await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) { receipt.writes.push({ url: url.href, method: request.method() }); return route.abort(); }
        if (url.origin === base) return route.continue();
        receipt.blocked.push(url.href);
        if (url.hostname === 'fonts.googleapis.com') {
          const family = url.searchParams.get('family').split(':')[0].replaceAll(' ', '+');
          return route.fulfill({ status: 200, contentType: 'text/css', body: await fs.readFile(path.join(fontdir, family + '.css'), 'utf8') });
        }
        if (url.hostname === 'fonts.gstatic.com' && manifest[url.href]) return route.fulfill({ status: 200, contentType: 'font/ttf', headers: { 'access-control-allow-origin': '*' }, body: await fs.readFile(path.join(fontdir, manifest[url.href])) });
        return route.fulfill({ status: 200, contentType: request.resourceType() === 'stylesheet' ? 'text/css' : 'application/javascript', body: '' });
      });
      const page = await context.newPage();
      page.on('pageerror', error => receipt.errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') receipt.consoleErrors.push(`${width}: ${message.text()}`); });
      const scan = async state => {
        await page.addScriptTag({ path: path.join(runtime, 'node_modules/axe-core/axe.min.js') });
        const result = await page.evaluate(() => axe.run(document.querySelector('main')));
        await fs.writeFile(path.join(out, `axe-${width}-${state}.json`), JSON.stringify(result, null, 2));
        assert.deepEqual(result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })), [], `Scoped axe ${state} @${width}`);
        receipt.states.push({ width, state, axeViolations: 0, incomplete: result.incomplete.map(v => v.id) });
      };
      try {
        for (const route of pages) {
          const isDemo = route.number === 'design-demo';
          const response = await page.goto(`${base}/meraviglia/cabins/${route.number}/`, { waitUntil: 'networkidle' });
          assert.equal(response.status(), 200);
          const decline = page.getByRole('button', { name: 'Decline', exact: true });
          if (await decline.isVisible()) await decline.click();
          await page.evaluate(() => document.fonts.ready);
          assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
          assert.equal(await page.locator('main form, main button, main [type=submit]').count(), 0);
          const metrics = await page.evaluate(() => {
            const overview = document.querySelector('main dl[aria-label="Cabin overview"]');
            const features = document.querySelector('main dl[aria-label="Fictional cabin features"], main dl[aria-label="Supplied cabin features"]');
            const aside = document.querySelector('main aside');
            const style = element => element ? getComputedStyle(element) : null;
            return {
              overflow: document.documentElement.scrollWidth > innerWidth,
              overviewColumns: overview ? style(overview).gridTemplateColumns.split(' ').length : 0,
              overviewItems: overview ? overview.querySelectorAll(':scope > div').length : 0,
              featureColumns: features ? style(features).gridTemplateColumns.split(' ').length : 0,
              asidePosition: aside ? style(aside).position : null,
              mainWidth: style(document.querySelector('main')).maxWidth,
              mainLeft: document.querySelector('main').getBoundingClientRect().left,
              mainRight: document.documentElement.clientWidth - document.querySelector('main').getBoundingClientRect().right,
              headingWeight: style(document.querySelector('main h1')).fontWeight,
              bodyFont: style(document.querySelector('main')).fontFamily,
              headingFont: style(document.querySelector('main h1')).fontFamily,
              images: document.querySelectorAll('main img').length,
              meters: document.querySelectorAll('main [role=meter]').length,
            };
          });
          assert.equal(metrics.overflow, false, `No horizontal overflow ${route.number}@${width}`);
          assert.ok(Math.abs(metrics.mainLeft - metrics.mainRight) <= 1, `Centred reference page container ${route.number}@${width}`);
          assert.equal(metrics.headingWeight, '600', 'Accepted reference heading typography');
          if (isDemo) {
            assert.equal(metrics.overviewColumns, width < 704 ? 2 : 4);
            assert.equal(metrics.featureColumns, 2);
            assert.equal(metrics.asidePosition, width > 960 ? 'sticky' : 'static');
            assert.equal(await page.locator('main dl[aria-label="Fictional cabin features"] svg').count(), 12);
          } else {
            assert.equal(metrics.images, 0, `No unapproved media ${route.number}`);
            assert.equal(metrics.meters, 0, `No invented ratings ${route.number}`);
            const cabin = directory.find(entry => entry.number === route.number);
            const detail = checked.get(route.number);
            const expectedOverview = [cabin.capacity, cabin.deck, cabin.type, 'bed'].filter((value, index) => index === 3 || visible(value)).length;
            assert.ok([2, 3, 4].includes(metrics.overviewColumns), 'Accepted overview columns: ' + metrics.overviewColumns);
            assert.equal(metrics.overviewItems, expectedOverview, `Overview items from source ${route.number}`);
            assert.equal(metrics.overviewColumns, width < 704 ? Math.min(2, expectedOverview) : expectedOverview, `Overview columns adapt ${route.number}`);
            assert.equal(metrics.featureColumns, 2, 'Two-column feature grid');
            assert.equal(metrics.asidePosition, width > 960 ? 'sticky' : 'static', `Enquiry card ${route.number}`);
            assert.equal(metrics.mainWidth, '1216px');
            const text = await page.locator('main').innerText();
            assert.match(text, new RegExp(`Cabin ${route.number}`));
            assert.match(text, /0 guest reviews/);
            assert.match(text, /No guest reviews yet/);
            assert.match(text, /Supplied cabin facts, not guest feedback/);
            assert.doesNotMatch(text, /Alex Example|sample rating|4\/5|Illustrative|Demonstration only|Guest contribution layout/);
            const overview = await page.locator('main dl[aria-label="Cabin overview"]').innerText();
            assert.match(overview, /Recorded capacity/);
            assert.match(overview, /Main bed position/);
            assert.match(overview, /Unknown/);
            if (visible(cabin.type)) assert.ok(overview.includes(cabin.type), 'Recorded cabin type visible');
            if (visible(cabin.deck)) assert.ok(overview.includes(cabin.deck), 'Deck visible');
            const features = await page.locator('main dl[aria-label="Supplied cabin features"]').innerText();
            assert.doesNotMatch(features, /N\/A/i, `Whole N/A facts omitted ${route.number}`);
            for (const [label, value] of [['MSC category', detail ? [detail.categoryCode, detail.categoryName].filter(visible).join(' / ') : cabin.category], ['Balcony', (detail && detail.balcony) || cabin.balcony], ['Obstructed view', (detail && detail.obstructedDetails) || cabin.obstructed], ['Connecting cabin', (detail && detail.connectingDetails) || cabin.connecting], ['Accessible cabin', (detail && detail.accessibleDetails) || cabin.accessible], ['Bathroom', cabin.bathroom], ['Whirlpool', (detail && detail.whirlpoolDetails) || cabin.whirlpool]]) {
              if (visible(value)) { assert.ok(features.includes(label), `${route.number} ${label}`); assert.ok(features.includes(value), `${route.number} ${label} value ${value}`); }
              else assert.ok(!features.includes(label), `${route.number} omits ${label}`);
            }
            if (route.number === '10062') assert.ok(features.includes('Balcony') && features.includes('Glass'), 'Real 10062 balcony stays visible');
            if (route.number === '13245') assert.match(features, /Yes with Cabin 13247/, 'Connecting partner retained');
            if (route.number === '9273') assert.match(features, /MSC category\s+Premium Balcony/, 'Blank code omitted independently, without a leading slash or invented code');
            if (route.number === '14034') assert.ok(features.includes('Partially') && detail.obstructed === true, 'Partial obstruction wording and typed predicate retained');
            if (route.number === '11002') assert.match(features, /Yes with Cabin 11001/, 'Newly imported connecting partner retained');
            if (detail && visible(detail.advice)) assert.ok(text.includes(detail.advice), 'Cruise Aboard advice');
            if (detail && visible(detail.configurationNotes)) assert.ok((await page.getByText('Configuration notes', { exact: true }).count()) >= 1);
            if (visible(cabin.beds)) assert.match(text, /Recorded bed setup/);
            assert.match(await page.locator('main').innerText(), /The exact arrangement still needs confirmation/);
            const quote = page.getByRole('link', { name: 'Ask Charlie for a quote', exact: true });
            assert.equal(await quote.getAttribute('href'), 'https://quote.cruiseaboard.co.uk/');
            await quote.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
            assert.ok(await quote.evaluate(el => el.matches(':focus-visible')), `Quote focus visible ${route.number}`);
            assert.notEqual(await quote.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
            if (width === 1365) await scan(`route-${route.number}`);
          }
          receipt.states.push({ width, route: route.number, label: route.label, ...metrics });
          await page.evaluate(() => scrollTo(0, 0));
          await page.screenshot({ path: path.join(out, `${route.number}-${width}-top.png`) });
          await page.screenshot({ path: path.join(out, `${route.number}-${width}-full.png`), fullPage: true });
          if (!isDemo) {
            const nav = page.getByRole('navigation', { name: 'Cabin sections' });
            for (const id of ['cabin-information', 'guest-reviews', 'sources']) {
              await nav.locator(`a[href="#${id}"]`).click();
              assert.equal(new URL(page.url()).hash, '#' + id);
              const top = await page.locator('#' + id).evaluate(el => el.getBoundingClientRect().top);
              assert.ok(top >= 64, `Section ${id} clears sticky header @${width}: ${top}`);
            }
            const sources = page.locator('#sources > summary');
            await sources.focus(); await page.keyboard.press('Enter');
            assert.equal(await sources.evaluate(el => el.parentElement.open), true);
            assert.match(await page.locator('#sources').innerText(), /Only approved, permission-confirmed guest photos of this exact cabin/);
            await sources.focus(); await page.keyboard.press('Space');
            assert.equal(await sources.evaluate(el => el.parentElement.open), false);
            if (await nav.getByRole('link', { name: 'Sleeping', exact: true }).count()) {
              await nav.getByRole('link', { name: 'Sleeping', exact: true }).click();
              const top = await page.locator('#sleeping').evaluate(el => el.getBoundingClientRect().top);
              assert.ok(top >= 64, `Sleeping section clears header @${width}: ${top}`);
            }
            // Controlled DOM defect: the structural assertion must catch a removed fact icon.
            await page.locator('main dl[aria-label="Cabin overview"] svg').first().evaluate(el => el.remove());
            const icons = await page.locator('main dl[aria-label="Cabin overview"] svg').count();
            assert.equal(icons, metrics.overviewItems - 1);
            receipt.states.push({ width, route: route.number, state: 'negative control: removed overview icon detected', pass: true });
          }
        }
      } catch (error) {
        await page.screenshot({ path: path.join(out, `${width}-failure.png`), fullPage: true });
        throw error;
      } finally {
        await context.tracing.stop({ path: path.join(out, `${width}-trace.zip`) });
        await context.close();
      }
    }
    assert.deepEqual(receipt.errors, []);
    assert.deepEqual(receipt.consoleErrors, []);
    assert.deepEqual(receipt.writes, []);
  }
} catch (error) { failure = error; receipt.failure = error.stack; }
finally {
  if (browser) { try { await browser.close(); } catch {} }
  if (child.exitCode === null) {
    try { if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'pipe' }); else child.kill('SIGTERM'); } catch {}
  }
  for (let i = 0; i < 30 && !(await waitPortClosed()); i++) await new Promise(resolve => setTimeout(resolve, 100));
  receipt.listenerClosed = await waitPortClosed();
  receipt.pass = !failure && receipt.listenerClosed;
  await fs.writeFile(logFile, log);
  await fs.writeFile(path.join(out, productionGuard ? 'production-guard-receipt.json' : 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ pass: receipt.pass, routes: receipt.routes.length, states: receipt.states.length, blocked: receipt.blocked.length, writes: receipt.writes, listenerClosed: receipt.listenerClosed, failure: failure && failure.message }, null, 2));
}
if (failure) throw failure;
assert.equal(receipt.listenerClosed, true, 'Owned listener stopped');
