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
