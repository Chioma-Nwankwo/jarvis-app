// Keeps the app's own files on the device, so Jarvis opens without internet. It only handles this site's files: requests to
// AI services and accounts never pass through it, and nothing a person types is stored here.
const CACHE = 'jarvis-app-v5';
const SHELL = ['./', 'manifest.webmanifest', 'css/theme.css', 'css/app.css', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png',
  'fonts/fraunces-latin.woff2', 'fonts/fraunces-latin-ext.woff2', 'fonts/plex-sans-latin.woff2', 'fonts/plex-sans-latin-ext.woff2',
  ...['app', 'ai', 'briefing', 'calendar', 'chart', 'chat', 'cloud', 'coach', 'council', 'countries', 'files', 'flow', 'hands', 'icons', 'ics', 'jump', 'markdown', 'orb', 'places', 'prices', 'replay', 'schedule', 'sections', 'stars', 'status', 'store', 'sync', 'tasks', 'today', 'trade', 'ui', 'usnews', 'voice', 'weather', 'world', 'youtube', 'pages/account', 'pages/center', 'pages/chat', 'pages/control', 'pages/council', 'pages/daily', 'pages/documents', 'pages/home', 'pages/insights', 'pages/jobs', 'pages/map', 'pages/memory', 'pages/menu', 'pages/practice', 'pages/privacy', 'pages/replay', 'pages/research', 'pages/review', 'pages/settings', 'pages/setup', 'pages/skillmap', 'pages/skills', 'pages/soon', 'pages/tour', 'pages/trading', 'pages/trending', 'pages/youtube'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('jarvis-app-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/fake/')) return;
  // Fresh from the site when it answers, so updates arrive. The saved copy when it doesn't.
  e.respondWith(fetch(e.request).then(r => { if (r.ok && r.type === 'basic') { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {})); } return r; })
    .catch(async () => await caches.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' ? await caches.match('./') : null) ?? Response.error()));
});
