// Écran « Plan » : la semaine, ajustée selon ce qui a été fait.
import { localDate, addDays, esc, JOURS, mmss, weekday } from '../util.js';
import { profile, weekPlan, nextLetter } from '../state.js';
import { label, runDetail, paces, fcMax, SPORT_NOMS } from '../core/planner.js';
import { coachCard } from './common.js';

export function render(el) {
  const p = profile(), today = localDate();
  const { monday, items, notes } = weekPlan(today);
  const weekIndex = Math.floor((new Date(monday) - new Date('2026-01-05')) / 6048e5);
  const pc = paces(p.course10k);
  const byDay = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  el.innerHTML = `
  <h1>Plan de la semaine</h1>
  <p class="sub">Priorités : ${p.sports.slice().sort((a, b) => a.rang - b.rang).map(s => SPORT_NOMS[s.id]).join(' › ')}</p>
  ${notes.map(n => coachCard({ niveau: 'info', texte: n })).join('')}
  <div class="card">${byDay.map(d => {
    const its = items.filter(i => i.date === d);
    return `<div class="day ${d === today ? 'today' : ''} ${its.length && its.every(i => i.retire) ? 'retire' : ''}"><span class="d">${JOURS[weekday(d)]}<br><span class="small">${Number(d.slice(8))}</span></span>
      <span class="what">${its.length ? its.map(i => `<div class="${i.retire ? 'retire' : ''}">${esc(label(i.type))}${i.type === 'muscu' && !i.fait && !i.retire ? ' ' + (d >= today ? nextLetter() : '') : i.lettre ? ' ' + i.lettre : ''}${i.deplace && !i.fait ? ' <span class="tag">déplacé</span>' : ''}${i.imprevu ? ' <span class="tag">en plus</span>' : ''}<br><span class="small">${i.sport === 'course' && !i.fait ? esc(runDetail(i.type, p, weekIndex)) : ''}</span></div>`).join('') : '<span class="small">Repos</span>'}</span>
      <span>${its.some(i => i.fait) ? '<span class="tag ok">✓</span>' : ''}</span></div>`;
  }).join('')}</div>
  <h2>Tes allures course</h2>
  <div class="card">
    <div class="row"><span>10 km actuel</span><b>${p.course10k} min (${mmss(pc.dixKm)}/km)</b></div>
    <div class="row"><span>Objectif</span><b>${p.course10kCible} min (${mmss(p.course10kCible * 6)}/km)</b></div>
    <div class="row"><span>Footing (zone 2)</span><b>${mmss(pc.footing)}/km, FC &lt; ${Math.round(fcMax(p.age) * 0.8)}</b></div>
    <div class="row"><span>Fractionné 400 m</span><b>${mmss(pc.fractionne)}/km</b></div>
    <p class="small" style="margin-top:8px">Fais un test 10 km toutes les 6 à 8 semaines et mets ton temps à jour dans Réglages : les allures suivent.</p>
  </div>
  <p class="small">Jours de tennis habituels et disponibilités : <a href="#reglages" style="color:var(--acc)">Réglages</a>.</p>`;
}
