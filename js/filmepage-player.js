/* FUR-004B: audiovisual playback with bounded decoded atlas cache. */
(function(g){
'use strict';
const {Archive}=typeof module!=='undefined'&&module.exports?require('./fur-reader'):g.Furo.FurReader;
const {Mixer}=typeof module!=='undefined'&&module.exports?require('./filmepage-audio'):g.Furo.FilmepageAudio;
class FilmepagePlayer{
 constructor(canvas,{maxCacheBytes=134217728,audioOptions={},mixer=new Mixer(audioOptions),onFrame=()=>{},onState=()=>{},onEnd=()=>{},onError=()=>{},openArchive=async file=>new Archive(file).open(),decode=bytes=>createImageBitmap(new Blob([bytes],{type:'image/png'})),now=()=>performance.now(),request=fn=>requestAnimationFrame(fn),cancel=id=>cancelAnimationFrame(id)}={}){
  if(!Number.isSafeInteger(maxCacheBytes)||maxCacheBytes<1)throw Error('Limite de cache inválido');
  this.canvas=canvas;this.ctx=canvas.getContext('2d');if(!this.ctx)throw Error('Canvas 2D indisponível');
  Object.assign(this,{mixer,maxCacheBytes,onFrame,onState,onEnd,onError,openArchive,decode,now,request,cancel});
  this.cache=new Map();this.pending=null;this.bytes=0;this.generation=0;this.operation=0;this.timeMs=0;this.loop=false;this.state='idle';this.raf=null;this.archive=null;this.disposed=false;this.lastFrame=-1
 }
 get durationMs(){return this.archive?.manifest.durationMs??0}
 get cacheInfo(){return {entries:this.cache.size,decodedBytes:this.bytes,limit:this.maxCacheBytes}}
 stateTo(s){if(this.state!==s){this.state=s;this.onState(s)}}
 clearCache(){for(const e of this.cache.values())e.bitmap.close();this.cache.clear();this.bytes=0}
 halt(){this.mixer.stop();this.operation++;if(this.raf!==null)this.cancel(this.raf);this.raf=null}
 reset(){this.halt();this.mixer.reset();this.generation++;this.clearCache();this.archive=null;this.timeMs=0;this.lastFrame=-1;this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)}
 async load(file){
  if(this.disposed)throw Error('Player descartado');
  this.reset();const gen=this.generation;this.stateTo('loading');
  try{const a=await this.openArchive(file);if(gen!==this.generation)return false;
   if(!await this.mixer.prepare(a)||gen!==this.generation)return false;
   this.archive=a;this.canvas.width=a.manifest.video.width;this.canvas.height=a.manifest.video.height;this.loop=a.manifest.loop;
   const success=await this.seek(0);return success&&gen===this.generation
  }catch(e){if(gen!==this.generation)return false;this.fail(e);throw e}
 }
 fail(e){this.halt();this.stateTo('error');this.onError(e)}
 async ensure(info){
  const a=this.archive,gen=this.generation;
  while(this.pending){await this.pending.catch(()=>{});if(gen!==this.generation)return null}
  const hit=this.cache.get(info.file);
  if(hit){this.cache.delete(info.file);this.cache.set(info.file,hit);return hit}
  const cost=info.atlasWidth*info.atlasHeight*4;
  if(cost>this.maxCacheBytes)throw Error('Atlas excede orçamento de cache');
  while(this.bytes+cost>this.maxCacheBytes){const [key,e]=this.cache.entries().next().value;this.cache.delete(key);this.bytes-=e.cost;e.bitmap.close()}
  const task=(async()=>{
   const f=await a.readFrame(Math.min(a.manifest.durationMs,info.frame*1000/a.manifest.video.fps+1e-8));
   if(gen!==this.generation)return null;
   const bitmap=await this.decode(f.bytes);
   if(gen!==this.generation){bitmap.close();return null}
   if(bitmap.width!==info.atlasWidth||bitmap.height!==info.atlasHeight){bitmap.close();throw Error('Dimensões decodificadas divergentes')}
   const entry={bitmap,cost};this.cache.set(info.file,entry);this.bytes+=cost;return entry
  })();
  this.pending=task;
  try{return await task}finally{if(this.pending===task)this.pending=null}
 }
 draw(info,entry){
  this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
  this.ctx.drawImage(entry.bitmap,info.x,info.y,info.width,info.height,0,0,this.canvas.width,this.canvas.height);this.lastFrame=info.frame
 }
 prefetch(info){
  if(this.pending||!this.archive)return;
  const v=this.archive.manifest.video,p=v.pages[info.page],i=p.atlases.findIndex(a=>a.file===info.file),next=p.atlases[i+1]||v.pages[info.page+1]?.atlases[0]||(this.loop?v.pages[0].atlases[0]:null);
  if(!next||this.cache.has(next.file))return;
  const target=this.archive.at(Math.min(this.durationMs,next.firstFrame*1000/v.fps+1e-8));
  if(this.bytes+target.atlasWidth*target.atlasHeight*4>this.maxCacheBytes)return;
  this.ensure(target).catch(()=>{}); // demand read reports failures
 }
 async seek(ms){
  if(!this.archive||this.disposed||!Number.isFinite(ms))throw Error('Tempo ou player inválido');
  this.halt();const op=this.operation;this.stateTo('buffering');
  const t=Math.max(0,Math.min(this.durationMs,ms)),info=this.archive.at(t);
  try{const e=await this.ensure(info);if(op!==this.operation||!e)return false;this.draw(info,e);this.timeMs=t;this.stateTo('paused');this.onFrame(t,info);this.prefetch(info);return true}
  catch(e){if(op!==this.operation)return false;this.fail(e);throw e}
 }
 async play(){
  if(!this.archive||this.disposed||['playing','buffering','loading','error'].includes(this.state))return false;
  if(this.timeMs>=this.durationMs){if(!await this.seek(0))return false}
  this.halt();const op=this.operation;this.stateTo('buffering');
  try{await this.mixer.unlock();if(op!==this.operation)return false;this.mixer.start(this.timeMs)}catch(e){if(op===this.operation){this.fail(e);throw e}return false}
  this.origin=this.now()-this.timeMs;this.stateTo('playing');
  if(op===this.operation)this.schedule(op);return true
 }
 schedule(op){this.raf=this.request(()=>{this.raf=null;this.tick(op).catch(e=>{if(op===this.operation)this.fail(e)})})}
 async tick(op){
  if(op!==this.operation||this.state!=='playing')return;
  let t=Math.max(this.timeMs,this.now()-this.origin),ended=t>=this.durationMs;
  let restart=false;
  if(ended&&this.loop){t=0;ended=false;restart=true;this.mixer.stop()}else t=Math.min(t,this.durationMs);
  const info=this.archive.at(t);
  let entry=this.cache.get(info.file);
  if(entry){this.cache.delete(info.file);this.cache.set(info.file,entry)}
  if(!entry){
   this.mixer.stop();this.stateTo('buffering');entry=await this.ensure(info);
   if(op!==this.operation||!entry)return;
   restart=true;this.stateTo('playing')
  }
  if(op!==this.operation)return;
  if(restart&&!ended){this.mixer.start(t);this.origin=this.now()-t}
  if(info.frame!==this.lastFrame)this.draw(info,entry);
  this.timeMs=t;this.onFrame(t,info);
  if(op!==this.operation)return;
  if(ended){this.mixer.stop();this.stateTo('ended');this.onEnd();return}
  this.prefetch(info);this.schedule(op)
 }
 pause(){if(!this.archive||this.disposed||this.state==='error')return;this.halt();this.stateTo('paused')}
 stop(){return this.seek(0)}
 setLoop(value){this.loop=!!value}
 setVolume(value){this.mixer.setVolume(value)}
 setTrackVolume(file,value){this.mixer.setTrackVolume(file,value)}
 dispose(){if(this.disposed)return;this.disposed=true;this.reset();this.stateTo('disposed')}
}
if(typeof module!=='undefined'&&module.exports)module.exports={FilmepagePlayer};else g.Furo.FilmepagePlayer=FilmepagePlayer;
})(typeof window!=='undefined'?window:globalThis);
