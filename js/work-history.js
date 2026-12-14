/* FUR-005I: bounded snapshot history and transactional local recovery. */
(function(g){
'use strict';
const bytes=s=>s.length*2;
class History{
 constructor({maxEntries=40,maxBytes=64*1024*1024}={}){if(!Number.isSafeInteger(maxEntries)||maxEntries<1||!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('Limites inválidos');this.maxEntries=maxEntries;this.maxBytes=maxBytes;this.reset()}
 reset(){this.entries=[];this.index=-1;this.size=0}
 get current(){return this.entries[this.index]??null}
 get canUndo(){return this.index>0}
 get canRedo(){return this.index>=0&&this.index<this.entries.length-1}
 record(s){if(typeof s!=='string')throw Error('Snapshot inválido');if(s===this.current)return false;if(bytes(s)>this.maxBytes){this.reset();return false}for(const x of this.entries.splice(this.index+1))this.size-=bytes(x);this.entries.push(s);this.size+=bytes(s);while(this.entries.length>this.maxEntries||this.size>this.maxBytes)this.size-=bytes(this.entries.shift());this.index=this.entries.length-1;return true}
 undo(){return this.canUndo?this.entries[--this.index]:null}
 redo(){return this.canRedo?this.entries[++this.index]:null}
}
class Recovery{
 constructor({indexedDB=g.indexedDB,maxBytes=128*1024*1024,maxVersions=5}={}){this.idb=indexedDB;this.maxBytes=maxBytes;this.maxVersions=maxVersions;this.db=null}
 async open(){if(this.db)return this.db;if(!this.idb)throw Error('IndexedDB indisponível');if(!this.opening)this.opening=new Promise((resolve,reject)=>{const r=this.idb.open('furo-recovery-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts',{keyPath:'id'});r.onsuccess=()=>{this.db=r.result;this.db.onversionchange=()=>{this.db.close();this.db=null;this.opening=null};resolve(this.db)};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Banco de recuperação bloqueado'))}).catch(e=>{this.opening=null;throw e});return this.opening}
 async transact(mode,fn){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),store=tx.objectStore('drafts');let result;tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||Error('Transação cancelada'));tx.onerror=()=>reject(tx.error);try{fn(store,v=>result=v,tx)}catch(e){try{tx.abort()}catch{}reject(e)}})}
 async save(id,json,label='Rascunho'){if(typeof id!=='string'||!id||typeof json!=='string'||bytes(json)>this.maxBytes)throw Error('Rascunho excede limite ou é inválido');const item={id,json,label:String(label).slice(0,160),updated:Date.now(),bytes:bytes(json)};return this.transact('readwrite',(store,done,tx)=>{const r=store.getAll();r.onsuccess=()=>{try{const list=r.result.filter(x=>x.id!==id).sort((a,b)=>b.updated-a.updated);let used=item.bytes,count=1;for(const old of list){if(count>=this.maxVersions||used+old.bytes>this.maxBytes)store.delete(old.id);else{used+=old.bytes;count++}}store.put(item);done(item)}catch(e){tx.abort()}}})}
 async list(){return this.transact('readonly',(store,done)=>{const r=store.getAll();r.onsuccess=()=>done(r.result.sort((a,b)=>b.updated-a.updated).map(({json,...info})=>info))})}
 async get(id){return this.transact('readonly',(store,done)=>{const r=store.get(id);r.onsuccess=()=>done(r.result??null)})}
 async remove(id){return this.transact('readwrite',(store,done)=>{store.delete(id);done(true)})}
}
const api={History,Recovery};if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.Furo.WorkHistory=api;
})(typeof window!=='undefined'?window:globalThis);
