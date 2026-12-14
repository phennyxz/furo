/* Minimal ZIP32 stored writer for SDP; sequential sink, no whole archive buffering. */
(function(g){
'use strict';
const enc=new TextEncoder();
const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(b){let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function header(size){const b=new Uint8Array(size),v=new DataView(b.buffer);return {b,u16:(i,n)=>v.setUint16(i,n,true),u32:(i,n)=>v.setUint32(i,n,true)}}
class Writer{
 constructor(write){this.write=write;this.offset=0;this.entries=[];this.names=new Set();this.closed=false}
 async emit(b){if(this.offset+b.length>=0xffffffff)throw Error('Limite ZIP32');await this.write(b);this.offset+=b.length}
 async add(path,bytes){
  if(this.closed||this.entries.length>=65534||this.names.has(path)||!/^([a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(path))throw Error('Entrada ZIP inválida');
  const name=enc.encode(path);if(name.length>4096||bytes.length>=0xffffffff)throw Error('Entrada excessiva');
  const crc=crc32(bytes),offset=this.offset,h=header(30);
  h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u16(12,33);h.u32(14,crc);h.u32(18,bytes.length);h.u32(22,bytes.length);h.u16(26,name.length);
  await this.emit(h.b);await this.emit(name);await this.emit(bytes);
  this.entries.push({name,crc,size:bytes.length,offset});this.names.add(path)
 }
 async finish(){
  if(this.closed)throw Error('ZIP encerrado');this.closed=true;const start=this.offset;
  for(const e of this.entries){const h=header(46);h.u32(0,0x02014b50);h.u16(4,20);h.u16(6,20);h.u16(8,0x800);h.u16(14,33);h.u32(16,e.crc);h.u32(20,e.size);h.u32(24,e.size);h.u16(28,e.name.length);h.u32(42,e.offset);await this.emit(h.b);await this.emit(e.name)}
  const h=header(22);h.u32(0,0x06054b50);h.u16(8,this.entries.length);h.u16(10,this.entries.length);h.u32(12,this.offset-start);h.u32(16,start);await this.emit(h.b)
 }
}
const api={Writer,crc32};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.Zip=api;
})(typeof window!=='undefined'?window:globalThis);
