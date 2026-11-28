import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../src/lib/cabin-reviews.ts';
test('prototype permits hosted previews or explicit local opt-in but never production', () => {
  assert.equal(typeof model.isCabinPrototypeEnabled, 'function', 'Missing preview gate');
  for (const [env, flag, expected] of [['preview', undefined, true], ['production', '1', false], [undefined, '1', true], [undefined, undefined, false], ['development', undefined, false]]) {
    assert.equal(model.isCabinPrototypeEnabled(env, flag), expected, `${env}/${flag}`);
  }
});
