// Écran « Bilan » : la semaine vue par le coach, le poids, la charge d'entraînement.
import { S, save } from '../db.js';
import { localDate, addDays, weekStart, esc, fmt, num, frDay } from '../util.js';
import { profile, dayTargets, dayTotalsOf, weekPlan } from '../state.js';
import { weeklyReview } from '../core/coach.js';
import { nextTarget } from '../core/training.js';
import { PROGRAM } from '../core/program.js';
import { toast, $ } from './common.js';

let offset = 0; // 0 = cette semaine, -1 = la précédente…

export function render(el) {
  const p = profile();
  const ref = addDays(weekStart(localDate()), offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ref, i)).filter(d => d <= localDate())
    .map(d => ({ date: d, totals: dayTotalsOf(d), target: dayTargets(d) }));
  const plan = weekPlan(ref).items;
  const weights = weightPoints().filter(w => w.date >= addDays(ref, -21) && w.date <= addDays(ref, 6));
  const progressions = countProgressions(ref);
  const lignes = days.length ? weeklyReview({ profile: p, days, plan, weights, progressions }) : ['La semaine commence, rien à analyser encore.'];
  const allW = weightPoints().slice(-12);
  const minW = Math.min(...allW.map(w => w.poids)) - 0.5, maxW = Math.max(...allW.map(w => w.poids)) + 0.5;
  const load = ['tennis', 'course', 'muscu'].map(t => {
    const ws = S.workouts.filter(w => w.type === t && w.date >= ref && w.date <= addDays(ref, 6));
    const extra = t === 'muscu' ? S.sessions.filter(s => s.date >= ref && s.date <= addDays(ref, 6) && !ws.some(w => w.date === s.date)) : [];
    return { t, n: ws.length + extra.length, min: ws.reduce((a, w) => a + (w.dureeMin || 0), 0) + extra.reduce((a, s) => a + (s.dureeMin || 0), 0) };
  });
  const maxMin = Math.max(60, ...load.map(l => l.min));

  el.innerHTML = `
  <h1>Bilan</h1>
  <div class="row"><button class="small" id="prev" aria-label="Semaine précédente">‹</button><span class="sub">Semaine du ${esc(frDay(ref))}</span><button class="small" id="next" ${offset >= 0 ? 'disabled' : ''} aria-label="Semaine suivante">›</button></div>
  <div class="card coach" style="margin-top:10px"><b>Bilan du coach</b>${lignes.map(l => `<p style="margin:6px 0 0">${esc(l)}</p>`).join('')}</div>
  <h2>Poids</h2>
  <div class="card">
    ${allW.length ? `<div class="hbars">${allW.map(w => `<i style="height:${((w.poids - minW) / (maxW - minW)) * 100}%" title="${fmt(w.poids, 1)} kg"></i>`).join('')}</div>
    <p class="small">${allW.length > 1 ? `De ${fmt(allW[0].poids, 1)} à ${fmt(allW.at(-1).poids, 1)} kg` : `${fmt(allW[0].poids, 1)} kg`}${p.poidsCible ? ` · cible ${fmt(p.poidsCible, 1)} kg` : ''}</p>` : '<p class="small">Pas encore de pesée. Pèse-toi le matin à jeun, 2 ou 3 fois par semaine.</p>'}
    <form class="row" id="wform"><input id="w" type="text" inputmode="decimal" step="0.1" placeholder="Poids ce matin (kg)"><button class="pri" type="submit">Noter</button></form>
  </div>
  <h2>Charge d'entraînement</h2>
  <div class="card">${load.map(l => `<div class="row"><span>${{ tennis: 'Tennis', course: 'Course', muscu: 'Muscu' }[l.t]} <span class="small">${l.n} séance${l.n > 1 ? 's' : ''}</span></span><span class="small">${Math.floor(l.min / 60)} h ${String(l.min % 60).padStart(2, '0')}</span></div><div class="bar"><i style="width:${(l.min / maxMin) * 100}%"></i></div>`).join('')}</div>
  <h2>Muscu : charges actuelles</h2>
  <div class="card">${['A', 'B'].map(L => PROGRAM[L].filter(e => e.type === 'charge' || e.type === 'lest').map(e => { const t = nextTarget(e, S.sessions); return `<div class="row list-item"><span>${esc(e.nom)}</span><span class="small">${t.charge != null ? fmt(t.charge, 1) + ' kg' : '–'} × ${t.reps}</span></div>`; }).join('')).join('')}</div>`;

  $('#prev').onclick = () => { offset--; render(el); };
  $('#next').onclick = () => { if (offset < 0) { offset++; render(el); } };
  $('#wform').onsubmit = async e => {
    e.preventDefault();
    const v = num($('#w').value);
    if (!v || v < 30 || v > 250) return toast('Poids invalide.');
    const d = localDate();
    const day = S.days.find(x => x.id === d) || { id: d, date: d };
    await save('days', { ...day, poids: v });
    toast('Pesée notée.'); render(el);
  };
}

export function weightPoints() {
  return S.days.filter(d => d.poids).map(d => ({ date: d.date, poids: d.poids })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

// Exercices dont la charge a augmenté pendant la semaine.
function countProgressions(monday) {
  const end = addDays(monday, 6);
  const before = S.sessions.filter(s => s.date < monday), upto = S.sessions.filter(s => s.date <= end);
  let n = 0;
  for (const e of [...PROGRAM.A, ...PROGRAM.B]) {
    const max = list => Math.max(-1, ...list.flatMap(s => s.sets.filter(x => x.exoId === e.id && x.ok && x.charge != null).map(x => x.charge)));
    const a = max(before), b = max(upto);
    if (a >= 0 && b > a) n++;
  }
  return n;
}
