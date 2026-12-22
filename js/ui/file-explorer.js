let openPath='';
function explorer(p,update){
  const editor=h('div',{className:'panel editor'},h('p',{},'Choose a file to view or edit it.')),tree=h('div',{className:'panel tree'});
  const add=(list,text)=>{const n=list.filter(([k])=>p.files.has(k)).length;return (!n||confirm(`Replace ${n} existing file(s)?`))&&update(text,q=>{for(const [k,f] of checked(list))q.files.set(k,f)})};
  const rename=async from=>{
    const to=await ask('New path',from);if(!to||to===from)return;
    await update(`Renamed ${from} to ${to}`,q=>{
      const moved=[...q.files].filter(([k])=>k===from||k.startsWith(from+'/')).map(([k,f])=>[to+k.slice(from.length),f,k]);
      checked(moved);
      for(const m of moved)q.files.delete(m[2]);
      for(const [k,f] of moved){if(q.files.has(k))throw Error('A file already exists at '+k);q.files.set(k,f)}
      if(q.entry===from||q.entry.startsWith(from+'/'))q.entry=to+q.entry.slice(from.length);
    });
  };
  const edit=async path=>{
    if(!leave())return;dirty=false;openPath=path;
    const blob=p.files.get(path),text=/\.(html?|css|m?js|json|svg|txt|md|xml|webmanifest)$/i.test(path);
    const area=text&&h('textarea',{ariaLabel:path,spellcheck:false,value:await blob.text(),oninput:()=>dirty=true});
    editor.replaceChildren(h('h2',{},path),h('small',{},`${size(blob.size)}${blob.type?', '+blob.type:''}`),area||h('p',{},'This file can’t be edited as text. Download it or upload a replacement.'),h('div',{className:'row'},
      text&&btn('Save file',()=>update('Edited '+path,q=>q.files.set(path,new Blob([area.value])),true),'primary'),
      btn('Rename or move',()=>rename(path)),
      btn('Copy path',async()=>{await navigator.clipboard.writeText(path);say('Path copied')}),
      btn('Download',()=>download(blob,path.split('/').pop())),
      btn('Delete file',async()=>{if(confirm(`Delete ${path}?`))await update('Deleted '+path,q=>q.files.delete(path))})));
  };
  const drawTree=filter=>{
    const root=h('div'),dirs=new Map([['',root]]),parent=k=>k.split('/').slice(0,-1).join('/');
    const dir=path=>{
      if(!dirs.has(path)){const d=h('details',{open:true},h('summary',{},path.split('/').pop()+'/ ',btn('Rename',()=>rename(path),'link')));dir(parent(path)).append(d);dirs.set(path,d)}
      return dirs.get(path);
    };
    for(const k of [...p.files.keys()].sort())if(k.toLowerCase().includes(filter))dir(parent(k)).append(h('div',{className:'item'},btn(k.split('/').pop(),()=>edit(k),'link'),h('small',{},size(p.files.get(k).size))));
    tree.replaceChildren(root);
  };
  drawTree('');if(p.files.has(openPath))edit(openPath);
  return h('div',{},h('div',{className:'row'},picker('Add files',{},l=>add(l,'Files uploaded')),picker('Add folder',{webkitdirectory:true},l=>add(l,'Folder added')),picker('Update from folder',{webkitdirectory:true},l=>add(strip(l),'Files replaced')),
    btn('New file',async()=>{const k=await ask('New file path, for example css/style.css');if(!k)return;if(p.files.has(k))throw Error('That file already exists.');await add([[k,new Blob([''])]],'Created '+k)}),
    h('input',{type:'search',placeholder:'Search files',ariaLabel:'Search files',oninput:e=>drawTree(e.target.value.toLowerCase())})),h('div',{className:'split'},tree,editor));
}
