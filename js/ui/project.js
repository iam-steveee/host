let tab='preview';
function workspace(){
  if(!cur)return enter(page,dashboard());
  const p=cur,url=new URL(`s/${p.id}/`,location.href).href;
  const update=(text,fn,saving)=>change(p.id,text,async q=>{await fn(q);if(auto)await deploy(q)},saving);
  const views={
    preview(){
      const frame=h('iframe',{src:url,title:'Live preview'});frame.style.width=device;
      const seg=h('div',{className:'row seg'},[['Desktop','100%'],['Tablet','768px'],['Mobile','375px']].map(([t,w])=>btn(t,e=>{frame.style.width=device=w;for(const b of seg.children)b.classList.toggle('on',b===e.target)},device===w?'on':'')));
      return h('div',{},h('div',{className:'head'},seg,h('div',{className:'row'},btn('Refresh',()=>frame.src=url),btn('Fullscreen',()=>frame.requestFullscreen()),h('a',{className:'btn',href:url,target:'_blank'},'Open in new tab'),btn('Copy URL',async()=>{await navigator.clipboard.writeText(url);say('Copied. It works only in this browser.')}))),h('div',{className:'stage'},frame));
    },
    files:()=>explorer(p,update),
    deployments:()=>h('div',{className:'panel'},p.deploys.map(d=>h('div',{className:'item'},h('span',{},`${when(d.created)}: ${d.status}${d.error?'. '+d.error:''}`),d.id===p.live?h('b',{},'Live'):d.status==='Successful'&&btn('Restore',()=>change(p.id,'Restored a deployment',q=>q.live=d.id))))),
    activity:()=>h('div',{className:'panel'},p.log.map(([t,m])=>h('div',{className:'item'},h('span',{},m),h('small',{},when(t))))),
    settings(){
      const entry=h('select',{ariaLabel:'Entry file',onchange:act(async e=>{if(await update('Entry file changed',q=>{q.entry=e.target.value})===false)e.target.value=p.entry})},[...p.files.keys()].filter(k=>/\.html?$/i.test(k)).map(k=>h('option',{value:k},k)));
      entry.value=p.entry;
      return h('div',{className:'panel'},h('div',{className:'row'},h('label',{},'Entry file ',entry)),h('div',{className:'row'},check('Deploy automatically',auto,v=>{auto=v})),h('div',{className:'row'},check('Single-page app routing',p.spa,v=>change(p.id,'Routing changed',q=>q.spa=v))));
    }
  };
  const show=t=>{if(!leave())return;dirty=false;tab=t;$('main').replaceWith(workspace())};
  return enter(p.id+tab,h('main',{},h('div',{className:'head'},h('div',{},btn('All projects',()=>go('home'),'link'),h('h1',{},p.name),h('small',{},`${p.files.size} files, ${size(total(p.files))}, created ${when(p.created)}`)),h('div',{className:'row'},btn('Deploy',()=>change(p.id,null,deploy),'primary'),projectMenu(p))),
    h('nav',{className:'tabs'},Object.keys(views).map(t=>btn(t[0].toUpperCase()+t.slice(1),()=>show(t),t===tab?'on':''))),views[tab]()));
}
