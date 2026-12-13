// Écran « Séance » : muscu guidée série par série, supersets, chronos, progression automatique,
// exercices modifiables avant et pendant la séance.
import { S, save, setSetting } from '../db.js';
import { localDate, addDays, esc, fmt, uid, num, mmss } from '../util.js';
import { nextLetter, program } from '../state.js';
import { LIBRARY } from '../core/program.js';
import { nextTarget, lastSetsFor, nextStep, restAfter, slug } from '../core/training.js';
import { coachCard, toast, openSheet, closeSheet, $ } from './common.js';

const cur = () => S.settings.currentSession;
const unit = e => (e.type === 'temps' ? 's' : 'reps');
const short = n => n.split(' (')[0];
let host, pendingLetter = null;

export function render(el) {
  host = el;
  const s = cur();
  const lettre = s?.lettre || pendingLetter || nextLetter();
  const exos = s?.exos || program()[lettre];
  const tennisRecent = S.workouts.some(w => w.type === 'tennis' && (w.date === localDate() || w.date === addDays(localDate(), -1)));
  const targets = Object.fromEntries(exos.map(e => [e.id, nextTarget(e, S.sessions)]));
  const prog = exos.filter(e => targets[e.id].progression);
  const next = s ? nextStep(exos, s.sets) : null;
  el.innerHTML = `
  <h1>Séance ${lettre}</h1>
  <div class="row"><p class="sub" style="margin:0">Full body · ${exos.length} exercices</p>${s ? '' : `<button class="ghost small" id="swap">Faire la ${lettre === 'A' ? 'B' : 'A'} à la place</button>`}</div>
  ${tennisRecent && lettre === 'A' && !s ? coachCard({ niveau: 'conseil', texte: 'Tes jambes ont travaillé au tennis : la séance B (haut du corps) serait plus adaptée aujourd\'hui.' }) : ''}
  ${prog.length ? coachCard({ niveau: 'bravo', texte: 'On monte : ' + prog.map(e => `${short(e.nom)} ${fmt(targets[e.id].charge, 1)} kg`).join(', ') + '.' }) : ''}
  ${!s ? '<p class="small">Lance aussi un entraînement « Renforcement musculaire » sur ta Watch. Touche ⋯ sur un exercice pour le modifier ou le remplacer.</p>' : ''}
  ${exos.map((e, k) => exoCard(e, k, exos, targets[e.id], s, next)).join('')}
  <button class="wide" id="addexo" style="margin-bottom:12px">+ Ajouter un exercice</button>
  ${s ? '<button class="pri wide" id="finish">Terminer la séance</button><button class="ghost wide" id="cancel" style="margin-top:6px">Abandonner</button>' : '<button class="pri wide" id="start">Démarrer la séance</button>'}`;

  $('#swap')?.addEventListener('click', () => { pendingLetter = lettre === 'A' ? 'B' : 'A'; render(el); });
  $('#start')?.addEventListener('click', async () => { await start(lettre); render(el); scrollToNext(); });
  $('#cancel')?.addEventListener('click', async () => { stopTimer(); releaseWake(); await setSetting('currentSession', null); pendingLetter = null; render(el); });
  $('#finish')?.addEventListener('click', () => finish());
  $('#addexo').onclick = () => editExo(lettre, null);
  el.onclick = async e => {
    const more = e.target.closest('[data-more]');
    if (more) return editExo(lettre, more.dataset.more);
    const b = e.target.closest('.set button'); if (!b) return;
    if (!cur()) { await start(lettre); }
    const row = b.closest('.set'), exoId = row.dataset.exo, serie = +row.dataset.serie;
    const sess = cur(), e0 = sess.exos.find(x => x.id === exoId);
    const i = sess.sets.findIndex(x => x.exoId === exoId && x.serie === serie);
    if (i >= 0 && sess.sets[i].ok) { sess.sets[i].ok = false; await setSetting('currentSession', { ...sess }); return render(el); }
    let reps = num(row.querySelector('[data-f=reps]').value);
    if (e0.type === 'temps') { const held = await hold(reps || e0.repsMin, e0); if (held == null) return; reps = held; }
    const set = { exoId, serie, charge: num(row.querySelector('[data-f=charge]')?.value), reps, ok: true };
    if (i >= 0) sess.sets[i] = set; else sess.sets.push(set);
    await setSetting('currentSession', { ...sess });
    afterSet(sess, exoId, serie);
  };
  el.oninput = async e => {
    const inp = e.target.closest('.set input'); if (!inp || !cur()) return;
    const row = inp.closest('.set'), sess = cur();
    const st = sess.sets.find(x => x.exoId === row.dataset.exo && x.serie === +row.dataset.serie);
    if (st) { st[inp.dataset.f] = num(inp.value); await setSetting('currentSession', { ...sess }); }
  };
  if (s) acquireWake();
  resumeTimer();
}

function exoCard(e, k, exos, t, s, next) {
  const last = lastSetsFor(e.id, S.sessions);
  const partner = e.superset && exos.find(x => x !== e && x.superset === e.superset);
  const nextInSS = exos[k + 1]?.superset && exos[k + 1].superset === e.superset;
  const lastTxt = last ? `Dernière fois : ${last.map(x => x.reps).join('/')} ${unit(e)}${last[0].charge != null ? ' à ' + fmt(last[0].charge, 1) + ' kg' : ''}` : 'Première fois : note ta charge, je gère la suite.';
  const showCharge = e.type === 'charge' || e.type === 'lest';
  const isNextExo = next?.exoId === e.id;
  return `<div class="card ${isNextExo ? 'current' : ''}" id="exo-${e.id}">
    <div class="row"><b class="grow">${esc(e.nom)}</b><span class="small">${e.repos ? 'repos ' + mmss(e.repos) : nextInSS ? 'enchaîner' : ''}</span><button class="ghost small" data-more="${e.id}" aria-label="Modifier l'exercice">⋯</button></div>
    ${partner ? `<div class="ss">Superset avec ${esc(short(partner.nom))}</div>` : ''}
    <p class="small" style="margin:4px 0 0">Objectif ${e.series} × ${e.repsMin}–${e.repsMax} ${unit(e)}${e.unilateral ? ' par côté' : ''}. ${esc(lastTxt)}</p>
    ${e.note ? `<p class="small" style="color:var(--warn)">${esc(e.note)}</p>` : ''}
    ${Array.from({ length: e.series }, (_, i) => {
      const st = s?.sets.find(x => x.exoId === e.id && x.serie === i + 1);
      const charge = st?.charge ?? t.charge, reps = st?.reps ?? t.reps;
      const isNext = next && next.exoId === e.id && next.serie === i + 1;
      return `<div class="set ${st?.ok ? 'done' : ''} ${isNext ? 'next' : ''}" data-exo="${e.id}" data-serie="${i + 1}"><span class="small">${i + 1}</span>
        ${showCharge ? `<input data-f="charge" type="text" inputmode="decimal" value="${charge ?? ''}" placeholder="${e.type === 'lest' ? '+kg' : 'kg'}" aria-label="Charge série ${i + 1}">` : `<span class="small">${e.type === 'temps' ? 'secondes' + (e.unilateral ? ' / côté' : '') : 'poids du corps'}</span>`}
        <input data-f="reps" type="text" inputmode="numeric" value="${reps ?? ''}" aria-label="${unit(e)} série ${i + 1}">
        <button aria-label="${e.type === 'temps' ? 'Lancer le chrono' : 'Série faite'}">${e.type === 'temps' && !st?.ok ? '▶' : '✓'}</button></div>`;
    }).join('')}</div>`;
}

async function start(lettre) {
  await setSetting('currentSession', { id: uid(), date: localDate(), lettre, startedAt: Date.now(), sets: [], exos: JSON.parse(JSON.stringify(program()[lettre])) });
  pendingLetter = null;
  acquireWake();
}

function afterSet(sess, exoId, serie) {
  const nx = nextStep(sess.exos, sess.sets);
  render(host);
  if (!nx) { stopTimer(); toast('Dernière série faite : touche « Terminer la séance ».'); $('#finish')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const nxe = sess.exos.find(x => x.id === nx.exoId);
  const label = `${short(nxe.nom)}, série ${nx.serie}`;
  const rest = restAfter(sess.exos, exoId, serie);
  if (rest) startTimer(rest, label); else toast('Enchaîne : ' + label);
  scrollToNext();
}
function scrollToNext() { setTimeout(() => document.querySelector('.set.next')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }

async function finish() {
  const s = cur();
  const sets = s.sets.filter(x => x.ok);
  if (!sets.length) return toast('Aucune série validée.');
  await save('sessions', { id: s.id, date: s.date, lettre: s.lettre, dureeMin: Math.round((Date.now() - s.startedAt) / 60000), sets, exos: s.exos });
  await setSetting('currentSession', null);
  stopTimer(); releaseWake();
  toast('Séance enregistrée. Bien joué !');
  coachGo('aujourdhui');
}

/* ---------- Modifier / remplacer / ajouter un exercice ---------- */
function editExo(lettre, exoId) {
  const s = cur();
  const list = s ? s.exos : program()[lettre];
  const e = list.find(x => x.id === exoId) || { nom: '', series: 3, repsMin: 8, repsMax: 12, type: 'charge', charge: null, pas: 2.5, repos: 90 };
  const T = [['charge', 'Charge (kg)'], ['pdc', 'Poids du corps'], ['lest', 'Lest (+kg)'], ['temps', 'Durée (s)']];
  const sh = openSheet(`
    <h2 style="margin-top:0">${exoId ? 'Modifier ou remplacer' : 'Ajouter un exercice'}</h2>
    <label for="xn">Exercice</label><input id="xn" list="lib" value="${esc(e.nom)}" placeholder="ex. Tirage bûcheron (haltère)">
    <datalist id="lib">${LIBRARY.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <label>Type</label><div class="chips" id="xt">${T.map(([v, l]) => `<button data-v="${v}" class="${e.type === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="field-row">
      <div><label for="xs">Séries</label><input id="xs" type="text" inputmode="numeric" value="${e.series}"></div>
      <div><label for="xmin" id="lmin">${e.type === 'temps' ? 'Secondes min' : 'Reps min'}</label><input id="xmin" type="text" inputmode="numeric" value="${e.repsMin}"></div>
      <div><label for="xmax" id="lmax">${e.type === 'temps' ? 'Secondes max' : 'Reps max'}</label><input id="xmax" type="text" inputmode="numeric" value="${e.repsMax}"></div>
      <div><label for="xr">Repos (s)</label><input id="xr" type="text" inputmode="numeric" value="${e.repos}"></div>
    </div>
    <div class="chips" style="margin-top:12px"><button id="xu" class="${e.unilateral ? 'on' : ''}">Unilatéral (chaque côté)</button></div>
    <div class="chips" style="margin-top:8px"><button id="xp" class="${s ? '' : 'on'}">Aussi pour les prochaines séances</button></div>
    <div class="row" style="margin-top:14px">${exoId ? '<button id="xdel" class="grow">Retirer</button>' : '<button id="xno" class="grow">Annuler</button>'}<button class="pri grow" id="xok">Enregistrer</button></div>`);
  let type = e.type, uni = !!e.unilateral, perm = !s;
  sh.querySelector('#xt').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; type = b.dataset.v; sh.querySelectorAll('#xt button').forEach(x => x.classList.toggle('on', x === b)); sh.querySelector('#lmin').textContent = type === 'temps' ? 'Secondes min' : 'Reps min'; sh.querySelector('#lmax').textContent = type === 'temps' ? 'Secondes max' : 'Reps max'; };
  sh.querySelector('#xu').onclick = ev => { uni = !uni; ev.target.classList.toggle('on', uni); };
  sh.querySelector('#xp').onclick = ev => { perm = !perm; ev.target.classList.toggle('on', perm); };
  sh.querySelector('#xno')?.addEventListener('click', closeSheet);
  const apply = async fn => {
    if (s) { s.exos = fn(s.exos); await setSetting('currentSession', { ...s }); }
    if (perm || !s) { const p = JSON.parse(JSON.stringify(program())); p[lettre] = fn(p[lettre]); await setSetting('program', p); }
    closeSheet(); render(host);
  };
  sh.querySelector('#xdel')?.addEventListener('click', () => apply(l => l.filter(x => x.id !== exoId)));
  sh.querySelector('#xok').onclick = () => {
    const nom = sh.querySelector('#xn').value.trim();
    if (!nom) return toast('Donne un nom à l\'exercice.');
    const v = id => num(sh.querySelector(id).value);
    const id = nom === e.nom && e.id ? e.id : slug(nom);
    const nx = { ...e, id, nom, type, unilateral: uni, series: Math.max(1, v('#xs') || 3), repsMin: v('#xmin') || 8, repsMax: Math.max(v('#xmin') || 8, v('#xmax') || 12), repos: v('#xr') ?? 90,
      pas: type === 'temps' ? 5 : type === 'pdc' ? 0 : /halt/i.test(nom) ? 2 : 2.5, charge: id === e.id ? e.charge : null, note: id === e.id ? e.note : undefined };
    if (exoId && id !== exoId && s) s.sets = s.sets.filter(x => x.exoId !== exoId);
    apply(l => exoId ? l.map(x => (x.id === exoId ? nx : x)) : [...l, nx]);
    toast(exoId && id !== exoId ? `${short(e.nom)} remplacé par ${short(nom)}.` : 'Exercice enregistré.');
  };
}

/* ---------- Chrono de maintien (planche, chaise…) ---------- */
let holdCancel = null;
function hold(sec, e) {
  return new Promise(resolve => {
    const box = document.getElementById('timer');
    const phases = [['Prêt…', 3, false], [e.unilateral ? 'Côté droit' : short(e.nom), sec, true]];
    if (e.unilateral) phases.push(['Change de côté', 5, false], ['Côté gauche', sec, true]);
    let p = 0, end = 0, iv;
    stopTimer();
    box.hidden = false;
    box.innerHTML = `<span class="t"></span><span class="nx"></span><button id="hstop">Arrêter</button>`;
    const finish = val => { clearInterval(iv); box.hidden = true; holdCancel = null; resolve(val); };
    holdCancel = () => finish(null);
    box.querySelector('#hstop').onclick = () => finish(p >= 1 ? Math.round(sec - Math.max(0, (end - Date.now()) / 1000)) : null);
    const startPhase = () => { end = Date.now() + phases[p][1] * 1000; box.querySelector('.nx').textContent = phases[p][0]; if (phases[p][2]) beep(1); };
    startPhase();
    iv = setInterval(() => {
      const left = Math.ceil((end - Date.now()) / 1000);
      box.querySelector('.t').textContent = mmss(Math.max(0, left));
      if (left <= 0) { if (phases[p][2]) beep(3); p++; if (p >= phases.length) finish(sec); else startPhase(); }
    }, 200);
  });
}

/* ---------- Chrono de repos ---------- */
let tick;
function startTimer(sec, next) {
  sessionStorage.setItem('coach-timer', JSON.stringify({ end: Date.now() + sec * 1000, next }));
  resumeTimer();
}
function resumeTimer() {
  if (holdCancel) return;
  const box = document.getElementById('timer');
  const t = JSON.parse(sessionStorage.getItem('coach-timer') || 'null');
  clearInterval(tick);
  if (!t || t.end < Date.now() - 1000) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<span class="t"></span><span class="nx">Ensuite : ${esc(t.next)}</span><button id="plus">+30 s</button><button id="skip">Passer</button>`;
  box.querySelector('#plus').onclick = () => { t.end += 30000; sessionStorage.setItem('coach-timer', JSON.stringify(t)); };
  box.querySelector('#skip').onclick = stopTimer;
  const show = () => {
    const left = Math.round((t.end - Date.now()) / 1000);
    if (left <= 0) { beep(3); stopTimer(); toast('C\'est reparti : ' + t.next); return; }
    box.querySelector('.t').textContent = mmss(left);
  };
  show(); tick = setInterval(show, 250);
}
function stopTimer() { clearInterval(tick); sessionStorage.removeItem('coach-timer'); if (!holdCancel) document.getElementById('timer').hidden = true; }

let audio;
function beep(n = 3) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) { const o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + i * 0.25; o.frequency.value = 880; o.connect(g); g.connect(audio.destination); g.gain.setValueAtTime(0.3, t0); o.start(t0); o.stop(t0 + 0.15); }
  } catch { /* pas de son */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

/* ---------- Écran toujours allumé pendant la séance ---------- */
let wake = null;
async function acquireWake() {
  if (wake || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => (wake = null)); } catch { wake = null; }
}
function releaseWake() { wake?.release().catch(() => {}); wake = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cur()) acquireWake(); });
