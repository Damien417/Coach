// Point d'entrée : chargement des données, navigation par onglets (#aujourdhui, #manger…).
import { load } from './db.js';
import { hasProfile } from './state.js';
import { $, ICONS } from './ui/common.js';
import * as today from './ui/today.js';
import * as eat from './ui/eat.js';
import * as session from './ui/session.js';
import * as plan from './ui/plan.js';
import * as review from './ui/review.js';
import * as settings from './ui/settings.js';
import * as onboarding from './ui/onboarding.js';
import { autoSync } from './ui/settings.js';

const TABS = [['aujourdhui', "Aujourd'hui", today], ['manger', 'Manger', eat], ['seance', 'Séance', session], ['plan', 'Plan', plan], ['bilan', 'Bilan', review]];
const VIEWS = { ...Object.fromEntries(TABS.map(([id, , m]) => [id, m])), reglages: settings, accueil: onboarding };

export function go(view) { if (location.hash !== '#' + view) location.hash = view; else render(); }
window.coachGo = go;

function render() {
  let view = location.hash.slice(1) || 'aujourdhui';
  if (!hasProfile() && view !== 'accueil') view = 'accueil';
  if (!VIEWS[view]) view = 'aujourdhui';
  const nav = $('#nav');
  nav.hidden = view === 'accueil';
  nav.innerHTML = '<div>' + TABS.map(([id, label]) => `<button data-v="${id}" class="${id === view ? 'on' : ''}" aria-label="${label}">${ICONS[id]}<span>${label}</span></button>`).join('') + '</div>';
  nav.onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
  const app = $('#app');
  app.onclick = app.oninput = null;
  VIEWS[view].render(app);
  window.scrollTo(0, 0);
}
window.coachRender = render;

addEventListener('hashchange', render);
// Retour dans l'app (par exemple après le Raccourci) : on relit le Gist puis on rafraîchit.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') autoSync().then(changed => changed && render()); });

(async () => {
  try { await load(); } catch (e) { $('#app').innerHTML = `<p class="sub">Impossible d'ouvrir le stockage : ${e.message}</p>`; return; }
  render();
  autoSync().then(changed => changed && render());
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
