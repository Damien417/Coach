import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOFF, portion, parseServing } from '../js/core/foods.js';
test('OFF avec kcal', () => {
  const f = parseOFF({ code: '1', product_name: 'Skyr', brands: 'Siggi, X', nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11 }, serving_size: '1 pot (150 g)' });
  assert.equal(f.per100.kcal, 63); assert.equal(f.marque, 'Siggi'); assert.equal(f.portion, 150); assert.equal(f.per100.lip, 0);
});
test('OFF avec kJ seulement', () => assert.equal(parseOFF({ product_name: 'X', nutriments: { energy_100g: 418.4 } }).per100.kcal, 100));
test('OFF sans nutriments -> null', () => { assert.equal(parseOFF({ product_name: 'X' }), null); assert.equal(parseOFF(null), null); });
test('portion', () => assert.equal(portion({ per100: { kcal: 200, prot: 10 } }, 150).kcal, 300));
test('parseServing', () => { assert.equal(parseServing('30g'), 30); assert.equal(parseServing('1 tranche'), null); });
