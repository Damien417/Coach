// Écran « Aujourd'hui » : budget, macros, coach, séance du jour.
import { S, save, remove } from '../db.js';
import { localDate, addDays, frDay, fmt, esc, uid } from '../util.js';
import { profile, dayTargets, dayTotalsOf, mealsOf, weekPlan, dayType, nextLetter, workoutsOf } from '../state.js';
import { coachMessages } from '../core/coach.js';
import { label, runDetail } from '../core/planner.js';
import { KCAL_MIN } from '../core/health.js';
import { coachCard, barRow, openSheet, closeSheet, toast, $ } from './common.js';
import { syncButton } from './settings.js';

export function render(el) {
  const date = localDate(), p = profile();
  const t = dayTargets(date), tot = dayTotalsOf(date);
  const reste = t.kcal - tot.kcal;
  const wp = weekPlan(date);
  const todayPlan = wp.items.filter(i => i.date === date);
  const tomorrowPlan = wp.items.filter(i => i.date === addDays(date, 1));
  const msgs = coachMessages({ profile: p, hour: new Date().getHours(), today: date, totals: tot, target: t, dayType: dayType(date), todayPlan, tomorrowPlan, nextLetter: nextLetter(), workouts: S.workouts, mealsCount: mealsOf(date).length });
  const C = 2 * Math.PI * 50, frac = Math.max(0, Math.min(1, reste / t.kcal));
  const actives = workoutsOf(date);
  const weekIndex = Math.floor((new Date(date) - new Date('2026-01-05')) / 6048e5);

  el.innerHTML = `
  <div class="row"><p class="sub" style="margin:0">${esc(frDay(date))}</p><button class="ghost small" onclick="coachGo('reglages')">Réglages</button></div>
  <h1>Aujourd'hui</h1>
  <svg class="ring" viewBox="0 0 120 120" role="img" aria-label="${fmt(reste)} kcal restantes">
    <circle cx="60" cy="60" r="50" fill="none" stroke="#262f3b" stroke-width="11"/>
    <circle cx="60" cy="60" r="50" fill="none" stroke="${reste < 0 ? '#ff5c6c' : '#ff6a3d'}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="61" text-anchor="middle" fill="#eef2f6" font-size="22" font-weight="800">${fmt(Math.abs(reste))}</text>
    <text x="60" y="78" text-anchor="middle" fill="#8f9cad" font-size="9">${reste < 0 ? 'kcal de trop' : 'kcal restantes'}</text>
  </svg>
  <p class="small" style="text-align:center">Budget ${fmt(t.kcal)} kcal${actives.length ? ` (dont ${fmt(actives.reduce((a, w) => a + w.kcal, 0) * 0.75)} gagnées au sport)` : ''} · ${fmt(tot.kcal)} mangées</p>
  ${msgs.map(coachCard).join('')}
  <div class="card">
    ${barRow('Protéines', tot.prot, t.prot)}
    ${barRow('Glucides', tot.gluc, t.gluc, 'var(--warn)')}
    ${barRow('Lipides', tot.lip, t.lip, 'var(--lip)')}
    <button class="pri wide" onclick="coachGo('manger')">Ajouter un repas</button>
  </div>
  <h2>Sport du jour</h2>
  ${todayPlan.length ? todayPlan.map(i => planCard(i, p, weekIndex)).join('') : '<div class="card"><span class="sub">Repos prévu. Récupération, marche, sommeil.</span></div>'}
  ${actives.map(a => `<div class="card row"><span class="grow">${esc(label(a.type))}<br><span class="small">${a.dureeMin ? a.dureeMin + ' min · ' : ''}${fmt(a.kcal)} kcal${a.fcMoy ? ' · FC moy ' + a.fcMoy : ''}${a.distanceKm ? ' · ' + fmt(a.distanceKm, 1) + ' km' : ''}</span></span><span class="tag ok">${a.source === 'watch' ? 'Watch' : 'Noté'}</span><button class="ghost small" data-delw="${esc(a.id)}" aria-label="Supprimer">✕</button></div>`).join('')}
  <div class="row" style="margin-top:4px"><button class="grow" id="autre">J'ai fait autre chose</button>${syncButton()}</div>
  ${tomorrowPlan.filter(i => !i.retire).length ? `<h2>Demain</h2><div class="card">${tomorrowPlan.filter(i => !i.retire).map(i => `<div>${esc(label(i.type))}${i.type === 'muscu' ? ' · séance ' + nextLetter() : ''}</div>`).join('')}</div>` : ''}
  `;
  $('#autre').onclick = () => declareOther(date);
  el.querySelectorAll('[data-delw]').forEach(b => b.onclick = () => confirmDelete(actives.find(a => a.id === b.dataset.delw)));
}

function confirmDelete(a) {
  if (!a) return;
  const sh = openSheet(`
    <h2 style="margin-top:0">Supprimer cette activité ?</h2>
    <p class="sub">${esc(label(a.type))}${a.dureeMin ? ' · ' + a.dureeMin + ' min' : ''} · ${fmt(a.kcal)} kcal. Le plan et le budget du jour seront recalculés.</p>
    <div class="row" style="margin-top:14px"><button class="grow" id="non">Annuler</button><button class="pri grow" id="oui">Supprimer</button></div>`);
  sh.querySelector('#non').onclick = closeSheet;
  sh.querySelector('#oui').onclick = async () => { await remove('workouts', a.id); closeSheet(); toast('Activité supprimée.'); coachRender(); };
}

function planCard(i, p, weekIndex) {
  const detail = i.sport === 'course' ? runDetail(i.type, p, weekIndex) : i.type === 'muscu' ? `Full body, séance ${i.fait && i.lettre ? i.lettre : nextLetter()}` : 'Match ou entraînement';
  const status = i.retire ? '<span class="tag">Retiré</span>' : i.fait ? '<span class="tag ok">Fait</span>' : i.type === 'muscu' ? `<button class="pri small" onclick="coachGo('seance')">Démarrer</button>` : '<span class="tag acc">Prévu</span>';
  return `<div class="card row"><span class="grow"><b>${esc(label(i.type))}</b><br><span class="small">${esc(detail)}</span></span>${status}</div>`;
}

// Déclarer une séance sans attendre la Watch (ou faite sans montre).
export function declareOther(date) {
  const sh = openSheet(`
    <h2 style="margin-top:0">Qu'as-tu fait ?</h2>
    <div class="chips" id="types">${['tennis', 'course', 'muscu', 'autre'].map((t, i) => `<button data-t="${t}" class="${i ? '' : 'on'}">${label(t)}</button>`).join('')}</div>
    <label for="duree">Durée (minutes)</label><input id="duree" type="number" inputmode="numeric" value="60">
    <label for="kcal">Calories actives (laisse vide pour une estimation)</label><input id="kcal" type="number" inputmode="numeric" placeholder="Estimation automatique">
    <div class="row" style="margin-top:14px"><button class="grow" id="annuler">Annuler</button><button class="pri grow" id="ok">Enregistrer</button></div>`);
  let type = 'tennis';
  sh.querySelector('#types').onclick = e => { const b = e.target.closest('button'); if (!b) return; type = b.dataset.t; sh.querySelectorAll('#types button').forEach(x => x.classList.toggle('on', x === b)); };
  sh.querySelector('#annuler').onclick = closeSheet;
  sh.querySelector('#ok').onclick = async () => {
    const duree = Number(sh.querySelector('#duree').value) || 0;
    const kcal = Number(sh.querySelector('#kcal').value) || Math.round(duree * KCAL_MIN[type]);
    await save('workouts', { id: 'manuel-' + uid(), type, date, debut: new Date().toISOString(), dureeMin: duree, kcal, fcMoy: null, distanceKm: null, source: 'manuel' });
    closeSheet(); toast('Séance notée, le plan est ajusté.'); coachRender();
  };
}
