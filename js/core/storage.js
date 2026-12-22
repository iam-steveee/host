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
