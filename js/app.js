$('#menu').onclick=()=>drawer();$('#scrim').onclick=()=>drawer(false);
addEventListener('keydown',e=>{if(e.key==='Escape')drawer(false)});
(async()=>{
  if(!navigator.serviceWorker)throw Error('Previews need a normal (not private) window over https.');
  await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
  navigator.storage?.persist?.();await load();
})().catch(e=>$('main').textContent=e.message);
