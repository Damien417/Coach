import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFiles, mergeWorkouts, fetchGist } from '../js/core/health.js';
const files = {
  'seance-1.json': JSON.stringify({ type: 'Tennis', debut: '2026-12-13T17:00:00+01:00', fin: '2026-12-13T18:25:00+01:00', kcal: '640,4', fcMoy: 138.2 }),
  'jour-2026-12-13.json': JSON.stringify({ date: '2026-12-13', poids: '79,6', fcRepos: 55 }),
  'seance-casse.json': '{pas du json',
  'LISEZMOI.md': '# Coach',
};
test('parseFiles : 1 séance, 1 jour, fichier cassé ignoré', () => {
  const r = parseFiles(files);
  assert.equal(r.workouts.length, 1); assert.equal(r.days.length, 1);
  assert.deepEqual(r.used.sort(), ['jour-2026-12-13.json', 'seance-1.json']);
  const w = r.workouts[0];
  assert.equal(w.type, 'tennis'); assert.equal(w.date, '2026-12-13'); assert.equal(w.dureeMin, 85); assert.equal(w.kcal, 640); assert.equal(w.fcMoy, 138);
  assert.equal(r.days[0].poids, 79.6);
});
test('double import -> une seule séance', () => {
  const w = parseFiles(files).workouts;
  const a = mergeWorkouts([], w), b = mergeWorkouts(a.list, w);
  assert.equal(b.list.length, 1); assert.equal(b.added, 0);
});
test('fetchGist suit raw_url si tronqué', async () => {
  const fake = async url => url.includes('raw') ? { ok: true, text: async () => 'RAW' } : { ok: true, json: async () => ({ files: { 'a.json': { truncated: true, raw_url: 'https://raw/x' }, 'b.json': { content: 'B' } } }) };
  assert.deepEqual(await fetchGist({ gistId: 'x' }, fake), { 'a.json': 'RAW', 'b.json': 'B' });
});
import { toDate } from '../js/core/health.js';
test('dates au format français de Raccourcis', () => {
  assert.equal(toDate('14 déc. 2026 à 00:08').getTime(), new Date(2026, 11, 14, 0, 8).getTime());
  assert.equal(toDate('lundi 14 décembre 2026 à 00:08:12').getTime(), new Date(2026, 11, 14, 0, 8, 12).getTime());
  assert.equal(toDate('14/12/2026 00:08').getTime(), new Date(2026, 11, 14, 0, 8).getTime());
  assert.equal(toDate('2026-12-14T00:08:00+01:00').toISOString(), '2026-12-13T23:08:00.000Z');
  const r = parseFiles({ 'seance-x.json': JSON.stringify({ type: 'tennis\n', debut: '14 févr. 2027 à 18:00', fin: '14 févr. 2027 à 19:30', kcal: '1 234,5 kcal', fcMoy: '138 bpm' }) });
  assert.equal(r.workouts[0].kcal, 1235); assert.equal(r.workouts[0].fcMoy, 138); assert.equal(r.workouts[0].dureeMin, 90); assert.equal(r.workouts[0].type, 'tennis');
});
