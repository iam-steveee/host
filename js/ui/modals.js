const ask=(label,value='')=>new Promise(done=>{
  const i=h('input',{value}),d=h('dialog',{},h('form',{method:'dialog'},h('label',{},label,i),h('div',{className:'row end'},h('button',{value:'ok',className:'primary'},'Save'),h('button',{value:'no'},'Cancel'))));
  d.onclose=()=>{done(d.returnValue==='ok'?i.value.trim():null);setTimeout(()=>d.remove(),200)};
  document.body.append(d);d.showModal();i.select();
});
const dropdown=menu=>h('details',{className:'drop'},h('summary',{className:'btn'},'More'),menu);
const projectMenu=p=>{const m=actions(p);m.firstChild.remove();return dropdown(m)};
addEventListener('click',e=>document.querySelectorAll('.drop[open]').forEach(d=>{if(!d.contains(e.target))d.open=false}));
