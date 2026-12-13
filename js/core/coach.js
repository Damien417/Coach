// Le coach : des règles simples, appliquées à tes vraies données.
import { fmt, addDays } from '../util.js';
import { fcMax, label } from './planner.js';
import { weightTrend } from './nutrition.js';

// state : { profile, hour, today, totals, target, dayType, todayPlan, tomorrowPlan, nextLetter, workouts, mealsCount }
export function coachMessages(s) {
  const out = [];
  const enc = s.profile.ton === 'encourageant';
  const reste = s.target.kcal - s.totals.kcal;
  const protManque = s.target.prot - s.totals.prot;

  if (s.hour >= 13 && s.mealsCount === 0)
    out.push({ niveau: 'alerte', texte: enc ? 'Rien de noté depuis ce matin. 10 secondes pour ton déjeuner ?' : 'Aucun repas noté depuis ce matin. Note ton déjeuner maintenant.' });

  if (reste < -150)
    out.push({ niveau: 'alerte', texte: `Budget dépassé de ${fmt(-reste)} kcal. ${enc ? 'Pas de panique : ' : ''}repas léger et protéiné ce soir, et on n'y pense plus demain.` });
  else if (s.hour >= 17 && protManque > s.target.prot * 0.3)
    out.push({ niveau: 'conseil', texte: `Il te manque ${fmt(protManque)} g de protéines et il te reste ${fmt(Math.max(0, reste))} kcal : vise un dîner type ${reste > 600 ? 'poulet, riz et légumes' : 'skyr ou fromage blanc, œufs, poisson blanc'}.` });
  else if (s.hour >= 12 && s.mealsCount > 0 && protManque > s.target.prot * 0.6)
    out.push({ niveau: 'conseil', texte: `Protéines en retard (${fmt(s.totals.prot)} / ${fmt(s.target.prot)} g). Ajoute une source de protéines à chaque repas.` });
  else if (s.mealsCount > 0 && reste >= 0 && protManque <= 0)
    out.push({ niveau: 'bravo', texte: `Protéines atteintes, il te reste ${fmt(reste)} kcal. ${enc ? 'Belle journée !' : 'Parfait.'}` });

  if (s.dayType === 'tennis' || s.dayType === 'fractionne')
    out.push({ niveau: 'info', texte: `Jour de ${label(s.dayType).toLowerCase()} : ton budget glucides est augmenté. Mange-les surtout avant et après la séance.` });

  // Jambes : tennis hier ou aujourd'hui, séance A (squat) prévue -> proposer B.
  const tennisRecent = (s.workouts || []).some(w => w.type === 'tennis' && (w.date === s.today || w.date === addDays(s.today, -1)));
  const muscuToday = s.todayPlan?.some(i => i.sport === 'muscu' && !i.fait && !i.retire);
  if (tennisRecent && muscuToday && s.nextLetter === 'A')
    out.push({ niveau: 'conseil', texte: 'Tes jambes ont travaillé au tennis : fais plutôt la séance B (haut du corps) aujourd\'hui, la A passera à la prochaine.' });

  // Footing trop rapide : dernière course avec une FC moyenne au-dessus de la zone 2.
  const lastRun = (s.workouts || []).filter(w => w.type === 'course' && w.fcMoy).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const z2 = Math.round(fcMax(s.profile.age) * 0.8);
  if (lastRun && lastRun.fcMoy > z2 && lastRun.date >= addDays(s.today, -3) && (s.todayPlan || []).concat(s.tomorrowPlan || []).some(i => i.type === 'footing'))
    out.push({ niveau: 'conseil', texte: `Ta dernière course était à ${lastRun.fcMoy} bpm de moyenne. Le prochain footing doit rester sous ${z2} bpm : ralentis, même si ça paraît trop lent.` });

  return out;
}

// Bilan de la semaine (lundi -> dimanche).
// w : { profile, days: [{date, totals, target}], plan: items, weights: [{date, poids}], progressions: n }
export function weeklyReview(w) {
  const logged = w.days.filter(d => d.totals.kcal > 0);
  const inBudget = logged.filter(d => d.totals.kcal <= d.target.kcal * 1.05).length;
  const protAvg = logged.length ? logged.reduce((t, d) => t + d.totals.prot, 0) / logged.length : 0;
  const protTarget = w.days[0]?.target.prot ?? 0;
  const planned = w.plan.filter(i => !i.retire && !i.imprevu);
  const doneCount = w.plan.filter(i => i.fait).length;
  const trend = weightTrend(w.weights);
  const lignes = [];
  const pl = n => (n > 1 ? 's' : '');
  lignes.push(logged.length ? `Diète : ${inBudget}/${logged.length} jour${pl(logged.length)} noté${pl(logged.length)} dans le budget${logged.length < 7 ? ` (${7 - logged.length} sans saisie)` : ''}.` : 'Diète : aucun repas noté cette semaine.');
  if (logged.length) lignes.push(`Protéines : ${fmt(protAvg)} g en moyenne pour ${fmt(protTarget)} visés${protAvg < protTarget * 0.85 ? ', à renforcer' : ''}.`);
  lignes.push(`Entraînement : ${doneCount} séance${doneCount > 1 ? 's' : ''} faite${doneCount > 1 ? 's' : ''} sur ${planned.length} prévue${planned.length > 1 ? 's' : ''}.`);
  if (w.progressions) lignes.push(`Muscu : ${w.progressions} exercice${w.progressions > 1 ? 's ont' : ' a'} progressé.`);
  if (trend != null) {
    const obj = w.profile.objectif;
    const ok = obj === 'prise' ? trend > 0 : obj === 'maintien' ? Math.abs(trend) < 0.2 : trend < 0 && trend >= -0.8;
    lignes.push(`Poids : ${trend > 0 ? '+' : ''}${fmt(trend, 2)} kg/semaine sur 4 semaines${ok ? ', dans la cible' : obj !== 'prise' && trend < -0.8 ? ', un peu trop rapide : mange un peu plus pour garder tes perfs' : ', à surveiller'}.`);
  }
  return lignes;
}
