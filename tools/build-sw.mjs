// Régénère sw.js avec la liste de tous les fichiers à mettre en cache.
// À lancer après chaque modification : node tools/build-sw.mjs
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
// `maquette` est un prototype à part : il n'a rien à faire dans le cache hors ligne du quiz.
// `logos` et `logos.html` servent à choisir une icône : une page de travail, publiée
// le temps du choix, qui n'a rien à faire dans le cache hors ligne du quiz.
const skip = new Set(['tools', 'sw.js', 'README.md', '.git', 'node_modules', 'maquette', 'maquette.html', 'vercel.json', 'logos', 'logos.html']);
const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f), rel = path.relative(root, p).split(path.sep).join('/');
    if (skip.has(rel) || f.startsWith('.') || /LICENSE|OFL\.txt/.test(f)) continue;
    fs.statSync(p).isDirectory() ? walk(p) : files.push(rel);
  }
})(root);
files.sort();
const hash = crypto.createHash('sha1');
files.forEach((f) => hash.update(f).update(fs.readFileSync(path.join(root, f))));
const version = hash.digest('hex').slice(0, 10);
const list = ['./', ...files].map((f) => `  '${f}',`).join('\n');
fs.writeFileSync(path.join(root, 'sw.js'), `/* Généré par tools/build-sw.mjs : ne pas modifier à la main. */
const CACHE = 'akwaba-${version}';
const FILES = [
${list}
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('akwaba-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réseau d'abord : en ligne on a toujours la dernière version (et on met le cache à jour),
// hors ligne on sert la copie en cache.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit ||
      (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
`);
console.log(`sw.js : ${files.length + 1} fichiers, cache akwaba-${version}`);
