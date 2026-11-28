import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const runtime = process.env.CABIN_TEST_RUNTIME || 'C:/Users/conno/AppData/Local/hermes/workspaces/website-skills-install/quality-testing';
const { chromium } = require(path.join(runtime, 'node_modules/playwright'));
const axePath = path.join(runtime, 'node_modules/axe-core/axe.min.js');
const base = process.env.CABIN_TEST_URL || 'http://127.0.0.1:9016';
assert.equal(new URL(base).hostname, '127.0.0.1', 'Loopback only');
const out = path.resolve(process.env.CABIN_EVIDENCE || '../../cabin-review-planning/prototype-evidence/browser');
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const receipt = { browser: browser.version(), url: base + '/meraviglia/cabins/10062/', states: [], blocked: [], writes: [], errors: [] };
let failure;
try {
  for (const width of [390, 1365]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    await context.route('**/*', async route => {
      const request = route.request();
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        receipt.writes.push({ url: request.url(), method: request.method() });
        return route.abort('blockedbyclient');
      }
      if (new URL(request.url()).origin !== base) {
        receipt.blocked.push(request.url());
        const fontdir = path.resolve('../../cabin-review-planning/prototype-evidence/fonts');
        if (new URL(request.url()).hostname === 'fonts.googleapis.com') {
          const family = new URL(request.url()).searchParams.get('family').split(':')[0].replaceAll(' ', '+');
          return route.fulfill({ status: 200, contentType: 'text/css', body: await fs.readFile(path.join(fontdir, family + '.css'), 'utf8') });
        }
        if (new URL(request.url()).hostname === 'fonts.gstatic.com') {
          const manifest = JSON.parse(await fs.readFile(path.join(fontdir, 'manifest.json'), 'utf8'));
          if (manifest[request.url()]) return route.fulfill({ status: 200, contentType: 'font/ttf', headers: { 'access-control-allow-origin': '*' }, body: await fs.readFile(path.join(fontdir, manifest[request.url()])) });
        }
        return route.fulfill({ status: 200, contentType: request.resourceType() === 'stylesheet' ? 'text/css' : 'application/javascript', body: '' });
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.on('pageerror', error => receipt.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') receipt.errors.push(message.text()); });
    try {
      const response = await page.goto(receipt.url, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 200);
      assert.equal(new URL(page.url()).pathname, '/meraviglia/cabins/10062/');
      await page.getByRole('heading', { name: 'Cabin 10062', exact: true }).waitFor();
      const decline = page.getByRole('button', { name: 'Decline', exact: true });
      if (await decline.isVisible()) await decline.click();
      await page.evaluate(() => document.fonts.ready);
      assert.match(await page.locator('main').innerText(), /Private prototype/);
      assert.match(await page.locator('main').innerText(), /Supplied by Charlie/);
      assert.match(await page.locator('main').innerText(), /not independently verified/);
      assert.match(await page.locator('main').innerText(), /No guest reviews yet/);
      assert.match(await page.locator('main').innerText(), /0 guest reviews/);
      assert.equal(await page.locator('main form, main [type="submit"]').count(), 0);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
      await page.addScriptTag({ path: axePath });
      const axe = await page.evaluate(async () => window.axe.run(document.querySelector('main')));
      await fs.writeFile(path.join(out, `axe-${width}-original.json`), JSON.stringify(axe, null, 2));
      assert.deepEqual(axe.violations.map(v => ({ id: v.id, nodes: v.nodes.length })), []);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(out, `${width}-original.png`), fullPage: true });
      const metrics = await page.evaluate(() => ({ mainHeight: document.querySelector('main').getBoundingClientRect().height, reviewsTop: document.querySelector('#guest-reviews').getBoundingClientRect().top + scrollY, factColumns: getComputedStyle(document.querySelector('[class*=facts]')).gridTemplateColumns }));
      assert.ok(metrics.mainHeight <= 1200, 'Compact main <=1200px');
      assert.ok(metrics.reviewsTop <= 1000, 'Reviews within first 1000px');
      assert.equal(await page.locator('main img, main figure').count(), 0);
      receipt.states.push({ width, state: 'original', pass: true, axeViolations: axe.violations.length, ...metrics });
      if (process.env.CABIN_TEST_DEMO === '1') {
        const toggle = page.locator('summary').filter({ hasText: /^Design preview$/ });
        await toggle.waitFor({ timeout: 5000 });
        await toggle.focus();
        await page.keyboard.press('Enter');
        assert.equal(await toggle.evaluate(el => el.parentElement.open), true);
        const demo = page.getByRole('region', { name: 'Demonstration review layout' });
        await demo.waitFor();
        assert.match(await demo.innerText(), /not genuine guest reviews/);
        assert.equal(await demo.getByRole('article').count(), 2);
        assert.match(await page.locator('main').innerText(), /0 guest reviews/);
        assert.match(await page.locator('#guest-reviews').innerText(), /No guest reviews yet/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No demo overflow');
        await page.evaluate(() => { scrollTo(0, 0); return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
        const demoAxe = await page.evaluate(async () => window.axe.run(document.querySelector('main')));
        await fs.writeFile(path.join(out, `axe-${width}-demo.json`), JSON.stringify(demoAxe, null, 2));
        assert.deepEqual(demoAxe.violations.map(v => v.id), []);
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: path.join(out, `${width}-demo.png`), fullPage: true });
        await toggle.focus();
        await page.keyboard.press('Space');
        assert.equal(await toggle.evaluate(el => el.parentElement.open), false);
        assert.equal(await demo.isVisible(), false);
        receipt.states.push({ width, state: 'demo keyboard open/close', pass: true, axeViolations: demoAxe.violations.length });
      }
      for (const label of ['Sleeping arrangements', 'Location & unknowns', 'Photos, sources & limitations']) {
        const disclosure = page.locator('summary').filter({ hasText: label });
        await disclosure.focus(); await page.keyboard.press('Enter');
        assert.equal(await disclosure.evaluate(el => el.parentElement.open), true);
        await page.keyboard.press('Space');
        assert.equal(await disclosure.evaluate(el => el.parentElement.open), false);
      }
      const fixture = await fs.readFile(path.join(out, '../photo-fixture.html'), 'utf8');
      await page.evaluate(html => {
        const selectors = [...document.styleSheets].flatMap(sheet => { try { return [...sheet.cssRules].map(rule => rule.selectorText || ''); } catch { return []; } });
        const cls = selectors.find(s => /photoHero/.test(s) && !s.includes(' ')).replace('.', '');
        document.querySelector('main header').insertAdjacentHTML('afterend', html.replace('class="photoHero"', `class="${cls}"`));
      }, fixture);
      const photo = page.locator('main figure img');
      await photo.evaluate(img => img.decode());
      const photoBox = await photo.boundingBox();
      assert.ok(photoBox.width >= width * (width < 500 ? .8 : .5), 'Prominent responsive photo');
      assert.ok(photoBox.height > 150);
      assert.match(await page.locator('main figure').innerText(), /Synthetic TEST fixture only/);
      assert.match(await page.locator('main').innerText(), /0 guest reviews/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(out, `${width}-synthetic-hero.png`), fullPage: true });
      receipt.states.push({ width, state: 'isolated SSR synthetic photo fixture injected into real Next page', pass: true, photoBox });
    } catch (error) {
      await page.screenshot({ path: path.join(out, `${width}-failure.png`), fullPage: true });
      throw error;
    } finally {
      await context.tracing.stop({ path: path.join(out, `${width}-trace.zip`) });
      await context.close();
    }
  }
  assert.deepEqual(receipt.writes, [], 'No attempted writes');
  assert.deepEqual(receipt.errors, [], 'No page or console errors');
} catch (error) { failure = error; receipt.failure = error.stack; }
finally {
  await browser.close();
  receipt.pass = !failure;
  await fs.writeFile(path.join(out, 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify(receipt, null, 2));
}
if (failure) throw failure;
