const test=require('node:test'),assert=require('node:assert/strict');
const {layout,declaration,audioPlan}=require('../js/filmepage');
const {Writer,crc32}=require('../js/zip-store');
test('CRC32 known vector',()=>assert.equal(crc32(Buffer.from('123456789')),0xcbf43926));
test('ZIP central directory and offsets',async()=>{const chunks=[],w=new Writer(b=>chunks.push(Buffer.from(b)));await w.add('sdp.json',Buffer.from('{}'));await w.finish();const b=Buffer.concat(chunks),end=b.length-22;assert.equal(b.readUInt32LE(0),0x04034b50);assert.equal(b.readUInt32LE(end),0x06054b50);assert.equal(b.readUInt32LE(b.readUInt32LE(end+16)),0x02014b50);assert.equal(b.readUInt16LE(end+10),1)});
test('unsafe and duplicate names',async()=>{const w=new Writer(()=>{});await assert.rejects(w.add('../x',Buffer.alloc(0)));await w.add('x',Buffer.alloc(0));await assert.rejects(w.add('x',Buffer.alloc(0)))});
test('atlas pixel and side budget',()=>{const p={width:1920,height:1080,fps:24};const l=layout(p,4096);assert.ok(l.capacity*p.width*p.height<=16777216);assert.ok(l.columns*p.width<=4096);assert.ok(l.rows*p.height<=4096)});
test('SDP declaration',()=>{const m=declaration({name:'Demo'},{id:'author',name:'Author'},'filmepage.demo');assert.equal(m.sdpVersion,'0.1');assert.equal(m.profiles[0].config.manifest,'payload/filmepage.json');assert.throws(()=>declaration({},null,'filmepage.demo'))});
test('audio trim and source offset',()=>{const p={assets:[{id:'a',type:'audio',data:'data:audio/ogg;base64,AAAA'}],layers:[{asset:'a',start:1,end:5,volume:.5}]};const [t]=audioPlan(p,{start:2,end:4});assert.equal(t.startMs,0);assert.equal(t.sourceOffsetMs,1000);assert.equal(t.durationMs,2000);assert.equal(t.volume,.5)});
