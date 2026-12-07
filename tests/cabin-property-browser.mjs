// Owned loopback Next + installed Chrome. No live forms or external writes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const runtime = 'C:/Users/conno/AppData/Local/hermes/workspaces/website-skills-install/quality-testing';
const { chromium } = require(path.join(runtime, 'node_modules/playwright'));
const mode = process.env.CABIN_SERVER_MODE || 'dev';
assert.ok(['dev', 'start'].includes(mode));
const productionGuard = process.argv.includes('--production-guard');
const out = path.resolve(root, '../../cabin-review-planning/property-style-10064', `${mode}${productionGuard ? '-production-guard' : '-browser'}`);
await fs.mkdir(out, { recursive: true });
const probe = net.createServer();
await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
const base = `http://127.0.0.1:${port}`;
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CABIN_PROTOTYPE: '1', VERCEL_ENV: productionGuard ? 'production' : 'preview' };
const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), mode, '-H', '127.0.0.1', '-p', String(port)], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
const logFile = path.join(out, 'server.log');
await fs.writeFile(logFile, '');
let log = '';
child.stdout.on('data', data => { log += data; void fs.appendFile(logFile, data); });
child.stderr.on('data', data => { log += data; void fs.appendFile(logFile, data); });
console.log(`Owned Next ${mode} PID ${child.pid} on ${base}`);
const receipt = { mode, productionGuard, port, ownedPID: child.pid, startedAt: new Date().toISOString(), states: [], writes: [], blocked: [], errors: [], consoleErrors: [] };
let browser, failure;
const waitPortClosed = () => new Promise(resolve => { const socket = net.connect({ host: '127.0.0.1', port }); socket.on('error', () => resolve(true)); socket.on('connect', () => { socket.destroy(); resolve(false); }); });
async function ready() {
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw Error(`Owned Next exited ${child.exitCode}: ${log}`);
    try { const response = await fetch(base + '/meraviglia/cabins/design-demo/', { signal: AbortSignal.timeout(12000) }); if ([200,404].includes(response.status)) return response; } catch {}
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw Error('Owned Next did not become ready: ' + log);
}
async function overviewAssertion(page) {
  const overview = page.locator('dl[aria-label="Cabin overview"]');
  assert.equal(await overview.locator('dt').count(), 4);
  assert.equal(await overview.locator('svg[aria-hidden="true"]').count(), 4);
}
try {
  const initial = await ready();
  if (productionGuard) {
    assert.equal(initial.status, 404, 'Actual Next production environment denies demo even with local opt-in');
    assert.ok(!(await initial.text()).includes('id="cabin-demo-content"'));
    receipt.states.push({ actualNextStatus: 404, CABIN_PROTOTYPE: '1', VERCEL_ENV: 'production' });
  } else {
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
      page.on('console', message => { if (message.type() === 'error') receipt.consoleErrors.push(message.text()); });
      const scan = async state => {
        await page.addScriptTag({ path: path.join(runtime, 'node_modules/axe-core/axe.min.js') });
        const result = await page.evaluate(() => axe.run(document.querySelector('main')));
        await fs.writeFile(path.join(out, `axe-${width}-${state}.json`), JSON.stringify(result, null, 2));
        assert.deepEqual(result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })), [], `Scoped axe ${state}`);
        receipt.states.push({ width, state, axeViolations: 0, incomplete: result.incomplete.map(v => v.id) });
      };
      try {
        const response = await page.goto(base + '/meraviglia/cabins/design-demo/', { waitUntil: 'networkidle' });
        assert.equal(response.status(), 200);
        const decline = page.getByRole('button', { name: 'Decline', exact: true });
        if (await decline.isVisible()) await decline.click();
        await page.evaluate(() => document.fonts.ready);
        await page.locator('[aria-label="Illustrative cabin photos"] img:visible').evaluateAll(async imgs => { await Promise.all(imgs.map(img => img.decode())); });
        await overviewAssertion(page);
        assert.equal(await page.locator('dl[aria-label="Fictional cabin features"] svg').count(), 12);
        assert.equal(await page.getByRole('meter').count(), 4);
        assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
        assert.equal(await page.locator('main form, main button, main [type=submit]').count(), 0);
        assert.match(await page.locator('main').innerText(), /0 genuine guest reviews/);
        const metrics = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, overviewColumns: getComputedStyle(document.querySelector('dl[aria-label="Cabin overview"]')).gridTemplateColumns, featureColumns: getComputedStyle(document.querySelector('dl[aria-label="Fictional cabin features"]')).gridTemplateColumns, asidePosition: getComputedStyle(document.querySelector('main aside')).position, bodyFont: getComputedStyle(document.querySelector('main')).fontFamily, headingFont: getComputedStyle(document.querySelector('main h1')).fontFamily }));
        assert.equal(metrics.overflow, false);
        assert.equal(metrics.overviewColumns.split(' ').length, width < 704 ? 2 : 4);
        assert.equal(metrics.featureColumns.split(' ').length, 2);
        assert.equal(metrics.asidePosition, width > 960 ? 'sticky' : 'static');
        receipt.states.push({ width, state: 'layout', ...metrics });
        await scan('initial');
        const whole = await page.evaluate(() => axe.run(document));
        await fs.writeFile(path.join(out, `axe-${width}-whole-site.json`), JSON.stringify(whole, null, 2));
        receipt.states.push({ width, state: 'whole-site inherited chrome', violations: whole.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })) });
        await page.evaluate(() => scrollTo(0,0));
        await page.screenshot({ path: path.join(out, `${width}-top.png`) });
        await page.screenshot({ path: path.join(out, `${width}-full.png`), fullPage: true });
        for (const id of ['cabin-information', 'sleeping', 'sample-review', 'photo-gallery']) {
          await page.getByRole('navigation', { name: 'Cabin sections' }).locator(`a[href="#${id}"]`).click();
          assert.equal(new URL(page.url()).hash, '#' + id);
          const top = await page.locator('#' + id).evaluate(el => el.getBoundingClientRect().top);
          assert.ok(top >= 64, `Section ${id} below inherited sticky header: ${top}`);
        }
        const photos = page.locator('#photo-gallery > summary');
        await photos.focus(); await page.keyboard.press('Enter');
        assert.equal(await photos.evaluate(el => el.parentElement.open), true);
        const gallery = page.locator('#photo-gallery');
        assert.equal(await gallery.locator('img').count(), 2);
        await gallery.locator('img').evaluateAll(async imgs => { await Promise.all(imgs.map(img => img.decode())); });
        assert.match(await gallery.innerText(), /ship and cabin number unverified/);
        assert.match(await gallery.innerText(), /MSC Opera/);
        assert.match(await gallery.innerText(), /CC BY-SA 4.0/);
        const photosData = JSON.parse(await fs.readFile(path.join(root, 'src/data/cabin-demo-photos.json'), 'utf8')).photos;
        for (const photo of photosData) {
          assert.equal(await gallery.locator(`a[href="${photo.sourceUrl}"]`).count(), 1);
          assert.equal(await gallery.locator(`a[href="${photo.licenceUrl}"]`).count(), 1);
        }
        assert.equal(await gallery.locator('a[target="_blank"]').count(), 2);
        await scan('gallery-open');
        await page.screenshot({ path: path.join(out, `${width}-gallery.png`), fullPage: true });
        await photos.focus(); await page.keyboard.press('Space');
        assert.equal(await photos.evaluate(el => el.parentElement.open), false);
        const advice = page.getByText('Read the example agency note', { exact: true });
        await advice.focus(); await page.keyboard.press('Enter');
        assert.equal(await advice.evaluate(el => el.parentElement.open), true);
        await scan('advice-open');
        await advice.focus(); await page.keyboard.press('Space');
        assert.equal(await advice.evaluate(el => el.parentElement.open), false);
        await page.getByRole('navigation', { name: 'Cabin sections' }).getByRole('link', { name: 'Sample review', exact: true }).click();
        await page.screenshot({ path: path.join(out, `${width}-review.png`) });
        const quote = page.getByRole('link', { name: 'Ask Charlie for a quote', exact: true });
        assert.equal(await quote.getAttribute('href'), 'https://quote.cruiseaboard.co.uk');
        await quote.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
        assert.ok(await quote.evaluate(el => el.matches(':focus-visible')));
        assert.notEqual(await quote.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
        await page.screenshot({ path: path.join(out, `${width}-enquiry-focus.png`) });
        // Controlled DOM defect: the same real-browser assertion must detect a missing icon.
        await page.locator('dl[aria-label="Cabin overview"] svg').first().evaluate(el => el.remove());
        await assert.rejects(() => overviewAssertion(page), { name: 'AssertionError' });
        receipt.states.push({ width, state: 'negative control: missing overview icon caught', pass: true });
        await page.getByRole('link', { name: 'Compare with cabin 10062', exact: true }).click();
        await page.getByRole('heading', { name: 'Cabin 10062', exact: true }).waitFor();
        assert.equal(new URL(page.url()).pathname, '/meraviglia/cabins/10062/');
        assert.match(await page.locator('main').innerText(), /0 guest reviews/);
        assert.equal(await page.locator('main img').count(), 0);
        await scan('10062-unchanged');
        await page.screenshot({ path: path.join(out, `${width}-10062.png`), fullPage: true });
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
  if (browser) await browser.close();
  // PID belongs to our newly spawned Next parent; never kill by port or process name.
  if (child.exitCode === null) {
    if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'pipe' });
    else child.kill('SIGTERM');
  }
  for (let i=0; i<30 && !(await waitPortClosed()); i++) await new Promise(resolve => setTimeout(resolve, 100));
  receipt.listenerClosed = await waitPortClosed();
  receipt.pass = !failure && receipt.listenerClosed;
  await fs.writeFile(path.join(out, 'server.log'), log);
  await fs.writeFile(path.join(out, 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify(receipt, null, 2));
}
if (failure) throw failure;
assert.equal(receipt.listenerClosed, true, 'Owned listener stopped');
