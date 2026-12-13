// Écran « Séance » : muscu guidée série par série, chrono de repos, progression automatique.
import { S, save, setSetting } from '../db.js';
import { localDate, esc, fmt, uid, num, mmss } from '../util.js';
import { nextLetter, workoutsOf } from '../state.js';
import { PROGRAM } from '../core/program.js';
import { nextTarget, lastSetsFor } from '../core/training.js';
import { coachCard, toast, $ } from './common.js';

const cur = () => S.settings.currentSession;
const unit = e => (e.type === 'temps' ? 's' : 'reps');

export function render(el) {
  const s = cur();
  const lettre = s?.lettre || nextLetter();
  const exos = PROGRAM[lettre];
  const tennisRecent = workoutsOf(localDate()).concat(S.workouts.filter(w => w.date === yesterday())).some(w => w.type === 'tennis');
  const targets = Object.fromEntries(exos.map(e => [e.id, nextTarget(e, S.sessions)]));
  const prog = exos.filter(e => targets[e.id].progression);
  el.innerHTML = `
  <h1>Séance ${lettre}</h1>
  <div class="row"><p class="sub" style="margin:0">Full body · ${exos.length} exercices</p>${s ? '' : `<button class="ghost small" id="swap">Faire la ${lettre === 'A' ? 'B' : 'A'} à la place</button>`}</div>
  ${tennisRecent && lettre === 'A' && !s ? coachCard({ niveau: 'conseil', texte: 'Tes jambes ont travaillé au tennis : la séance B (haut du corps) serait plus adaptée aujourd\'hui.' }) : ''}
  ${prog.length ? coachCard({ niveau: 'bravo', texte: 'On monte : ' + prog.map(e => `${e.nom.split(' (')[0]} ${fmt(targets[e.id].charge, 1)} kg`).join(', ') + '.' }) : ''}
  ${exos.map((e, k) => exoCard(e, k, exos, targets[e.id], s)).join('')}
  ${s ? '<button class="pri wide" id="finish">Terminer la séance</button><button class="ghost wide" id="cancel" style="margin-top:6px">Abandonner</button>' : '<button class="pri wide" id="start">Démarrer la séance</button>'}`;

  $('#swap')?.addEventListener('click', async () => { await start(lettre === 'A' ? 'B' : 'A'); render(el); });
  $('#start')?.addEventListener('click', async () => { await start(lettre); render(el); });
  $('#cancel')?.addEventListener('click', async () => { stopTimer(); await setSetting('currentSession', null); render(el); });
  $('#finish')?.addEventListener('click', () => finish(el));
  el.onclick = async e => {
    const b = e.target.closest('.set button'); if (!b) return;
    if (!cur()) await start(lettre);
    const row = b.closest('.set'), { exo, serie } = row.dataset;
    const e0 = exos.find(x => x.id === exo);
    const sess = cur();
    const charge = num(row.querySelector('[data-f=charge]')?.value);
    const reps = num(row.querySelector('[data-f=reps]').value);
    const i = sess.sets.findIndex(x => x.exoId === exo && x.serie === +serie);
    const wasOk = i >= 0 && sess.sets[i].ok;
    const set = { exoId: exo, serie: +serie, charge, reps, ok: !wasOk };
    if (i >= 0) sess.sets[i] = set; else sess.sets.push(set);
    await setSetting('currentSession', { ...sess });
    row.classList.toggle('done', set.ok);
    if (set.ok) afterSet(e0, +serie, exos);
  };
  el.oninput = async e => {
    const inp = e.target.closest('.set input'); if (!inp || !cur()) return;
    const row = inp.closest('.set'), sess = cur();
    const st = sess.sets.find(x => x.exoId === row.dataset.exo && x.serie === +row.dataset.serie);
    if (st) { st[inp.dataset.f] = num(inp.value); await setSetting('currentSession', { ...sess }); }
  };
  resumeTimer();
}

const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return localDate(d); };

function exoCard(e, k, exos, t, s) {
  const last = lastSetsFor(e.id, S.sessions);
  const prevInSS = k > 0 && e.superset && exos[k - 1].superset === e.superset;
  const nextInSS = exos[k + 1]?.superset && exos[k + 1].superset === e.superset;
  const lastTxt = last ? `Dernière fois : ${last.map(x => x.reps).join('/')} ${unit(e)}${last[0].charge != null ? ' à ' + fmt(last[0].charge, 1) + ' kg' : ''}` : 'Première fois : note ta charge, je gère la suite.';
  const showCharge = e.type === 'charge' || e.type === 'lest';
  return `<div class="card">
    <div class="row"><b>${esc(e.nom)}</b><span class="small">${e.repos ? 'repos ' + mmss(e.repos) : nextInSS ? 'enchaîner' : ''}</span></div>
    ${e.superset ? `<div class="ss">Superset ${prevInSS ? 'avec ' + esc(exos[k - 1].nom.split(' (')[0]) : 'avec ' + esc(exos[k + 1].nom.split(' (')[0])}</div>` : ''}
    <p class="small" style="margin:4px 0 0">Objectif ${e.series} × ${e.repsMin}–${e.repsMax} ${unit(e)}. ${esc(lastTxt)}</p>
    ${e.note ? `<p class="small" style="color:var(--warn)">${esc(e.note)}</p>` : ''}
    ${Array.from({ length: e.series }, (_, i) => {
      const st = s?.sets.find(x => x.exoId === e.id && x.serie === i + 1);
      const charge = st?.charge ?? t.charge, reps = st?.reps ?? t.reps;
      return `<div class="set ${st?.ok ? 'done' : ''}" data-exo="${e.id}" data-serie="${i + 1}"><span class="small">${i + 1}</span>
        ${showCharge ? `<input data-f="charge" type="text" inputmode="decimal" step="0.5" value="${charge ?? ''}" placeholder="${e.type === 'lest' ? '+kg' : 'kg'}" aria-label="Charge série ${i + 1}">` : `<span class="small">${e.type === 'temps' ? 'secondes' : 'poids du corps'}</span>`}
        <input data-f="reps" type="number" inputmode="numeric" value="${reps ?? ''}" aria-label="${unit(e)} série ${i + 1}">
        <button aria-label="Série faite">✓</button></div>`;
    }).join('')}</div>`;
}

async function start(lettre) {
  await setSetting('currentSession', { id: uid(), date: localDate(), lettre, startedAt: Date.now(), sets: [] });
}

function afterSet(e, serie, exos) {
  const k = exos.indexOf(e);
  const partner = e.superset && exos.find(x => x !== e && x.superset === e.superset);
  if (e.repos) startTimer(e.repos, partner && exos.indexOf(partner) < k ? `${partner.nom.split(' (')[0]} série ${serie + 1 <= partner.series ? serie + 1 : '–'}` : serie < e.series ? `${e.nom.split(' (')[0]}, série ${serie + 1}` : exos[k + 1] ? exos[k + 1].nom.split(' (')[0] : 'Fin de séance');
  else if (partner) toast(`Enchaîne : ${partner.nom.split(' (')[0]}`);
}

async function finish(el) {
  const s = cur();
  const sets = s.sets.filter(x => x.ok);
  if (!sets.length) return toast('Aucune série validée.');
  await save('sessions', { id: s.id, date: s.date, lettre: s.lettre, dureeMin: Math.round((Date.now() - s.startedAt) / 60000), sets });
  await setSetting('currentSession', null);
  stopTimer();
  toast('Séance enregistrée. Bien joué !');
  coachGo('aujourdhui');
}

/* ---------- Chrono de repos ---------- */
let tick;
function startTimer(sec, next) {
  const t = { end: Date.now() + sec * 1000, next };
  sessionStorage.setItem('coach-timer', JSON.stringify(t));
  resumeTimer();
}
function resumeTimer() {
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
    if (left <= 0) { beep(); stopTimer(); toast('C\'est reparti : ' + t.next); return; }
    box.querySelector('.t').textContent = mmss(left);
  };
  show(); tick = setInterval(show, 250);
}
function stopTimer() { clearInterval(tick); sessionStorage.removeItem('coach-timer'); const b = document.getElementById('timer'); b.hidden = true; }
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach(d => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.3, ctx.currentTime + d); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.15); });
  } catch { /* pas de son */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
