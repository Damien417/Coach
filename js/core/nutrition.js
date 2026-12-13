// Calculs de diète : métabolisme de base, budget du jour, macros.
import { round } from '../util.js';

export const NEAT = 1.3;          // activité quotidienne hors sport
export const ACTIVE_SHARE = 0.75; // part des calories d'entraînement rendue au budget (prudence)
export const DEFICITS = { recompo: 0.15, perte: 0.2, maintien: 0, prise: -0.1 };
const KCAL = { prot: 4, gluc: 4, lip: 9 };

// Mifflin-St Jeor.
export function bmr({ sexe, poids, taille, age }) {
  return Math.round(10 * poids + 6.25 * taille - 5 * age + (sexe === 'f' ? -161 : 5));
}

export function baseKcal(profile) {
  const def = profile.deficit ?? DEFICITS[profile.objectif] ?? DEFICITS.recompo;
  return bmr(profile) * NEAT * (1 - def);
}

// Jours où l'on charge davantage en glucides.
export const HIGH_CARB = new Set(['tennis', 'fractionne']);

// weekend : si le profil a choisi un budget souple le week-end, +200 kcal samedi/dimanche et −80 en semaine.
export function targets(profile, { activeKcal = 0, dayType = 'repos', weekend = null } = {}) {
  const souple = profile.weekendSouple && weekend != null ? (weekend ? 200 : -80) : 0;
  const kcal = Math.round(baseKcal(profile) + souple + ACTIVE_SHARE * (Number(activeKcal) || 0));
  const prot = Math.round(2.0 * profile.poids);
  let lip = 0.9 * profile.poids;
  let gluc = (kcal - prot * KCAL.prot - lip * KCAL.lip) / KCAL.gluc;
  if (HIGH_CARB.has(dayType)) {
    const extra = Math.min(gluc * 0.25, (lip - 0.7 * profile.poids) * KCAL.lip / KCAL.gluc);
    gluc += extra;
    lip -= extra * KCAL.gluc / KCAL.lip;
  }
  return { kcal, prot, gluc: Math.max(0, Math.round(gluc)), lip: Math.round(lip) };
}

export function dayTotals(meals) {
  const t = { kcal: 0, prot: 0, gluc: 0, lip: 0 };
  for (const m of meals) for (const it of m.items || []) for (const k in t) t[k] += Number(it[k]) || 0;
  for (const k in t) t[k] = round(t[k], 0);
  return t;
}

// Tendance du poids en kg/semaine (régression linéaire sur les mesures fournies).
export function weightTrend(points) {
  if (points.length < 2) return null;
  const t0 = new Date(points[0].date).getTime();
  const xs = points.map(p => (new Date(p.date).getTime() - t0) / 864e5 / 7);
  const ys = points.map(p => p.poids);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  return den ? round(num / den, 2) : null;
}
