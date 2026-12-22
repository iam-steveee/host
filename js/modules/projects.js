async function load(){snaps=await idb('deploys','getAll');projects=await idb('projects','getAll');cur=projects.find(p=>p.id===cur?.id)||null;$('#app').replaceChildren(sidebar(),workspace())}
async function change(id,text,fn,saving){
  if(!saving&&!leave())return false;
  const p=await idb('projects','get',id);await fn(p);
  if(text){note(p,text);p.updated=Date.now()}
  await save(p);dirty=false;await load();
}
const openProject=async p=>{if(!leave())return;dirty=false;cur=p;page='home';tab='preview';openPath='';drawer(false);localStorage['opened:'+p.id]=Date.now();await load()};
const actions=p=>h('div',{className:'row'},
  btn('Open',()=>openProject(p)),
  btn('Rename',async()=>{const n=await ask('Project name',p.name);if(n)await change(p.id,'Renamed to '+n,q=>q.name=n.slice(0,80))}),
  btn('Duplicate',async()=>{if(!leave())return;const now=Date.now(),c={...p,id:uid(),name:p.name+' copy',created:now,updated:now,live:null,deploys:[],log:[[now,'Duplicated from '+p.name]]};await deploy(c);await save(c);dirty=false;await load()}),
  btn(p.pinned?'Unpin':'Pin',()=>change(p.id,null,q=>q.pinned=!q.pinned)),
  btn('Move to folder',async()=>{const f=await ask('Folder name (leave empty for none)',p.folder);if(f!==null)await change(p.id,null,q=>q.folder=f.trim())}),
  btn('Export ZIP',async()=>{const zip=new JSZip();p.files.forEach((f,path)=>zip.file(path,f));download(await zip.generateAsync({type:'blob'}),p.name+'.zip')}),
  btn('Delete',async()=>{if(!confirm(`Permanently delete "${p.name}"?`)||!leave())return;await removeProject(p);localStorage.removeItem('opened:'+p.id);dirty=false;await load()}));

