// NDJSON transport with UTF-8 chunk boundaries and explicit completion.
(function(){
 async function read(response,onDelta){
  if(!response.body)throw Error("Resposta indisponível.");
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer="",text="",complete=false;
  try{
   while(!complete){
    const {done,value}=await reader.read();buffer+=done?decoder.decode():decoder.decode(value,{stream:true});
    if(buffer.length>100000)throw Error("Resposta inválida.");
    let i;while((i=buffer.indexOf("\n"))!==-1||(done&&buffer.length)){
     const line=i===-1?buffer:buffer.slice(0,i);buffer=i===-1?"":buffer.slice(i+1);
     if(!line.trim())continue;
     const e=JSON.parse(line);
     if(e.type==="error")throw Error(e.text||"Resposta interrompida.");
     if(e.type==="delta"&&typeof e.text==="string"){text+=e.text;if(text.length>8000)throw Error("Resposta muito longa.");onDelta(text);}
     else if(e.type==="done"){complete=true;break;}
     else throw Error("Resposta inválida.");
    }
    if(done)break;
   }
   if(!complete||!text.trim())throw Error("Resposta interrompida. Tente novamente.");
   return text.trim();
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 }
 globalThis.ZynoxChatStream=Object.freeze({read});
})();
