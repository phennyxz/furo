'use strict';
(function(){
 const dialog=$('framesDialog'),form=$('framesForm'),open=$('exportFrames'),cancel=$('cancelFrames');
 let job=null;
 const el=form.elements, val=n=>el[n].value.trim(), list=n=>val(n).split(',').map(x=>x.trim()).filter(Boolean);
 function visibility(){const active=el.format.value==='filmepage';$('furIdentity').hidden=!active;el.creatorId.closest('label').hidden=!active;el.creatorName.closest('label').hidden=!active}
 el.format.onchange=visibility;visibility();
 open.onclick=()=>{if(job)return;const saved=p.furIdentity||{};for(const k of ['creatorId','creatorName','furTitle','synopsis','license','language','genres','keywords','rightsHolder','ratingSystem','rating','descriptors','assessment','authority','ratingReference','aiUse','credits']){el[k].value=saved[k]??({furTitle:p.name||'',language:'und',assessment:'self-declared',aiUse:'unknown'}[k]??'')};visibility();form.elements.end.value=p.duration;form.elements.width.value=p.width;form.elements.height.value=p.height;dialog.showModal()};
 cancel.onclick=()=>job?.abort();
 form.onsubmit=async e=>{
   e.preventDefault();
   if(e.submitter?.value!=='export'){dialog.close();return}
   const opts={fps:+form.elements.fps.value,start:+form.elements.start.value,end:+form.elements.end.value,width:+form.elements.width.value,height:+form.elements.height.value,alpha:form.elements.alpha.checked};
   let spec;try{spec=Furo.PreRender.plan(p,opts)}catch(err){status(err.message);return}
   const format=form.elements.format.value;
   if(format==='module'){
     try{download('animacao.mjs',Furo.Export.moduleSource(p),'text/javascript');dialog.close();status('Módulo exportado: projeto integral, scripts desativados.')}catch(err){status(err.message)}
     return;
   }
   if(format==='filmepage'){
     const creator={id:form.elements.creatorId.value.trim(),name:form.elements.creatorName.value.trim()};
     const id='filmepage.'+crypto.randomUUID();
     const license=val('license');
     const metadata={title:val('furTitle'),synopsis:val('synopsis'),originalLanguage:val('language'),genres:list('genres'),keywords:list('keywords'),rightsHolder:val('rightsHolder'),credits:val('credits').split('\n').filter(x=>x.trim()).map(x=>{const [name,role]=x.split('|');return {name:(name||'').trim(),role:(role||'').trim()}}),classifications:val('rating')||val('ratingSystem')?[{system:val('ratingSystem'),rating:val('rating'),assessment:val('assessment'),descriptors:list('descriptors'),authority:val('authority'),reference:val('ratingReference')}]:[],provenance:{aiUse:val('aiUse')}};
     try{Furo.Filmepage.declaration(p,creator,id);Furo.Filmepage.identification(p,{license,metadata});Furo.Filmepage.layout(spec,+form.elements.maxSide.value)}catch(err){status(err.message);return}
     p.furIdentity=Object.fromEntries(['creatorId','creatorName','furTitle','synopsis','license','language','genres','keywords','rightsHolder','ratingSystem','rating','descriptors','assessment','authority','ratingReference','aiUse','credits'].map(k=>[k,el[k].value]));
     checkpoint();
     if(typeof window.showSaveFilePicker!=='function'){status('Filmepage requer navegador com gravação de arquivo local.');return}
     dialog.close();
     const controller=new AbortController();job=controller;open.disabled=true;cancel.hidden=false;
     let writer;
     try{
       const snapshot=JSON.parse(JSON.stringify(p));
       const handle=await window.showSaveFilePicker({suggestedName:'animacao.fur',types:[{description:'Filmepage FUR (SDP)',accept:{'application/zip':['.fur']}}]});
       writer=await handle.createWritable();
       const manifest=await Furo.Filmepage.exportSDP(snapshot,{...opts,id,creator,license,metadata,maxSide:+form.elements.maxSide.value,signal:controller.signal,onProgress:({completed,total})=>status('Filmepage '+completed+'/'+total)},b=>writer.write(b));
       if(controller.signal.aborted)throw new DOMException('Cancelado','AbortError');
       await writer.close();writer=null;status('Filmepage concluído: '+manifest.video.pages.length+' segundos/páginas; '+manifest.audio.length+' trilhas');
     }catch(err){if(writer)await writer.abort().catch(()=>{});status(err.name==='AbortError'?'Filmepage cancelado':'Falha: '+err.message)}
     finally{job=null;open.disabled=false;cancel.hidden=true}
     return;
   }
   dialog.close();
   if(typeof window.showDirectoryPicker!=='function'){status('Exportação para pasta indisponível neste navegador. API de pré-renderização disponível.');return}
   const controller=new AbortController();job=controller;open.disabled=true;cancel.hidden=false;
   let n=0;
   try{
     const snapshot=JSON.parse(JSON.stringify(p));
     const root=await window.showDirectoryPicker({mode:'readwrite'});
     const name='furo-frames-'+crypto.randomUUID();
     const dir=await root.getDirectoryHandle(name,{create:true});
     if(format.startsWith('atlas-')){
       const manifest=await Furo.Export.framepages(snapshot,{...opts,columns:+form.elements.columns.value,maxSide:+form.elements.maxSide.value,mime:format==='atlas-webp'?'image/webp':'image/png',signal:controller.signal,onProgress:({completed,total})=>status('Exportando '+completed+'/'+total)},async(file,blob)=>{
         const handle=await dir.getFileHandle(file,{create:true});
         const writer=await handle.createWritable();
         try{await writer.write(blob);await writer.close()}catch(err){await writer.abort().catch(()=>{});throw err}
         n++;
       });
       status('Framepage concluído: '+manifest.frameCount+' quadros em '+manifest.pages.length+' páginas');
       return;
     }
     await Furo.PreRender.renderFrames(snapshot,{...opts,signal:controller.signal,onProgress:({completed,total})=>status('Exportando '+completed+'/'+total)},async f=>{
       const handle=await dir.getFileHandle('frame-'+String(f.index).padStart(6,'0')+'.png',{create:true});
       const writer=await handle.createWritable();
       try{await writer.write(f.blob);await writer.close()}catch(err){await writer.abort().catch(()=>{});throw err}n++;
     });
     const handle=await dir.getFileHandle('frames.json',{create:true});
     const writer=await handle.createWritable();
     await writer.write(JSON.stringify({...spec,format:'png-sequence',version:1,pattern:'frame-%06d.png'},null,2));await writer.close();
     status('Exportação concluída: '+n+' quadros em '+name);
   }catch(err){status((err.name==='AbortError'?'Cancelada':'Falha: '+err.message)+'; '+n+' arquivos ou quadros gravados (pasta parcial pode permanecer).')}
   finally{job=null;open.disabled=false;cancel.hidden=true}
 };
})();
