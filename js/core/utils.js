const $=s=>document.querySelector(s);
function h(tag,props={},...kids){const e=Object.assign(document.createElement(tag),props);e.append(...kids.flat().filter(k=>k!=null&&k!==false&&k!==''));return e}
let snaps=[],projects=[],cur=null,query='',sort='updated',dirty=false,auto=true,device='100%',timer;
const say=t=>{$('#msg').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#msg').textContent='',6000)};
const act=fn=>async e=>{try{await fn(e)}catch(x){say(x?.name==='QuotaExceededError'?'Browser storage is full. Delete some projects.':x?.message||'The operation failed.')}};
const btn=(label,fn,cls='')=>h('button',{type:'button',className:cls,onclick:act(fn)},label);
const check=(label,on,fn)=>h('label',{},h('input',{type:'checkbox',checked:on,onchange:act(async e=>{if(await fn(e.target.checked)===false)e.target.checked=!e.target.checked})}),' '+label);
const leave=()=>!dirty||confirm('Discard unsaved changes?');
const uid=()=>crypto.randomUUID(),when=t=>new Date(t).toLocaleString();
const size=n=>n<1e6?(n/1e3).toFixed(1)+' KB':n<1e9?(n/1e6).toFixed(1)+' MB':(n/1e9).toFixed(1)+' GB';
const total=m=>[...m.values()].reduce((a,f)=>a+f.size,0);
const note=(p,t)=>p.log=[[Date.now(),t],...p.log].slice(0,100);
onbeforeunload=e=>{if(dirty)e.preventDefault()};
const theme=t=>{document.documentElement.dataset.theme=t;localStorage.theme=t};
theme(localStorage.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));

