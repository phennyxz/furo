/* FUR-004A: manifest and inventory validation, verified access by time. */
(function(g){
'use strict';
const zr=typeof module!=='undefined'&&module.exports?require('./zip-reader'):g.Furo.ZipReader;
const fp=typeof module!=='undefined'&&module.exports?require('./filmepage'):g.Furo.Filmepage;
const ok=(x,m)=>{if(!x)throw Error(m)},str=x=>typeof x==='string'&&x.trim().length>0,int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max,finite=x=>typeof x==='number'&&Number.isFinite(x),near=(a,b)=>finite(a)&&Math.abs(a-b)<1e-6;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const fields=(x,required,optional=[])=>object(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
const strings=x=>Array.isArray(x)&&x.every(str);
const audioTypes={'audio/wav':'wav','audio/x-wav':'wav','audio/mpeg':'mp3','audio/ogg':'ogg','audio/webm':'webm','audio/mp4':'m4a','audio/aac':'aac','audio/flac':'flac'};
function validateMetadata(m,license){
 ok(fields(m,['title','synopsis','genres','keywords','classifications','originalLanguage','credits'],['rightsHolder','production','provenance','accessibility','subtitles']),'Metadados FUR inválidos');
 ok(str(m.title)&&str(m.synopsis)&&strings(m.genres)&&strings(m.keywords)&&Array.isArray(m.classifications)&&Array.isArray(m.credits)&&m.credits.every(c=>fields(c,['name','role'])&&str(c.name)&&str(c.role)),'Identificação inválida');
 ok(m.classifications.every(c=>fields(c,['system','rating','assessment','descriptors'],['territory','authority','reference'])&&str(c.system)&&str(c.rating)&&strings(c.descriptors)&&['self-declared','authority-assigned'].includes(c.assessment)&&['territory','authority','reference'].every(k=>!Object.hasOwn(c,k)||str(c[k]))&&(c.assessment!=='authority-assigned'||str(c.authority)&&str(c.reference))),'Classificação inválida');
 ok(str(m.originalLanguage)&&/^(und|[a-z]{2,8}(?:-[a-z0-9]{1,8})*)$/i.test(m.originalLanguage)&&str(license)&&[...license].length<=200,'Idioma ou licença inválida');
 if(Object.hasOwn(m,'rightsHolder'))ok(str(m.rightsHolder),'Titular inválido');
 if(Object.hasOwn(m,'production'))ok(fields(m.production,[],['company','country','year'])&&['company','country'].every(k=>!Object.hasOwn(m.production,k)||str(m.production[k]))&&(!Object.hasOwn(m.production,'year')||int(m.production.year,1,999999)),'Produção inválida');
 if(Object.hasOwn(m,'provenance'))ok(fields(m.provenance,['aiUse'],['tools','source'])&&['declared','none','unknown'].includes(m.provenance.aiUse)&&(!Object.hasOwn(m.provenance,'tools')||strings(m.provenance.tools))&&(!Object.hasOwn(m.provenance,'source')||str(m.provenance.source)),'Proveniência inválida');
 if(Object.hasOwn(m,'accessibility'))ok(strings(m.accessibility),'Acessibilidade inválida');
 if(Object.hasOwn(m,'subtitles'))ok(Array.isArray(m.subtitles)&&m.subtitles.length===0,'Legendas ainda não suportadas');
}
function validateSDP(s){
 ok(fields(s,['sdpVersion','id','name','version','kind','purpose','creator','profiles','license'],['requirements','description','metadata','homepage'])&&s.sdpVersion==='0.1'&&s.kind==='asset'&&str(s.id)&&s.id.length<=160&&/^[a-z0-9]+(?:[._-][a-z0-9]+)+$/.test(s.id)&&str(s.name)&&[...s.name].length<=160&&str(s.version)&&/^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/.test(s.version)&&str(s.purpose)&&[...s.purpose].length<=2000,'Manifesto SDP inválido');
 ok(fields(s.creator,['id','name'])&&str(s.creator.id)&&str(s.creator.name)&&[...s.creator.id].length<=160&&[...s.creator.name].length<=160,'Criador inválido ou assinatura não suportada');
 ok(Array.isArray(s.profiles)&&s.profiles.length===1&&fields(s.profiles[0],['id','version','config'])&&s.profiles[0].id==='furo.filmepage'&&s.profiles[0].version==='1.0.0'&&fields(s.profiles[0].config,['manifest'])&&s.profiles[0].config.manifest==='payload/filmepage.json','Perfil FUR não suportado');
 if(Object.hasOwn(s,'requirements'))ok(object(s.requirements)&&Object.keys(s.requirements).length===0,'Requisitos SDP não suportados');
 if(Object.hasOwn(s,'description'))ok(typeof s.description==='string'&&[...s.description].length<=4000,'Descrição inválida');
 if(Object.hasOwn(s,'metadata'))ok(object(s.metadata),'Metadados SDP inválidos');
 if(Object.hasOwn(s,'homepage')){ok(str(s.homepage)&&s.homepage.length<=2000,'Homepage inválida');try{new URL(s.homepage)}catch{throw Error('Homepage inválida')}}
}
function validateFilm(m,s,limits={}){
 const maxDuration=limits.durationMs??3600000,maxTracks=limits.tracks??128;
 ok(fields(m,['format','version','durationMs','metadata','video','audio','loop'])&&m.format==='filmepage'&&m.version==='1.0.0'&&finite(m.durationMs)&&m.durationMs>0&&m.durationMs<=maxDuration&&typeof m.loop==='boolean','Manifesto FUR inválido');
 validateMetadata(m.metadata,s.license);
 const v=m.video,d=m.durationMs,refs=new Set();
 ok(fields(v,['width','height','fps','alpha','frameCount','pageDurationMs','pages'])&&int(v.width,1,4096)&&int(v.height,1,4096)&&int(v.fps,1,60)&&typeof v.alpha==='boolean'&&v.pageDurationMs===1000&&int(v.frameCount,1,216000)&&v.frameCount===Math.ceil(d*v.fps/1000-1e-9)&&Array.isArray(v.pages)&&v.pages.length===Math.ceil(d/1000-1e-9),'Geometria temporal inválida');
 function ref(path,pattern){ok(typeof path==='string'&&pattern.test(path)&&!refs.has(path),'Recurso inválido ou duplicado');refs.add(path)}
 for(let i=0;i<v.pages.length;i++){
  const p=v.pages[i],first=i*v.fps,count=Math.min(v.fps,v.frameCount-first);
  ok(fields(p,['index','startMs','durationMs','firstFrame','frameCount','atlases'])&&p.index===i&&p.startMs===i*1000&&near(p.durationMs,Math.min(1000,d-i*1000))&&p.durationMs>0&&p.firstFrame===first&&p.frameCount===count&&count>0&&Array.isArray(p.atlases)&&p.atlases.length>0&&p.atlases.length<=count,'Página temporal inválida');
  let n=first;
  for(const a of p.atlases){
   ok(fields(a,['file','firstFrame','frameCount','columns','rows'])&&a.firstFrame===n&&int(a.frameCount,1,count)&&int(a.columns,1,8192)&&int(a.rows,1,8192)&&a.frameCount<=a.columns*a.rows&&a.columns*v.width<=8192&&a.rows*v.height<=8192&&a.columns*a.rows*v.width*v.height<=16777216,'Atlas inválido');
   ref(a.file,/^payload\/frames\/[A-Za-z0-9_-]+\.png$/);n+=a.frameCount
  }
  ok(n===first+count,'Cobertura de quadros divergente')
 }
 ok(Array.isArray(m.audio)&&m.audio.length<=maxTracks,'Trilhas inválidas');
 for(const a of m.audio){
  ok(fields(a,['file','mime','name','role','startMs','sourceOffsetMs','durationMs','volume'],['language','group'])&&Object.hasOwn(audioTypes,a.mime)&&str(a.name)&&['audio','music','ambient','effects','dialogue','narration','description'].includes(a.role)&&[a.startMs,a.sourceOffsetMs,a.durationMs,a.volume].every(finite)&&a.startMs>=0&&a.sourceOffsetMs>=0&&a.durationMs>0&&a.startMs+a.durationMs<=d+1e-6&&a.volume>=0&&a.volume<=1&&['language','group'].every(k=>!Object.hasOwn(a,k)||str(a[k])),'Trilha inválida');
  ref(a.file,new RegExp('^payload/audio/[A-Za-z0-9_-]+\\.'+audioTypes[a.mime]+'$'))
 }
 return refs
}
async function sha(b){const c=g.crypto||(typeof require==='function'?require('node:crypto').webcrypto:null);ok(c?.subtle,'SHA-256 indisponível');return Array.from(new Uint8Array(await c.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')}
function freeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o)}return o}
class Archive{
 #reader;#inventory;#verified=new Set();#film;#sdp;
 constructor(blob,limits={}){this.#reader=new zr.Reader(blob,limits);this.limits=limits}
 async open(){
  this.#film=null;this.#sdp=null;this.#inventory=null;this.#verified.clear();
  const r=await this.#reader.open();
  ok(!r.entries.has('signature.json'),'Assinaturas ainda não suportadas; pacote não aceito');
  const inv=zr.parseJSON(await r.read('integrity.json',8388608));
  ok(fields(inv,['sdpVersion','algorithm','files'])&&inv.sdpVersion==='0.1'&&inv.algorithm==='sha256'&&Array.isArray(inv.files)&&inv.files.length===r.entries.size-1,'Inventário inválido');
  const map=new Map();let last='';
  for(const f of inv.files){ok(fields(f,['path','size','sha256'])&&typeof f.path==='string'&&f.path>last&&f.path!=='integrity.json'&&r.entries.get(f.path)?.size===f.size&&int(f.size,0,r.limits.entry)&&typeof f.sha256==='string'&&/^[a-f0-9]{64}$/.test(f.sha256),'Entrada de inventário inválida');map.set(f.path,f);last=f.path}
  this.#inventory=map;
  const s=zr.parseJSON(await this.#read('sdp.json',1048576));validateSDP(s);
  const m=zr.parseJSON(await this.#read('payload/filmepage.json',8388608)),refs=validateFilm(m,s,this.limits);
  ok(map.size===refs.size+2&&[...refs].every(p=>map.has(p)),'Recursos ausentes ou não autorizados');
  this.#sdp=freeze(s);this.#film=freeze(m);return this
 }
 get manifest(){return this.#film}get declaration(){return this.#sdp}
 get verification(){return {verified:this.#verified.size,total:this.#inventory?.size??0,complete:!!this.#film&&this.#verified.size===this.#inventory.size,signature:'absent'}}
 async #read(path,max){const f=this.#inventory?.get(path);ok(f,'Recurso não inventariado');const b=await this.#reader.read(path,max);ok(await sha(b)===f.sha256,'SHA-256 divergente: '+path);this.#verified.add(path);return b}
 async read(path){ok(this.#film,'Abra o FUR antes da leitura');return this.#read(path)}
 at(timeMs){
  const m=this.#film;ok(m&&finite(timeMs)&&timeMs>=0&&timeMs<=m.durationMs,'Tempo inválido');
  const frame=Math.min(m.video.frameCount-1,Math.floor(timeMs*m.video.fps/1000)),page=m.video.pages[Math.floor(frame/m.video.fps)],atlas=page.atlases.find(a=>frame>=a.firstFrame&&frame<a.firstFrame+a.frameCount),i=frame-atlas.firstFrame;
  return {frame,page:page.index,file:atlas.file,x:i%atlas.columns*m.video.width,y:Math.floor(i/atlas.columns)*m.video.height,width:m.video.width,height:m.video.height,atlasWidth:atlas.columns*m.video.width,atlasHeight:atlas.rows*m.video.height}
 }
 async readFrame(timeMs){const info=this.at(timeMs),bytes=await this.read(info.file);
  const sig=[137,80,78,71,13,10,26,10],v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  ok(bytes.length>=33&&sig.every((x,i)=>bytes[i]===x)&&v.getUint32(8)===13&&v.getUint32(12)===0x49484452&&v.getUint32(16)===info.atlasWidth&&v.getUint32(20)===info.atlasHeight,'Cabeçalho PNG ou dimensão divergente');
  return {...info,bytes}
 }
 async verifyAll(){ok(this.#film,'Abra o FUR antes da verificação');for(const p of this.#inventory.keys())await this.#read(p);return this.verification}
}
const api={Archive,validateFilm,validateSDP};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.FurReader=api;
})(typeof window!=='undefined'?window:globalThis);
