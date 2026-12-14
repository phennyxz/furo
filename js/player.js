/* Furo player: no dependencies; declarative rendering, optional trusted scripts. */
(function(g){'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const defaults={x:0,y:0,scaleX:1,scaleY:1,rotation:0,opacity:1};
function sample(keys,t,base={}){const k=[...(keys||[])].sort((a,b)=>a.time-b.time);if(!k.length)return {...base};const result={...base};for(const p of Object.keys(base)){const list=k.filter(x=>Number.isFinite(x[p]));if(!list.length)continue;let a=list[0],b=list.at(-1);if(t<=a.time){result[p]=a[p];continue}if(t>=b.time){result[p]=b[p];continue}for(let i=1;i<list.length;i++)if(list[i].time>=t){a=list[i-1];b=list[i];break}let f=(t-a.time)/(b.time-a.time||1);if(b.easing==='hold')f=0;else if(b.easing==='smooth')f=f*f*(3-2*f);result[p]=a[p]+(b[p]-a[p])*f}return result}
function frameAt(l,t){const s=l.sheet||{},frames=s.frames?.length?s.frames:[0];let i=Math.floor(Math.max(0,t-l.start)*(s.fps||1));i=s.loop===false?Math.min(i,frames.length-1):i%frames.length;return frames[i]}

// Rigid rig: local transforms, parent chains and additive animated controllers.
const identity=()=>[1,0,0,1,0,0];
function mul(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]]}
function matrix(s,p={x:0,y:0}){const a=s.rotation*Math.PI/180,c=Math.cos(a),n=Math.sin(a),m=[c*s.scaleX,n*s.scaleX,-n*s.scaleY,c*s.scaleY,0,0];m[4]=s.x+p.x-m[0]*p.x-m[2]*p.y;m[5]=s.y+p.y-m[1]*p.x-m[3]*p.y;return m}
function validateRig(p){
 const layers=new Map(p.layers.map(l=>[l.id,l])),images=new Set(p.assets.filter(a=>a.type==='image').map(a=>a.id)),ids=new Set();
 const finite=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e7;
 for(const l of p.layers){
  if(l.pivot!==undefined&&(!images.has(l.asset)||!l.pivot||![l.pivot.x,l.pivot.y].every(finite)))throw Error('Pivô inválido');
  if(l.parent!=null&&(!images.has(l.asset)||!layers.has(l.parent)||!images.has(layers.get(l.parent).asset)))throw Error('Pai inválido');
  const seen=new Set([l.id]);let n=l;while(n.parent!=null){if(seen.has(n.parent))throw Error('Ciclo no rig');seen.add(n.parent);n=layers.get(n.parent);if(!n||seen.size>64)throw Error('Hierarquia inválida ou profunda')}
 }
 if(p.controllers===undefined)return;
 if(!Array.isArray(p.controllers)||p.controllers.length>256)throw Error('Controladores inválidos');
 for(const c of p.controllers){
  if(!c||typeof c.id!=='string'||ids.has(c.id)||!['lever','slider','xy'].includes(c.type)||!Array.isArray(c.targets)||!c.targets.length||new Set(c.targets).size!==c.targets.length||!c.targets.every(id=>layers.has(id)&&images.has(layers.get(id).asset))||!Array.isArray(c.keys)||c.keys.length>10000)throw Error('Controlador inválido');
  ids.add(c.id);
  if(![c.min,c.max,c.value].every(finite)||c.min>c.max||c.value<c.min||c.value>c.max)throw Error('Limites inválidos');
  if(c.type==='slider'&&(!finite(c.angle)))throw Error('Eixo inválido');
  if(c.type==='xy'&&(![c.minY,c.maxY,c.valueY].every(finite)||c.minY>c.maxY||c.valueY<c.minY||c.valueY>c.maxY))throw Error('Limites Y inválidos');
  if(c.keys.some(k=>!k||!finite(k.time)||k.time<0||!finite(k.value)||(c.type==='xy'&&!finite(k.valueY))))throw Error('Keyframe de controlador inválido');
  if(c.zone!==undefined&&(!Array.isArray(c.zone)||c.zone.length<3||c.zone.length>128||!c.zone.every(q=>q&&finite(q.x)&&finite(q.y))))throw Error('Zona inválida');
 }
}
function rigAt(p,t){
 const layers=new Map(p.layers.map(l=>[l.id,l])),states=new Map(),world=new Map();
 for(const l of p.layers)states.set(l.id,sample(l.keys,t,{...defaults,...l.transform}));
 for(const c of p.controllers||[]){
  const v=sample(c.keys,t,{value:c.value,valueY:c.valueY??0}),x=clamp(v.value,c.min,c.max),y=c.type==='xy'?clamp(v.valueY,c.minY,c.maxY):0;
  for(const id of c.targets){const s=states.get(id);if(!s||layers.get(id).mesh?.bindings.some(b=>b.controller===c.id))continue;if(c.type==='lever')s.rotation+=x;else if(c.type==='slider'){const a=c.angle*Math.PI/180;s.x+=x*Math.cos(a);s.y+=x*Math.sin(a)}else{s.x+=x;s.y+=y}}
 }
 function resolve(id){if(world.has(id))return world.get(id);const l=layers.get(id),s=states.get(id),local=matrix(s,l.pivot),parent=l.parent?resolve(l.parent):null;const result={matrix:parent?mul(parent.matrix,local):local,opacity:clamp(s.opacity,0,1)*(parent?parent.opacity:1),state:s};world.set(id,result);return result}
 for(const l of p.layers)resolve(l.id);return world
}
function contains(poly,x,y){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside}return inside}


function meshGrid(cols,rows){if(![cols,rows].every(n=>Number.isInteger(n)&&n>=1&&n<=24))throw Error('Grade inválida');const vertices=[],triangles=[];for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++)vertices.push({x:x/cols,y:y/rows});for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const a=y*(cols+1)+x,b=a+1,c=a+cols+1,d=c+1;triangles.push([a,b,d],[a,d,c])}return {vertices,triangles}}
function validateMeshes(p){const controllers=new Map((p.controllers||[]).map(c=>[c.id,c]));for(const l of p.layers){if(!l.mesh)continue;const m=l.mesh;meshGrid(m.cols,m.rows);if(p.assets.find(a=>a.id===l.asset)?.type!=='image'||!Array.isArray(m.bindings)||m.bindings.length>32)throw Error('Malha inválida');const ids=new Set();for(const b of m.bindings){if(!b||ids.has(b.controller)||!controllers.get(b.controller)?.targets.includes(l.id)||!Array.isArray(b.weights)||b.weights.length!==(m.cols+1)*(m.rows+1)||!b.weights.every(w=>Number.isFinite(w)&&w>=0&&w<=1)||![b.pivotX,b.pivotY].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error('Influência inválida');ids.add(b.controller)}}}
function meshPoints(l,controllers,t,w,h){const m=l.mesh,grid=meshGrid(m.cols,m.rows),byId=new Map(controllers.map(c=>[c.id,c]));return grid.vertices.map((v,i)=>{const x=v.x*w,y=v.y*h;let dx=0,dy=0,total=0;for(const b of m.bindings){const weight=b.weights[i],c=byId.get(b.controller);if(!weight||!c)continue;const s=sample(c.keys,t,{value:c.value,valueY:c.valueY??0}),n=clamp(s.value,c.min,c.max);let tx=0,ty=0;if(c.type==='lever'){const a=n*Math.PI/180,px=b.pivotX*w,py=b.pivotY*h,ox=x-px,oy=y-py;tx=px+ox*Math.cos(a)-oy*Math.sin(a)-x;ty=py+ox*Math.sin(a)+oy*Math.cos(a)-y}else if(c.type==='slider'){const a=c.angle*Math.PI/180;tx=n*Math.cos(a);ty=n*Math.sin(a)}else{tx=n;ty=clamp(s.valueY,c.minY,c.maxY)}dx+=tx*weight;dy+=ty*weight;total+=weight}return {x:x+dx/Math.max(1,total),y:y+dy/Math.max(1,total)}})}
function meshWeights(cols,rows,poly,falloff=0){return meshGrid(cols,rows).vertices.map(v=>{if(!contains(poly,v.x,v.y))return 0;if(!falloff)return 1;let d=Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],x=b.x-a.x,y=b.y-a.y,k=clamp(((v.x-a.x)*x+(v.y-a.y)*y)/(x*x+y*y||1),0,1);d=Math.min(d,Math.hypot(v.x-a.x-k*x,v.y-a.y-k*y))}return clamp(d/falloff,0,1)})}
function drawMesh(c,im,l,controllers,t,sx,sy,w,h){const grid=meshGrid(l.mesh.cols,l.mesh.rows),pts=meshPoints(l,controllers,t,w,h);for(const tri of grid.triangles){const [a,b,d]=tri.map(i=>({x:grid.vertices[i].x*w,y:grid.vertices[i].y*h})),[u,v,z]=tri.map(i=>pts[i]);const bx=b.x-a.x,by=b.y-a.y,dx=d.x-a.x,dy=d.y-a.y,det=bx*dy-by*dx;if(!det)continue;const A=((v.x-u.x)*dy-(z.x-u.x)*by)/det,B=((v.y-u.y)*dy-(z.y-u.y)*by)/det,C=((z.x-u.x)*bx-(v.x-u.x)*dx)/det,D=((z.y-u.y)*bx-(v.y-u.y)*dx)/det;c.save();try{c.beginPath();c.moveTo(u.x,u.y);c.lineTo(v.x,v.y);c.lineTo(z.x,z.y);c.closePath();c.clip();c.transform(A,B,C,D,u.x-A*a.x-C*a.y,u.y-B*a.x-D*a.y);c.drawImage(im,sx,sy,w,h,0,0,w,h)}finally{c.restore()}}}


/* FUR-005H: ordered takes on a shared production clock. */
function validateSequence(p){
 if(p.sequence===undefined)return;
 const s=p.sequence, text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=160, finite=Number.isFinite;
 if(!s||!Array.isArray(s.scenes)||!s.scenes.length||s.scenes.length>256||!Array.isArray(s.takes)||!s.takes.length||s.takes.length>512)throw Error('Sequência inválida');
 const sceneIds=new Set(),takeIds=new Set(),visualIds=new Set(p.layers.filter(l=>p.assets.find(a=>a.id===l.asset)?.type!=='audio').map(l=>l.id));
 for(const scene of s.scenes){if(!scene||!text(scene.id)||!text(scene.name)||sceneIds.has(scene.id))throw Error('Cena inválida');sceneIds.add(scene.id)}
 let end=0;
 for(const [i,t] of s.takes.entries()){
  if(!t||!text(t.id)||takeIds.has(t.id)||!text(t.name)||!sceneIds.has(t.sceneId)||!finite(t.start)||!finite(t.end)||t.start!==end||t.end<=t.start||t.end>p.duration)throw Error('Tomadas devem cobrir a produção sem lacunas ou sobreposição');
  takeIds.add(t.id);end=t.end;
  const q=t.transition;if(!q||!['cut','fade','dissolve','slide'].includes(q.type)||!finite(q.duration)||q.duration<0||q.duration>t.end-t.start+1e-9||(q.type==='cut'?q.duration!==0:q.duration<=0)||(!i&&q.type!=='cut'))throw Error('Transição inválida');
  if(t.camera!==undefined&&(!Array.isArray(t.camera)||t.camera.length>10000||t.camera.some(k=>!k||!finite(k.time)||k.time<0||['x','y','zoom'].some(a=>k[a]!==undefined&&(!finite(k[a])||(a==='zoom'&&k[a]<=0))))))throw Error('Câmera da tomada inválida');
  if(t.layerIds!==undefined&&(!Array.isArray(t.layerIds)||new Set(t.layerIds).size!==t.layerIds.length||!t.layerIds.every(id=>visualIds.has(id))))throw Error('Camadas da tomada inválidas')
 }
 if(end!==p.duration)throw Error('Sequência não cobre a duração da produção')
}
function takeAt(p,t){const list=p.sequence?.takes;if(!list?.length)return null;return list.find(q=>t>=q.start&&t<q.end)|| (t>=p.duration?list.at(-1):list[0])}
function cameraAt(p,t){return sample(takeAt(p,t)?.camera??p.camera,t,{x:0,y:0,zoom:1})}
function transitionAt(p,t){const take=takeAt(p,t),q=take?.transition;if(!q||q.type==='cut'||t>=take.start+q.duration)return null;const list=p.sequence.takes,i=list.indexOf(take);if(i<1)return null;const previous=list[i-1],outTime=Math.max(previous.start,previous.end-Math.min(1e-7,(previous.end-previous.start)/2));return {type:q.type,progress:clamp((t-take.start)/q.duration,0,1),outTime}}
function initSequence(p,sceneId,takeId){if(p.sequence)return p.sequence;return {scenes:[{id:sceneId,name:'Cena 1'}],takes:[{id:takeId,sceneId,name:'Tomada 1',start:0,end:p.duration,transition:{type:'cut',duration:0}}]}}
function splitTake(p,time,id){const s=JSON.parse(JSON.stringify(p.sequence)),i=s.takes.findIndex(t=>time>t.start&&time<t.end);if(i<0)throw Error('Posicione o cursor dentro de uma tomada');const t=s.takes[i],next={...JSON.parse(JSON.stringify(t)),id,name:'Tomada '+(s.takes.length+1),start:time,transition:{type:'cut',duration:0}};t.end=time;if(t.transition.duration>t.end-t.start)t.transition.duration=t.end-t.start;s.takes.splice(i+1,0,next);validateSequence({...p,sequence:s});return s}
function resizeSequence(p,duration){if(!p.sequence)return undefined;const s=JSON.parse(JSON.stringify(p.sequence)),last=s.takes.at(-1);if(duration<=last.start)throw Error('Remova tomadas finais antes de reduzir a duração');last.end=duration;if(last.transition.duration>last.end-last.start)last.transition.duration=last.end-last.start;validateSequence({...p,duration,sequence:s});return s}

function validate(p){if(!p||p.format!=='furo'||p.version!==1||!Array.isArray(p.assets)||!Array.isArray(p.layers)||!Array.isArray(p.camera)||!Number.isFinite(p.duration)||p.duration<=0||p.duration>3600||![p.width,p.height].every(x=>Number.isInteger(x)&&x>=64&&x<=4096))throw Error('Projeto Furo inválido');const ids=new Set();for(const a of p.assets){if(typeof a.id!=='string'||ids.has(a.id)||!['image','audio','script'].includes(a.type)||typeof a.data!=='string')throw Error('Recurso inválido');if(a.type==='image'&&!/^data:image\/(png|jpeg|webp);base64,/i.test(a.data)||a.type==='audio'&&!/^data:audio\/[\w.+-]+;base64,/i.test(a.data))throw Error('Formato de recurso inválido');ids.add(a.id)}const layerIds=new Set();for(const l of p.layers){if(!ids.has(l.asset)||typeof l.id!=='string'||layerIds.has(l.id)||!Number.isFinite(l.start)||!Number.isFinite(l.end)||l.start<0||l.end<l.start||!Array.isArray(l.keys))throw Error('Camada inválida');layerIds.add(l.id)}validateRig(p);validateMeshes(p);validateSequence(p);return p}
class Player{constructor(canvas,{trustedScripts=false,onFrame=()=>{},onEnd=()=>{},createCanvas=()=>document.createElement('canvas')}={}){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.trustedScripts=trustedScripts;this.onFrame=onFrame;this.onEnd=onEnd;this.time=0;this.playing=false;this.loop=false;this.media=new Map();this.scripts=new Map();this.raf=0;this.generation=0;this.errors=[];this.createCanvas=createCanvas;this.transitionCanvases=[]}
async load(p){validate(p);this.pause();this.releaseTransitions();const gen=++this.generation;this.project=p;this.canvas.width=p.width;this.canvas.height=p.height;this.media.clear();this.scripts.clear();this.errors=[];await Promise.all(p.assets.map(async a=>{try{if(a.type==='image'){const im=new Image();im.src=a.data;await im.decode();if(gen===this.generation)this.media.set(a.id,im)}else if(a.type==='audio'){if(gen===this.generation)this.media.set(a.id,new Audio(a.data))}else if(this.trustedScripts){const fn=new Function('ctx','time','width','height','layer','state','"use strict";\n'+a.data);if(gen===this.generation)this.scripts.set(a.id,fn)}}catch(e){if(gen===this.generation)this.errors.push(a.name+': '+e.message)}}));if(gen!==this.generation)return;this.seek(0)}
renderScene(t,{alpha=false,ctx=this.ctx}={}){if(!this.project)return;const p=this.project,c=ctx,take=takeAt(p,t); c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,p.width,p.height);if(!alpha){c.fillStyle=p.background||'#000000';c.fillRect(0,0,p.width,p.height);}const cam=cameraAt(p,t),rig=rigAt(p,t);for(const l of p.layers){if(l.hidden||t<l.start||t>l.end||(take&&t>=l.end&&t<p.duration)||(take?.layerIds&&!take.layerIds.includes(l.id)))continue;const a=p.assets.find(a=>a.id===l.asset);if(!a||a.type==='audio')continue;const pose=rig.get(l.id),s=pose.state;c.save();try{const z=Math.max(.01,cam.zoom),d=l.parallax??1;c.translate(p.width/2,p.height/2);c.scale(z,z);c.translate(-p.width/2-cam.x*d,-p.height/2-cam.y*d);c.transform(...pose.matrix);c.globalAlpha=pose.opacity;if(a.type==='image'){const im=this.media.get(a.id);if(im){const sh=l.sheet;if(sh?.enabled){const cols=Math.max(1,sh.cols|0),rows=Math.max(1,sh.rows|0),margin=Math.max(0,sh.margin||0),gap=Math.max(0,sh.gap||0),w=(im.width-2*margin-gap*(cols-1))/cols,h=(im.height-2*margin-gap*(rows-1))/rows,f=clamp(frameAt(l,t),0,cols*rows-1);if(w>0&&h>0){const sx=margin+(f%cols)*(w+gap),sy=margin+Math.floor(f/cols)*(h+gap);if(l.mesh)drawMesh(c,im,l,p.controllers||[],t,sx,sy,w,h);else c.drawImage(im,sx,sy,w,h,0,0,w,h)}}else if(l.mesh)drawMesh(c,im,l,p.controllers||[],t,0,0,im.width,im.height);else c.drawImage(im,0,0)}}else if(this.scripts.has(a.id))this.scripts.get(a.id)(c,t-l.start,p.width,p.height,l,s)}catch(e){if(!this.errors.includes(e.message))this.errors.push(e.message)}finally{c.restore()}}}

releaseTransitions(){for(const canvas of this.transitionCanvases)canvas.width=canvas.height=1;this.transitionCanvases=[]}
transitionCanvas(i){const p=this.project;let canvas=this.transitionCanvases[i];if(!canvas){canvas=this.createCanvas();this.transitionCanvases[i]=canvas}if(canvas.width!==p.width)canvas.width=p.width;if(canvas.height!==p.height)canvas.height=p.height;return canvas}
render(t=this.time,{alpha=false}={}){
 if(!this.project)return;const p=this.project,c=this.ctx,q=transitionAt(p,t);
 if(!q)this.renderScene(t,{alpha});
 else if(q.type==='fade'){
  const u=q.progress;this.renderScene(u<.5?q.outTime:t,{alpha});c.save();try{c.globalAlpha=u<.5?u*2:(1-u)*2;c.fillStyle='#000000';c.fillRect(0,0,p.width,p.height)}finally{c.restore()}
 }else{
  const a=this.transitionCanvas(0),b=this.transitionCanvas(1);this.renderScene(q.outTime,{alpha,ctx:a.getContext('2d')});this.renderScene(t,{alpha,ctx:b.getContext('2d')});c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,p.width,p.height);
  c.save();try{if(q.type==='dissolve'){c.globalAlpha=1-q.progress;c.drawImage(a,0,0);c.globalCompositeOperation='lighter';c.globalAlpha=q.progress;c.drawImage(b,0,0)}else{const x=Math.round(p.width*q.progress);c.drawImage(a,-x,0);c.drawImage(b,p.width-x,0)}}finally{c.restore()}
 }
 this.onFrame(t)
}
syncAudio(force=false){if(!this.project)return;for(const l of this.project.layers){const a=this.project.assets.find(a=>a.id===l.asset);if(a?.type!=='audio')continue;let el=this.media.get(l.id);if(!el){el=new Audio(a.data);this.media.set(l.id,el)}const active=!l.hidden&&this.time>=l.start&&this.time<l.end;el.volume=clamp(l.volume??1,0,1);if(active){const t=this.time-l.start;if(force||Math.abs(el.currentTime-t)>.3){try{el.currentTime=t}catch{}}if(this.playing&&el.paused)el.play().catch(()=>{});else if(!this.playing)el.pause()}else el.pause()}}
seek(t){if(!this.project)return;this.time=clamp(Number(t)||0,0,this.project.duration);this.origin=performance.now()-this.time*1000;this.render();this.syncAudio(true)}
play(){if(!this.project||this.playing)return;if(this.time>=this.project.duration)this.seek(0);this.playing=true;this.origin=performance.now()-this.time*1000;this.syncAudio(true);const tick=now=>{if(!this.playing)return;this.time=(now-this.origin)/1000;if(this.time>=this.project.duration){if(this.loop){this.seek(0)}else{this.time=this.project.duration;this.pause();this.render();this.onEnd();return}}this.render();this.syncAudio();this.raf=requestAnimationFrame(tick)};this.raf=requestAnimationFrame(tick)}
pause(){this.playing=false;cancelAnimationFrame(this.raf);for(const a of this.media.values())if(typeof a.pause==='function')a.pause()}
stop(){this.pause();this.seek(0)}setLoop(v){this.loop=!!v}}
g.Furo={Player,sample,frameAt,validate,defaults,rigAt,validateRig,matrix,mul,contains,meshGrid,meshPoints,meshWeights,validateMeshes,validateSequence,takeAt,cameraAt,transitionAt,initSequence,splitTake,resizeSequence};if(typeof module!=='undefined')module.exports=g.Furo;
})(typeof window!=='undefined'?window:globalThis);
