/* FUR-004C: verified, bounded audio preparation and scheduled multitrack playback. */
(function(g){
'use strict';
const clamp=v=>Math.max(0,Math.min(1,v));
function selectTracks(tracks,choices={}){
 const groups=new Set();return tracks.filter(t=>{
  if(!t.group)return true;
  if(Object.hasOwn(choices,t.group))return choices[t.group]===t.file;
  if(groups.has(t.group))return false;groups.add(t.group);return true
 })
}
function scheduleTrack(t,timeMs){
 const end=t.startMs+t.durationMs;if(timeMs>=end)return null;
 const start=Math.max(timeMs,t.startMs);
 return {delay:(start-timeMs)/1000,offset:(t.sourceOffsetMs+start-t.startMs)/1000,duration:(end-start)/1000}
}
class Mixer{
 constructor({maxAudioBytes=134217728,createContext=()=>new (g.AudioContext||g.webkitAudioContext)(),choices={}}={}){
  if(!Number.isSafeInteger(maxAudioBytes)||maxAudioBytes<1)throw Error('Orçamento de áudio inválido');
  this.maxAudioBytes=maxAudioBytes;this.createContext=createContext;this.choices=choices;this.volume=1;this.trackVolumes=new Map();this.generation=0;this.buffers=[];this.sources=[];this.context=null;this.master=null;this.decodedBytes=0
 }
 async prepare(archive){
  this.reset();const gen=this.generation;
  const tracks=selectTracks(archive.manifest.audio||[],this.choices);if(!tracks.length)return true;
  const ctx=this.createContext();this.context=ctx;this.master=ctx.createGain();this.master.gain.value=this.volume;this.master.connect(ctx.destination);
  try{
   for(const track of tracks){
    const bytes=await archive.read(track.file);if(gen!==this.generation)return false;
    if(bytes.byteLength>this.maxAudioBytes)throw Error('Arquivo de áudio excede orçamento');
    const b=await ctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    if(gen!==this.generation)return false;
    const cost=b.length*b.numberOfChannels*4;
    if(!Number.isSafeInteger(cost)||this.decodedBytes+cost>this.maxAudioBytes)throw Error('Áudio decodificado excede orçamento');
    if((track.sourceOffsetMs+track.durationMs)/1000>b.duration+0.02)throw Error('Duração sonora divergente: '+track.name);
    this.buffers.push({track,buffer:b});this.decodedBytes+=cost
   }return true
  }catch(e){if(gen===this.generation){this.reset();throw e}return false}
 }
 async unlock(){const ctx=this.context;if(ctx&&ctx.state!=='running'){await ctx.resume();if(ctx.state!=='running')throw Error('Áudio bloqueado pelo navegador')} }
 start(timeMs){
  this.stop();const ctx=this.context;if(!ctx)return;
  if(ctx.state!=='running')throw Error('Contexto de áudio suspenso');
  const base=ctx.currentTime;
  try{for(const {track,buffer} of this.buffers){
   const p=scheduleTrack(track,timeMs);if(!p)continue;
   const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;
   gain.gain.value=track.volume*(this.trackVolumes.get(track.file)??1);source.connect(gain);gain.connect(this.master);
   const entry={source,gain,file:track.file,volume:track.volume};this.sources.push(entry);
   source.onended=()=>{source.disconnect();gain.disconnect();this.sources=this.sources.filter(x=>x!==entry)};
   const duration=Math.min(p.duration,buffer.duration-p.offset);
   if(duration<=0){source.disconnect();gain.disconnect();this.sources.pop();continue}
   source.start(base+p.delay,p.offset,duration)
  }}catch(e){this.stop();throw e}
 }
 stop(){for(const {source,gain} of this.sources){source.onended=null;try{source.stop()}catch{}source.disconnect();gain.disconnect()}this.sources=[]}
 setVolume(v){if(!Number.isFinite(v))throw Error('Volume inválido');this.volume=clamp(v);if(this.master)this.master.gain.value=this.volume}
 setTrackVolume(file,v){if(!Number.isFinite(v))throw Error('Volume inválido');this.trackVolumes.set(file,clamp(v));for(const e of this.sources)if(e.file===file)e.gain.gain.value=e.volume*clamp(v)}
 reset(){this.generation++;this.stop();this.buffers=[];this.decodedBytes=0;this.trackVolumes.clear();if(this.master)this.master.disconnect();this.master=null;const c=this.context;this.context=null;if(c)c.close().catch(()=>{})}
 dispose(){this.reset()}
}
const api={Mixer,selectTracks,scheduleTrack};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.FilmepageAudio=api;
})(typeof window!=='undefined'?window:globalThis);
