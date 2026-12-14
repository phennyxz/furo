const test=require('node:test');
const assert=require('node:assert/strict');
const {plan,renderFrames}=require('../js/prerender');
const p={format:'furo',version:1,width:960,height:540,duration:2.25,assets:[],layers:[],camera:[]};
test('default plan',()=>assert.equal(plan(p).count,54));
test('fractional final frame',()=>assert.equal(plan(p,{fps:10,start:1,end:2.25}).count,13));
test('exact second pages',()=>assert.equal(plan(p,{fps:24,end:2}).count,48));
test('invalid options',()=>{for(const o of [{fps:0},{fps:2.5},{width:0},{end:3},{start:2,end:1},{alpha:'yes'}])assert.throws(()=>plan(p,o))});
function canvas(){const ctx={setTransform(){},clearRect(){},fillRect(){},drawImage(){}};return {width:0,height:0,getContext(){return ctx}}}
global.cancelAnimationFrame=()=>{};
test('streamed frames and progress',async()=>{const frames=[],progress=[];await renderFrames(p,{fps:4,start:.5,end:1.1,createCanvas:canvas,encode:async()=>new Blob(['png']),onProgress:x=>progress.push(x.completed)},f=>frames.push(f));assert.deepEqual(frames.map(f=>f.time),[.5,.75,1]);assert.ok(Math.abs(frames[2].duration-.1)<1e-9);assert.deepEqual(progress,[1,2,3])});
test('abort stops delivery',async()=>{const c=new AbortController();let n=0;await assert.rejects(renderFrames(p,{fps:4,signal:c.signal,createCanvas:canvas,encode:async()=>new Blob()},()=>{n++;c.abort()}),{name:'AbortError'});assert.equal(n,1)});
test('reject active untrusted scripts',async()=>{const q={...p,assets:[{id:'a',type:'script',data:'throw Error()'}],layers:[{id:'l',asset:'a',start:0,end:2,keys:[]}]};await assert.rejects(renderFrames(q,{},()=>{}),/scripts ativos/)});
