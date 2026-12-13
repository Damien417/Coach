// Stockage local (IndexedDB) : tout reste sur le téléphone. Les données sont chargées en mémoire au démarrage.
const DB_NAME = 'coach';
const STORES = ['meals', 'foods', 'favMeals', 'sessions', 'workouts', 'days'];
let db;
export const S = { meals: [], foods: [], favMeals: [], sessions: [], workouts: [], days: [], settings: {} };

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      for (const s of STORES) r.result.createObjectStore(s, { keyPath: 'id' });
      r.result.createObjectStore('settings');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function tx(store, mode, fn) {
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && req.result);
    t.onerror = () => rej(t.error);
  });
}

export async function load() {
  db = await open();
  for (const s of STORES) S[s] = await tx(s, 'readonly', st => st.getAll());
  const keys = await tx('settings', 'readonly', st => st.getAllKeys());
  for (const k of keys) S.settings[k] = await tx('settings', 'readonly', st => st.get(k));
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}

export async function save(store, obj) {
  const list = S[store], i = list.findIndex(x => x.id === obj.id);
  if (i >= 0) list[i] = obj; else list.push(obj);
  await tx(store, 'readwrite', st => st.put(obj));
}
export async function saveMany(store, objs) {
  for (const o of objs) { const i = S[store].findIndex(x => x.id === o.id); if (i >= 0) S[store][i] = o; else S[store].push(o); }
  await tx(store, 'readwrite', st => { let r; for (const o of objs) r = st.put(o); return r; });
}
export async function remove(store, id) {
  S[store] = S[store].filter(x => x.id !== id);
  await tx(store, 'readwrite', st => st.delete(id));
}
export async function setSetting(key, value) {
  S.settings[key] = value;
  await tx('settings', 'readwrite', st => st.put(value, key));
}

export function exportAll() {
  return { app: 'coach', version: 1, exportedAt: new Date().toISOString(), ...Object.fromEntries(STORES.map(s => [s, S[s]])), settings: S.settings };
}
export async function importAll(data) {
  if (!data || data.app !== 'coach') throw new Error('Ce fichier ne vient pas de Coach.');
  for (const s of STORES) {
    await tx(s, 'readwrite', st => st.clear());
    S[s] = [];
    if (Array.isArray(data[s]) && data[s].length) await saveMany(s, data[s]);
  }
  await tx('settings', 'readwrite', st => st.clear());
  S.settings = {};
  for (const [k, v] of Object.entries(data.settings || {})) await setSetting(k, v);
}
