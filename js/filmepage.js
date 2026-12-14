/* Filmepage draft profile: one temporal page per second, optionally split into atlases. */
(function(g){
'use strict';
const pre=typeof module!=='undefined'&&module.exports?require('./prerender'):g.Furo.PreRender;
const zip=typeof module!=='undefined'&&module.exports?require('./zip-store'):g.Furo.Zip;
const enc=new TextEncoder(),json=o=>enc.encode(JSON.stringify(o,null,2));
function check(s){if(s?.aborted)throw new DOMException('Cancelado','AbortError')}
function layout(spec,maxSide=4096){
 if(!Number.isInteger(maxSide)||maxSide<1||maxSide>8192)throw Error('Limite de página inválido');
 const pixels=Math.floor(16777216/(spec.width*spec.height));
 const columns=Math.min(spec.fps,Math.floor(maxSide/spec.width),pixels);
 const rows=Math.min(Math.ceil(spec.fps/columns),Math.floor(maxSide/spec.height),Math.floor(pixels/columns));
 if(!columns||!rows)throw Error('Quadro excede limite da página');
 return {columns,rows,capacity:columns*rows}
}
function declaration(project,creator,id){
 if(!creator||![creator.id,creator.name].every(s=>typeof s==='string'&&s.trim()&&[...s].length<=160))throw Error('Identificação do criador obrigatória');
 if(typeof id!=='string'||id.length>160||!(/^[a-z0-9]+(?:[._-][a-z0-9]+)+$/).test(id))throw Error('ID SDP inválido');
 return {sdpVersion:'0.1',id,name:[...(project.name||'Filmepage')].slice(0,160).join(''),version:'1.0.0',kind:'asset',purpose:'Reprodução audiovisual declarativa',creator:{id:creator.id,name:creator.name},profiles:[{id:'furo.filmepage',version:'1.0.0',config:{manifest:'payload/filmepage.json'}}],requirements:{}}
}
function identification(project,options){
 const license=options.license;
 if(typeof license!=='string'||!license.trim()||[...license].length>200)throw Error('Licença explícita obrigatória (até 200 caracteres)');
 const m=options.metadata;
 const str=v=>typeof v==='string'&&!!v.trim();
 const list=v=>Array.isArray(v)&&v.every(str);
 if(!m||!str(m.title)||!str(m.synopsis)||!str(m.originalLanguage)||!list(m.genres)||!list(m.keywords)||!Array.isArray(m.credits)||!m.credits.every(c=>str(c.name)&&str(c.role))||!Array.isArray(m.classifications))throw Error('Identificação audiovisual incompleta');
 if(!/^(und|[a-z]{2,8}(?:-[a-z0-9]{1,8})*)$/i.test(m.originalLanguage))throw Error('Idioma inválido');
 for(const c of m.classifications){if(!str(c.system)||!str(c.rating)||!list(c.descriptors)||!['self-declared','authority-assigned'].includes(c.assessment)||c.assessment==='authority-assigned'&&(!str(c.authority)||!str(c.reference)))throw Error('Classificação inválida')}
 if(m.subtitles?.length)throw Error('Exportação de legendas ainda indisponível');
 const metadata={title:m.title,synopsis:m.synopsis,genres:m.genres,keywords:m.keywords,originalLanguage:m.originalLanguage,credits:m.credits.map(c=>({name:c.name,role:c.role})),classifications:m.classifications.map(c=>{const out={system:c.system,rating:c.rating,assessment:c.assessment,descriptors:c.descriptors};for(const k of ['territory','authority','reference'])if(str(c[k]))out[k]=c[k];return out})};
 if(str(m.rightsHolder))metadata.rightsHolder=m.rightsHolder;
 if(m.provenance){if(!['declared','none','unknown'].includes(m.provenance.aiUse))throw Error('Proveniência inválida');metadata.provenance={aiUse:m.provenance.aiUse};if(list(m.provenance.tools))metadata.provenance.tools=m.provenance.tools;if(str(m.provenance.source))metadata.provenance.source=m.provenance.source}
 return {license:license.trim(),metadata};
}
const audioTypes={'audio/wav':'wav','audio/x-wav':'wav','audio/mpeg':'mp3','audio/ogg':'ogg','audio/webm':'webm','audio/mp4':'m4a','audio/aac':'aac','audio/flac':'flac'};
function audioPlan(project,spec){
 const assets=new Map(project.assets.map(a=>[a.id,a])),tracks=[];
 for(const l of project.layers){
  const a=assets.get(l.asset);if(l.hidden||a?.type!=='audio'||l.end<=l.start||l.start>=spec.end||l.end<=spec.start)continue;
  const m=/^data:(audio\/[\w.+-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(a.data);
  if(!m||!audioTypes[m[1].toLowerCase()])throw Error('Formato de áudio não suportado: '+a.name);
  const mime=m[1].toLowerCase(),start=Math.max(l.start,spec.start),end=Math.min(l.end,spec.end);
  tracks.push({asset:a,path:'payload/audio/'+String(tracks.length).padStart(6,'0')+'.'+audioTypes[mime],mime,startMs:(start-spec.start)*1000,durationMs:(end-start)*1000,sourceOffsetMs:(start-l.start)*1000,volume:Math.max(0,Math.min(1,l.volume??1)),name:l.name||a.name||'Áudio',role:'audio',base64:m[2]})
 }
 return tracks
}
async function exportSDP(project,options,write){
 const spec=pre.plan(project,options),grid=layout(spec,options.maxSide),signal=options.signal;
 const identificationData=identification(project,options);
 const meta={...declaration(project,options.creator,options.id),license:identificationData.license},tracks=audioPlan(project,spec);
 const writer=new zip.Writer(write),files=[],pages=[];
 const maxBytes=options.maxBytes??1073741824;
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>0xffffff00)throw Error('Limite de envelope inválido');
 async function add(path,b,inventory=true){
  check(signal);if(writer.offset+b.length+path.length+30>maxBytes)throw Error('Limite de tamanho do envelope');
  if(inventory){const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b));files.push({path,size:b.length,sha256:Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')})}
  await writer.add(path,b)
 }
 await add('sdp.json',json(meta));
 let canvas,ctx,used=0,page=null;
 function begin(index){
  const sec=Math.floor(index/spec.fps);
  if(!page||page.index!==sec){page={index:sec,startMs:sec*1000,durationMs:Math.min(1000,(spec.end-spec.start)*1000-sec*1000),firstFrame:sec*spec.fps,frameCount:Math.min(spec.fps,spec.count-sec*spec.fps),atlases:[]};pages.push(page)}
  canvas=document.createElement('canvas');canvas.width=grid.columns*spec.width;canvas.height=grid.rows*spec.height;ctx=canvas.getContext('2d');used=0
 }
 async function flush(){
  const file='payload/frames/'+String(page.index).padStart(6,'0')+'-'+String(page.atlases.length).padStart(3,'0')+'.png';
  const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('Falha PNG')),'image/png'));
  await add(file,new Uint8Array(await blob.arrayBuffer()));
  const firstFrame=page.firstFrame+page.atlases.reduce((n,a)=>n+a.frameCount,0);
  page.atlases.push({file,firstFrame,frameCount:used,columns:grid.columns,rows:grid.rows});
  canvas.width=canvas.height=1;used=0
 }
 try{
  await pre.renderFrames(project,{...options,trustedScripts:false},async f=>{
   if(!used)begin(f.index);
   const bitmap=await createImageBitmap(f.blob);
   try{ctx.drawImage(bitmap,(used%grid.columns)*spec.width,Math.floor(used/grid.columns)*spec.height)}finally{bitmap.close()}
   used++;
   if(used===grid.capacity||(f.index+1)%spec.fps===0||f.index===spec.count-1)await flush()
  });
  const audio=[];
  for(const t of tracks){
   check(signal);if(Math.ceil(t.base64.length*3/4)>maxBytes-writer.offset)throw Error('Áudio excede limite');
   const bytes=Uint8Array.from(atob(t.base64),c=>c.charCodeAt(0));await add(t.path,bytes);
   const {asset,base64,path,...info}=t;audio.push({file:path,...info})
  }
  const manifest={format:'filmepage',version:'1.0.0',durationMs:(spec.end-spec.start)*1000,metadata:identificationData.metadata,video:{width:spec.width,height:spec.height,fps:spec.fps,alpha:spec.alpha,frameCount:spec.count,pageDurationMs:1000,pages},audio,loop:false};
  await add('payload/filmepage.json',json(manifest));
  files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  await add('integrity.json',json({sdpVersion:'0.1',algorithm:'sha256',files}),false);
  check(signal);
  const central=writer.entries.reduce((n,e)=>n+46+e.name.length,22);
  if(writer.offset+central>maxBytes)throw Error('Limite de tamanho do envelope');
  await writer.finish();return manifest
 }finally{if(canvas)canvas.width=canvas.height=1}
}
const api={layout,declaration,identification,audioPlan,exportSDP};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.Filmepage=api;
})(typeof window!=='undefined'?window:globalThis);
