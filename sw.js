// Service worker : l'app s'ouvre instantanément et marche hors ligne.
// Changer VERSION à chaque mise à jour pour forcer le rafraîchissement.
const VERSION = 'coach-v1';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'js/app.js', 'js/db.js', 'js/state.js', 'js/util.js',
  'js/core/nutrition.js', 'js/core/foods.js', 'js/core/training.js', 'js/core/program.js', 'js/core/planner.js', 'js/core/coach.js', 'js/core/health.js',
  'js/ui/common.js', 'js/ui/today.js', 'js/ui/eat.js', 'js/ui/session.js', 'js/ui/plan.js', 'js/ui/review.js', 'js/ui/settings.js', 'js/ui/onboarding.js', 'js/ui/scanner.js',
  'js/vendor/zxing-browser.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cache d'abord, mise à jour en arrière-plan. Les API (Open Food Facts, GitHub) ne passent pas par le cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const network = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => null);
    if (cached) { e.waitUntil(network); return cached; }
    return (await network) || cache.match('index.html');
  }));
});
