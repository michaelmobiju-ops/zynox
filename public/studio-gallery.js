// Local, opt-in creative gallery. No images or prompts uploaded for storage.
(function(){
 function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open("zynox-studio-gallery",1);r.onupgradeneeded=()=>r.result.createObjectStore("galleries");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 async function transact(account,write,fn){
  if(typeof account!=="string"||!account)throw Error("Conta indisponível.");
  const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction("galleries",write?"readwrite":"readonly"),s=tx.objectStore("galleries"),r=s.get(account);let result; r.onsuccess=()=>{try{result=fn(Array.isArray(r.result)?r.result:[]);if(write)s.put(result,account);}catch(e){tx.abort();reject(e);}};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Operação cancelada."));});}finally{d.close();}
 }
 window.ZynoxStudioGallery={
  list:account=>transact(account,false,rows=>rows),
  add:(account,item)=>transact(account,true,rows=>[item,...rows.filter(r=>r.id!==item.id)].slice(0,12)),
  remove:(account,id)=>transact(account,true,rows=>rows.filter(r=>r.id!==id)),
  clear:account=>transact(account,true,()=>[])
 };
})();
