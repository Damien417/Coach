// Réglages : synchro Santé (Gist), profil, sauvegarde.
import { S, save, saveMany, remove, setSetting, exportAll, importAll } from '../db.js';
import { esc, fmt, localDate } from '../util.js';
import { profile } from '../state.js';
import { fetchGist, parseFiles, mergeWorkouts, cleanGist } from '../core/health.js';
import { toast, $ } from './common.js';

const cfg = () => S.settings.sync || {};
let syncing = false;

// Lit le Gist et importe séances et mesures. Renvoie true si quelque chose a changé.
export async function autoSync(force = false) {
  const c = cfg();
  if (!c.gistId || syncing || !navigator.onLine) return false;
  if (!force && c.last && Date.now() - c.last < 120000) return false;
  syncing = true;
  try {
    const files = await fetchGist(c);
    const { workouts, days, used } = parseFiles(files);
    // Une séance Watch remplace la séance notée à la main le même jour pour le même sport.
    for (const w of workouts) {
      const manual = S.workouts.find(x => x.source === 'manuel' && x.type === w.type && x.date === w.date);
      if (manual) await remove('workouts', manual.id);
    }
    const { list, added } = mergeWorkouts(S.workouts, workouts);
    if (added) await saveMany('workouts', list.filter(w => workouts.some(x => x.id === w.id)));
    for (const d of days) { const old = S.days.find(x => x.id === d.date) || {}; await save('days', { ...old, id: d.date, date: d.date, ...(d.poids ? { poids: d.poids } : {}), ...(d.fcRepos ? { fcRepos: d.fcRepos } : {}) }); }
    await cleanGist(c, used).catch(() => {});
    const ignored = Object.keys(files).filter(n => !used.includes(n) && n !== 'LISEZMOI.md' && n !== 'debut');
    await setSetting('sync', { ...c, last: Date.now(), lastError: ignored.length ? `fichier(s) illisible(s) : ${ignored.join(', ')}` : null, lastIgnored: ignored.map(n => ({ n, txt: String(files[n]).slice(0, 400) })) });
    if (force) toast(ignored.length && !added ? 'Séance reçue mais illisible : détails dans Réglages.' : added ? `${added} séance${added > 1 ? 's' : ''} importée${added > 1 ? 's' : ''} depuis la Watch.` : 'À jour : rien de nouveau.');
    return added > 0 || days.length > 0;
  } catch (e) {
    await setSetting('sync', { ...c, lastError: e.message });
    if (force) toast('Synchro impossible : ' + e.message);
    return false;
  } finally { syncing = false; }
}

export const syncButton = () => cfg().gistId ? '<button id="sync" onclick="coachSync()">Synchroniser</button>' : '<button onclick="coachGo(\'reglages\')">Relier la Watch</button>';
window.coachSync = async () => { const b = document.getElementById('sync'); if (b) { b.disabled = true; b.textContent = 'Synchro…'; } await autoSync(true); coachRender(); };

export function render(el) {
  const c = cfg(), p = profile();
  el.innerHTML = `
  <div class="row"><h1>Réglages</h1><button class="ghost" onclick="history.length > 1 ? history.back() : coachGo('aujourdhui')">Fermer</button></div>
  <h2>Synchro Apple Watch</h2>
  <div class="card">
    <p class="small">Tes séances Watch arrivent par un Raccourci iOS qui les dépose dans un Gist GitHub secret. Suis le <a href="https://github.com/Damien417/Coach/blob/main/docs/raccourci.md" target="_blank" rel="noopener" style="color:var(--acc)">guide d'installation</a> (10 minutes, une seule fois).</p>
    <label for="gist">Identifiant du Gist</label><input id="gist" value="${esc(c.gistId || '')}" placeholder="ex. 3f2a9c1e5b7d4e8a9c21" autocapitalize="off" autocorrect="off">
    <label for="tok">Jeton GitHub (droit « gist » uniquement)</label><input id="tok" type="password" value="${esc(c.token || '')}" placeholder="ghp_…" autocapitalize="off" autocorrect="off">
    <p class="small">Le jeton reste sur ce téléphone. Il sert à vider le Gist après import.</p>
    <div class="row"><button class="pri grow" id="savesync">Enregistrer et tester</button></div>
    <p class="small" style="margin-top:8px">${c.last ? 'Dernière synchro : ' + new Date(c.last).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : 'Jamais synchronisé.'}${c.lastError ? ' · Erreur : ' + esc(c.lastError) : ''}</p>
    ${c.lastIgnored?.length ? `<p class="small">Contenu reçu (à m'envoyer) :</p><pre class="small" style="white-space:pre-wrap;word-break:break-all;background:var(--card2);padding:8px;border-radius:8px">${esc(c.lastIgnored.map(f => f.n + ' : ' + f.txt).join('\n'))}</pre>` : ''}
  </div>
  <h2>Course</h2>
  <div class="card field-row">
    <div><label for="c10">10 km actuel (min)</label><input id="c10" type="text" inputmode="decimal" value="${p.course10k}"></div>
    <div><label for="c10c">Objectif (min)</label><input id="c10c" type="text" inputmode="decimal" value="${p.course10kCible}"></div>
  </div>
  <h2>Profil et objectifs</h2>
  <div class="card">
    <p class="small">${p.age} ans · ${p.taille} cm · ${fmt(p.poids, 1)} kg · objectif ${esc(p.objectif)} · ${p.sports.map(s => s.id + ' ' + s.parSemaine + '×').join(', ')}</p>
    <button class="wide" onclick="coachGo('accueil')">Refaire l'entretien avec le coach</button>
  </div>
  <h2>Sauvegarde</h2>
  <div class="card">
    <p class="small">Tes données restent sur ce téléphone. Exporte-les de temps en temps (Fichiers, iCloud…).</p>
    <div class="row"><button class="grow" id="exp">Exporter</button><label class="grow" style="margin:0"><span class="sr" style="display:none">Importer</span><input type="file" id="imp" accept="application/json,.json" hidden><button class="wide" type="button" onclick="document.getElementById('imp').click()">Importer</button></label></div>
  </div>
  <p class="small" style="text-align:center">Coach · données des aliments : Open Food Facts (licence ODbL)</p>`;

  $('#savesync').onclick = async () => {
    const gistId = $('#gist').value.trim().replace(/^.*gist\.github\.com\/[^/]+\//, '').replace(/[^a-f0-9]/gi, '');
    await setSetting('sync', { ...cfg(), gistId, token: $('#tok').value.trim(), last: null });
    await autoSync(true);
    render(el);
  };
  const saveRun = async () => { await setSetting('profile', { ...profile(), course10k: Number($('#c10').value) || 52, course10kCible: Number($('#c10c').value) || 45 }); toast('Allures mises à jour.'); };
  $('#c10').onchange = saveRun; $('#c10c').onchange = saveRun;
  $('#exp').onclick = async () => {
    const blob = new Blob([JSON.stringify(exportAll(), null, 1)], { type: 'application/json' });
    const file = new File([blob], `coach-${localDate()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch { /* annulé */ } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  };
  $('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { await importAll(JSON.parse(await f.text())); toast('Données importées.'); coachGo('aujourdhui'); }
    catch (err) { toast('Import impossible : ' + err.message); }
  };
}
