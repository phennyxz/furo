/* FUR-004D: host-owned lifecycle adapter. No game-specific dependencies. */
(function(g){
'use strict';
const {FilmepagePlayer}=typeof module!=='undefined'&&module.exports?require('./filmepage-player'):g.Furo;
class Cutscene{
 constructor(canvas,{suspend=()=>{},restore=()=>{},onFinish=()=>{},playerOptions={},createPlayer=(c,o)=>new FilmepagePlayer(c,o)}={}){
  Object.assign(this,{canvas,suspend,restore,onFinish,playerOptions,createPlayer});this.session=null
 }
 async prepare(file){
  this.cancel();const session={player:null,held:false,finished:false};this.session=session;
  try{
   session.player=this.createPlayer(this.canvas,{...this.playerOptions,onEnd:()=>this.finish(session,'ended'),onError:e=>this.finish(session,'error',e)});
   if(!await session.player.load(file)||this.session!==session){this.finish(session,'cancelled');return false}
   session.player.setLoop(false);return true
  }catch(e){this.finish(session,'error',e);throw e}
 }
 async play(){
  const s=this.session;if(!s||s.finished||!s.player)return false;
  try{
   if(!s.held){s.held=true;this.suspend()}
   const started=await s.player.play();
   if(!started&&this.session===s&&s.player.state!=='playing')this.finish(s,'cancelled');
   return started&&this.session===s
  }catch(e){this.finish(s,'error',e);throw e}
 }
 finish(s,reason,error){
  if(!s||s.finished)return;s.finished=true;
  if(this.session===s)this.session=null;
  try{s.player?.dispose()}finally{try{if(s.held)this.restore()}finally{this.onFinish({reason,error})}}
 }
 cancel(){this.finish(this.session,'cancelled')}
 dispose(){this.cancel()}
}
const api={Cutscene};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.FilmepageHost=api;
})(typeof window!=='undefined'?window:globalThis);
