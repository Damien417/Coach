// Petits outils partagés.
export const pad = n => String(n).padStart(2, '0');
// Date locale AAAA-MM-JJ (jamais toISOString, qui passe en UTC).
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return localDate(d); };
export const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 864e5);
// Lundi de la semaine qui contient la date.
export const weekStart = s => { const d = parseDate(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return localDate(d); };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
export const fmt = (n, d = 0) => n == null || isNaN(n) ? '–' : round(n, d).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: d });
export const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? null : n; };
export const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
// Index 0 = lundi.
export const weekday = s => (parseDate(s).getDay() + 6) % 7;
export const frDay = s => parseDate(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
export const mmss = sec => `${Math.floor(sec / 60)}:${pad(Math.round(sec % 60))}`;
