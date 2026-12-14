/* FUR-001: offline frame sampling; no playback clock or audio playback. */
(function(g){
'use strict';
const core=typeof module!=='undefined'&&module.exports?require('./player.js'):g.Furo;
function plan(p,o={}){
  core.validate(p);
  const {fps=24,start=0,end=p.duration,width=p.width,height=p.height,alpha=false}=o;
  if(!Number.isInteger(fps)||fps<1||fps>60)throw Error('FPS deve ser inteiro entre 1 e 60');
  if(![width,height].every(v=>Number.isInteger(v)&&v>=1&&v<=4096)||width*height>16777216)throw Error('Resolução inválida');
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>p.duration||end<=start)throw Error('Intervalo inválido');
  if(typeof alpha!=='boolean')throw Error('Alpha inválido');
  const count=Math.ceil((end-start)*fps-1e-9);
  if(count<1||count>216000)throw Error('Quantidade de quadros inválida');
  return Object.freeze({fps,start,end,width,height,alpha,count});
}
function checkAbort(signal){if(signal?.aborted)throw new DOMException('Exportação cancelada','AbortError')}
function canvasFactory(){return document.createElement('canvas')}
function png(canvas){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Falha ao codificar PNG')),'image/png'))}
async function renderFrames(project,options={},consume){
  if(typeof consume!=='function')throw Error('Consumidor de quadros obrigatório');
  const spec=plan(project,options),{signal,onProgress=()=>{},createCanvas=canvasFactory,encode=png,trustedScripts=false}=options;
  checkAbort(signal);
  const p=JSON.parse(JSON.stringify(project));
  // Preserve off-window parents, controller targets and preceding transition frames.
  const active=p.layers.filter(l=>!l.hidden&&(p.sequence||l.start<spec.end&&l.end>=spec.start));
  const used=new Set(active.map(l=>l.asset));
  if(!trustedScripts&&p.assets.some(a=>a.type==='script'&&used.has(a.id)))throw Error('Exportação contém scripts ativos; autorização explícita necessária');
  p.layers=p.layers.filter(l=>p.assets.find(a=>a.id===l.asset)?.type!=='audio');
  const visual=new Set(p.layers.map(l=>l.asset));
  p.assets=p.assets.filter(a=>visual.has(a.id));
  const source=createCanvas(),output=createCanvas();
  output.width=spec.width;output.height=spec.height;
  const ctx=output.getContext('2d');
  if(!ctx)throw Error('Canvas de exportação indisponível');
  const player=new core.Player(source,{trustedScripts,createCanvas});
  try{
    await player.load(p);
    if(player.errors.length)throw Error(player.errors.join('; '));
    checkAbort(signal);
    for(let index=0;index<spec.count;index++){
      checkAbort(signal);
      const time=spec.start+index/spec.fps;
      player.render(time,{alpha:spec.alpha});
      if(player.errors.length)throw Error(player.errors.join('; '));
      ctx.clearRect(0,0,spec.width,spec.height);
      ctx.drawImage(source,0,0,spec.width,spec.height);
      const blob=await encode(output);
      checkAbort(signal);
      await consume({index,time,duration:Math.min(1/spec.fps,spec.end-time),blob,width:spec.width,height:spec.height});
      onProgress({completed:index+1,total:spec.count});
      if(index%8===7)await new Promise(resolve=>setTimeout(resolve,0));
    }
    return spec;
  }finally{player.pause();player.releaseTransitions();player.media.clear();player.scripts.clear();source.width=source.height=output.width=output.height=1}
}
const api={plan,renderFrames};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else g.Furo.PreRender=api;
})(typeof window!=='undefined'?window:globalThis);
