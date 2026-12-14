const test=require('node:test'),assert=require('node:assert/strict');
const {Mixer,selectTracks,scheduleTrack}=require('../js/filmepage-audio');
const track={file:'a',name:'A',startMs:1000,sourceOffsetMs:500,durationMs:2000,volume:.5};
test('schedule before, within and after track',()=>{assert.deepEqual(scheduleTrack(track,0),{delay:1,offset:.5,duration:2});assert.deepEqual(scheduleTrack(track,1500),{delay:0,offset:1,duration:1.5});assert.equal(scheduleTrack(track,3000),null)});
test('select alternatives without mixing',()=>{const ts=[{file:'a',group:'dialogue'},{file:'b',group:'dialogue'},{file:'c'}];assert.deepEqual(selectTracks(ts).map(t=>t.file),['a','c']);assert.deepEqual(selectTracks(ts,{dialogue:'b'}).map(t=>t.file),['b','c'])});
function fixture(maxAudioBytes=100000){
 const calls=[],gains=[];const ctx={state:'suspended',currentTime:10,destination:{},createGain(){const g={gain:{value:1},connect(){},disconnect(){}};gains.push(g);return g},createBufferSource(){return {connect(){},disconnect(){},start(...args){calls.push(args)},stop(){calls.push('stop')}}},async decodeAudioData(){return {length:1000,numberOfChannels:2,duration:3}},async resume(){this.state='running'},async close(){this.state='closed'}};
 const mixer=new Mixer({maxAudioBytes,createContext:()=>ctx});const archive={manifest:{audio:[track]},async read(){return new Uint8Array([1,2])}};return {mixer,archive,calls,gains,ctx}
}
test('verified preparation, scheduling, volume and restart',async()=>{const f=fixture();await f.mixer.prepare(f.archive);await f.mixer.unlock();f.mixer.start(1500);assert.deepEqual(f.calls[0],[10,1,1.5]);f.mixer.setVolume(.6);assert.equal(f.gains[0].gain.value,.6);f.mixer.setTrackVolume('a',.4);assert.equal(f.gains[1].gain.value,.2);f.mixer.stop();assert.equal(f.calls.at(-1),'stop');f.mixer.start(0);assert.deepEqual(f.calls.at(-1),[11,.5,2]);f.mixer.dispose();assert.equal(f.mixer.decodedBytes,0)});
test('reject decoded budget excess',async()=>{const f=fixture(100);await assert.rejects(f.mixer.prepare(f.archive),/orçamento/);assert.equal(f.mixer.decodedBytes,0)});
test('reject failed integrity read',async()=>{const f=fixture();f.archive.read=async()=>{throw Error('SHA-256')};await assert.rejects(f.mixer.prepare(f.archive),/SHA-256/);assert.equal(f.mixer.context,null)});
