const staged=new WeakMap();
async function write(work){
  const db=await DB;
  return new Promise((ok,no)=>{
    const tx=db.transaction(['projects','deploys'],'readwrite');
    work(tx.objectStore('projects'),tx.objectStore('deploys'));
    tx.oncomplete=ok;tx.onabort=()=>no(tx.error);
  });
}
// Project and snapshots commit together, so a failed save leaves no orphans.
async function save(p){
  const s=staged.get(p)||{add:[],drop:[]};
  await write((P,D)=>{s.add.forEach(d=>D.put(d));s.drop.forEach(id=>D.delete(id));P.put(p)});
  staged.delete(p);if(s.add.length)say('Deployed');
}
const removeProject=p=>write((P,D)=>{p.deploys.forEach(d=>D.delete(d.id));P.delete(p.id)});
// Always measured from stored records. Snapshots are read first to avoid false orphans.
async function usage(){
  const all=await idb('deploys','getAll'),list=await idb('projects','getAll');
  const ids=new Set(list.flatMap(p=>p.deploys.map(d=>d.id))),sum=l=>l.reduce((a,x)=>a+total(x.files),0);
  const orphans=all.filter(d=>!ids.has(d.id));
  return {files:sum(list),copies:sum(all)-sum(orphans),orphaned:sum(orphans),orphans,list};
}
function storagePanel(){
  const box=h('div');
  (async()=>{
    const u=await usage(),e=await navigator.storage?.estimate();
    const line=(t,n)=>h('div',{className:'item'},h('span',{},t),h('small',{},size(n)));
    box.append(h('h2',{},'Storage'),line('Project files',u.files),line('Deployment copies',u.copies),
      u.orphans.length?line('Orphaned copies',u.orphaned):'',line('Total file data',u.files+u.copies+u.orphaned),
      h('div',{className:'row'},btn('Clear old deployments',async()=>{
        if(!leave()||!confirm('Keep only each live deployment? Older versions can’t be restored afterwards.'))return;
        for(const p of u.list){
          staged.set(p,{add:[],drop:p.deploys.filter(d=>d.id!==p.live).map(d=>d.id)});
          p.deploys=p.deploys.filter(d=>d.id===p.live);await save(p);
        }
        dirty=false;await load();
      }),u.orphans.length?btn('Remove orphaned copies',async()=>{
        if(!leave()||!confirm('Delete copies that no project uses?'))return;
        await write((P,D)=>u.orphans.forEach(d=>D.delete(d.id)));dirty=false;await load();
      }):''),
      e?h('small',{},`Browser estimate for this whole site: about ${size(e.usage)} of ${size(e.quota)}. It includes overhead and space not yet reclaimed, so it can differ from the total.`):'');
  })().catch(x=>say(x.message));
  return box;
}
