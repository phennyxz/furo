const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {Writer}=require('../js/zip-store'),{Reader,parseJSON}=require('../js/zip-reader'),{Archive}=require('../js/fur-reader');
const encode=o=>Buffer.from(JSON.stringify(o)),hash=b=>createHash('sha256').update(b).digest('hex');
async function fixture(change=()=>{},badHash=false,extra=false){
 const s={sdpVersion:'0.1',id:'filmepage.test',name:'Test',version:'1.0.0',kind:'asset',purpose:'Test',creator:{id:'test',name:'Test'},profiles:[{id:'furo.filmepage',version:'1.0.0',config:{manifest:'payload/filmepage.json'}}],license:'All rights reserved'};
 const paths=['payload/frames/000000-000.png','payload/frames/000001-000.png'];
 const m={format:'filmepage',version:'1.0.0',durationMs:1500,metadata:{title:'Test',synopsis:'Test',genres:[],keywords:[],classifications:[],originalLanguage:'und',credits:[]},video:{width:64,height:64,fps:2,alpha:false,frameCount:3,pageDurationMs:1000,pages:[{index:0,startMs:0,durationMs:1000,firstFrame:0,frameCount:2,atlases:[{file:paths[0],firstFrame:0,frameCount:2,columns:2,rows:1}]},{index:1,startMs:1000,durationMs:500,firstFrame:2,frameCount:1,atlases:[{file:paths[1],firstFrame:2,frameCount:1,columns:1,rows:1}]}]},audio:[],loop:false};
 change(m,s);
 function pngHeader(width){const b=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(width,16);b.writeUInt32BE(64,20);return b}
 const entries=new Map([['sdp.json',encode(s)],['payload/filmepage.json',encode(m)],[paths[0],pngHeader(128)],[paths[1],pngHeader(64)]]);
 if(extra)entries.set('payload/evil.js',Buffer.from('alert(1)'));
 const files=[...entries].sort((a,b)=>a[0]<b[0]?-1:1).map(([path,b])=>({path,size:b.length,sha256:badHash&&path===paths[1]?'0'.repeat(64):hash(b)}));
 entries.set('integrity.json',encode({sdpVersion:'0.1',algorithm:'sha256',files}));
 const chunks=[],w=new Writer(b=>chunks.push(Buffer.from(b)));for(const [path,b] of entries)await w.add(path,b);await w.finish();return new Blob(chunks)
}
test('strict JSON rejects duplicate and escaped duplicate keys',()=>{assert.throws(()=>parseJSON(Buffer.from('{"a":1,"\\u0061":2}')),/duplicada/);assert.deepEqual(parseJSON(Buffer.from('{"a":[1,true,null]}')),{a:[1,true,null]})});
test('open verifies only manifests; seek selects atlas and coordinates',async()=>{const a=await new Archive(await fixture()).open();assert.deepEqual(a.verification,{verified:2,total:4,complete:false,signature:'absent'});assert.equal(a.at(500).x,64);assert.equal(a.at(1000).page,1);assert.equal(a.at(1500).frame,2);await a.readFrame(1000);assert.equal(a.verification.verified,3);assert.equal((await a.verifyAll()).complete,true)});
test('hash failure on selected page',async()=>{const a=await new Archive(await fixture(undefined,true)).open();await assert.rejects(a.readFrame(1000),/SHA-256/);assert.equal(a.verification.complete,false)});
test('reject unreferenced active content',async()=>assert.rejects(new Archive(await fixture(undefined,false,true)).open(),/não autorizados/));
test('reject page gap',async()=>assert.rejects(new Archive(await fixture(m=>m.video.pages[1].firstFrame=3)).open(),/Página temporal/));
test('reject official rating without authority',async()=>assert.rejects(new Archive(await fixture(m=>m.metadata.classifications=[{system:'BR',rating:'L',assessment:'authority-assigned',descriptors:[]}])).open(),/Classificação/));
test('reject missing license',async()=>assert.rejects(new Archive(await fixture((m,s)=>delete s.license)).open(),/SDP/));
test('reject invalid archive and limit',async()=>{await assert.rejects(new Reader(new Blob(['bad'])).open());await assert.rejects(new Reader(await fixture(),{archive:100}).open(),/Tamanho/)});
