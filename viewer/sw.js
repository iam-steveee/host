importScripts('config.js');
const { url, key } = self.CONFIG;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', xml: 'application/xml', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp3: 'audio/mpeg', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', wasm: 'application/wasm' };
const enc = p => p.split('/').map(s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')).join('/');
const text = (status, body) => new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
self.oninstall = () => self.skipWaiting();
self.onactivate = e => e.waitUntil(clients.claim());
self.onfetch = e => {
  const u = new URL(e.request.url);
  if (u.origin === location.origin && u.pathname.startsWith('/s/') && e.request.method === 'GET')
    e.respondWith(serve(u, e.request).catch(() => text(502, 'Could not load this file. Reload to try again.')));
};
async function serve(u, req) {
  const [token, ...rest] = u.pathname.slice(3).split('/');
  const r = await fetch(url + '/rest/v1/rpc/site', { method: 'POST', cache: 'no-store', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token }) });
  if (!r.ok) throw Error('lookup failed');
  const [site] = await r.json();
  if (!site) return text(404, 'This site does not exist or has not been deployed.');
  let path = decodeURIComponent(rest.join('/'));
  if (!path) return Response.redirect(`${u.origin}/s/${token}/${site.entry.split('/').map(encodeURIComponent).join('/')}`);
  if (path.endsWith('/')) path += 'index.html';
  const get = async p => {
    const f = await fetch(`${url}/storage/v1/object/public/sites/${site.owner}/${site.live}/${enc(p)}`);
    if (f.status >= 500) throw Error('storage error');
    return f;
  };
  let file = await get(path), status = 200;
  if (!file.ok) {
    if ((await get(path + '/index.html')).ok) return Response.redirect(u.origin + u.pathname + '/' + u.search);
    path = '404.html'; status = 404; file = await get(path);
    if (!file.ok) return text(404, '404: file not found in this deployment');
  }
  const headers = { 'Content-Type': TYPES[path.split('.').pop().toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (range && status === 200) { // Safari needs partial responses for audio and video
    const blob = await file.blob(), a = +range[1], z = Math.min(range[2] ? +range[2] : blob.size - 1, blob.size - 1);
    return new Response(blob.slice(a, z + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${a}-${z}/${blob.size}` } });
  }
  return new Response(file.body, { status, headers });
}
