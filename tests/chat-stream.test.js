import test from "node:test";import assert from "node:assert/strict";
import {moderatedTextStream} from "../src/chat-stream.js";
import {generateWorkersAI,chatInput} from "../src/unified-chat.js";
import "../public/chat-stream.js";
const enc=new TextEncoder();
function source(parts){return new ReadableStream({start(c){for(const p of parts)c.enqueue(typeof p==="string"?enc.encode(p):p);c.close();}});}
const sse=(text)=>"data: "+JSON.stringify({choices:[{delta:{content:text}}]})+"\n\n";
test("real SSE streaming handles fragmented UTF-8, hides reasoning and checks each cumulative batch",async()=>{
 const bytes=enc.encode(sse("Olá mundo."));const at=bytes.indexOf(195)+1;
 const checks=[],updates=[];
 const r=moderatedTextStream(source([bytes.slice(0,at),bytes.slice(at),"data: {\"choices\":[{\"delta\":{\"reasoning_content\":\"hidden\"}}]}\n\n",sse(" Mais texto."),"data: [DONE]\n\n"]),async text=>{checks.push(text);return true;},{minChunk:5});
 const text=await globalThis.ZynoxChatStream.read(r,t=>updates.push(t));assert.equal(text,"Olá mundo. Mais texto.");assert.equal(updates.length,2);assert.deepEqual(checks,updates);
});
test("blocked text is not emitted and incomplete answers fail",async()=>{
 let updates=[];const r=moderatedTextStream(source([sse("permitido"),sse(" bloqueado"),"data: [DONE]\n"]),async text=>!text.includes("bloqueado"),{minChunk:5});
 await assert.rejects(()=>globalThis.ZynoxChatStream.read(r,t=>updates.push(t)),/disponibilizada/);assert.deepEqual(updates,["permitido"]);
 const broken=moderatedTextStream(source([sse("incompleto")]),async()=>true);
 await assert.rejects(()=>globalThis.ZynoxChatStream.read(broken,()=>{}),/interrompida/);
});
test("text streaming is opt in and uses provider stream plus moderation",async()=>{
 const input=chatInput({mode:"ideas",prompt:"Oi",stream:true});const calls=[];
 const r=await generateWorkersAI({run:async(m,b)=>{calls.push(b.stream);return b.stream?source([sse("Olá!"),"data: [DONE]\n"]):{response:"safe"};}},input);
 assert.equal(await globalThis.ZynoxChatStream.read(r,()=>{}),"Olá!");assert.deepEqual(calls,[true,undefined]);
 assert.equal(chatInput({mode:"image",format:"image",prompt:"Logo",stream:true}).stream,undefined);
});
