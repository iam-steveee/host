importScripts('js/core/db.js');
const base = new URL('s/', self.registration.scope).pathname;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', xml: 'application/xml', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp3: 'audio/mpeg', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', wasm: 'application/wasm' };
const text = (status, body) => new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
self.oninstall = () => self.skipWaiting();
self.onactivate = e => e.waitUntil(clients.claim());
self.onfetch = e => {
  const u = new URL(e.request.url);
  if (u.origin === location.origin && u.pathname.startsWith(base)) e.respondWith(serve(u, e.request).catch(x => text(500, 'Preview failed: ' + x.message)));
};
async function serve(u, req) {
  const [pid, ...rest] = u.pathname.slice(base.length).split('/');
  const p = await idb('projects', 'get', pid), d = p?.live && await idb('deploys', 'get', p.live);
  if (!d) return text(404, 'This project is not in this browser, or is not deployed.');
  let path = decodeURIComponent(rest.join('/')), status = 200;
  if (!path) return Response.redirect(u.origin + base + pid + '/' + p.entry.split('/').map(encodeURIComponent).join('/'));
  if (path.endsWith('/')) path += 'index.html';
  if (!d.files.has(path)) {
    if (d.files.has(path + '/index.html')) return Response.redirect(u.origin + u.pathname + '/' + u.search);
    if (p.spa && req.mode === 'navigate') path = p.entry; else { path = '404.html'; status = 404; }
  }
  const file = d.files.get(path);
  if (!file) return text(404, '404: file not found in this deployment');
  const headers = { 'Content-Type': TYPES[path.split('.').pop().toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' };
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (range && status === 200) {
    const a = +range[1], z = Math.min(range[2] ? +range[2] : file.size - 1, file.size - 1);
    return new Response(file.slice(a, z + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${a}-${z}/${file.size}` } });
  }
  return new Response(file, { status, headers });
}
