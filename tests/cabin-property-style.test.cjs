const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { load } = require('./cabin-demo.test.cjs');
function render() {
  process.env.VERCEL_ENV = 'preview';
  try { return renderToStaticMarkup(React.createElement(load('src/app/meraviglia/cabins/design-demo/page.tsx').default)); }
  finally { delete process.env.VERCEL_ENV; }
}
test('property overview exposes four icon facts, two-photo mosaic and in-page navigation', () => {
  const html = render();
  assert.match(html, /aria-label="Cabin overview"/);
  const overview = html.match(/<dl[^>]*aria-label="Cabin overview"[^>]*>([\s\S]*?)<\/dl>/)?.[1];
  assert.equal((overview.match(/<dt/g) || []).length, 4);
  assert.equal((overview.match(/<svg/g) || []).length, 4);
  assert.match(html, /aria-label="Cabin sections"/);
  for (const id of ['cabin-information', 'sleeping', 'sample-review', 'photo-gallery']) {
    assert.ok(html.includes(`href="#${id}"`), id);
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /role="group" aria-label="Illustrative cabin photos"/);
  const mosaic = html.match(/<div[^>]*aria-label="Illustrative cabin photos"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.equal((mosaic?.match(/<img /g) || []).length, 2);
  assert.match(html, /not cabin 10064/);
});
test('fictional cabin facts use labelled icons and a separate non-plan sleeping diagram', () => {
  const html = render();
  const facts = html.match(/<dl[^>]*aria-label="Fictional cabin features"[^>]*>([\s\S]*?)<\/dl>/)?.[1];
  assert.ok(facts, 'Scannable feature list');
  assert.equal((facts.match(/<svg/g) || []).length, 12);
  assert.equal((facts.match(/<dt/g) || []).length, 12);
  assert.match(html, /role="group" aria-label="Illustrative sleeping configuration"/);
  assert.match(html, /Double or twin/);
  assert.match(html, /Double sofa bed/);
  assert.match(html, /Not a floor plan/);
});
test('enquiry summary links only to the established quote site and separates sample agency advice', () => {
  const html = render();
  assert.match(html, /<aside[^>]*aria-labelledby="enquiry-title"/);
  assert.match(html, /href="https:\/\/quote.cruiseaboard.co.uk"/);
  assert.match(html, /Check the real cabin before booking/);
  assert.match(html, /Cruise Aboard example advice/);
  assert.match(html, /not a personal inspection/);
  assert.doesNotMatch(html, /<form|<button|availability guaranteed|reserve now/i);
});
test('sample review shows four named category meters and an explicit zero genuine review count', () => {
  const html = render();
  assert.match(html, /0 genuine guest reviews/);
  assert.match(html, /4\/5 <span>sample score/);
  const meters = [...html.matchAll(/<div[^>]*role="meter"[^>]*>/g)].map(m => m[0]);
  assert.equal(meters.length, 4);
  for (const [index, [label, score]] of [['Comfort', 4], ['Storage', 4], ['Noise', 3], ['Balcony', 5]].entries()) {
    assert.ok(meters[index].includes(`aria-label="${label} — sample"`));
    assert.ok(meters[index].includes(`aria-valuenow="${score}"`));
    assert.ok(meters[index].includes('aria-valuemax="5"'));
  }
  assert.match(html, /<article[^>]*aria-labelledby="sample-review-heading"/);
  for (const text of ['What worked well', 'What could be better', 'corridor noise', 'sofa bed', 'May 2026', 'Mediterranean', '7 nights', '2 adults and 2 children']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /aggregateRating|verified guest|1 guest review/);
});
