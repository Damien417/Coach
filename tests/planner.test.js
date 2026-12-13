import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTemplate, planWeek, paces } from '../js/core/planner.js';
import { daysBetween } from '../js/util.js';
const profile = { age: 35, course10k: 52, joursDispo: [0, 1, 2, 3, 4, 5, 6], tennisJours: [2, 5],
  sports: [{ id: 'tennis', rang: 1, parSemaine: 2 }, { id: 'course', rang: 2, parSemaine: 2 }, { id: 'muscu', rang: 3, parSemaine: 2 }] };
const MON = '2026-12-14';
const active = items => items.filter(i => !i.retire);
test('semaine type : tennis fixes, 2 muscu espacées, 2 courses, un sport par jour', () => {
  const t = buildTemplate(profile, MON);
  const m = t.filter(i => i.type === 'muscu');
  assert.deepEqual(t.filter(i => i.type === 'tennis').map(i => i.date), ['2026-12-16', '2026-12-19']);
  assert.equal(m.length, 2);
  assert.ok(daysBetween(m[0].date, m[1].date) >= 2);
  assert.equal(new Set(t.map(i => i.date)).size, t.length);
  assert.equal(t.filter(i => ['footing', 'fractionne'].includes(i.type)).length, 2);
});
test('tennis le jour de la muscu (semaine avec de la place) -> muscu recasée à ≥ 48 h', () => {
  const p = { ...profile, sports: [{ id: 'tennis', rang: 1, parSemaine: 2 }, { id: 'course', rang: 2, parSemaine: 1 }, { id: 'muscu', rang: 3, parSemaine: 2 }] };
  const first = buildTemplate(p, MON).find(i => i.type === 'muscu');
  const { items, notes } = planWeek(p, MON, '2026-12-15', [{ date: first.date, type: 'tennis' }]);
  const m = active(items).filter(i => i.sport === 'muscu');
  assert.equal(m.length, 2);
  assert.ok(daysBetween(m[0].date, m[1].date) >= 2);
  assert.ok(m.every(x => x.date >= '2026-12-15'));
  assert.equal(active(items).filter(i => i.type === 'tennis' && !i.imprevu).length, 2);
  assert.match(notes[0], /déplacé/);
});
test('semaine pleine : la muscu (moins prioritaire) n\'écrase pas la course', () => {
  const { items, notes } = planWeek(profile, MON, '2026-12-15', [{ date: '2026-12-14', type: 'tennis' }]);
  assert.equal(active(items).filter(i => i.sport === 'course').length, 2);
  assert.match(notes[0], /pas de place/);
});
test('semaine pleine : un fractionné manqué remplace une muscu, jamais un tennis', () => {
  const full = { ...profile, tennisJours: [1, 2, 5], sports: [{ id: 'tennis', rang: 1, parSemaine: 3 }, { id: 'course', rang: 2, parSemaine: 2 }, { id: 'muscu', rang: 3, parSemaine: 2 }] };
  const { items } = planWeek(full, MON, '2026-12-16', []);
  const frac = active(items).find(i => i.type === 'fractionne');
  assert.ok(frac.date >= '2026-12-16');
  assert.equal(active(items).filter(i => i.type === 'tennis').length, 3);
  assert.equal(active(items).filter(i => i.sport === 'muscu').length, 1);
});
test('allures depuis 52 min au 10 km', () => { const p = paces(52); assert.equal(p.dixKm, 312); assert.equal(p.footing, 387); });
test('rien de compté comme manqué avant le début d\'utilisation', () => {
  const { items, notes } = planWeek(profile, MON, '2026-12-17', [], '2026-12-17');
  assert.ok(items.every(i => i.date >= '2026-12-17'));
  assert.equal(notes.length, 0);
});
