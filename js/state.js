// Valeurs calculées à partir des données : budget du jour, plan de la semaine, activités faites.
import { S } from './db.js';
import { localDate, addDays, weekStart, weekday } from './util.js';
import { targets, dayTotals } from './core/nutrition.js';
import { planWeek } from './core/planner.js';
import { nextSessionLetter } from './core/training.js';
import { PROGRAM } from './core/program.js';

export const DEFAULT_PROFILE = {
  sexe: null, age: null, taille: null, poids: null,
  objectif: 'recompo', deficit: 0.15, poidsCible: null, echeance: null,
  course10k: 52, course10kCible: 45,
  sports: [
    { id: 'tennis', rang: 1, parSemaine: 2, objectif: 'Performance : tenir physiquement, être explosif' },
    { id: 'course', rang: 2, parSemaine: 2, objectif: 'Performance : plus vite et plus longtemps, 10 km en 45 min' },
    { id: 'muscu', rang: 3, parSemaine: 2, objectif: 'Prévenir les blessures, soutenir tennis et course, physique esthétique' },
  ],
  joursDispo: [0, 1, 2, 3, 4, 5, 6], tennisJours: [],
  repas: 4, eviter: '', weekendSouple: false,
  ton: 'direct', heureBilan: 21,
};
export const profile = () => ({ ...DEFAULT_PROFILE, ...(S.settings.profile || {}) });
export const hasProfile = () => !!(S.settings.profile && S.settings.profile.poids);

export const mealsOf = date => S.meals.filter(m => m.date === date);
export const workoutsOf = date => S.workouts.filter(w => w.date === date);
export const activeKcal = date => workoutsOf(date).reduce((t, w) => t + (w.kcal || 0), 0);

// Activités faites : séances Watch / manuelles + séances de muscu enregistrées dans l'app (sans doublon).
export function doneActivities() {
  const out = S.workouts.filter(w => w.type !== 'autre').map(w => ({ date: w.date, type: w.type }));
  for (const s of S.sessions) {
    const same = out.find(o => o.date === s.date && o.type === 'muscu');
    if (same) same.lettre = s.lettre; else out.push({ date: s.date, type: 'muscu', lettre: s.lettre });
  }
  return out;
}

export function weekPlan(date = localDate()) {
  const monday = weekStart(date);
  return { monday, ...planWeek(profile(), monday, localDate(), doneActivities(), S.settings.startDate || null) };
}

export function dayType(date) {
  const done = workoutsOf(date).map(w => w.type);
  if (done.includes('tennis')) return 'tennis';
  const planned = weekPlan(date).items.filter(i => i.date === date && !i.retire).map(i => i.type);
  for (const t of ['tennis', 'fractionne', 'longue', 'muscu', 'footing']) if (planned.includes(t)) return t;
  return 'repos';
}

export function dayTargets(date) {
  return targets(profile(), { activeKcal: activeKcal(date), dayType: dayType(date), weekend: weekday(date) >= 5 });
}
export const dayTotalsOf = date => dayTotals(mealsOf(date));
export const nextLetter = () => nextSessionLetter(S.sessions);
export const yesterday = () => addDays(localDate(), -1);

// Programme muscu (modifiable depuis l'écran Séance).
export const program = () => S.settings.program || PROGRAM;
