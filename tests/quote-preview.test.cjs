const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./quote-test-loader.cjs');

test('quote preview never enables customer sends or production submission', async () => {
  const {handleQuotePreview} = load('src/lib/quote/preview.ts');
  const make = (body, headers={}) => new Request('https://preview.example.test/api/quote/submit', {
    method:'POST', headers:{'Content-Type':'application/json',Origin:'https://preview.example.test',...headers}, body:JSON.stringify(body)
  });
  const validate = value => value && value.test === 'synthetic-valid';
  const response = await handleQuotePreview(make({test:'synthetic-valid'}), {environment:'preview',validate});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const result = await response.json();
  assert.equal(result.preview,true);
  assert.match(result.message,/nothing was sent or stored/i);
  assert.equal(typeof result.reference,'string');
  assert.equal(JSON.stringify(result).includes('synthetic-valid'),false);
  const production = await handleQuotePreview(make({test:'synthetic-valid'}), {environment:'production',validate});
  assert.equal(production.status,404);
  const invalid = await handleQuotePreview(make({test:'bad'}), {environment:'preview',validate});
  assert.equal(invalid.status,422);
  const foreign = await handleQuotePreview(make({test:'synthetic-valid'},{Origin:'https://foreign.example.test'}), {environment:'preview',validate});
  assert.equal(foreign.status,403);
  const oversized = await handleQuotePreview(make({test:'synthetic-valid',text:'x'.repeat(70000)}), {environment:'preview',validate});
  assert.equal(oversized.status,413);
});

test('preview accepts the browser Host when Next uses an internal URL but rejects foreign origins', async () => {
  const {handleQuotePreview} = load('src/lib/quote/preview.ts');
  const make = (origin, host='127.0.0.1:9020') => new Request('http://localhost:9020/api/quote/submit/', {
    method:'POST', headers:{'Content-Type':'application/json',Host:host,Origin:origin}, body:'{"test":"synthetic-valid"}'
  });
  const options = {environment:'preview',validate:value=>value?.test==='synthetic-valid'};
  assert.equal((await handleQuotePreview(make('http://127.0.0.1:9020'), options)).status,200);
  assert.equal((await handleQuotePreview(make('http://foreign.example.test'), options)).status,403);
  assert.equal((await handleQuotePreview(make('http://127.0.0.1:9020','evil.test@127.0.0.1:9020'), options)).status,403);
  assert.equal((await handleQuotePreview(make('https://127.0.0.1:9020'), options)).status,403);
});
