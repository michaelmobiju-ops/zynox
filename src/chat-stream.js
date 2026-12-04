// Consume Workers AI SSE, never expose provider reasoning or unmoderated output.
const enc=new TextEncoder();
export async function* providerText(source){
 const reader=source.getReader(),decoder=new TextDecoder();
 let buffer="",finished=false;
 try{
  while(!finished){
   const {done,value}=await reader.read();buffer+=done?decoder.decode():decoder.decode(value,{stream:true});
   if(buffer.length>65536)throw Error("invalid AI event");
   let i;while((i=buffer.indexOf("\n"))!==-1||(done&&buffer.length)){
    const line=(i===-1?buffer:buffer.slice(0,i)).trim();buffer=i===-1?"":buffer.slice(i+1);
    if(!line.startsWith("data:"))continue;
    const payload=line.slice(5).trim();if(payload==="[DONE]"){finished=true;break;}
    if(!payload)continue;
    const data=JSON.parse(payload);if(data.error)throw Error("AI stream error");
    const choice=data.choices?.[0];
    const delta=choice?.delta?.content??data.response;
    if(typeof delta==="string"&&delta)yield delta;
    if(choice?.finish_reason==="stop"||choice?.finish_reason==="length")finished=true;
   }
   if(done)break;
  }
  if(!finished)throw Error("incomplete AI response");
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export function moderatedTextStream(source,check,{minChunk=280,maxLength=8000}={}){
 let canceled=false;
 const output=new ReadableStream({
  async start(controller){
   const emit=(event)=>{if(!canceled)controller.enqueue(enc.encode(JSON.stringify(event)+"\n"));};
   let full="",sent=0;
   async function flush(){
    if(full.length===sent)return;
    if(!await check(full)){const e=Error("blocked");e.blocked=true;throw e;}
    if(canceled)return;
    emit({type:"delta",text:full.slice(sent)});sent=full.length;
   }
   try{
    for await(const token of providerText(source)){
     if(canceled)break;
     full+=(token.slice(0,Math.max(0,maxLength-full.length)));
     const pending=full.slice(sent);
     if(pending.length>=minChunk||pending.length>=120&&/[.!?]\s*$/.test(pending))await flush();
     if(full.length>=maxLength)break;
    }
    if(!canceled){if(!full.trim())throw Error("empty response");await flush();emit({type:"done"});controller.close();}
   }catch(e){if(!canceled){emit({type:"error",text:e.blocked?"A resposta não pôde ser disponibilizada.":"A resposta foi interrompida. Tente novamente."});controller.close();}}
  },
  cancel(){canceled=true; if(!source.locked) return source.cancel().catch(()=>{});}
 });
 return new Response(output,{headers:{"Content-Type":"application/x-ndjson; charset=utf-8","Cache-Control":"no-store, no-transform","X-Content-Type-Options":"nosniff"}});
}
