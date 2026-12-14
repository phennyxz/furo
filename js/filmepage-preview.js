'use strict';
(function(){
 const $=id=>document.getElementById(id);let serial=0;
 const player=new Furo.FilmepagePlayer($('screen'),{onState:s=>{$('status').textContent=s;$('play').disabled=['loading','buffering','playing','idle','error','disposed'].includes(s)||!player.archive},onFrame:t=>{$('seek').value=t;$('clock').textContent=(t/1000).toFixed(2)+' / '+(player.durationMs/1000).toFixed(2)+' s';const c=player.cacheInfo;$('cache').textContent='Cache estimado: '+(c.decodedBytes/1048576).toFixed(1)+' MiB / '+(c.limit/1048576).toFixed(0)+' MiB'},onError:e=>$('status').textContent='Erro: '+e.message});
 const enable=v=>{for(const id of ['play','pause','stop','seek'])$(id).disabled=!v};
 const report=e=>$('status').textContent='Erro: '+e.message;
 $('file').onchange=async()=>{const file=$('file').files[0];if(!file)return;const n=++serial;enable(false);$('meta').textContent='';$('tracksAudio').replaceChildren();try{if(!await player.load(file)||n!==serial)return;const m=player.archive.manifest,s=player.archive.declaration;$('meta').textContent=m.metadata.title+' — '+s.creator.name+'\nLicença: '+s.license+'\nClassificação: '+(m.metadata.classifications.map(c=>c.system+' '+c.rating).join(', ')||'Não classificado')+'\n'+m.audio.length+' trilha(s)';$('tracksAudio').replaceChildren();for(const {track} of player.mixer.buffers){const label=document.createElement('label'),input=document.createElement('input');label.textContent=track.name+' ('+track.role+') ';input.type='range';input.min='0';input.max='1';input.step='0.01';input.value='1';input.oninput=()=>player.setTrackVolume(track.file,+input.value);label.append(input);$('tracksAudio').append(label)}$('seek').max=m.durationMs;$('loop').checked=player.loop;enable(true)}catch(e){if(n===serial)report(e)}};
 $('volume').oninput=()=>player.setVolume(+$('volume').value);
 $('play').onclick=()=>player.play().catch(report);$('pause').onclick=()=>player.pause();$('stop').onclick=()=>player.stop().catch(report);$('seek').onchange=()=>player.seek(+$('seek').value).catch(report);$('loop').onchange=()=>player.setLoop($('loop').checked);
 addEventListener('pagehide',()=>player.dispose(),{once:true});
})();
