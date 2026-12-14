/* FUR-002: bounded atlas export and standalone ESM project module. */
(function(g){
'use strict';
const pre=typeof module!=='undefined'&&module.exports?require('./prerender'):g.Furo.PreRender;
function atlasPlan(spec,{columns=4,maxSide=4096}={}){
 if(!Number.isInteger(columns)||columns<1||!Number.isInteger(maxSide)||maxSide<1||maxSide>8192)throw Error('Grade inválida');
 const cols=Math.min(columns,Math.floor(maxSide/spec.width),spec.count);
 const rows=Math.min(Math.floor(maxSide/spec.height),Math.floor(16777216/(spec.width*spec.height*cols)),Math.ceil(spec.count/cols));
 if(!cols||!rows||!Number.isFinite(rows))throw Error('Quadro excede limite da página');
 return {columns:cols,rows,capacity:cols*rows,pages:Math.ceil(spec.count/(cols*rows))};
}
function abort(signal){if(signal?.aborted)throw new DOMException('Cancelado','AbortError')}
function encode(canvas,mime,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b&&b.type===mime?resolve(b):reject(Error('Codificador indisponível: '+mime)),mime,quality))}
async function framepages(project,options,write){
 const spec=pre.plan(project,options),layout=atlasPlan(spec,options);
 const mime=options.mime||'image/png';
 if(!['image/png','image/webp'].includes(mime))throw Error('Formato de imagem inválido');
 const ext=mime==='image/png'?'png':'webp',pages=[];
 let canvas,ctx,used=0;
 function init(){canvas=document.createElement('canvas');canvas.width=layout.columns*spec.width;canvas.height=layout.rows*spec.height;ctx=canvas.getContext('2d');used=0}
 async function flush(){
  abort(options.signal);
  const file='page-'+String(pages.length).padStart(6,'0')+'.'+ext;
  const blob=await encode(canvas,mime,options.quality??.9);
  abort(options.signal);await write(file,blob);
  pages.push({file,firstFrame:pages.length*layout.capacity,frameCount:used,columns:layout.columns,rows:layout.rows});
  canvas.width=canvas.height=1;
 }
 try{
  await pre.renderFrames(project,options,async frame=>{
   if(!used)init();
   const bitmap=await createImageBitmap(frame.blob);
   try{ctx.drawImage(bitmap,(used%layout.columns)*spec.width,Math.floor(used/layout.columns)*spec.height)}finally{bitmap.close()}
   used++;
   if(used===layout.capacity||frame.index===spec.count-1){await flush();used=0}
  });
  abort(options.signal);
  const manifest={format:'furo-framepage',version:1,frameWidth:spec.width,frameHeight:spec.height,fps:spec.fps,duration:spec.end-spec.start,frameCount:spec.count,alpha:spec.alpha,pages};
  await write('framepage.json',new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}));
  return manifest;
 }finally{if(canvas)canvas.width=canvas.height=1}
}
function moduleSource(project){
 const core=typeof module!=='undefined'&&module.exports?require('./player'):g.Furo;
 core.validate(project);
 return 'export const project = '+JSON.stringify(project).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')+';\n'+
 'export async function createPlayer(canvas, options = {}) {\n  const Player = globalThis.Furo?.Player;\n  if (!Player) throw new Error("Load Furo player.js first");\n  const player = new Player(canvas, {...options, trustedScripts: false});\n  await player.load(JSON.parse(JSON.stringify(project)));\n  if (player.errors.length) throw new Error(player.errors.join("; "));\n  return player;\n}\n';
}
const api={atlasPlan,framepages,moduleSource};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.Export=api;
})(typeof window!=='undefined'?window:globalThis);
