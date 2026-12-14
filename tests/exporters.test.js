const test=require('node:test'),assert=require('node:assert/strict');
const {atlasPlan,moduleSource}=require('../js/exporters');
const p={format:'furo',version:1,width:960,height:540,duration:2,assets:[],layers:[],camera:[]};
test('atlas multiple pages',()=>assert.deepEqual(atlasPlan({width:640,height:360,count:60},{columns:4,maxSide:2048}),{columns:3,rows:5,capacity:15,pages:4}));
test('pixel budget',()=>{const l=atlasPlan({width:1920,height:1080,count:60},{columns:4,maxSide:8192});assert.ok(l.capacity*1920*1080<=16777216)});
test('small sequence',()=>assert.equal(atlasPlan({width:640,height:360,count:2}).capacity,2));
test('oversize rejected',()=>assert.throws(()=>atlasPlan({width:4096,height:4096,count:1},{maxSide:2048})));
test('module preserves project and disables scripts',async()=>{const src=moduleSource(p);const mod=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));assert.deepEqual(mod.project,p);let opts;global.Furo={Player:class{constructor(c,o){opts=o;this.errors=[]}async load(){}}};try{await mod.createPlayer({}, {trustedScripts:true});assert.equal(opts.trustedScripts,false)}finally{delete global.Furo}});
