// Muscu : cibles de la séance (double progression) et alternance A/B.

// Séance enregistrée : { id, date, lettre, sets: [{ exoId, serie, charge, reps, ok }] }
export function lastSetsFor(exoId, sessions) {
  const sorted = [...sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const s of sorted) {
    const sets = (s.sets || []).filter(x => x.exoId === exoId && x.ok);
    if (sets.length) return sets;
  }
  return null;
}

// Cible de la prochaine séance pour un exercice.
// Charge : toutes les séries au haut de la fourchette -> + pas, retour au bas de la fourchette.
// Poids du corps / temps : on vise une répétition (ou 5 s) de plus que la plus faible série.
export function nextTarget(exo, sessions) {
  const last = lastSetsFor(exo.id, sessions);
  if (!last) return { charge: exo.charge, reps: exo.repsMin, progression: false };
  const complete = last.length >= exo.series;
  const minReps = Math.min(...last.map(s => s.reps));
  const lastCharge = last[0].charge ?? exo.charge;
  const step = exo.type === 'temps' ? 5 : 1;
  if (complete && minReps >= exo.repsMax) {
    if ((exo.type === 'charge' || exo.type === 'lest') && lastCharge != null && exo.pas)
      return { charge: lastCharge + exo.pas, reps: exo.repsMin, progression: true };
    return { charge: lastCharge, reps: exo.repsMax, progression: false, plafond: true };
  }
  return { charge: lastCharge, reps: Math.min(exo.repsMax, minReps + step), progression: false };
}

export function nextSessionLetter(sessions) {
  const sorted = [...sessions].filter(s => s.lettre).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (!sorted.length) return 'A';
  return sorted[0].lettre === 'A' ? 'B' : 'A';
}

// Volume (kg soulevés) d'une séance, pour le bilan.
export const volume = s => (s.sets || []).reduce((t, x) => t + (x.ok && x.charge ? x.charge * x.reps : 0), 0);
