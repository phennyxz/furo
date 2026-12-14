/* FUR-005F: portable rigid rig templates and pose snapshots. */
(function(g){
'use strict';
const F=typeof module!=='undefined'&&module.exports?require('./player'):g.Furo;
const clone=x=>JSON.parse(JSON.stringify(x)),ok=(v,m)=>{if(!v)throw Error(m)};
function capture(p,root,name,t){
 F.validate(p);ok(typeof name==='string'&&name.trim()&&name.length<=160,'Nome inválido');
 const ids=new Set([root]);ok(p.layers.some(l=>l.id===root),'Raiz ausente');
 let changed=true;while(changed){changed=false;for(const l of p.layers)if(ids.has(l.parent)&&!ids.has(l.id)){ids.add(l.id);changed=true}}
 const layers=p.layers.filter(l=>ids.has(l.id)).map(l=>({...clone(l),parent:ids.has(l.parent)?l.parent:null,transform:F.sample(l.keys,t,{...F.defaults,...l.transform}),keys:[],start:0,end:p.duration}));
 const assets=p.assets.filter(a=>layers.some(l=>l.asset===a.id));ok(assets.every(a=>a.type==='image'),'Rig aceita apenas imagens');
 const controllers=(p.controllers||[]).filter(c=>c.targets.some(id=>ids.has(id))).map(c=>{ok(c.targets.every(id=>ids.has(id)),'Controlador atravessa limite do rig');const v=F.sample(c.keys,t,{value:c.value,valueY:c.valueY??0});const q={...clone(c),value:Math.max(c.min,Math.min(c.max,v.value)),keys:[]};if(c.type==='xy')q.valueY=Math.max(c.minY,Math.min(c.maxY,v.valueY));delete q.zone;return q});
 return {format:'furo-rig',version:1,name,root,assets:clone(assets),layers,controllers}
}
function instantiate(p,rig,id){
 ok(rig?.format==='furo-rig'&&rig.version===1&&Array.isArray(rig.assets)&&Array.isArray(rig.layers)&&Array.isArray(rig.controllers)&&rig.layers.length>0&&rig.layers.length<=256&&rig.assets.length<=256,'Rig inválido');
 ok(rig.assets.every(a=>a.type==='image'),'Recurso não permitido');
 F.validate({format:'furo',version:1,width:64,height:64,duration:p.duration,camera:[],assets:rig.assets,layers:rig.layers,controllers:rig.controllers});
 ok(rig.layers.some(l=>l.id===rig.root&&!l.parent),'Raiz inválida');
 const used=new Set([...p.assets,...p.layers,...(p.controllers||[])].map(x=>x.id));
 const fresh=()=>{const v=id();ok(typeof v==='string'&&v&&!used.has(v),'ID duplicado');used.add(v);return v};
 const am=new Map(rig.assets.map(a=>[a.id,fresh()])),lm=new Map(rig.layers.map(l=>[l.id,fresh()]));
 const assets=rig.assets.map(a=>({...clone(a),id:am.get(a.id)}));
 const layers=rig.layers.map(l=>({...clone(l),id:lm.get(l.id),asset:am.get(l.asset),parent:l.parent?lm.get(l.parent):null,start:0,end:p.duration,keys:[]}));
 const cm=new Map(rig.controllers.map(c=>[c.id,fresh()]));
 for(const l of layers)if(l.mesh)for(const b of l.mesh.bindings)b.controller=cm.get(b.controller);
 const controllers=rig.controllers.map(c=>{const q={...clone(c),id:cm.get(c.id),targets:c.targets.map(x=>lm.get(x)),keys:[]};delete q.zone;return q});
 const next={...p,assets:[...p.assets,...assets],layers:[...p.layers,...layers],controllers:[...(p.controllers||[]),...controllers]};F.validate(next);return {project:next,root:lm.get(rig.root)}
}
function pose(p,name,t){
 ok(typeof name==='string'&&name.trim()&&name.length<=160,'Nome inválido');
 return {name,layers:p.layers.filter(l=>p.assets.some(a=>a.id===l.asset&&a.type==='image')).map(l=>({id:l.id,...F.sample(l.keys,t,F.defaults&&{...F.defaults,...l.transform})})),controllers:(p.controllers||[]).map(c=>({id:c.id,...F.sample(c.keys,t,{value:c.value,valueY:c.valueY??0})}))}
}
function applyPose(p,snapshot,t){
 ok(Number.isFinite(t)&&t>=0&&t<=p.duration&&Array.isArray(snapshot?.layers)&&Array.isArray(snapshot?.controllers),'Pose inválida');
 const next=clone(p),put=(keys,values)=>{const i=keys.findIndex(k=>Math.abs(k.time-t)<1e-6),k={...values,time:t,easing:'linear'};if(i<0)keys.push(k);else keys[i]=k;keys.sort((a,b)=>a.time-b.time)};
 for(const s of snapshot.layers){const l=next.layers.find(l=>l.id===s.id);ok(l,'Camada da pose ausente');const v={};for(const k of Object.keys(F.defaults)){ok(Number.isFinite(s[k]),'Transformação inválida');v[k]=s[k]}put(l.keys,v)}
 for(const s of snapshot.controllers){const c=(next.controllers||[]).find(c=>c.id===s.id);ok(c&&Number.isFinite(s.value),'Controlador da pose ausente ou inválido');const v={value:Math.max(c.min,Math.min(c.max,s.value))};if(c.type==='xy'){ok(Number.isFinite(s.valueY),'Valor Y inválido');v.valueY=Math.max(c.minY,Math.min(c.maxY,s.valueY))}put(c.keys,v)}
 F.validate(next);return next
}
const api={capture,instantiate,pose,applyPose};if(typeof module!=='undefined'&&module.exports)module.exports=api;else F.RigLibrary=api;
})(typeof window!=='undefined'?window:globalThis);
