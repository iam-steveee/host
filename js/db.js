const DB = new Promise((ok, no) => {
  const r = indexedDB.open('my-hosting', 1);
  r.onupgradeneeded = () => { for (const s of ['projects', 'deploys']) r.result.createObjectStore(s, { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function idb(store, method, arg) {
  const db = await DB;
  return new Promise((ok, no) => {
    const tx = db.transaction(store, method.startsWith('get') ? 'readonly' : 'readwrite'), r = tx.objectStore(store)[method](arg);
    tx.oncomplete = () => ok(r.result); tx.onabort = () => no(tx.error);
  });
}
