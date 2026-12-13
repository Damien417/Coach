import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextTarget, nextSessionLetter } from '../js/core/training.js';
import { PROGRAM } from '../js/core/program.js';
const squat = PROGRAM.A[0];
const sess = (reps, charge = 50, date = '2026-12-10') => ({ date, lettre: 'A', sets: reps.map((r, i) => ({ exoId: 'squat', serie: i + 1, charge, reps: r, ok: true })) });
test('4×8 à 50 kg sur 6–8 -> 52,5 × 6', () => assert.deepEqual(nextTarget(squat, [sess([8, 8, 8, 8])]), { charge: 52.5, reps: 6, progression: true }));
test('séries incomplètes -> même charge, +1 rep', () => { const t = nextTarget(squat, [sess([8, 8, 7, 6])]); assert.equal(t.charge, 50); assert.equal(t.reps, 7); });
test('première fois -> charge du programme', () => assert.equal(nextTarget(squat, []).charge, 50));
test('dernière séance prise en compte', () => {
  const t = nextTarget(squat, [sess([8, 8, 8, 8], 50, '2026-12-01'), sess([6, 6, 6, 6], 52.5, '2026-12-08')]);
  assert.equal(t.charge, 52.5); assert.equal(t.reps, 7);
});
test('alternance A/B', () => {
  assert.equal(nextSessionLetter([]), 'A');
  assert.equal(nextSessionLetter([{ date: '2026-12-01', lettre: 'A' }]), 'B');
  assert.equal(nextSessionLetter([{ date: '2026-12-01', lettre: 'A' }, { date: '2026-12-04', lettre: 'B' }]), 'A');
});
