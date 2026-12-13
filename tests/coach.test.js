import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coachMessages, weeklyReview } from '../js/core/coach.js';
const profile = { age: 35, ton: 'direct', objectif: 'recompo' };
const base = { profile, hour: 19, today: '2026-12-14', totals: { kcal: 1500, prot: 90 }, target: { kcal: 2500, prot: 160 }, dayType: 'repos', todayPlan: [], tomorrowPlan: [], workouts: [], mealsCount: 3 };
test('protéines manquantes le soir', () => assert.match(coachMessages(base)[0].texte, /manque 70 g de protéines/));
test('rien noté à 14 h', () => assert.match(coachMessages({ ...base, hour: 14, mealsCount: 0, totals: { kcal: 0, prot: 0 } })[0].texte, /Aucun repas/));
test('tennis hier + séance A -> proposer B', () => {
  const m = coachMessages({ ...base, workouts: [{ type: 'tennis', date: '2026-12-13' }], todayPlan: [{ sport: 'muscu' }], nextLetter: 'A' });
  assert.ok(m.some(x => /séance B/.test(x.texte)));
});
test('footing trop rapide', () => {
  const m = coachMessages({ ...base, workouts: [{ type: 'course', date: '2026-12-13', fcMoy: 165 }], tomorrowPlan: [{ type: 'footing' }] });
  assert.ok(m.some(x => /sous 148 bpm/.test(x.texte)));
});
test('bilan hebdo', () => {
  const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-0${i + 1}`, totals: { kcal: i < 6 ? 2000 : 3000, prot: 150 }, target: { kcal: 2400, prot: 160 } }));
  const l = weeklyReview({ profile, days, plan: [{ fait: true }, { fait: false }], weights: [], progressions: 2 });
  assert.match(l[0], /6\/7 jours notés/); assert.match(l[2], /1 séance faite sur 2 prévues/); assert.match(l[3], /2 exercices ont/);
});
