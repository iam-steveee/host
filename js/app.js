const $=s=>document.querySelector(s);
function h(tag,props={},...kids){const e=Object.assign(document.createElement(tag),props);e.append(...kids.flat().filter(k=>k!=null&&k!==false&&k!==''));return e}
let snaps=[],projects=[],cur=null,query='',sort='updated',dirty=false,auto=true,device='100%',timer;
const say=t=>{$('#msg').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#msg').textContent='',6000)};
const act=fn=>async e=>{try{await fn(e)}catch(x){say(x?.name==='QuotaExceededError'?'Browser storage is full. Delete some projects.':x?.message||'The operation failed.')}};
const btn=(label,fn,cls='')=>h('button',{type:'button',className:cls,onclick:act(fn)},label);
const check=(label,on,fn)=>h('label',{},h('input',{type:'checkbox',checked:on,onchange:act(async e=>{if(await fn(e.target.checked)===false)e.target.checked=!e.target.checked})}),' '+label);
const leave=()=>!dirty||confirm('Discard unsaved changes?');
const ask=(q,v='')=>prompt(q,v)?.trim();
const uid=()=>crypto.randomUUID(),when=t=>new Date(t).toLocaleString();
const size=n=>n<1e6?(n/1e3).toFixed(1)+' KB':n<1e9?(n/1e6).toFixed(1)+' MB':(n/1e9).toFixed(1)+' GB';
const total=m=>[...m.values()].reduce((a,f)=>a+f.size,0);
const note=(p,t)=>p.log=[[Date.now(),t],...p.log].slice(0,100);
onbeforeunload=e=>{if(dirty)e.preventDefault()};
const theme=t=>{document.documentElement.dataset.theme=t;localStorage.theme=t};
theme(localStorage.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));

async function load(){snaps=await idb('deploys','getAll');projects=await idb('projects','getAll');cur=projects.find(p=>p.id===cur?.id)||null;$('#app').replaceChildren(sidebar(),workspace())}
async function change(id,text,fn,saving){
  if(!saving&&!leave())return false;
  const p=await idb('projects','get',id);await fn(p);
  if(text){note(p,text);p.updated=Date.now()}
  await save(p);dirty=false;await load();
}
async function deploy(p){
  const d={id:uid(),created:Date.now(),status:'Successful'},s={add:[],drop:[]};
  try{
    if(!p.files.has(p.entry))throw Error(`Entry file "${p.entry}" was not found.`);
    s.add.push({id:d.id,files:p.files});p.live=d.id;note(p,'Deployed');
  }catch(e){d.status='Failed';d.error=e.message;note(p,'Deployment failed');say('Deployment failed: '+e.message)}
  p.deploys.unshift(d);
  const drop=p.deploys.filter((x,i)=>i>=5&&x.id!==p.live);
  s.drop=drop.map(x=>x.id);staged.set(p,s);
  p.deploys=p.deploys.filter(x=>!drop.includes(x));
}
function checked(list){
  const seen=new Set();
  for(const [path] of list){
    if(path.includes('\\')||path.split('/').some(s=>!s||s==='.'||s==='..'))throw Error('Unsafe file path: '+path);
    if(seen.has(path))throw Error('Duplicate path: '+path);
    seen.add(path);
  }
  return list;
}
const strip=list=>{const root=list[0]?.[0].split('/')[0]+'/';return list.every(([p])=>p.startsWith(root))?list.map(([p,f])=>[p.slice(root.length),f]):list};
async function unzip(file){
  const zip=await JSZip.loadAsync(file);
  return Promise.all(Object.values(zip.files).filter(f=>!f.dir&&!f.name.startsWith('__MACOSX/')).map(async f=>[f.name,await f.async('blob')]));
}
async function importFiles(list){
  const zipped=list.length===1&&/\.zip$/i.test(list[0][0]);
  const name=zipped?list[0][0].slice(0,-4):list[0][0].includes('/')?list[0][0].split('/')[0]:'Untitled';
  const files=strip(zipped?await unzip(list[0][1]):list);
  if(!files.length)throw Error('No files found.');
  if(!leave())return;
  const now=Date.now(),p={id:uid(),name:name.slice(0,80),folder:'',pinned:false,spa:false,live:null,created:now,updated:now,opened:now,files:new Map(checked(files)),deploys:[],log:[]};
  p.entry=p.files.has('index.html')?'index.html':[...p.files.keys()].find(k=>/\.html?$/i.test(k))||'index.html';
  note(p,'Project created');await deploy(p);
  await save(p);dirty=false;cur=p;await load();
}
const fromInput=files=>[...files].map(f=>[f.webkitRelativePath||f.name,f]);
function picker(label,opts,fn){
  const i=h('input',{type:'file',hidden:true,multiple:true,...opts});
  i.onchange=act(async()=>{const list=fromInput(i.files);i.value='';if(list.length)await fn(list)});
  return h('span',{},btn(label,()=>i.click()),i);
}
async function walk(entry,prefix=''){
  if(entry.isFile)return [[prefix+entry.name,await new Promise((ok,no)=>entry.file(ok,no))]];
  const reader=entry.createReader(),out=[];
  for(;;){
    const batch=await new Promise((ok,no)=>reader.readEntries(ok,no));
    if(!batch.length)return out;
    for(const e of batch)out.push(...await walk(e,prefix+entry.name+'/'));
  }
}
ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()};
ondrop=act(async e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();
  const entries=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry()).filter(Boolean);
  const list=(await Promise.all(entries.map(x=>walk(x)))).flat();
  if(list.length)await importFiles(list);
});
function download(blob,name){const a=h('a',{href:URL.createObjectURL(blob),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

const openProject=async p=>{if(!leave())return;dirty=false;cur=p;localStorage['opened:'+p.id]=Date.now();await load()};
const actions=p=>h('div',{className:'row'},
  btn('Open',()=>openProject(p)),
  btn('Rename',async()=>{const n=ask('Project name',p.name);if(n)await change(p.id,'Renamed to '+n,q=>q.name=n.slice(0,80))}),
  btn('Duplicate',async()=>{if(!leave())return;const now=Date.now(),c={...p,id:uid(),name:p.name+' copy',created:now,updated:now,live:null,deploys:[],log:[[now,'Duplicated from '+p.name]]};await deploy(c);await save(c);dirty=false;await load()}),
  btn(p.pinned?'Unpin':'Pin',()=>change(p.id,null,q=>q.pinned=!q.pinned)),
  btn('Move to folder',async()=>{const f=prompt('Folder name (leave empty for none)',p.folder);if(f!==null)await change(p.id,null,q=>q.folder=f.trim())}),
  btn('Export ZIP',async()=>{const zip=new JSZip();p.files.forEach((f,path)=>zip.file(path,f));download(await zip.generateAsync({type:'blob'}),p.name+'.zip')}),
  btn('Delete',async()=>{if(!confirm(`Permanently delete "${p.name}"?`)||!leave())return;await removeProject(p);localStorage.removeItem('opened:'+p.id);dirty=false;await load()}));

function sidebar(){
  const box=h('div');
  const by={updated:(a,b)=>b.updated-a.updated,opened:(a,b)=>(+localStorage['opened:'+b.id]||b.opened)-(+localStorage['opened:'+a.id]||a.opened),created:(a,b)=>b.created-a.created,az:(a,b)=>a.name.localeCompare(b.name),za:(a,b)=>b.name.localeCompare(a.name),big:(a,b)=>total(b.files)-total(a.files),small:(a,b)=>total(a.files)-total(b.files)};
  const row=p=>h('div',{},h('div',{className:'item'},btn((p.pinned?'📌 ':'')+p.name,()=>openProject(p),'link'+(p.id===cur?.id?' on':'')),h('small',{},size(total(p.files)))),h('details',{},h('summary',{ariaLabel:'Actions for '+p.name},'⋯'),actions(p)));
  const draw=()=>{
    const shown=projects.filter(p=>p.name.toLowerCase().includes(query)).sort((a,b)=>b.pinned-a.pinned||by[sort](a,b));
    box.replaceChildren(...[...new Set(shown.map(p=>p.folder))].sort().flatMap(f=>[f&&h('h2',{},f),...shown.filter(p=>p.folder===f).map(row)]).filter(Boolean));
    if(!shown.length)box.append(h('p',{},projects.length?'No matching projects.':'No projects yet.'));
  };
  const select=h('select',{ariaLabel:'Sort projects',onchange:e=>{sort=e.target.value;draw()}},Object.entries({updated:'Recently modified',opened:'Recently opened',created:'Recently created',az:'Name A–Z',za:'Name Z–A',big:'Largest',small:'Smallest'}).map(([value,t])=>h('option',{value},t)));
  select.value=sort;draw();
  return h('aside',{},h('div',{className:'row'},picker('Upload folder',{webkitdirectory:true},importFiles),picker('Import ZIP',{accept:'.zip',multiple:false},importFiles)),
    h('div',{className:'row'},h('input',{type:'search',placeholder:'Search projects',ariaLabel:'Search projects',value:query,oninput:e=>{query=e.target.value.toLowerCase();draw()}}),select),box,storagePanel(),
    h('div',{className:'row'},btn('Switch theme',()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark'))));
}

function workspace(){
  if(!cur)return h('main',{},h('h1',{},'Your websites'),h('p',{},'Upload a folder or ZIP, or drop one on this page. Everything stays in this browser.'));
  const p=cur,url=new URL(`s/${p.id}/`,location.href).href,editor=h('div'),tree=h('div');
  const frame=h('iframe',{src:url,title:'Live preview'});frame.style.width=device;
  const update=(text,fn,saving)=>change(p.id,text,async q=>{await fn(q);if(auto)await deploy(q)},saving);
  const add=(list,text)=>{const n=list.filter(([k])=>p.files.has(k)).length;return (!n||confirm(`Replace ${n} existing file(s)?`))&&update(text,q=>{for(const [k,f] of checked(list))q.files.set(k,f)})};
  const rename=async from=>{
    const to=ask('New path',from);if(!to||to===from)return;
    await update(`Renamed ${from} to ${to}`,q=>{
      const moved=[...q.files].filter(([k])=>k===from||k.startsWith(from+'/')).map(([k,f])=>[to+k.slice(from.length),f,k]);
      checked(moved);
      for(const m of moved)q.files.delete(m[2]);
      for(const [k,f] of moved){if(q.files.has(k))throw Error('A file already exists at '+k);q.files.set(k,f)}
      if(q.entry===from||q.entry.startsWith(from+'/'))q.entry=to+q.entry.slice(from.length);
    });
  };
  const edit=async path=>{
    if(!leave())return;dirty=false;
    const blob=p.files.get(path),text=/\.(html?|css|m?js|json|svg|txt|md|xml|webmanifest)$/i.test(path);
    const area=text&&h('textarea',{ariaLabel:path,spellcheck:false,value:await blob.text(),oninput:()=>dirty=true});
    editor.replaceChildren(h('h2',{},path),area||h('p',{},'This file can’t be edited as text. Download it or upload a replacement.'),h('div',{className:'row'},
      text&&btn('Save file',()=>update('Edited '+path,q=>q.files.set(path,new Blob([area.value])),true),'primary'),
      btn('Rename or move',()=>rename(path)),
      btn('Copy path',async()=>{await navigator.clipboard.writeText(path);say('Path copied')}),
      btn('Download',()=>download(blob,path.split('/').pop())),
      btn('Delete file',async()=>{if(confirm(`Delete ${path}?`))await update('Deleted '+path,q=>q.files.delete(path))})));
    editor.scrollIntoView();
  };
  const drawTree=filter=>{
    const root=h('div'),dirs=new Map([['',root]]),parent=k=>k.split('/').slice(0,-1).join('/');
    const dir=path=>{
      if(!dirs.has(path)){const d=h('details',{open:true},h('summary',{},path.split('/').pop()+'/ ',btn('Rename',()=>rename(path))));dir(parent(path)).append(d);dirs.set(path,d)}
      return dirs.get(path);
    };
    for(const k of [...p.files.keys()].sort())if(k.toLowerCase().includes(filter))dir(parent(k)).append(h('div',{className:'item'},btn(k.split('/').pop(),()=>edit(k),'link'),h('small',{},size(p.files.get(k).size))));
    tree.replaceChildren(root);
  };
  drawTree('');
  const entry=h('select',{ariaLabel:'Entry file',onchange:act(async e=>{if(await update('Entry file changed',q=>{q.entry=e.target.value})===false)e.target.value=p.entry})},[...p.files.keys()].filter(k=>/\.html?$/i.test(k)).map(k=>h('option',{value:k},k)));
  entry.value=p.entry;
  return h('main',{},h('h1',{},p.name),h('small',{},`${p.files.size} files, ${size(total(p.files))} (plus ${size(total({values:()=>snaps.filter(d=>p.deploys.some(x=>x.id===d.id)).flatMap(d=>[...d.files.values()])}))} in deployment copies), created ${when(p.created)}`),
    h('div',{className:'row'},btn('Deploy',()=>change(p.id,null,deploy),'primary'),check('Deploy automatically',auto,v=>{auto=v}),check('Single-page app routing',p.spa,v=>change(p.id,'Routing changed',q=>q.spa=v)),h('label',{},'Entry file ',entry)),
    h('div',{className:'row'},[['Desktop','100%'],['Tablet','768px'],['Mobile','375px']].map(([t,w])=>btn(t,()=>frame.style.width=device=w)),btn('Refresh',()=>frame.src=url),btn('Fullscreen',()=>frame.requestFullscreen()),h('a',{className:'btn',href:url,target:'_blank'},'Open in new tab'),btn('Copy URL',async()=>{await navigator.clipboard.writeText(url);say('Copied. It works only in this browser.')})),
    frame,
    h('h2',{},'Files'),h('div',{className:'row'},
      picker('Add files',{},l=>add(l,'Files uploaded')),
      picker('Add folder',{webkitdirectory:true},l=>add(l,'Folder added')),
      picker('Update from folder',{webkitdirectory:true},l=>add(strip(l),'Files replaced')),
      btn('New file',async()=>{const k=ask('New file path, for example css/style.css');if(!k)return;if(p.files.has(k))throw Error('That file already exists.');await add([[k,new Blob([''])]],'Created '+k)}),
      h('input',{type:'search',placeholder:'Search files',ariaLabel:'Search files',oninput:e=>drawTree(e.target.value.toLowerCase())})),tree,editor,
    h('h2',{},'Deployments'),p.deploys.map(d=>h('div',{className:'item'},h('span',{},`${when(d.created)}: ${d.status}${d.error?'. '+d.error:''}`),d.id===p.live?h('small',{},'Live'):d.status==='Successful'&&btn('Restore',()=>change(p.id,'Restored a deployment',q=>q.live=d.id)))),
    h('h2',{},'Activity'),p.log.map(([t,m])=>h('div',{className:'item'},h('span',{},m),h('small',{},when(t)))));
}
(async()=>{
  if(!navigator.serviceWorker)throw Error('Previews need a normal (not private) window over https.');
  await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
  navigator.storage?.persist?.();await load();
})().catch(e=>$('main').textContent=e.message);
