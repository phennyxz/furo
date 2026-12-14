/* FUR-004A: bounded random-access reader for the reference producer's ZIP32 stored subset. */
(function(g){
'use strict';
const zip=typeof module!=='undefined'&&module.exports?require('./zip-store'):g.Furo.Zip;
const decoder=new TextDecoder('utf-8',{fatal:true});
const safe=/^([A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;
function requireThat(ok,msg){if(!ok)throw Error(msg)}
function view(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);return {u16:i=>v.getUint16(i,true),u32:i=>v.getUint32(i,true)}}
class Reader{
 constructor(blob,limits={}){this.blob=blob;this.limits={archive:1073741824,entry:134217728,directory:16777216,entries:20000,...limits};this.entries=new Map()}
 async bytes(offset,size){requireThat(Number.isSafeInteger(offset)&&Number.isSafeInteger(size)&&offset>=0&&size>=0&&offset+size<=this.blob.size,'Leitura ZIP fora dos limites');return new Uint8Array(await this.blob.slice(offset,offset+size).arrayBuffer())}
 async open(){
  this.entries.clear();const size=this.blob.size;
  requireThat(size>=22&&size<=this.limits.archive,'Tamanho ZIP inválido');
  const tail=await this.bytes(Math.max(0,size-65557),Math.min(size,65557));const tv=view(tail);let i=tail.length-22;
  while(i>=0&&(tv.u32(i)!==0x06054b50||i+22+tv.u16(i+20)!==tail.length))i--;
  requireThat(i>=0,'EOCD ausente');
  requireThat(tv.u16(i+4)===0&&tv.u16(i+6)===0&&tv.u16(i+8)===tv.u16(i+10),'ZIP multidisco não suportado');
  const count=tv.u16(i+10),length=tv.u32(i+12),start=tv.u32(i+16),end=size-tail.length+i;
  requireThat(count>0&&count<=this.limits.entries&&length<=this.limits.directory&&start+length===end,'Diretório ZIP inválido');
  const cd=await this.bytes(start,length),v=view(cd);let p=0;const ranges=[];
  for(let n=0;n<count;n++){
   requireThat(p+46<=cd.length&&v.u32(p)===0x02014b50,'Entrada central inválida');
   const flags=v.u16(p+8),method=v.u16(p+10),crc=v.u32(p+16),compressed=v.u32(p+20),uncompressed=v.u32(p+24),nl=v.u16(p+28),xl=v.u16(p+30),cl=v.u16(p+32),offset=v.u32(p+42),next=p+46+nl+xl+cl;
   requireThat(next<=cd.length&&nl>0&&nl<=4096&&xl===0&&cl===0&&v.u16(p+34)===0&&v.u32(p+38)===0,'Entrada ZIP fora do subconjunto suportado');
   requireThat((flags===0||flags===0x800)&&method===0&&compressed===uncompressed&&uncompressed<=this.limits.entry,'Método ZIP ou tamanho não suportado');
   const name=decoder.decode(cd.subarray(p+46,p+46+nl));
   requireThat(safe.test(name)&&!this.entries.has(name)&&offset+30+nl+uncompressed<=start,'Nome ou posição ZIP inválida');
   const lh=await this.bytes(offset,30),l=view(lh);
   requireThat(l.u32(0)===0x04034b50&&l.u16(6)===flags&&l.u16(8)===method&&l.u32(14)===crc&&l.u32(18)===compressed&&l.u32(22)===uncompressed&&l.u16(26)===nl&&l.u16(28)===0,'Cabeçalho local divergente');
   requireThat(decoder.decode(await this.bytes(offset+30,nl))===name,'Nome local divergente');
   const dataOffset=offset+30+nl;
   this.entries.set(name,{size:uncompressed,crc,dataOffset});ranges.push([offset,dataOffset+uncompressed]);p=next
  }
  requireThat(p===cd.length,'Diretório contém dados extras');
  ranges.sort((a,b)=>a[0]-b[0]);let previous=0;
  for(const [a,b] of ranges){requireThat(a===previous,'Entradas sobrepostas ou dados não indexados');previous=b}
  requireThat(previous===start,'Dados não indexados antes do diretório');return this
 }
 async read(path,max=this.limits.entry){const e=this.entries.get(path);requireThat(e&&e.size<=max,'Entrada ausente ou excessiva: '+path);const b=await this.bytes(e.dataOffset,e.size);requireThat(zip.crc32(b)===e.crc,'CRC divergente: '+path);return b}
}
// Strict JSON: reject duplicate object keys, BOM, malformed UTF-8, excessive nesting.
function parseJSON(bytes){
 requireThat(!(bytes[0]===239&&bytes[1]===187&&bytes[2]===191),'BOM JSON proibido');
 const s=decoder.decode(bytes);let p=0;
 const ws=()=>{while(p<s.length&&/[ \t\r\n]/.test(s[p]))p++};
 function token(){ws();const start=p;requireThat(s[p++]==='"','String JSON esperada');while(p<s.length){const c=s[p++];if(c==='\\'){p++;continue}if(c==='"')return JSON.parse(s.slice(start,p))}throw Error('String JSON incompleta')}
 function value(depth){requireThat(depth<=64,'JSON muito profundo');ws();const c=s[p];
  if(c==='{'){p++;ws();const keys=new Set();if(s[p]==='}'){p++;return}while(true){const k=token();requireThat(!keys.has(k),'Chave JSON duplicada');keys.add(k);ws();requireThat(s[p++]===':','JSON inválido');value(depth+1);ws();const t=s[p++];if(t==='}')return;requireThat(t===',','JSON inválido')}}
  if(c==='['){p++;ws();if(s[p]===']'){p++;return}while(true){value(depth+1);ws();const t=s[p++];if(t===']')return;requireThat(t===',','JSON inválido')}}
  if(c==='"'){token();return}const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(s.slice(p));requireThat(m,'JSON inválido');p+=m[0].length
 }
 value(0);ws();requireThat(p===s.length,'JSON contém dados extras');return JSON.parse(s)
}
const api={Reader,parseJSON};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.ZipReader=api;
})(typeof window!=='undefined'?window:globalThis);
