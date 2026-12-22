let page='home';
const seen=p=>+localStorage['opened:'+p.id]||p.opened;
const drawer=open=>document.body.classList.toggle('nav-open',open);
async function go(to){if(!leave())return;dirty=false;cur=null;page=to;drawer(false);await load()}
function sidebar(){
  const link=(t,to)=>btn(t,()=>go(to),'nav'+(!cur&&page===to?' on':''));
  const recent=[...projects].sort((a,b)=>b.pinned-a.pinned||seen(b)-seen(a)).slice(0,8);
  return h('aside',{},h('strong',{},'My websites'),link('All projects','home'),link('Storage','storage'),
    recent.length?h('h2',{},'Recent'):'',recent.map(p=>btn(p.name,()=>openProject(p),'nav'+(p.id===cur?.id?' on':''))),
    btn('Switch theme',()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark'),'nav foot'));
}
