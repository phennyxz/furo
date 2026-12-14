const test=require('node:test'),assert=require('node:assert/strict'),F=require('../js/player'),L=require('../js/rig-library');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
function fixture(){return {format:'furo',version:1,width:64,height:64,duration:2,camera:[],assets:[{id:'a',type:'image',data:'data:image/png;base64,AA=='}],layers:[{id:'l',asset:'a',start:0,end:2,keys:[],mesh:{cols:1,rows:1,bindings:[{controller:'c',pivotX:0,pivotY:0,weights:[0,1,.5,0]}]}}],controllers:[{id:'c',type:'slider',angle:0,min:0,max:20,value:10,targets:['l'],keys:[]}]}}
test('regular triangulation',()=>{const g=F.meshGrid(8,8);assert.equal(g.vertices.length,81);assert.equal(g.triangles.length,128);assert.throws(()=>F.meshGrid(25,1))});
test('weighted translation and no double rigid transform',()=>{const p=fixture();F.validate(p);const q=F.meshPoints(p.layers[0],p.controllers,0,100,100);near(q[0].x,0);near(q[1].x,110);near(q[2].x,5);near(F.rigAt(p,0).get('l').matrix[4],0)});
test('rotation around mesh pivot',()=>{const p=fixture();Object.assign(p.controllers[0],{type:'lever',min:0,max:90,value:90});const q=F.meshPoints(p.layers[0],p.controllers,0,100,100);near(q[1].x,0);near(q[1].y,100)});
test('polygon feathering',()=>{const w=F.meshWeights(4,4,[{x:.1,y:.1},{x:.9,y:.1},{x:.9,y:.9},{x:.1,y:.9}],.3);assert.equal(w[0],0);near(w[12],1);near(w[6],.5)});
test('invalid weights rejected',()=>{const p=fixture();p.layers[0].mesh.bindings[0].weights[0]=2;assert.throws(()=>F.validate(p),/Influência/)});
test('portable rig preserves mesh bindings',()=>{const p=fixture(),r=L.capture(p,'l','Mesh',0);let i=0;const q=L.instantiate(p,r,()=> 'new'+(++i));assert.equal(q.project.layers[1].mesh.bindings[0].controller,q.project.controllers[1].id);F.validate(q.project)});
