'use strict';
const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID?.()||Math.random().toString(36).slice(2),blank=()=>({format:'furo',version:1,name:'Nova animação',width:960,height:540,duration:10,background:'#242936',assets:[],layers:[],camera:[]});let p=blank(),selected=null,drag=null;const status=s=>$('status').textContent=s;
const player=new Furo.Player($('canvas'),{onFrame:t=>{ $('seek').value=t;$('clock').value=t.toFixed(2)+' / '+p.duration.toFixed(2)+' s';document.querySelectorAll('.playhead').forEach(e=>e.style.left=100*t/p.duration+'%');$('play').textContent=player.playing?'Ⅱ Pausar':'▶ Reproduzir';if(!player.playing)rigOverlay(t)},onEnd:()=>status('Animação concluída')});
const asset=id=>p.assets.find(a=>a.id===id),layer=()=>p.layers.find(l=>l.id===selected),keys=()=>selected==='camera'?takeCamera():layer()?.keys;function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function field(root,label,value,change,type='text',opts={}){const l=document.createElement('label');l.textContent=label;let i=document.createElement(type==='select'?'select':'input');if(type==='select'){for(const v of opts.values){const o=document.createElement('option');o.value=v;o.textContent=v;i.append(o)}}else i.type=type;for(const [k,v] of Object.entries(opts))if(k!=='values')i[k]=v;if(type==='checkbox')i.checked=!!value;else i.value=value??'';i.onchange=()=>{let v=type==='checkbox'?i.checked:type==='number'?Number(i.value):i.value;if(type==='number'&&(!i.value||!i.checkValidity()||!Number.isFinite(v))){i.value=value;return}change(v);checkpoint()};l.append(i);root.append(l);return i}function button(root,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=async e=>{try{await fn(e)}finally{checkpoint()}};root.append(b);return b}function refresh(){library();layers();inspector();tracks();poseLibrary();sequencePanel();player.render();checkpoint()}
async function reload(t=0){await player.load(p);player.seek(t);refresh();status(player.errors.length?player.errors.join('; '):'Projeto carregado')}

const history=new Furo.WorkHistory.History(), recovery=new Furo.WorkHistory.Recovery();
let draftId=uid(),historyBusy=false,historyReady=false,autosaveTimer=null,lastSaved=null,saveQueue=Promise.resolve(),recoveryEpoch=0;
function historyButtons(){$('undo').disabled=historyBusy||!history.canUndo;$('redo').disabled=historyBusy||!history.canRedo}
function recoveryStatus(s){$('recoveryStatus').textContent=s}
function queueSave(json,id,label){
 saveQueue=saveQueue.catch(()=>{}).then(async()=>{try{await recovery.save(id,json,label);if(id===draftId){lastSaved=json;recoveryStatus('Cópia local: '+new Date().toLocaleTimeString())}}catch(e){if(id===draftId)recoveryStatus('Falha no autosave: '+e.message+' — salve o .furo manualmente')}});return saveQueue
}
function scheduleRecovery(json){
 clearTimeout(autosaveTimer);if(json===lastSaved)return;
 const id=draftId,label=p.name||'Rascunho';recoveryStatus('Alterações aguardando cópia local');
 autosaveTimer=setTimeout(()=>{autosaveTimer=null;queueSave(json,id,label)},800)
}
function checkpoint(){
 if(!historyReady||historyBusy)return;const json=JSON.stringify(p);
 if(json!==history.current){history.record(json);historyButtons();scheduleRecovery(json)}
}
async function restoreHistory(direction){
 if(historyBusy)return;checkpoint();const json=history[direction]();if(json===null)return;
 historyBusy=true;historyButtons();player.pause();const t=player.time;
 try{p=Furo.validate(JSON.parse(json));selected=null;drag=null;rigMode=null;meshMode=null;projectFields();await reload(Math.min(t,p.duration));scheduleRecovery(JSON.stringify(p))}
 catch(e){history.reset();status('Histórico inválido: '+e.message)}
 finally{historyBusy=false;historyButtons()}
}
function newWork(){
 // Preserve the departing draft; new projects never overwrite a previous recovery ID.
 if(historyReady&&history.current!==null){clearTimeout(autosaveTimer);autosaveTimer=null;const json=JSON.stringify(p);if(json!==lastSaved)queueSave(json,draftId,p.name)}
 draftId=uid();lastSaved=null;history.reset();historyButtons()
}
async function recoveryPanel(){
 const epoch=++recoveryEpoch,root=$('recoveryList');root.replaceChildren();
 try{await saveQueue;const list=await recovery.list();if(epoch!==recoveryEpoch)return;
 for(const item of list){const row=document.createElement('div');row.className='actions';const label=document.createElement('span');label.textContent=item.label+' · '+new Date(item.updated).toLocaleString();row.append(label);
 button(row,'Recuperar',async()=>{if(historyBusy||!confirm('Abrir esta cópia? O projeto atual será preservado como outro rascunho quando possível.'))return;try{const saved=await recovery.get(item.id);if(!saved)throw Error('Cópia não encontrada');const next=Furo.validate(JSON.parse(saved.json));newWork();player.pause();p=next;selected=null;drag=null;rigMode=null;meshMode=null;projectFields();await reload();status('Cópia recuperada em novo rascunho')}catch(e){status(e.message)}});
 button(row,'Baixar',async()=>{try{const saved=await recovery.get(item.id);if(!saved)throw Error('Cópia não encontrada');download('recuperacao.furo',saved.json,'application/json')}catch(e){status(e.message)}});
 button(row,'Excluir',async()=>{if(!confirm('Excluir definitivamente esta cópia local?'))return;try{if(item.id===draftId){clearTimeout(autosaveTimer);autosaveTimer=null;lastSaved=null;draftId=uid()}await saveQueue;await recovery.remove(item.id);await recoveryPanel()}catch(e){status(e.message)}});root.append(row)}
 if(!list.length)root.textContent='Nenhuma cópia local.';
 }catch(e){if(epoch===recoveryEpoch)root.textContent='Recuperação indisponível: '+e.message}
}
$('undo').onclick=()=>restoreHistory('undo');$('redo').onclick=()=>restoreHistory('redo');
$('showRecovery').onclick=()=>recoveryPanel();
$('saveVersion').onclick=async()=>{try{const name=prompt('Nome da versão de trabalho',p.name);if(!name?.trim())return;await recovery.save(uid(),JSON.stringify(p),name);recoveryStatus('Versão local registrada');await recoveryPanel()}catch(e){recoveryStatus('Falha ao salvar versão: '+e.message)}};
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.target?.matches?.('input,textarea,select,[contenteditable]'))return;const k=e.key.toLowerCase();if(k==='z'||k==='y'){e.preventDefault();restoreHistory(k==='y'||e.shiftKey?'redo':'undo')}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&historyReady&&!historyBusy){checkpoint();if(autosaveTimer!==null){clearTimeout(autosaveTimer);autosaveTimer=null;queueSave(JSON.stringify(p),draftId,p.name)}}});

function library(){const r=$('library');r.replaceChildren();for(const a of p.assets){const d=document.createElement('div');d.className='asset';if(a.type==='image'){const im=document.createElement('img');im.src=a.data;d.append(im)}const s=document.createElement('span');s.textContent=a.name+' · '+a.type;d.append(s);button(d,'+',()=>{const im=player.media.get(a.id),l={id:uid(),name:a.name,asset:a.id,start:0,end:p.duration,transform:{...Furo.defaults},keys:[],parallax:1};if(a.type==='image'&&im){const z=Math.min(1,p.width/im.width,p.height/im.height);l.transform.scaleX=l.transform.scaleY=z}p.layers.push(l);const take=Furo.takeAt(p,player.time);if(take?.layerIds&&a.type!=='audio')take.layerIds.push(l.id);selected=l.id;refresh()});button(d,'×',()=>{if(p.layers.some(l=>l.asset===a.id)){status('Remova as camadas que usam este recurso primeiro.');return}p.assets=p.assets.filter(x=>x!==a);refresh()});r.append(d)}}
function layers(){const r=$('layers');r.replaceChildren();for(const l of [...p.layers].reverse()){const d=document.createElement('div');d.className='layer';const b=button(d,l.name,()=>{selected=l.id;refresh()});b.style.flex='1';if(l.id===selected)b.className='active';button(d,l.hidden?'◌':'●',()=>{l.hidden=!l.hidden;refresh()});r.append(d)}}
function keyAt(t){const k=keys();if(!k)return;const base=selected==='camera'?{x:0,y:0,zoom:1}:{...Furo.defaults,...layer().transform};let time=Math.round(t*100)/100;let old=k.find(x=>Math.abs(x.time-time)<.005);if(old)return old;let item={time,...Furo.sample(k,time,base),easing:'linear'};k.push(item);k.sort((a,b)=>a.time-b.time);return item}


function takeCamera(){return Furo.takeAt(p,player.time)?.camera??p.camera}
function sequencePanel(){
 const root=$('sequencePanel');root.replaceChildren();const title=document.createElement('h2');title.textContent='Cenas e tomadas';root.append(title);
 if(!p.sequence){button(root,'Organizar produção em tomadas',()=>rigEdit(()=>{p.sequence=Furo.initSequence(p,uid(),uid())}));return}
 const take=Furo.takeAt(p,player.time),scene=p.sequence.scenes.find(s=>s.id===take.sceneId);
 const nav=document.createElement('div');nav.className='actions';root.append(nav);
 for(const q of p.sequence.takes){const s=p.sequence.scenes.find(s=>s.id===q.sceneId);const b=button(nav,s.name+' · '+q.name+' ('+q.start.toFixed(2)+'–'+q.end.toFixed(2)+' s)',()=>{player.pause();player.seek(q.start);refresh()});if(q===take)b.className='active'}
 button(root,'Dividir tomada no cursor',()=>rigEdit(()=>{p.sequence=Furo.splitTake(p,player.time,uid())}));
 field(root,'Nome da cena',scene.name,v=>rigEdit(()=>scene.name=v));
 field(root,'Nome da tomada',take.name,v=>rigEdit(()=>take.name=v));
 const select=document.createElement('select');for(const s of p.sequence.scenes){const o=document.createElement('option');o.value=s.id;o.textContent=s.name;select.append(o)}select.value=take.sceneId;select.onchange=()=>rigEdit(()=>take.sceneId=select.value);const label=document.createElement('label');label.textContent='Cena da tomada';label.append(select);root.append(label);
 button(root,'Nova cena para esta tomada',()=>{const name=prompt('Nome da nova cena');if(name?.trim())rigEdit(()=>{const id=uid();p.sequence.scenes.push({id,name:name.trim()});take.sceneId=id})});
 if(take!==p.sequence.takes[0]){
  field(root,'Transição de entrada',take.transition.type,v=>rigEdit(()=>{take.transition={type:v,duration:v==='cut'?0:Math.min(.5,take.end-take.start)}}),'select',{values:['cut','fade','dissolve','slide']});
  if(take.transition.type!=='cut')field(root,'Duração da transição (s)',take.transition.duration,v=>rigEdit(()=>take.transition.duration=v),'number',{min:.001,max:take.end-take.start,step:'any'});
  button(root,'Unir com tomada anterior',()=>{if(!confirm('Unir tomadas? A câmera e a seleção de camadas da tomada anterior prevalecem.'))return;rigEdit(()=>{const i=p.sequence.takes.indexOf(take);p.sequence.takes[i-1].end=take.end;p.sequence.takes.splice(i,1)})})
 }
 field(root,'Câmera própria da tomada',take.camera!==undefined,v=>rigEdit(()=>{if(v)take.camera=JSON.parse(JSON.stringify(p.camera));else delete take.camera}),'checkbox');
 field(root,'Selecionar camadas visuais da tomada',take.layerIds!==undefined,v=>rigEdit(()=>{if(v)take.layerIds=p.layers.filter(l=>asset(l.asset)?.type!=='audio').map(l=>l.id);else delete take.layerIds}),'checkbox');
 if(take.layerIds!==undefined)for(const l of p.layers.filter(l=>asset(l.asset)?.type!=='audio'))field(root,l.name,take.layerIds.includes(l.id),v=>rigEdit(()=>{take.layerIds=v?[...take.layerIds,l.id]:take.layerIds.filter(id=>id!==l.id)}),'checkbox');
}

function poseLibrary(){
 const root=$('rigLibrary');root.replaceChildren();
 const heading=document.createElement('h2');heading.textContent='Rigs e poses';root.append(heading);
 button(root,'Exportar rig da camada selecionada',()=>{try{const l=layer();if(!l)throw Error('Selecione a raiz');const rig=Furo.RigLibrary.capture(p,l.id,l.name,player.time);download('personagem.rig.json',JSON.stringify(rig,null,2),'application/json')}catch(e){status(e.message)}});
 button(root,'Importar rig',()=>$('rigFile').click());
 button(root,'Salvar pose atual',()=>{const name=prompt('Nome da pose');if(!name?.trim())return;try{(p.poses??=[]).push(Furo.RigLibrary.pose(p,name,player.time));refresh()}catch(e){status(e.message)}});
 for(const s of p.poses||[]){const row=document.createElement('div');row.className='actions';button(row,s.name,()=>{try{player.pause();const t=player.time,next=Furo.RigLibrary.applyPose(p,s,t);Object.assign(p,next);refresh()}catch(e){status(e.message)}});button(row,'Excluir',()=>{p.poses=p.poses.filter(x=>x!==s);refresh()});root.append(row)}
}
$('rigFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>67108864)throw Error('Rig excede 64 MiB');const next=Furo.RigLibrary.instantiate(p,JSON.parse(await f.text()),uid);player.pause();const t=player.time;p=next.project;selected=next.root;await reload(t)}catch(err){status(err.message)}finally{e.target.value=''}};


function meshSize(l){const im=player.media.get(l.asset);if(!im)return null;const s=l.sheet;if(!s?.enabled)return {w:im.width,h:im.height};const w=(im.width-2*(s.margin||0)-(s.gap||0)*(s.cols-1))/s.cols,h=(im.height-2*(s.margin||0)-(s.gap||0)*(s.rows-1))/s.rows;return w>0&&h>0?{w,h}:null}
function meshLocal(e,l){const q=rigPoint(e),m=Furo.rigAt(p,player.time).get(l.id).matrix,d=m[0]*m[3]-m[1]*m[2],size=meshSize(l);if(!size||Math.abs(d)<1e-9)throw Error('Malha sem dimensões ou transformação singular');const x=q.x+q.cam.x*(l.parallax??1)-m[4],y=q.y+q.cam.y*(l.parallax??1)-m[5];return {x:(m[3]*x-m[2]*y)/d/size.w,y:(-m[1]*x+m[0]*y)/d/size.h}}
let meshMode=null;
function meshInspector(root,l){
 const box=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='Malha deformável';box.append(legend);root.append(box);
 if(!l.mesh){button(box,'Criar malha 8 × 8',()=>rigEdit(()=>{l.mesh={cols:8,rows:8,bindings:[]}}));return}
 const m=l.mesh;
 for(const k of ['cols','rows'])field(box,k==='cols'?'Colunas':'Linhas',m[k],v=>{if(m.bindings.length&&!confirm('Alterar grade remove os pesos existentes. Continuar?')){refresh();return}rigEdit(()=>{m[k]=v;m.bindings=[]})},'number',{min:1,max:24,step:1});
 for(const c of (p.controllers||[]).filter(c=>c.targets.includes(l.id))){
  const b=m.bindings.find(b=>b.controller===c.id);
  if(!b){button(box,'Vincular '+c.name,()=>rigEdit(()=>m.bindings.push({controller:c.id,pivotX:.5,pivotY:.5,weights:Array((m.cols+1)*(m.rows+1)).fill(0)})));continue}
  const sub=document.createElement('fieldset'),title=document.createElement('legend');title.textContent=c.name;sub.append(title);box.append(sub);
  for(const k of ['pivotX','pivotY'])field(sub,k,b[k],v=>rigEdit(()=>b[k]=v),'number',{min:0,max:1,step:.01});
  let falloff=.2,weight=1;
  field(sub,'Suavização (fração da imagem)',falloff,v=>falloff=v,'number',{min:0,max:1,step:.01});
  field(sub,'Peso do vértice',weight,v=>weight=v,'number',{min:0,max:1,step:.05});
  button(sub,'Desenhar influência',()=>{player.pause();rigMode=null;meshMode={type:'poly',layer:l.id,controller:c.id,points:[],falloff};status('Marque vértices do polígono na imagem em repouso.');player.render()});
  button(sub,'Finalizar influência',()=>{if(meshMode?.type!=='poly'||meshMode.layer!==l.id||meshMode.controller!==c.id||meshMode.points.length<3){status('Marque três pontos ou mais');return}const mode=meshMode;meshMode=null;rigEdit(()=>{b.weights=Furo.meshWeights(m.cols,m.rows,mode.points,mode.falloff)})});
  button(sub,'Pintar vértice',()=>{player.pause();rigMode=null;meshMode={type:'paint',layer:l.id,controller:c.id,weight};status('Clique próximo ao vértice em repouso.');player.render()});
  button(sub,'Limpar pesos',()=>rigEdit(()=>b.weights.fill(0)));
  button(sub,'Remover vínculo',()=>rigEdit(()=>{m.bindings=m.bindings.filter(x=>x!==b)}))
 }
 button(box,'Sair da edição de pesos',()=>{meshMode=null;player.render()});
 button(box,'Remover malha',()=>rigEdit(()=>{meshMode=null;delete l.mesh}))
}
function meshClick(e){
 if(!meshMode)return false;const l=p.layers.find(x=>x.id===meshMode.layer),b=l?.mesh?.bindings.find(b=>b.controller===meshMode.controller);if(!l||!b||selected!==l.id){meshMode=null;return false}
 try{const q=meshLocal(e,l);if(meshMode.type==='poly'){if(meshMode.points.length<128)meshMode.points.push(q);status('Polígono: '+meshMode.points.length+' pontos');player.render()}else{const grid=Furo.meshGrid(l.mesh.cols,l.mesh.rows);let index=0,dist=Infinity;grid.vertices.forEach((v,i)=>{const d=Math.hypot(v.x-q.x,v.y-q.y);if(d<dist){dist=d;index=i}});b.weights[index]=meshMode.weight;player.render()}}catch(err){status(err.message)}return true
}
function meshOverlay(t,l){
 if(!l.mesh)return;const size=meshSize(l);if(!size)return;
 const c=player.ctx,cam=Furo.cameraAt(p,t),z=Math.max(.01,cam.zoom),m=Furo.rigAt(p,t).get(l.id).matrix,grid=Furo.meshGrid(l.mesh.cols,l.mesh.rows),mode=meshMode?.layer===l.id?meshMode:null;
 const points=mode?grid.vertices.map(v=>({x:v.x*size.w,y:v.y*size.h})):Furo.meshPoints(l,p.controllers||[],t,size.w,size.h);
 c.save();c.setTransform(1,0,0,1,0,0);c.translate(p.width/2,p.height/2);c.scale(z,z);c.translate(-p.width/2-cam.x*(l.parallax??1),-p.height/2-cam.y*(l.parallax??1));c.transform(...m);
 c.strokeStyle='#71b9ff';c.lineWidth=1/z;for(const tri of grid.triangles){c.beginPath();tri.forEach((i,j)=>j?c.lineTo(points[i].x,points[i].y):c.moveTo(points[i].x,points[i].y));c.closePath();c.stroke()}
 const binding=l.mesh.bindings.find(b=>b.controller===mode?.controller);if(binding)points.forEach((q,i)=>{c.beginPath();c.arc(q.x,q.y,3/z,0,Math.PI*2);c.fillStyle='rgba(255,190,60,'+(.2+.8*binding.weights[i])+')';c.fill()});
 if(mode?.type==='poly'&&mode.points.length){c.beginPath();mode.points.forEach((q,i)=>i?c.lineTo(q.x*size.w,q.y*size.h):c.moveTo(q.x*size.w,q.y*size.h));if(mode.points.length>=3)c.closePath();c.strokeStyle='#ffcb63';c.stroke()}c.restore()
}

function rigEdit(change){const backup=JSON.stringify(p);try{change();Furo.validate(p);refresh()}catch(e){const old=JSON.parse(backup);Object.assign(p,old);if(!old.controllers)delete p.controllers;if(!old.sequence)delete p.sequence;status(e.message);refresh()}}
function rigInspector(root,l){
 const h=document.createElement('h2');h.textContent='Rig 2D rígido';root.append(h);
 for(const axis of ['x','y'])field(root,'Pivô '+axis+' (px)',l.pivot?.[axis]??0,v=>rigEdit(()=>{l.pivot={x:0,y:0,...l.pivot,[axis]:v}}),'number',{step:1});
 const parent=document.createElement('select'),none=document.createElement('option');none.value='';none.textContent='Sem pai';parent.append(none);
 for(const q of p.layers.filter(q=>q!==l&&asset(q.asset)?.type==='image')){const o=document.createElement('option');o.value=q.id;o.textContent=q.name;parent.append(o)}
 parent.value=l.parent||'';parent.onchange=()=>rigEdit(()=>{l.parent=parent.value||null});const label=document.createElement('label');label.textContent='Camada pai (coordenadas locais)';label.append(parent);root.append(label);
 button(root,'Marcar pivô no palco',()=>{player.pause();meshMode=null;rigMode={type:'pivot',id:l.id};status('Clique no ponto de articulação da imagem')});
 const list=p.controllers||[];
 for(const c of list.filter(c=>c.targets.includes(l.id))){
  const box=document.createElement('fieldset'),title=document.createElement('legend');title.textContent=c.name||c.type;box.append(title);root.append(box);
  field(box,'Nome',c.name||c.type,v=>{c.name=v;refresh()});
  for(const k of ['min','max',...(c.type==='slider'?['angle']:[]),...(c.type==='xy'?['minY','maxY']:[])])field(box,k,c[k],v=>rigEdit(()=>{c[k]=v;c.value=Math.max(c.min,Math.min(c.max,c.value));if(c.type==='xy')c.valueY=Math.max(c.minY,Math.min(c.maxY,c.valueY))}),'number',{step:1});
  const values=Furo.sample(c.keys,player.time,{value:c.value,valueY:c.valueY??0});
  for(const k of c.type==='xy'?['value','valueY']:['value']){
   const input=document.createElement('input');input.type='range';input.min=k==='value'?c.min:c.minY;input.max=k==='value'?c.max:c.maxY;input.step='.1';input.value=values[k];const caption=document.createElement('label');caption.textContent=k==='valueY'?'Y':'Alavanca / eixo';caption.append(input);box.append(caption);
   input.oninput=()=>{player.pause();const t=Math.round(player.time*100)/100;let key=c.keys.find(q=>q.time===t);if(!key){key={time:t,...Furo.sample(c.keys,t,{value:c.value,valueY:c.valueY??0}),easing:'linear'};c.keys.push(key)}key[k]=+input.value;player.render()};
   input.onchange=()=>refresh()
  }
  button(box,'Excluir keyframe atual',()=>{c.keys=c.keys.filter(k=>Math.abs(k.time-player.time)>=.005);refresh()});
  button(box,'Desenhar zona poligonal',()=>{player.pause();rigMode={type:'zone',id:c.id,points:[]};status('Clique nos vértices; finalize no botão da zona.')});
  button(box,'Finalizar zona',()=>{if(rigMode?.type!=='zone'||rigMode.id!==c.id||rigMode.points.length<3){status('Marque pelo menos três vértices');return}const points=rigMode.points.slice();rigMode=null;rigEdit(()=>{c.zone=points;const pose=Furo.rigAt(p,player.time);c.targets=p.layers.filter(q=>asset(q.asset)?.type==='image').filter(q=>{const m=pose.get(q.id).matrix,im=player.media.get(q.asset);const x=(im?.width||0)/2,y=(im?.height||0)/2;return Furo.contains(points,m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5])}).map(q=>q.id);if(!c.targets.length)throw Error('Nenhuma camada na zona');for(const q of p.layers)if(q.mesh&&!c.targets.includes(q.id))q.mesh.bindings=q.mesh.bindings.filter(b=>b.controller!==c.id)})});
  button(box,'Excluir controlador',()=>{p.controllers=p.controllers.filter(q=>q!==c);for(const q of p.layers)if(q.mesh)q.mesh.bindings=q.mesh.bindings.filter(b=>b.controller!==c.id);refresh()})
 }
 for(const type of ['lever','slider','xy'])button(root,'+ '+({lever:'Alavanca',slider:'Slider',xy:'Controle XY'}[type]),()=>rigEdit(()=>{(p.controllers??=[]).push({id:uid(),name:type,type,targets:[l.id],min:type==='lever'?-180:-200,max:type==='lever'?180:200,value:0,angle:0,minY:-200,maxY:200,valueY:0,keys:[]})}));
}
let rigMode=null;
function rigOverlay(t){
 const l=layer(),c=player.ctx,cam=Furo.cameraAt(p,t);if(!l||asset(l.asset)?.type!=='image')return;
 const pose=Furo.rigAt(p,t).get(l.id),m=pose.matrix,q=l.pivot||{x:0,y:0},z=Math.max(.01,cam.zoom);
 c.save();c.setTransform(1,0,0,1,0,0);c.translate(p.width/2,p.height/2);c.scale(z,z);c.translate(-p.width/2-cam.x,-p.height/2-cam.y);
 const polys=(p.controllers||[]).filter(a=>a.targets.includes(l.id)&&a.zone).map(a=>a.zone);if(rigMode?.type==='zone'&&rigMode.points.length)polys.push(rigMode.points);
 for(const poly of polys){c.beginPath();poly.forEach((v,i)=>i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y));if(poly.length>=3)c.closePath();c.strokeStyle='#54d5a5';c.fillStyle='#54d5a522';c.lineWidth=2/z;c.stroke();if(poly.length>=3)c.fill();for(const v of poly){c.beginPath();c.arc(v.x,v.y,4/z,0,Math.PI*2);c.fillStyle='#54d5a5';c.fill()}}
 c.translate(cam.x*(1-(l.parallax??1)),cam.y*(1-(l.parallax??1)));c.beginPath();c.arc(m[0]*q.x+m[2]*q.y+m[4],m[1]*q.x+m[3]*q.y+m[5],6/z,0,Math.PI*2);c.strokeStyle='#ffcb63';c.lineWidth=2/z;c.stroke();c.restore();meshOverlay(t,l)
}
function rigPoint(e){const r=e.currentTarget.getBoundingClientRect(),cam=Furo.cameraAt(p,player.time);return {x:((e.clientX-r.left)*p.width/r.width-p.width/2)/cam.zoom+p.width/2,y:((e.clientY-r.top)*p.height/r.height-p.height/2)/cam.zoom+p.height/2,cam}}
function rigClick(e){
 if(!rigMode)return false;const q=rigPoint(e);
 if(rigMode.type==='zone'){if(rigMode.points.length<128)rigMode.points.push({x:q.x+q.cam.x,y:q.y+q.cam.y});status('Zona: '+rigMode.points.length+' vértices');player.render();return true}
 const l=p.layers.find(l=>l.id===rigMode.id);rigMode=null;if(!l)return true;
 const m=Furo.rigAt(p,player.time).get(l.id).matrix,det=m[0]*m[3]-m[1]*m[2];if(Math.abs(det)<1e-9){status('Transformação singular');return true}
 const x=q.x+q.cam.x*(l.parallax??1)-m[4],y=q.y+q.cam.y*(l.parallax??1)-m[5];
 rigEdit(()=>{l.pivot={x:(m[3]*x-m[2]*y)/det,y:(-m[1]*x+m[0]*y)/det}});return true
}

function inspector(){const r=$('properties');r.replaceChildren();const l=layer(),cam=selected==='camera';if(!l&&!cam){r.textContent='Selecione uma camada ou a câmera.';return}const a=l&&asset(l.asset);if(l){field(r,'Nome',l.name,v=>{l.name=v;refresh()});field(r,'Início (s)',l.start,v=>{l.start=Math.min(v,l.end);refresh()},'number',{min:0,max:p.duration,step:.01});field(r,'Fim (s)',l.end,v=>{l.end=Math.max(v,l.start);refresh()},'number',{min:0,max:p.duration,step:.01});const actions=document.createElement('div');actions.className='actions';for(const [label,delta] of [['Subir',1],['Descer',-1]])button(actions,label,()=>{const i=p.layers.indexOf(l),j=i+delta;if(j>=0&&j<p.layers.length){[p.layers[i],p.layers[j]]=[p.layers[j],p.layers[i]];refresh()}});button(actions,'Excluir',()=>{player.pause();p.layers=p.layers.filter(x=>x!==l);for(const q of p.sequence?.takes||[])if(q.layerIds)q.layerIds=q.layerIds.filter(id=>id!==l.id);for(const q of p.layers)if(q.parent===l.id)q.parent=null;if(p.controllers)p.controllers=p.controllers.map(c=>({...c,targets:c.targets.filter(id=>id!==l.id)})).filter(c=>c.targets.length);selected=null;reload(player.time)});r.append(actions);if(a.type==='audio'){field(r,'Volume',l.volume??1,v=>{l.volume=v;player.syncAudio()},'number',{min:0,max:1,step:.05});return}field(r,'Parallax',l.parallax??1,v=>{l.parallax=v;player.render()},'number',{min:0,max:5,step:.1});if(a.type==='image'){rigInspector(r,l);meshInspector(r,l);l.sheet??={enabled:false,cols:1,rows:1,margin:0,gap:0,fps:8,frames:[0],loop:true};const s=l.sheet;field(r,'Usar framepage',s.enabled,v=>{s.enabled=v;refresh()},'checkbox');if(s.enabled){for(const [k,n,min,max] of [['cols','Colunas',1,128],['rows','Linhas',1,128],['margin','Margem (px)',0,4096],['gap','Espaçamento (px)',0,4096],['fps','FPS',1,120]])field(r,n,s[k],v=>{s[k]=v;player.render()},'number',{min,max,step:1});field(r,'Quadros (índices a partir de 0)',s.frames.join(','),v=>{const f=v.split(',').map(x=>Number(x.trim()));if(f.every(x=>Number.isInteger(x)&&x>=0&&x<s.cols*s.rows)){s.frames=f;player.render()}else{status('Quadros inválidos');inspector()}});field(r,'Nome da pose',s.pose||'',v=>s.pose=v);field(r,'Repetir pose',s.loop,v=>{s.loop=v;player.render()},'checkbox')}}if(a.type==='script'){const h=document.createElement('p');h.className='hint';h.textContent='Scripts não executam no editor. No player exportado, exigem autorização explícita e são código confiável, não sandbox.';r.append(h)}}const k=keys(),base=cam?{x:0,y:0,zoom:1}:{...Furo.defaults,...l.transform},v=Furo.sample(k,player.time,base);const h=document.createElement('h2');h.textContent='Keyframe no tempo atual';r.append(h);for(const [prop,val] of Object.entries(v))field(r,prop,Number(val.toFixed(3)),n=>{player.pause();keyAt(player.time)[prop]=n;tracks();player.render()},'number',{step:.01,...(prop==='opacity'?{min:0,max:1}:prop==='zoom'?{min:.01,max:20}:{})});field(r,'Interpolação',k.find(x=>Math.abs(x.time-player.time)<.005)?.easing||'linear',v=>{keyAt(player.time).easing=v;tracks()},'select',{values:['linear','smooth','hold']});const bar=document.createElement('div');bar.className='actions';button(bar,'◆ Criar keyframe',()=>{keyAt(player.time);refresh()});button(bar,'Excluir keyframe',()=>{const i=k.findIndex(x=>Math.abs(x.time-player.time)<.005);if(i>=0)k.splice(i,1);refresh()});r.append(bar)}
function tracks(){const r=$('tracks');r.replaceChildren();$('ruler').replaceChildren();for(let i=0;i<=5;i++){const e=document.createElement('span');e.textContent=(p.duration*i/5).toFixed(1)+'s';$('ruler').append(e)}for(const l of [{id:'camera',name:'Câmera',start:0,end:p.duration,keys:takeCamera()},...p.layers]){const row=document.createElement('div');row.className='track';const n=document.createElement('span');n.textContent=l.name;n.onclick=()=>{selected=l.id;refresh()};const rail=document.createElement('div');rail.className='rail';rail.onclick=e=>{player.pause();selected=l.id;player.seek((e.clientX-rail.getBoundingClientRect().left)/rail.clientWidth*p.duration);refresh()};const clip=document.createElement('div');clip.className='clip';clip.style.left=100*l.start/p.duration+'%';clip.style.width=100*(l.end-l.start)/p.duration+'%';rail.append(clip);for(const k of l.keys){const b=button(rail,'',e=>{});b.className='key';b.title=k.time+' s';b.style.left=100*k.time/p.duration+'%';b.onclick=e=>{e.stopPropagation();player.pause();selected=l.id;player.seek(k.time);refresh()}}const ph=document.createElement('div');ph.className='playhead';ph.style.left=100*player.time/p.duration+'%';rail.append(ph);row.append(n,rail);r.append(row)}}
function projectFields(){for(const k of ['name','width','height','duration','background']){$(k).value=p[k];$(k).onchange=()=>{const e=$(k),v=e.type==='number'?Number(e.value):e.value;if(e.type==='number'&&(!e.value||!e.checkValidity())){e.value=p[k];return}if(k==='duration'&&p.sequence){try{p.sequence=Furo.resizeSequence(p,v)}catch(err){e.value=p[k];status(err.message);return}}p[k]=v;if(k==='duration'){for(const l of p.layers){l.start=Math.min(l.start,v);l.end=Math.min(l.end,v)}$('seek').max=v;player.seek(Math.min(player.time,v))}if(k==='width'||k==='height')$('canvas')[k]=v;refresh()}}$('seek').max=p.duration}
$('assets').onchange=async e=>{player.pause();const t=player.time;for(const f of e.target.files){try{const type=f.name.endsWith('.js')?'script':f.type.startsWith('image/')?'image':f.type.startsWith('audio/')?'audio':null;if(!type)throw Error('Formato não suportado');const data=type==='script'?await f.text():await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});const a={id:uid(),name:f.name,type,data};Furo.validate({...p,assets:[...p.assets,a]});p.assets.push(a)}catch(err){status(f.name+': '+err.message)}}e.target.value='';await reload(t)};
$('play').onclick=()=>{if(player.playing)player.pause();else player.play();player.render()};$('stop').onclick=()=>{player.stop();inspector()};$('loop').onchange=e=>player.setLoop(e.target.checked);$('seek').oninput=e=>{player.pause();player.seek(Number(e.target.value));inspector();sequencePanel();tracks()};$('camera').onclick=()=>{selected='camera';refresh()};$('new').onclick=()=>{if(!confirm('Criar novo projeto? Salve antes se necessário.'))return;newWork();p=blank();selected=null;rigMode=null;meshMode=null;projectFields();reload()};$('open').onclick=()=>$('projectFile').click();$('projectFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const q=Furo.validate(JSON.parse(await f.text()));if(!confirm('Abrir projeto? O atual será preservado como rascunho quando possível.'))return;newWork();p=q;selected=null;rigMode=null;meshMode=null;projectFields();await reload()}catch(err){status(err.message)}finally{e.target.value=''}};$('save').onclick=()=>download('animacao.furo',JSON.stringify(p,null,2),'application/json');
$('export').onclick=async()=>{try{const source=await fetch('js/player.js').then(r=>{if(!r.ok)throw Error('Player não encontrado');return r.text()});const json=JSON.stringify(p).replace(/</g,'\\u003c');const html='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Furo Player</title><style>body{margin:0;background:#111;color:white;display:grid;place-items:center;min-height:100vh;font:14px system-ui}canvas{max-width:100vw;max-height:85vh}button,input{margin:6px}</style><canvas id="screen"></canvas><div><button id="play">Play / Pause</button><button id="stop">Stop</button><input id="seek" type="range" min="0" step=".01"><label><input id="loop" type="checkbox">Loop</label><button id="trust">Autorizar scripts (somente confiáveis)</button></div><script>'+source.replace(/<\/script/gi,'<\\/script')+'<\/script><script>const project='+json+';const el=id=>document.getElementById(id);const player=new Furo.Player(el("screen"),{onFrame:t=>el("seek").value=t,onEnd:()=>window.dispatchEvent(new CustomEvent("furo:end"))});window.furoPlayer=player;el("seek").max=project.duration;player.load(project);el("play").onclick=()=>player.playing?player.pause():player.play();el("stop").onclick=()=>player.stop();el("seek").oninput=e=>player.seek(+e.target.value);el("loop").onchange=e=>player.setLoop(e.target.checked);el("trust").onclick=async()=>{if(confirm("Scripts podem executar código com os privilégios desta página. Confia na origem?")){player.trustedScripts=true;await player.load(project)}};<\/script></html>';download('animacao.html',html,'text/html');status('Player exportado')}catch(e){status('Execute o editor via servidor HTTP: '+e.message)}};
// Direct manipulation of selected image on the stage; coordinates account for camera and canvas scale.
$('canvas').onpointerdown=e=>{if(meshClick(e)||rigClick(e)){checkpoint();return;}const l=layer();if(!l||asset(l.asset)?.type!=='image')return;if(l.parent){status('Edite coordenadas locais pelo inspetor para camadas filhas.');return}player.pause();const r=e.currentTarget.getBoundingClientRect(),cam=Furo.cameraAt(p,player.time),k=keyAt(player.time);drag={id:e.pointerId,x:e.clientX,y:e.clientY,k,sx:p.width/r.width/cam.zoom,sy:p.height/r.height/cam.zoom,ox:k.x,oy:k.y};e.currentTarget.setPointerCapture(e.pointerId)};$('canvas').onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;drag.k.x=drag.ox+(e.clientX-drag.x)*drag.sx;drag.k.y=drag.oy+(e.clientY-drag.y)*drag.sy;player.render()};$('canvas').onpointerup=$('canvas').onpointercancel=()=>{if(drag){drag=null;refresh()}};
// Demo uses generated PNG images, not external resources.
function demoImage(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));return c.toDataURL('image/png')}
$('demo').onclick=async()=>{if(p.layers.length&&!confirm('Substituir projeto atual pelo exemplo?'))return;newWork();p=blank();rigMode=null;meshMode=null;p.name='Demonstração — passeio';p.duration=8;const bg={id:uid(),name:'Praça (imagem PNG)',type:'image',data:demoImage(960,540,c=>{c.fillStyle='#f4d7a9';c.fillRect(0,0,960,540);c.fillStyle='#b7a38d';c.fillRect(0,340,960,200);for(let x=0;x<960;x+=160){c.fillStyle='#d39d78';c.fillRect(x,80,145,265);c.fillStyle='#815c47';c.fillRect(x+45,230,50,115);c.fillStyle='#839b9d';c.fillRect(x+30,120,80,60)}})},cat={id:uid(),name:'Gato (sprite PNG)',type:'image',data:demoImage(160,120,c=>{c.fillStyle='#e8c49b';c.beginPath();c.ellipse(70,77,48,30,0,0,Math.PI*2);c.fill();c.beginPath();c.arc(115,52,31,0,Math.PI*2);c.fill();c.beginPath();c.moveTo(90,32);c.lineTo(91,2);c.lineTo(113,25);c.lineTo(142,3);c.lineTo(145,35);c.fill();c.fillStyle='#b87942';c.beginPath();c.ellipse(49,68,19,14,0,0,7);c.fill();c.fillStyle='#282828';c.fillRect(128,47,5,7)})};p.assets=[bg,cat];p.layers=[{id:uid(),name:'Praça',asset:bg.id,start:0,end:8,keys:[],transform:{...Furo.defaults},parallax:.6},{id:uid(),name:'Gato',asset:cat.id,start:0,end:8,transform:{...Furo.defaults},keys:[{time:0,x:80,y:340},{time:4,x:430,y:340},{time:8,x:750,y:340,easing:'smooth'}],parallax:1}];p.camera=[{time:0,x:0,y:0,zoom:1},{time:8,x:30,y:0,zoom:1.08}];selected=p.layers[1].id;projectFields();await reload()};projectFields();reload().then(()=>{history.record(JSON.stringify(p));historyReady=true;historyButtons();recoveryPanel()});
