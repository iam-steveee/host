(() => {
const { url, key, preview } = self.CONFIG;
const sb = supabase.createClient(url, key);
const ok = r => { if (r.error) throw Error(r.error.message); return r.data; };
// Names are base64url-encoded per segment because Storage rejects some characters.
const enc = p => p.split('/').map(s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')).join('/');
const dec = p => p.split('/').map(s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).join('/');
const box = b => sb.storage.from(b);
async function walk(bucket, dir) {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const items = ok(await box(bucket).list(dir, { limit: 100, offset }));
    for (const i of items) {
      if (i.name.startsWith('.')) continue;
      const k = dir + '/' + i.name;
      if (i.id === null) out.push(...await walk(bucket, k)); else out.push({ key: k, size: i.metadata.size });
    }
    if (items.length < 100) return out;
  }
}
async function copy(files, from, to, bucket) {
  for (let i = 0; i < files.length; i += 6) {
    const done = await Promise.allSettled(files.slice(i, i + 6).map(async f => ok(await box('drafts').copy(f.key, to + f.key.slice(from.length), { destinationBucket: bucket }))));
    const bad = done.find(d => d.status === 'rejected');
    if (bad) throw bad.reason;
  }
}
async function wipe(bucket, dir) {
  const keys = (await walk(bucket, dir)).map(f => f.key);
  for (let i = 0; i < keys.length; i += 100) ok(await box(bucket).remove(keys.slice(i, i + 100)));
}
async function deploy(p, me) {
  const from = `${me}/${p.id}`, files = await walk('drafts', from);
  if (!files.some(f => f.key === `${from}/${enc(p.entry)}`)) throw Error(`Deploy failed: entry file "${p.entry}" was not found.`);
  const id = crypto.randomUUID(), to = `${me}/${id}`;
  try {
    await copy(files, from, to, 'sites');
    ok(await sb.from('deploys').insert({ id, project_id: p.id }));
    ok(await sb.from('projects').update({ live: id, updated: Date.now() }).eq('id', p.id));
  } catch (e) {
    await wipe('sites', to).catch(() => {});
    await sb.from('deploys').delete().eq('id', id);
    throw e;
  }
  // Keep the newest 5 deployments so the storage quota does not fill up.
  const old = ok(await sb.from('deploys').select('id').eq('project_id', p.id).order('created', { ascending: false })).slice(5);
  for (const d of old) { await wipe('sites', `${me}/${d.id}`); ok(await sb.from('deploys').delete().eq('id', d.id)); }
}

self.api = async (path, opt = {}) => {
  if (url.includes('YOUR-') || preview.includes('YOUR-')) throw Error('Setup needed: fill in config.js');
  if (new URL(preview).origin === location.origin) throw Error('Unsafe setup: the preview site must be on a different github.io account or organisation.');
  const m = opt.method || 'GET', u = new URL(path, 'http://x/'), [route, id, action] = u.pathname.slice(1).split('/');
  const body = () => JSON.parse(opt.body || '{}'), send = d => new Response(JSON.stringify(d ?? {}));
  const stop = () => { if (opt.signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); };
  if (route === 'register') {
    if (!ok(await sb.auth.signUp(body())).session) throw Error('Confirm your email, then log in.');
    return send();
  }
  if (route === 'login') { ok(await sb.auth.signInWithPassword(body())); return send(); }
  if (route === 'logout') { ok(await sb.auth.signOut()); return send(); }
  const { session } = ok(await sb.auth.getSession());
  if (!session) { login(); throw Error('Please log in'); }
  const me = session.user.id;
  const make = async name => ok(await sb.from('projects').insert({ name: String(name || 'Untitled').slice(0, 80) }).select().single());
  if (!id) return send(m === 'POST' ? await make(body().name) : ok(await sb.from('projects').select()));
  const p = ok(await sb.from('projects').select().eq('id', id).maybeSingle());
  if (!p) throw Error('Project not found');
  const dir = `${me}/${id}`;
  const update = async v => ok(await sb.from('projects').update(v).eq('id', id));
  if (action === 'file') {
    const rel = u.searchParams.get('path');
    if (!rel || rel.split('/').some(s => !s || s === '.' || s === '..')) throw Error('Unsafe file path: ' + rel);
    const k = `${dir}/${enc(rel)}`;
    if (m === 'GET') return new Response(ok(await box('drafts').download(k)));
    stop();
    ok(m === 'PUT' ? await box('drafts').upload(k, opt.body, { upsert: true, cacheControl: '0' }) : await box('drafts').remove([k]));
    await update({ updated: Date.now() });
    stop();
  } else if (action === 'deploy') await deploy(p, me);
  else if (action === 'rollback') {
    const d = ok(await sb.from('deploys').select('id').eq('id', body().deploy).eq('project_id', id).maybeSingle());
    if (!d) throw Error('Deployment not found');
    await update({ live: d.id });
  } else if (action === 'duplicate') {
    const c = await make(p.name.slice(0, 75) + ' copy');
    await copy(await walk('drafts', dir), dir, `${me}/${c.id}`, 'drafts');
    ok(await sb.from('projects').update({ entry: p.entry }).eq('id', c.id));
    return send(c);
  } else if (m === 'PATCH') {
    const b = body();
    if (b.name) b.name = b.name.slice(0, 80);
    await update(b);
  } else if (m === 'DELETE') {
    const old = ok(await sb.from('deploys').select('id').eq('project_id', id));
    await wipe('drafts', dir);
    for (const d of old) await wipe('sites', `${me}/${d.id}`);
    ok(await sb.from('projects').delete().eq('id', id));
  } else {
    const files = (await walk('drafts', dir)).map(f => ({ path: dec(f.key.slice(dir.length + 1)), size: f.size }));
    return send({ project: p, files, deploys: ok(await sb.from('deploys').select().eq('project_id', id).order('created', { ascending: false })) });
  }
  return send();
};
})();
