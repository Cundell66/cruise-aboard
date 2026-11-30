const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');

test('quote route composes the native site form and remains production-gated', () => {
  const source = fs.readFileSync(path.join(root,'src/app/quote/page.tsx'),'utf8');
  assert.match(source,/QuoteForm/);
  assert.match(source,/VERCEL_ENV\s*===\s*['"]production['"]/);
  assert.match(source,/notFound\(/);
  assert.match(source,/index:\s*false/);
  assert.equal(source.includes('iframe'),false);
  assert.match(source, /<main\b/);
  assert.match(source, /<\/main>/);
});

test('quote is reachable from desktop and mobile menus without adding cabin links', () => {
  const source = fs.readFileSync(path.join(root,'src/components/navbar.tsx'),'utf8');
  assert.ok((source.match(/href="\/quote\/"/g)||[]).length >= 2);
  assert.ok((source.match(/aria-current=\{pathname.startsWith\("\/quote"\)/g)||[]).length >= 2);
  assert.equal(source.includes('/meraviglia/cabins'),false);
});

test('navigation landmarks are distinct and the mobile sheet has an accessible title', () => {
  const source = fs.readFileSync(path.join(root,'src/components/navbar.tsx'),'utf8');
  assert.match(source, /<nav aria-label="Primary navigation"/);
  assert.match(source, /<nav aria-label="Mobile navigation"/);
  assert.match(source, /<SheetTitle[^>]*>Site navigation<\/SheetTitle>/);
});
