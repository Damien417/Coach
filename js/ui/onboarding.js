// Entretien d'accueil : le coach apprend à te connaître (environ 2 minutes, une question par écran).
import { setSetting, S } from '../db.js';
import { esc, num, JOURS, fmt, localDate } from '../util.js';
import { profile } from '../state.js';
import { targets, bmr } from '../core/nutrition.js';
import { SPORT_NOMS } from '../core/planner.js';
import { toast, $ } from './common.js';

let step = 0, draft = null;
const OBJECTIFS = [['recompo', 'Recomposition', 'Perdre un peu de gras sans perdre en performance'], ['perte', 'Perte de poids', 'Déficit plus marqué'], ['maintien', 'Maintien', 'Garder ton poids, nourrir la perf'], ['prise', 'Prise de muscle', 'Léger surplus']];
const RYTHMES = [[0.1, 'Doux', '≈ −0,25 kg/semaine'], [0.15, 'Modéré', '≈ −0,4 kg/semaine, conseillé'], [0.2, 'Soutenu', '≈ −0,6 kg/semaine, perfs en baisse possible']];
const IDEES = {
  tennis: ['Performance : tenir physiquement, être explosif', 'Plaisir avant tout', 'Progresser en compétition'],
  course: ['Performance : plus vite et plus longtemps, 10 km en 45 min', 'Entretenir le cardio pour le tennis', 'Préparer un semi'],
  muscu: ['Prévenir les blessures, soutenir tennis et course, physique esthétique', 'Prendre du muscle', 'Devenir plus fort'],
};

const STEPS = [
  { titre: 'Toi', render: d => `
    <p class="sub">Si c'est déjà dans Santé, recopie-le, le coach s'en sert pour ton budget.</p>
    <div class="chips" id="sexe">${[['h', 'Homme'], ['f', 'Femme']].map(([v, l]) => `<button data-v="${v}" class="${d.sexe === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="field-row">
      <div><label for="age">Âge</label><input id="age" type="number" inputmode="numeric" value="${d.age ?? ''}"></div>
      <div><label for="taille">Taille (cm)</label><input id="taille" type="number" inputmode="numeric" value="${d.taille ?? ''}"></div>
      <div><label for="poids">Poids (kg)</label><input id="poids" type="text" inputmode="decimal" step="0.1" value="${d.poids ?? ''}"></div>
    </div>`,
    bind: d => { $('#sexe').onclick = e => { const b = e.target.closest('button'); if (b) { d.sexe = b.dataset.v; redraw(); } }; },
    read: d => { d.age = num($('#age').value); d.taille = num($('#taille').value); d.poids = num($('#poids').value); if (!d.sexe || !d.age || !d.taille || !d.poids) return 'Complète les quatre informations.'; } },
  { titre: 'Ton objectif', render: d => `
    <div id="obj">${OBJECTIFS.map(([v, l, s]) => `<button class="wide ${d.objectif === v ? 'pri' : ''}" data-v="${v}" style="margin-bottom:8px;text-align:left;padding:10px 14px"><b>${l}</b><br><span class="small" style="color:inherit;opacity:.8">${s}</span></button>`).join('')}</div>
    <div class="field-row"><div><label for="cible">Poids visé (kg, facultatif)</label><input id="cible" type="text" inputmode="decimal" step="0.1" value="${d.poidsCible ?? ''}"></div>
    <div><label for="ech">Pour quand ?</label><input id="ech" type="date" value="${d.echeance ?? ''}"></div></div>`,
    bind: d => { $('#obj').onclick = e => { const b = e.target.closest('button'); if (b) { d.objectif = b.dataset.v; if (d.objectif === 'maintien') d.deficit = 0; if (d.objectif === 'prise') d.deficit = -0.1; if (['recompo', 'perte'].includes(d.objectif) && d.deficit <= 0) d.deficit = 0.15; redraw(); } }; },
    read: d => { d.poidsCible = num($('#cible').value); d.echeance = $('#ech').value || null; } },
  { titre: 'Ton rythme', skip: d => !['recompo', 'perte'].includes(d.objectif), render: d => `
    <p class="sub">Un déficit trop fort casse les performances au tennis et en course.</p>
    <div id="ry">${RYTHMES.map(([v, l, s]) => `<button class="wide ${d.deficit === v ? 'pri' : ''}" data-v="${v}" style="margin-bottom:8px;text-align:left;padding:10px 14px"><b>${l}</b> <span class="small" style="color:inherit;opacity:.8">${s}</span></button>`).join('')}</div>
    <div class="card"><p>Budget d'un jour de repos : <b>${fmt(targets(d, {}).kcal)} kcal</b></p><p class="small">+ 75 % des calories brûlées à chaque séance (Watch). Protéines : ${fmt(targets(d, {}).prot)} g par jour. Métabolisme de base : ${fmt(bmr(d))} kcal.</p></div>`,
    bind: d => { $('#ry').onclick = e => { const b = e.target.closest('button'); if (b) { d.deficit = Number(b.dataset.v); redraw(); } }; } },
  { titre: 'Tes sports', render: d => `
    <p class="sub">Classe-les par priorité : quand la semaine est chargée, le moins prioritaire saute en premier (jamais le tennis s'il est n°1).</p>
    ${d.sports.slice().sort((a, b) => a.rang - b.rang).map((s, i, arr) => `<div class="card">
      <div class="rank"><span class="n">${i + 1}</span><b class="grow">${SPORT_NOMS[s.id]}</b>
        <button class="small" data-up="${s.id}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">↑</button><button class="small" data-down="${s.id}" ${i === arr.length - 1 ? 'disabled' : ''} aria-label="Descendre">↓</button></div>
      <label for="obj-${s.id}">Objectif, même vague</label><input id="obj-${s.id}" list="idees-${s.id}" value="${esc(s.objectif)}">
      <datalist id="idees-${s.id}">${IDEES[s.id].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <label for="n-${s.id}">Séances par semaine</label><input id="n-${s.id}" type="number" inputmode="numeric" min="0" max="5" value="${s.parSemaine}">
      ${s.id === 'course' ? `<div class="field-row"><div><label for="c10">10 km actuel (min)</label><input id="c10" type="text" inputmode="decimal" value="${d.course10k}"></div><div><label for="c10c">Objectif 10 km (min)</label><input id="c10c" type="text" inputmode="decimal" value="${d.course10kCible}"></div></div>` : ''}
    </div>`).join('')}`,
    bind: d => {
      $('#app').querySelectorAll('[data-up],[data-down]').forEach(b => b.onclick = () => {
        STEPS[3].read(d);
        const id = b.dataset.up || b.dataset.down, sorted = d.sports.slice().sort((a, c) => a.rang - c.rang);
        const i = sorted.findIndex(s => s.id === id), j = b.dataset.up ? i - 1 : i + 1;
        [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
        sorted.forEach((s, k) => (s.rang = k + 1));
        d.sports = sorted; redraw();
      });
    },
    read: d => { for (const s of d.sports) { s.objectif = $('#obj-' + s.id).value.trim(); s.parSemaine = Math.max(0, Math.min(5, num($('#n-' + s.id).value) ?? s.parSemaine)); } d.course10k = num($('#c10').value) || 52; d.course10kCible = num($('#c10c').value) || 45; } },
  { titre: 'Tes jours', render: d => `
    <label>Jours où tu peux t'entraîner</label>
    <div class="chips" id="dispo">${JOURS.map((j, i) => `<button data-d="${i}" class="${d.joursDispo.includes(i) ? 'on' : ''}">${j}</button>`).join('')}</div>
    <label>Jours habituels de tennis</label>
    <div class="chips" id="tennis">${JOURS.map((j, i) => `<button data-d="${i}" class="${d.tennisJours.includes(i) ? 'on' : ''}">${j}</button>`).join('')}</div>
    <p class="small" style="margin-top:8px">Le coach place la muscu et la course autour. S'il y a du tennis en plus, la Watch le signale et le plan s'adapte.</p>`,
    bind: d => {
      const toggle = (key, id) => $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = +b.dataset.d; d[key] = d[key].includes(v) ? d[key].filter(x => x !== v) : [...d[key], v].sort(); redraw(); };
      toggle('joursDispo', '#dispo'); toggle('tennisJours', '#tennis');
    } },
  { titre: 'Ton alimentation', render: d => `
    <label for="repas">Repas par jour (collations comprises)</label><input id="repas" type="number" inputmode="numeric" value="${d.repas}">
    <label for="eviter">Aliments que tu évites</label><input id="eviter" value="${esc(d.eviter)}" placeholder="ex. lactose, porc…">
    <label>Le week-end</label>
    <div class="chips" id="we">${[[false, 'Budget identique'], [true, 'Plus souple (+200 kcal sam./dim.)']].map(([v, l]) => `<button data-v="${v}" class="${d.weekendSouple === v ? 'on' : ''}">${l}</button>`).join('')}</div>`,
    bind: d => { $('#we').onclick = e => { const b = e.target.closest('button'); if (b) { d.weekendSouple = b.dataset.v === 'true'; d.repas = num($('#repas').value) || 4; d.eviter = $('#eviter').value; redraw(); } }; },
    read: d => { d.repas = num($('#repas').value) || 4; d.eviter = $('#eviter').value.trim(); } },
  { titre: 'Ton coach', render: d => `
    <label>Le ton</label>
    <div class="chips" id="ton">${[['direct', 'Direct'], ['encourageant', 'Encourageant']].map(([v, l]) => `<button data-v="${v}" class="${d.ton === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="card" style="margin-top:16px"><b>Récap</b>
      <p class="small" style="margin-top:6px">${esc(OBJECTIFS.find(o => o[0] === d.objectif)[1])} · ${fmt(targets(d, {}).kcal)} kcal un jour de repos, ${fmt(targets(d, {}).prot)} g de protéines.<br>
      Priorités : ${d.sports.slice().sort((a, b) => a.rang - b.rang).map(s => `${SPORT_NOMS[s.id]} (${s.parSemaine}×)`).join(' › ')}.<br>
      Tennis le ${d.tennisJours.length ? d.tennisJours.map(i => JOURS[i].toLowerCase()).join(', ') : '— (aucun jour fixe)'}.</p></div>
    <p class="small">Un point avec le coach te sera proposé chaque mois. Tu peux refaire cet entretien depuis les Réglages.</p>`,
    bind: d => { $('#ton').onclick = e => { const b = e.target.closest('button'); if (b) { d.ton = b.dataset.v; redraw(); } }; } },
];

let host;
const redraw = () => render(host);
const visible = () => STEPS.filter(s => !s.skip?.(draft));

export function render(el) {
  host = el;
  draft ||= JSON.parse(JSON.stringify(profile()));
  const steps = visible();
  step = Math.min(step, steps.length - 1);
  const s = steps[step];
  el.innerHTML = `
  <p class="sub" style="margin-top:8px">Entretien avec ton coach · ${step + 1}/${steps.length}</p>
  <div class="steps">${steps.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
  <h1>${s.titre}</h1>
  ${s.render(draft)}
  <div class="row" style="margin-top:18px">${step ? '<button class="grow" id="back">Retour</button>' : S.settings.profile ? '<button class="grow" id="quit">Annuler</button>' : ''}<button class="pri grow" id="nextb">${step === steps.length - 1 ? "C'est parti" : 'Suivant'}</button></div>`;
  s.bind?.(draft);
  $('#back')?.addEventListener('click', () => { s.read?.(draft); step--; redraw(); });
  $('#quit')?.addEventListener('click', () => { draft = null; step = 0; coachGo('reglages'); });
  $('#nextb').onclick = async () => {
    const err = s.read?.(draft);
    if (err) return toast(err);
    if (step < steps.length - 1) { step++; redraw(); return; }
    await setSetting('profile', { ...draft, majLe: new Date().toISOString() });
    if (!S.settings.startDate) await setSetting('startDate', localDate());
    draft = null; step = 0;
    toast('Profil enregistré. Ton plan est prêt.');
    coachGo('aujourdhui');
  };
}
