// Private-to-account local conversation history; no server storage or silent eviction.
(function(){
 function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open("zynox-ai-conversations",1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("threads",{keyPath:["account","id"]}).createIndex("account","account");d.createObjectStore("messages",{keyPath:["account","thread","id"]}).createIndex("thread",["account","thread"]);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Histórico bloqueado. Feche outras abas da ZYNOX."));});}
 async function tx(account,names,mode,fn){if(typeof account!=="string"||!account)throw Error("Conta indisponível.");const d=await open();try{return await new Promise((resolve,reject)=>{const t=d.transaction(names,mode);let result;t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error||Error("Histórico não salvo."));t.onerror=()=>reject(t.error);try{fn(t,value=>{result=value;});}catch(e){t.abort();reject(e);}});}finally{d.close();}}
 const order=(a,b)=>a.created-b.created||a.id.localeCompare(b.id);
 window.ZynoxChatHistory={
  list:account=>tx(account,["threads"],"readonly",(t,set)=>{const r=t.objectStore("threads").index("account").getAll(account);r.onsuccess=()=>set(r.result.sort((a,b)=>b.updated-a.updated));}),
  messages:(account,thread)=>tx(account,["messages"],"readonly",(t,set)=>{const r=t.objectStore("messages").index("thread").getAll([account,thread]);r.onsuccess=()=>set(r.result.sort(order));}),
  append:(account,thread,message,title)=>tx(account,["threads","messages"],"readwrite",(t)=>{const s=t.objectStore("threads"),r=s.get([account,thread]);r.onsuccess=()=>{const existing=r.result;s.put({account,id:thread,title:existing?.title||title.slice(0,65)||"Nova conversa",updated:Math.max(existing?.updated||0,message.created)});t.objectStore("messages").put({...message,account,thread});};}),
  fork:(account,thread,rows,title)=>tx(account,["threads","messages"],"readwrite",t=>{t.objectStore("threads").add({account,id:thread,title:title.slice(0,65)||"Nova versão",updated:Date.now()});for(const row of rows)t.objectStore("messages").add({...row,account,thread});}),
  remove:(account,thread)=>tx(account,["threads","messages"],"readwrite",t=>{t.objectStore("threads").delete([account,thread]);const r=t.objectStore("messages").index("thread").openCursor(IDBKeyRange.only([account,thread]));r.onsuccess=()=>{const c=r.result;if(c){c.delete();c.continue();}};})
 };
})();
