// Outils d'interface partagés : feuille modale, toast, icônes.
import { esc } from '../util.js';
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

let toastTimer;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2600);
}

// Feuille qui monte du bas. html = contenu ; renvoie l'élément interne.
export function openSheet(html) {
  const sh = $('#sheet');
  sh.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`;
  sh.hidden = false;
  sh.onclick = e => { if (e.target === sh) closeSheet(); };
  return sh.firstElementChild;
}
export function closeSheet() { const sh = $('#sheet'); sh.hidden = true; sh.innerHTML = ''; }

export const coachCard = m => `<div class="card coach ${m.niveau === 'bravo' ? 'bravo' : m.niveau === 'info' ? 'info' : ''}"><b>Coach</b> ${esc(m.texte)}</div>`;

export function barRow(label, val, max, color) {
  const pct = max ? Math.min(100, (val / max) * 100) : 0;
  return `<div class="row"><span>${label}</span><span class="small">${Math.round(val)} / ${Math.round(max)} g</span></div>
  <div class="bar${val > max * 1.1 ? ' over' : ''}"><i style="width:${pct}%;${color ? `background:${color}` : ''}"></i></div>`;
}

const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
export const ICONS = {
  aujourdhui: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  manger: I('<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 2-3 5s1 4 3 4v9"/>'),
  seance: I('<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'),
  plan: I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  bilan: I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
};
