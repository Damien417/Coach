// Synchro Santé : les Raccourcis iOS déposent des fichiers JSON dans un Gist GitHub secret, l'app les lit.
//   seance-*.json : { type: 'tennis'|'course'|'muscu'|'autre', debut, fin, kcal, fcMoy, distanceKm }
//   jour-*.json   : { date, fcRepos, poids }
import { localDate } from '../util.js';

const TYPES = { tennis: 'tennis', course: 'course', running: 'course', 'course à pied': 'course', muscu: 'muscu', renforcement: 'muscu', musculation: 'muscu', strength: 'muscu' };
// Accepte « 1 234,5 kcal », « 138 bpm »…
const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const MOIS = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];

// Les dates de Raccourcis peuvent arriver en ISO 8601 ou en « 13 déc. 2026 à 18:05 » selon le réglage : on accepte l'ISO.
export function toDate(v) {
  if (v == null || v === '') return null;
  const d = new Date(v);
  if (!isNaN(d)) return d;
  const t = String(v).toLowerCase().replace(/[\u00a0\u202f]/g, ' ');
  // « 14 déc. 2026 à 00:08 », « lundi 14 décembre 2026 à 00:08:12 »
  let m = t.match(/(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})(?:\D+(\d{1,2})[:h](\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const mo = MOIS.findIndex(x => m[2].startsWith(x.slice(0, 3)) || x.startsWith(m[2].slice(0, 3)));
    if (mo >= 0) return new Date(+m[3], mo, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }
  // « 14/12/2026 00:08 »
  m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\D+(\d{1,2})[:h](\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  return null;
}

export function normWorkout(j) {
  if (!j || typeof j !== 'object') return null;
  const debut = toDate(j.debut), fin = toDate(j.fin);
  if (!debut) return null;
  const type = TYPES[String(j.type || '').trim().toLowerCase()] || 'autre';
  return {
    id: `${type}-${debut.toISOString()}`,
    type,
    date: localDate(debut),
    debut: debut.toISOString(),
    dureeMin: fin ? Math.round((fin - debut) / 60000) : num(j.dureeMin),
    kcal: Math.round(num(j.kcal) ?? 0),
    fcMoy: num(j.fcMoy) != null ? Math.round(num(j.fcMoy)) : null,
    distanceKm: num(j.distanceKm),
    source: 'watch',
  };
}

export function normDay(j) {
  if (!j || !j.date) return null;
  const d = toDate(j.date);
  if (!d) return null;
  return { date: /^\d{4}-\d{2}-\d{2}$/.test(j.date) ? j.date : localDate(d), fcRepos: num(j.fcRepos), poids: num(j.poids) };
}

// files : { nom: contenuTexte }
export function parseFiles(files) {
  const workouts = [], days = [], used = [];
  for (const [name, content] of Object.entries(files)) {
    let j;
    try { j = JSON.parse(content); } catch { continue; }
    if (name.startsWith('seance')) { const w = normWorkout(j); if (w) { workouts.push(w); used.push(name); } }
    else if (name.startsWith('jour')) { const d = normDay(j); if (d) { days.push(d); used.push(name); } }
  }
  return { workouts, days, used };
}

export function mergeWorkouts(existing, incoming) {
  const map = new Map(existing.map(w => [w.id, w]));
  let added = 0;
  for (const w of incoming) { if (!map.has(w.id)) added++; map.set(w.id, { ...map.get(w.id), ...w }); }
  return { list: [...map.values()], added };
}

const GH = 'https://api.github.com/gists/';
// Lit le Gist ; si un jeton est fourni, supprime les fichiers importés pour garder le Gist léger.
export async function fetchGist({ gistId, token }, fetchFn = fetch) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetchFn(GH + encodeURIComponent(gistId) + `?t=${Date.now()}`, { headers, cache: 'no-store' });
  if (!r.ok) throw new Error(r.status === 404 ? 'Gist introuvable : vérifie son identifiant.' : `GitHub a répondu ${r.status}.`);
  const g = await r.json();
  const files = {};
  for (const [name, f] of Object.entries(g.files || {})) {
    if (f.truncated && f.raw_url) files[name] = await (await fetchFn(f.raw_url)).text();
    else files[name] = f.content;
  }
  return files;
}

export async function cleanGist({ gistId, token }, names, fetchFn = fetch) {
  if (!token || !names.length) return;
  const files = Object.fromEntries(names.filter(n => n !== 'LISEZMOI.md').map(n => [n, null]));
  await fetchFn(GH + encodeURIComponent(gistId), {
    method: 'PATCH',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
}

// Estimation quand une séance est déclarée à la main (kcal/min, ordre de grandeur).
export const KCAL_MIN = { tennis: 9, course: 11, muscu: 5, autre: 6 };
