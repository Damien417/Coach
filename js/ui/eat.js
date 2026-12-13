// Écran « Manger » : saisie rapide (favoris, comme hier, recherche, scan, aliment perso).
import { S, save, remove } from '../db.js';
import { localDate, addDays, esc, fmt, uid, num } from '../util.js';
import { dayTotalsOf, dayTargets } from '../state.js';
import { BASICS, portion, searchOFF, getByBarcode } from '../core/foods.js';
import { openSheet, closeSheet, toast, $ } from './common.js';
import { scan } from './scanner.js';

const CRENEAUX = [['petit-dej', 'Petit-déj'], ['dejeuner', 'Déjeuner'], ['collation', 'Collation'], ['diner', 'Dîner']];
const defaultCreneau = () => { const h = new Date().getHours(); return h < 11 ? 'petit-dej' : h < 15 ? 'dejeuner' : h < 18 ? 'collation' : 'diner'; };
let creneau = null, lastQuery = '', onlineResults = [];

export function render(el) {
  creneau ||= defaultCreneau();
  const date = localDate();
  const tot = dayTotalsOf(date), t = dayTargets(date);
  const favFoods = S.foods.filter(f => f.fav).sort((a, b) => (b.count || 0) - (a.count || 0));
  const hier = S.meals.find(m => m.date === addDays(date, -1) && m.creneau === creneau);
  el.innerHTML = `
  <h1>Manger</h1>
  <p class="sub">${fmt(t.kcal - tot.kcal)} kcal restantes · ${fmt(Math.max(0, t.prot - tot.prot))} g de protéines à trouver</p>
  <div class="chips" id="creneaux">${CRENEAUX.map(([id, l]) => `<button data-c="${id}" class="${id === creneau ? 'on' : ''}">${l}</button>`).join('')}</div>
  ${S.favMeals.length || hier ? `<h2>En un tap</h2><div class="chips" id="favmeals">
    ${hier ? `<button data-hier="1">↻ ${labelOf(creneau)} comme hier (${fmt(sum(hier.items).kcal)} kcal)</button>` : ''}
    ${S.favMeals.map(f => `<button data-fm="${esc(f.id)}">★ ${esc(f.nom)} · ${fmt(sum(f.items).kcal)}</button>`).join('')}</div>` : ''}
  ${favFoods.length ? `<h2>Aliments favoris</h2><div class="chips" id="favfoods">${favFoods.slice(0, 12).map(f => `<button data-f="${esc(f.id)}">${esc(f.nom)}</button>`).join('')}</div>` : ''}
  <h2>Ajouter un aliment</h2>
  <form id="search" class="row"><input id="q" type="search" placeholder="Rechercher (poulet, skyr, marque…)" value="${esc(lastQuery)}" autocomplete="off"><button class="pri" type="button" id="scan" aria-label="Scanner un code-barres">Scanner</button></form>
  <div class="card" id="results" ${lastQuery ? '' : 'hidden'}></div>
  <div class="row" style="margin:6px 0 0"><button class="ghost small" id="perso">+ Créer un aliment perso</button></div>
  <h2>Aujourd'hui</h2>
  <div id="meals">${mealsHtml(date)}</div>`;

  $('#creneaux').onclick = e => { const b = e.target.closest('button'); if (b) { creneau = b.dataset.c; render(el); } };
  $('#favmeals')?.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const items = b.dataset.hier ? hier.items : S.favMeals.find(f => f.id === b.dataset.fm).items;
    await addItems(date, creneau, items.map(i => ({ ...i, id: uid() })));
    toast('Repas ajouté.'); render(el);
  });
  $('#favfoods')?.addEventListener('click', e => { const b = e.target.closest('button'); if (b) portionSheet(S.foods.find(f => f.id === b.dataset.f), el); });
  const q = $('#q');
  q.oninput = () => { lastQuery = q.value; onlineResults = []; showResults(el); };
  $('#search').onsubmit = async e => { e.preventDefault(); q.blur(); await online(el); };
  $('#scan').onclick = () => scanFlow(el);
  $('#perso').onclick = () => customFood(el);
  $('#meals').onclick = async e => {
    const del = e.target.closest('[data-del]'), fav = e.target.closest('[data-fav]');
    if (del) {
      const [mid, iid] = del.dataset.del.split('|');
      const m = S.meals.find(x => x.id === mid);
      m.items = m.items.filter(i => i.id !== iid);
      if (m.items.length) await save('meals', m); else await remove('meals', mid);
      render(el);
    } else if (fav) {
      const m = S.meals.find(x => x.id === fav.dataset.fav);
      const nom = prompt0(m);
      await save('favMeals', { id: uid(), nom, items: m.items.map(i => ({ ...i })) });
      toast(`« ${nom} » ajouté aux repas favoris.`); render(el);
    }
  };
  if (lastQuery) showResults(el);
}

const labelOf = c => CRENEAUX.find(x => x[0] === c)[1];
const sum = items => items.reduce((t, i) => ({ kcal: t.kcal + (i.kcal || 0), prot: t.prot + (i.prot || 0) }), { kcal: 0, prot: 0 });
const prompt0 = m => `${labelOf(m.creneau)} habituel` + (S.favMeals.some(f => f.nom.startsWith(labelOf(m.creneau))) ? ` ${S.favMeals.length + 1}` : '');

function mealsHtml(date) {
  const meals = S.meals.filter(m => m.date === date).sort((a, b) => CRENEAUX.findIndex(c => c[0] === a.creneau) - CRENEAUX.findIndex(c => c[0] === b.creneau));
  if (!meals.length) return '<div class="card empty">Rien de noté pour l\'instant.</div>';
  return meals.map(m => `<div class="card">
    <div class="row"><b>${labelOf(m.creneau)}</b><span class="small">${fmt(sum(m.items).kcal)} kcal · ${fmt(sum(m.items).prot)} g prot.</span></div>
    ${m.items.map(i => `<div class="list-item"><span class="grow">${esc(i.nom)}<br><span class="small">${fmt(i.grams)} g · ${fmt(i.kcal)} kcal · ${fmt(i.prot, 1)} g prot.</span></span><button class="ghost small" data-del="${esc(m.id)}|${esc(i.id)}" aria-label="Supprimer">✕</button></div>`).join('')}
    <button class="ghost small" data-fav="${esc(m.id)}">★ Enregistrer comme repas favori</button></div>`).join('');
}

function localMatches(q) {
  const n = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const words = n(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const pool = [...S.foods, ...BASICS.filter(b => !S.foods.some(f => f.id === b.id))];
  return pool.filter(f => words.every(w => n(f.nom + ' ' + (f.marque || '')).includes(w))).sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 8);
}

function showResults(el) {
  const box = $('#results');
  if (!lastQuery.trim()) { box.hidden = true; return; }
  const loc = localMatches(lastQuery);
  const all = [...loc, ...onlineResults.filter(o => !loc.some(l => l.id === o.id))];
  box.hidden = false;
  box.innerHTML = (all.length ? all.map((f, k) => `<div class="list-item" data-k="${k}" role="button" tabindex="0"><span class="grow">${esc(f.nom)}${f.marque ? ` <span class="small">${esc(f.marque)}</span>` : ''}<br><span class="small">${fmt(f.per100.kcal)} kcal · ${fmt(f.per100.prot, 1)} g prot. / 100 g</span></span><span class="tag">+</span></div>`).join('') : '<p class="small">Aucun aliment enregistré ne correspond.</p>')
    + (onlineResults.length ? '' : `<button class="wide small" id="online" style="margin-top:8px">Chercher « ${esc(lastQuery)} » dans Open Food Facts</button>`);
  box.onclick = e => {
    if (e.target.closest('#online')) return online(el);
    const it = e.target.closest('[data-k]'); if (it) portionSheet(all[it.dataset.k], el);
  };
}

async function online(el) {
  if (!lastQuery.trim()) return;
  const btn = $('#online'); if (btn) { btn.disabled = true; btn.textContent = 'Recherche…'; }
  try { onlineResults = await searchOFF(lastQuery); if (!onlineResults.length) toast('Rien trouvé en ligne. Crée un aliment perso.'); }
  catch { toast('Recherche impossible (hors ligne ?).'); }
  showResults(el);
}

async function scanFlow(el) {
  const code = await scan();
  if (!code) return;
  toast('Code ' + code + ', recherche…');
  const known = S.foods.find(f => f.code === code);
  if (known) return portionSheet(known, el);
  try {
    const f = await getByBarcode(code);
    if (f) return portionSheet(f, el);
    toast('Produit inconnu ou sans valeurs nutritionnelles : crée-le.');
  } catch { toast('Hors ligne : impossible de chercher ce produit.'); }
  customFood(el, code);
}

function portionSheet(food, el) {
  const g0 = food.lastGrams || food.portion || 100;
  const sh = openSheet(`
    <h2 style="margin-top:0">${esc(food.nom)}</h2>
    <p class="small">${esc(food.marque || '')} · pour 100 g : ${fmt(food.per100.kcal)} kcal, P ${fmt(food.per100.prot, 1)} · G ${fmt(food.per100.gluc, 1)} · L ${fmt(food.per100.lip, 1)}</p>
    <label for="g">Quantité (g)</label><input id="g" type="text" inputmode="decimal" value="${g0}">
    <div class="chips" style="margin-top:8px" id="quick">${[...new Set([food.portion, 50, 100, 150, 200].filter(Boolean))].map(g => `<button data-g="${g}">${g} g${g === food.portion ? ' (portion)' : ''}</button>`).join('')}</div>
    <p class="big" id="pk" style="margin:14px 0 2px"></p><p class="small" id="pm"></p>
    <div class="row" style="margin-top:12px"><button id="fav" class="grow">${food.fav ? '★ Favori' : '☆ Favori'}</button><button class="pri grow" id="add">Ajouter au ${labelOf(creneau).toLowerCase()}</button></div>`);
  const g = sh.querySelector('#g');
  const upd = () => { const p = portion(food, num(g.value) || 0); sh.querySelector('#pk').textContent = `${fmt(p.kcal)} kcal`; sh.querySelector('#pm').textContent = `Protéines ${fmt(p.prot, 1)} g · Glucides ${fmt(p.gluc, 1)} g · Lipides ${fmt(p.lip, 1)} g`; };
  g.oninput = upd; upd();
  sh.querySelector('#quick').onclick = e => { const b = e.target.closest('button'); if (b) { g.value = b.dataset.g; upd(); } };
  let fav = !!food.fav;
  sh.querySelector('#fav').onclick = e => { fav = !fav; e.target.textContent = fav ? '★ Favori' : '☆ Favori'; };
  sh.querySelector('#add').onclick = async () => {
    const grams = num(g.value);
    if (!grams) return toast('Indique une quantité.');
    const p = portion(food, grams);
    await save('foods', { ...food, fav, count: (food.count || 0) + 1, lastGrams: grams, lastUsed: Date.now() });
    await addItems(localDate(), creneau, [{ id: uid(), foodId: food.id, nom: food.nom, grams, ...p }]);
    closeSheet(); lastQuery = ''; onlineResults = [];
    toast(`${food.nom} ajouté.`); render(el);
  };
}

async function addItems(date, cr, items) {
  const id = `${date}-${cr}`;
  const m = S.meals.find(x => x.id === id) || { id, date, creneau: cr, items: [] };
  m.items = [...m.items, ...items];
  await save('meals', m);
}

function customFood(el, code = null) {
  const sh = openSheet(`
    <h2 style="margin-top:0">Aliment perso</h2>
    <p class="small">Valeurs pour 100 g (sur l'étiquette).${code ? ' Code-barres ' + esc(code) + ' : la prochaine fois, le scan le retrouvera.' : ''}</p>
    <label for="nom">Nom</label><input id="nom" value="${esc(lastQuery)}">
    <div class="field-row">
      <div><label for="kcal">kcal</label><input id="kcal" type="text" inputmode="decimal"></div>
      <div><label for="prot">Protéines</label><input id="prot" type="text" inputmode="decimal"></div>
      <div><label for="gluc">Glucides</label><input id="gluc" type="text" inputmode="decimal"></div>
      <div><label for="lip">Lipides</label><input id="lip" type="text" inputmode="decimal"></div>
    </div>
    <label for="portion">Portion habituelle (g, facultatif)</label><input id="portion" type="text" inputmode="decimal">
    <div class="row" style="margin-top:14px"><button class="grow" id="annuler">Annuler</button><button class="pri grow" id="ok">Créer</button></div>`);
  sh.querySelector('#annuler').onclick = closeSheet;
  sh.querySelector('#ok').onclick = async () => {
    const v = id => num(sh.querySelector('#' + id).value);
    const nom = sh.querySelector('#nom').value.trim();
    if (!nom || v('kcal') == null) return toast('Il faut au moins un nom et les kcal.');
    const food = { id: 'perso-' + uid(), code, nom, marque: '', per100: { kcal: v('kcal'), prot: v('prot') || 0, gluc: v('gluc') || 0, lip: v('lip') || 0 }, portion: v('portion'), perso: true };
    await save('foods', food);
    closeSheet(); portionSheet(food, el);
  };
}
