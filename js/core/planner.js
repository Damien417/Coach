// Plan de la semaine : place tennis, muscu et course selon les priorités, puis s'adapte à ce qui a été fait.
import { addDays, daysBetween, weekday, mmss } from '../util.js';

export const SPORT_NOMS = { tennis: 'Tennis', course: 'Course', muscu: 'Muscu' };

// Allures course à partir du 10 km actuel (minutes).
export function paces(tenKmMin = 52) {
  const p = tenKmMin * 60 / 10; // s/km
  return { dixKm: p, footing: p + 75, fractionne: p - 10, longue: p + 90 };
}
export const fcMax = age => 220 - age;

const RUNS_BY_COUNT = { 1: ['footing'], 2: ['fractionne', 'footing'], 3: ['fractionne', 'footing', 'longue'], 4: ['fractionne', 'footing', 'footing', 'longue'] };

export function runDetail(kind, profile, weekIndex = 0) {
  const pc = paces(profile.course10k), fc = Math.round(fcMax(profile.age) * 0.8);
  if (kind === 'fractionne') {
    const reps = 6 + (weekIndex % 4); // 6, 7, 8, 9 × 400 m puis on recommence plus vite
    return `Fractionné : 15 min d'échauffement, ${reps} × 400 m à ${mmss(pc.fractionne)}/km, 1 min 30 de récup`;
  }
  if (kind === 'longue') return `Sortie longue 60 min, très facile (${mmss(pc.longue)}/km)`;
  return `Footing 40 min en zone 2 (${mmss(pc.footing)}/km, FC < ${fc})`;
}

const sportOf = t => (t === 'fractionne' || t === 'footing' || t === 'longue' ? 'course' : t);

// Semaine type, sans tenir compte de ce qui a été fait.
export function buildTemplate(profile, monday) {
  const dispo = new Set(profile.joursDispo ?? [0, 1, 2, 3, 4, 5, 6]);
  const tennisDays = new Set(profile.tennisJours ?? []);
  const count = id => profile.sports?.find(s => s.id === id)?.parSemaine ?? 0;
  const items = [];
  const used = new Set();
  for (const d of tennisDays) { items.push({ date: addDays(monday, d), type: 'tennis' }); used.add(d); }
  // Muscu : jours espacés d'au moins 2, de préférence pas la veille d'un tennis.
  const muscuDays = [];
  const veilleTennis = d => tennisDays.has(d + 1);
  const candidates = [0, 1, 2, 3, 4, 5, 6].filter(d => dispo.has(d) && !used.has(d))
    .sort((a, b) => veilleTennis(a) - veilleTennis(b) || a - b);
  for (const d of candidates) {
    if (muscuDays.length >= count('muscu')) break;
    if (muscuDays.every(m => Math.abs(m - d) >= 2)) muscuDays.push(d);
  }
  for (const d of muscuDays) { items.push({ date: addDays(monday, d), type: 'muscu' }); used.add(d); }
  // Course : fractionné pas la veille d'un tennis, sortie longue en fin de semaine.
  const runs = RUNS_BY_COUNT[Math.min(4, count('course'))] || [];
  for (const kind of runs) {
    let free = [0, 1, 2, 3, 4, 5, 6].filter(d => dispo.has(d) && !used.has(d));
    if (kind === 'fractionne') free.sort((a, b) => veilleTennis(a) - veilleTennis(b) || a - b);
    if (kind === 'longue') free.reverse();
    if (!free.length) break;
    items.push({ date: addDays(monday, free[0]), type: kind }); used.add(free[0]);
  }
  return items.sort((a, b) => (a.date < b.date ? -1 : 1));
}

// done : activités réalisées [{ date, type: 'tennis'|'course'|'muscu'|'autre', lettre? }]
// Renvoie { items, notes } ; chaque item : { date, type, sport, fait, deplace?, retire?, imprevu? }
// since : date de début d'utilisation de l'app ; ce qui était prévu avant n'est pas compté comme manqué.
export function planWeek(profile, monday, today, done = [], since = null) {
  const items = buildTemplate(profile, monday).map(i => ({ ...i, sport: sportOf(i.type), fait: false }))
    .filter(i => !since || i.date >= since);
  const notes = [];
  const weekDone = done.filter(d => d.date >= monday && d.date <= addDays(monday, 6));
  const used = new Set();
  // 1. Associer ce qui a été fait au plan (même jour d'abord, puis n'importe quel jour pas encore fait).
  for (const d of weekDone) {
    const sport = d.type;
    // Le tennis suit des jours fixes : un tennis en plus ne « consomme » pas un tennis prévu.
    let it = items.find(i => !i.fait && i.sport === sport && i.date === d.date)
      || (sport === 'tennis' ? null : items.find(i => !i.fait && i.sport === sport && i.date < d.date)
        || items.find(i => !i.fait && i.sport === sport && i.date > d.date && i.date > today));
    if (it && it.date !== d.date) { it.date = d.date; it.deplace = true; }
    if (it) { it.fait = true; it.lettre = d.lettre; used.add(d); }
    else items.push({ date: d.date, type: sport, sport, fait: true, imprevu: true, lettre: d.lettre });
  }
  // 2. Séances manquées (jours passés non faits) : on les recase plus tard dans la semaine.
  const missed = items.filter(i => !i.fait && i.date < today && i.type !== 'tennis');
  const dispo = new Set(profile.joursDispo ?? [0, 1, 2, 3, 4, 5, 6]);
  const ranks = Object.fromEntries((profile.sports || []).map(s => [s.id, s.rang]));
  for (const m of missed) {
    if (m.type === 'footing') { m.retire = true; notes.push('Footing manqué : pas grave, on ne le rattrape pas.'); continue; }
    const slot = freeDay(items, monday, today, dispo, m);
    if (slot) { notes.push(`${label(m.type)} déplacé${FEM.has(m.type) ? 'e' : ''} au ${dayName(slot)}.`); m.date = slot; m.deplace = true; continue; }
    // Semaine pleine : on retire la séance future la moins prioritaire (jamais le tennis, jamais la dernière muscu).
    const victim = items.filter(i => !i.fait && !i.retire && i.date >= today && i.type !== 'tennis' && i !== m)
      .filter(i => !(i.sport === 'muscu' && items.filter(x => x.sport === 'muscu' && !x.retire).length <= 1))
      .sort((a, b) => (ranks[b.sport] ?? 9) - (ranks[a.sport] ?? 9) || (a.type === 'footing' ? -1 : 1))[0];
    const keepMissed = victim && (ranks[m.sport] ?? 9) < (ranks[victim.sport] ?? 9);
    if (keepMissed) { notes.push(`Semaine pleine : ${label(m.type).toLowerCase()} rattrapé le ${dayName(victim.date)}, à la place de ${label(victim.type).toLowerCase()}.`); m.date = victim.date; m.deplace = true; victim.retire = true; }
    else { m.retire = true; notes.push(`Semaine pleine : pas de place pour rattraper ${label(m.type).toLowerCase()} (sport moins prioritaire).`); }
  }
  return { items: items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), notes };
}

function freeDay(items, monday, today, dispo, m) {
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    if (date < today || !dispo.has(i)) continue;
    if (items.some(x => x.date === date && !x.retire && x !== m)) continue;
    if (m.type === 'muscu' && items.some(x => x.sport === 'muscu' && x !== m && !x.retire && Math.abs(daysBetween(x.date, date)) < 2)) continue;
    return date;
  }
  return null;
}

const FEM = new Set(['muscu', 'longue']);
export const label = t => ({ tennis: 'Tennis', muscu: 'Séance de muscu', footing: 'Footing', fractionne: 'Fractionné', longue: 'Sortie longue', course: 'Course', autre: 'Autre' }[t] || t);
const dayName = d => ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][weekday(d)];
