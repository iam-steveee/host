function dashboard(){
  if(page==='storage')return h('main',{},h('h1',{},'Storage'),storagePanel());
  const grid=h('div',{className:'grid'});
  const by={updated:(a,b)=>b.updated-a.updated,opened:(a,b)=>seen(b)-seen(a),created:(a,b)=>b.created-a.created,az:(a,b)=>a.name.localeCompare(b.name),za:(a,b)=>b.name.localeCompare(a.name),big:(a,b)=>total(b.files)-total(a.files),small:(a,b)=>total(a.files)-total(b.files)};
  const card=(p,i)=>{
    const c=h('article',{className:'card'},
      h('button',{type:'button',className:'open',onclick:act(()=>openProject(p))},h('span',{className:'mono'},p.name[0].toUpperCase()),h('b',{},p.name),h('small',{},`${p.files.size} files, ${size(total(p.files))}`),h('small',{},'Updated '+when(p.updated))),
      h('div',{className:'foot'},h('small',{},[p.pinned&&'Pinned',p.folder].filter(Boolean).join(', ')),projectMenu(p)));
    c.style.setProperty('--i',i);return c;
  };
  const draw=()=>{
    const shown=projects.filter(p=>[p.name,p.folder,...p.files.keys()].join(' ').toLowerCase().includes(query)).sort((a,b)=>b.pinned-a.pinned||by[sort](a,b));
    grid.replaceChildren(...shown.map(card));
    if(!shown.length)grid.append(h('div',{className:'empty'},projects.length?'No projects match your search.':'Upload a folder or ZIP, or drop one on this page. Files stay in this browser.'));
  };
  const select=h('select',{ariaLabel:'Sort projects',onchange:e=>{sort=e.target.value;draw()}},Object.entries({updated:'Recently modified',opened:'Recently opened',created:'Recently created',az:'Name A–Z',za:'Name Z–A',big:'Largest',small:'Smallest'}).map(([value,t])=>h('option',{value},t)));
  select.value=sort;draw();
  return h('main',{},h('div',{className:'head'},h('h1',{},'Projects'),h('div',{className:'row'},picker('Upload folder',{webkitdirectory:true},importFiles),picker('Import ZIP',{accept:'.zip',multiple:false},importFiles))),
    h('div',{className:'row'},h('input',{type:'search',placeholder:'Search projects and filenames',ariaLabel:'Search projects and filenames',value:query,oninput:e=>{query=e.target.value.toLowerCase();draw()}}),select),grid);
}
function storagePanel(){
  const box=h('div',{className:'panel'},h('div',{className:'skeleton'}));
  (async()=>{
    const u=await usage(),e=await navigator.storage?.estimate();
    const line=(t,n)=>h('div',{className:'item'},h('span',{},t),h('small',{},size(n)));
    const all=u.files+u.copies+u.orphaned;
    box.replaceChildren(line('Project files',u.files),line('Deployment copies',u.copies),u.orphans.length?line('Orphaned copies',u.orphaned):'',line('Total file data',all),
      h('h2',{},'Largest projects'),...[...u.list].sort((a,b)=>total(b.files)-total(a.files)).slice(0,5).map(p=>h('div',{},line(p.name,total(p.files)),h('meter',{max:u.files||1,value:total(p.files),ariaLabel:p.name}))),
      h('div',{className:'row'},btn('Clear old deployments',async()=>{
        if(!leave()||!confirm('Keep only each live deployment? Older versions can’t be restored afterwards.'))return;
        for(const p of u.list){staged.set(p,{add:[],drop:p.deploys.filter(d=>d.id!==p.live).map(d=>d.id)});p.deploys=p.deploys.filter(d=>d.id===p.live);await save(p)}
        dirty=false;await load();
      }),u.orphans.length?btn('Remove orphaned copies',async()=>{if(confirm('Delete copies that no project uses?')){await write((P,D)=>u.orphans.forEach(d=>D.delete(d.id)));await load()}}):''),
      e?h('small',{},`Browser estimate for this whole site: about ${size(e.usage)} of ${size(e.quota)}. It can differ from the file total.`):'');
  })().catch(x=>say(x.message));
  return box;
}
