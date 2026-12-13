// Aliments : Open Food Facts (gratuit) + calcul des portions.
import { round } from '../util.js';

const n = v => { const x = Number(v); return Number.isFinite(x) ? x : null; };

export function parseOFF(p) {
  if (!p) return null;
  const nu = p.nutriments || {};
  let kcal = n(nu['energy-kcal_100g']);
  if (kcal == null && n(nu['energy_100g']) != null) kcal = nu['energy_100g'] / 4.184;
  if (kcal == null) return null;
  const nom = (p.product_name_fr || p.product_name || '').trim();
  if (!nom) return null;
  return {
    id: 'off-' + (p.code || p._id || nom),
    code: p.code || null,
    nom,
    marque: (p.brands || '').split(',')[0].trim(),
    per100: { kcal: round(kcal, 0), prot: round(n(nu.proteins_100g) ?? 0, 1), gluc: round(n(nu.carbohydrates_100g) ?? 0, 1), lip: round(n(nu.fat_100g) ?? 0, 1) },
    portion: parseServing(p.serving_size),
  };
}

// "30 g", "1 pot (125 g)" -> 30, 125
export function parseServing(s) {
  if (!s) return null;
  const m = String(s).match(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i);
  return m ? Number(m[1].replace(',', '.')) : null;
}

export function portion(food, grams) {
  const f = grams / 100, o = {};
  for (const k of ['kcal', 'prot', 'gluc', 'lip']) o[k] = round((food.per100[k] || 0) * f, k === 'kcal' ? 0 : 1);
  return o;
}

const FIELDS = 'code,product_name,product_name_fr,brands,nutriments,serving_size';
export async function searchOFF(q, fetchFn = fetch) {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=25&fields=${FIELDS}&lc=fr`;
  const r = await fetchFn(url);
  if (!r.ok) throw new Error('Recherche indisponible');
  const j = await r.json();
  return (j.products || []).map(parseOFF).filter(Boolean);
}
export async function getByBarcode(code, fetchFn = fetch) {
  const r = await fetchFn(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (!r.ok) return null;
  const j = await r.json();
  return j.status === 1 || j.product ? parseOFF({ code, ...j.product }) : null;
}

// Aliments de base, utilisables hors ligne dès le premier lancement (valeurs pour 100 g, Ciqual arrondi).
export const BASICS = [
  ['Blanc de poulet cuit', 165, 31, 0, 3.6], ['Riz blanc cuit', 130, 2.7, 28, 0.3], ['Pâtes cuites', 131, 5, 25, 1.1],
  ['Œuf entier', 143, 12.6, 0.7, 9.5], ['Skyr nature', 63, 11, 4, 0.2], ['Fromage blanc 0 %', 47, 7.5, 4, 0.1],
  ['Flocons d\'avoine', 372, 13.5, 59, 7], ['Banane', 90, 1.1, 20, 0.3], ['Pomme', 53, 0.3, 11.6, 0.2],
  ['Pain complet', 247, 9, 41, 3.4], ['Saumon cuit', 206, 22, 0, 13], ['Thon au naturel', 116, 26, 0, 1],
  ['Steak haché 5 %', 125, 21, 0, 5], ['Lentilles cuites', 116, 9, 17, 0.4], ['Pomme de terre cuite', 85, 2, 18, 0.1],
  ['Brocoli cuit', 35, 2.4, 4, 0.4], ['Avocat', 160, 2, 1.8, 14.7], ['Amandes', 600, 21, 8, 52],
  ['Huile d\'olive', 900, 0, 0, 100], ['Whey (poudre)', 380, 78, 7, 5], ['Lait demi-écrémé', 46, 3.3, 4.8, 1.6],
  ['Emmental', 380, 28, 0, 29], ['Jambon blanc', 110, 21, 0.5, 3], ['Patate douce cuite', 86, 1.6, 20, 0.1],
].map(([nom, kcal, prot, gluc, lip]) => ({ id: 'base-' + nom, nom, marque: '', per100: { kcal, prot, gluc, lip }, portion: null }));
