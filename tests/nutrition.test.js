import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bmr, targets, dayTotals, weightTrend } from '../js/core/nutrition.js';
const p = { sexe: 'h', poids: 80, taille: 180, age: 35, objectif: 'recompo' };
test('bmr Mifflin', () => assert.equal(bmr(p), 1755));
test('budget avec calories actives', () => {
  const t = targets(p, { activeKcal: 400 });
  assert.equal(t.kcal, Math.round(1755 * 1.3 * 0.85 + 300));
  assert.equal(t.prot, 160);
});
test('sans synchro : pas de NaN', () => {
  const t = targets(p, { activeKcal: undefined });
  for (const v of Object.values(t)) assert.ok(Number.isFinite(v));
});
test('jour de tennis = plus de glucides, mêmes kcal', () => {
  const r = targets(p, { activeKcal: 500, dayType: 'repos' }), t = targets(p, { activeKcal: 500, dayType: 'tennis' });
  assert.ok(t.gluc > r.gluc); assert.ok(t.lip < r.lip); assert.ok(t.lip >= 56);
});
test('totaux du jour', () => {
  assert.deepEqual(dayTotals([{ items: [{ kcal: 100, prot: 10, gluc: 5, lip: 2 }, { kcal: 50.4, prot: 1 }] }]), { kcal: 150, prot: 11, gluc: 5, lip: 2 });
});
test('tendance poids', () => {
  assert.equal(weightTrend([{ date: '2026-12-01', poids: 80 }, { date: '2026-12-15', poids: 79 }]), -0.5);
});
