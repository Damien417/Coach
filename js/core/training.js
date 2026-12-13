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

// Ordre réel des séries : dans un superset on alterne (A1 s1, A2 s1, A1 s2…), sinon série après série.
export function setOrder(exos) {
  const out = [];
  for (let k = 0; k < exos.length;) {
    const g = exos[k].superset;
    let grp = [exos[k]];
    if (g) { let j = k + 1; while (j < exos.length && exos[j].superset === g) grp.push(exos[j++]); }
    const max = Math.max(...grp.map(e => e.series));
    for (let s = 1; s <= max; s++) for (const e of grp) if (s <= e.series) out.push({ exoId: e.id, serie: s });
    k += grp.length;
  }
  return out;
}
// Prochaine série à faire (la première non validée dans l'ordre), ou null si tout est fait.
export function nextStep(exos, sets) {
  return setOrder(exos).find(st => !sets.some(x => x.exoId === st.exoId && x.serie === st.serie && x.ok)) || null;
}
// Repos après une série : 0 si l'on enchaîne dans un superset (sauf après le dernier exercice du tour).
export function restAfter(exos, exoId, serie) {
  const order = setOrder(exos), i = order.findIndex(o => o.exoId === exoId && o.serie === serie);
  const e = exos.find(x => x.id === exoId), nx = order[i + 1];
  if (!nx) return 0;
  const nxe = exos.find(x => x.id === nx.exoId);
  if (e.superset && nxe.superset === e.superset && nx.serie === serie) return 0;
  const last = e.superset ? exos.filter(x => x.superset === e.superset && x.series >= serie).at(-1) : e;
  return last.repos || e.repos || 60;
}
export const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
