const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../js/player');
function project(){return {format:'furo',version:1,width:64,height:64,duration:2,camera:[],assets:[{id:'a',type:'image',data:'data:image/png;base64,AA=='}],layers:[{id:'body',asset:'a',start:0,end:2,keys:[],transform:{x:10,y:0}},{id:'arm',asset:'a',start:0,end:2,keys:[],parent:'body',pivot:{x:0,y:0},transform:{x:5,y:0}}]}}
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8);
test('legacy identity and hierarchy',()=>{const p=project();F.validate(p);close(F.rigAt(p,0).get('arm').matrix[4],15);p.layers[0].transform.rotation=90;const m=F.rigAt(p,0).get('arm').matrix;close(m[4],10);close(m[5],5)});
test('pivot remains fixed under rotation',()=>{const m=F.matrix({...F.defaults,rotation:90},{x:5,y:2});close(m[0]*5+m[2]*2+m[4],5);close(m[1]*5+m[3]*2+m[5],2)});
test('animated slider clamps to limits',()=>{const p=project();p.controllers=[{id:'c',type:'slider',targets:['arm'],min:0,max:8,value:0,angle:90,keys:[{time:0,value:0},{time:2,value:20}]}];F.validate(p);close(F.rigAt(p,1).get('arm').matrix[5],8)});
test('lever and xy compose',()=>{const p=project();p.controllers=[{id:'c',type:'lever',targets:['arm'],min:-90,max:90,value:90,keys:[]},{id:'d',type:'xy',targets:['arm'],min:-10,max:10,value:2,minY:-10,maxY:10,valueY:3,keys:[]}];F.validate(p);const m=F.rigAt(p,0).get('arm').matrix;close(m[1],1);close(m[4],17);close(m[5],3)});
test('reject cycle and missing controller target',()=>{const p=project();p.layers[0].parent='arm';assert.throws(()=>F.validate(p),/Ciclo/);delete p.layers[0].parent;p.controllers=[{id:'c',type:'lever',targets:['missing'],min:0,max:1,value:0,keys:[]}];assert.throws(()=>F.validate(p),/Controlador/)});
test('polygon inclusion',()=>{const poly=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];assert.equal(F.contains(poly,5,5),true);assert.equal(F.contains(poly,15,5),false)});
