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

