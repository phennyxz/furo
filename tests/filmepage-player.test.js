const test=require('node:test'),assert=require('node:assert/strict');
const {FilmepagePlayer}=require('../js/filmepage-player');
function fixture(maxCacheBytes=32768){
 let time=0,seq=0;const jobs=new Map(),draws=[],reads=[],closed=[];
 const pages=[0,1,2].map(i=>({atlases:[{file:'p'+i,firstFrame:i*2}]}));
 const archive={manifest:{durationMs:3000,loop:false,video:{width:64,height:64,fps:2,pages}},at(t){const frame=Math.min(5,Math.floor(t/500)),page=Math.floor(frame/2);return {frame,page,file:'p'+page,x:frame%2*64,y:0,width:64,height:64,atlasWidth:128,atlasHeight:64}},async readFrame(t){const f=this.at(t);reads.push(f.file);return {...f,bytes:f.file}}};
 const canvas={width:0,height:0,getContext:()=>({clearRect(){},drawImage(b,...args){draws.push([b.id,...args])}})};
 const player=new FilmepagePlayer(canvas,{maxCacheBytes,openArchive:async()=>archive,decode:async id=>({id,width:128,height:64,close(){closed.push(id)}}),now:()=>time,request:fn=>{jobs.set(++seq,fn);return seq},cancel:id=>jobs.delete(id)});
 async function advance(ms){time+=ms;const pending=[...jobs.values()];jobs.clear();pending.forEach(fn=>fn());await new Promise(r=>setImmediate(r))}
 return {player,draws,reads,closed,jobs,advance};
}
test('seek draws correct atlas cell and evicts within budget',async()=>{const f=fixture();await f.player.load({});await f.player.seek(1500);assert.equal(f.draws.at(-1)[0],'p1');assert.equal(f.draws.at(-1)[1],64);assert.equal(f.player.cacheInfo.entries,1);assert.ok(f.closed.includes('p0'));f.player.dispose();assert.equal(f.player.cacheInfo.decodedBytes,0)});
test('play pause stop and end',async()=>{const f=fixture();await f.player.load({});await f.player.play();await f.advance(500);assert.equal(f.player.timeMs,500);f.player.pause();await f.advance(500);assert.equal(f.player.timeMs,500);await f.player.stop();assert.equal(f.player.timeMs,0);await f.player.play();await f.advance(3000);assert.equal(f.player.state,'ended');assert.equal(f.player.timeMs,3000);f.player.dispose()});
test('loop restarts',async()=>{const f=fixture();await f.player.load({});f.player.setLoop(true);await f.player.play();await f.advance(3000);assert.equal(f.player.timeMs,0);assert.equal(f.player.state,'playing');f.player.dispose()});
test('prefetch when cache permits',async()=>{const f=fixture(65536);await f.player.load({});await new Promise(r=>setImmediate(r));assert.deepEqual(f.reads,['p0','p1']);assert.equal(f.player.cacheInfo.entries,2);f.player.dispose()});
test('reject atlas above cache limit',async()=>{const f=fixture(1);await assert.rejects(f.player.load({}),/orçamento/);assert.equal(f.player.state,'error');f.player.dispose()});
