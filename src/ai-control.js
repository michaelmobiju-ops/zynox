import {openAIReady,models,moderateOpenAI,generateOpenAI} from "./unified-chat.js";
import {moderateStudio,runStudioModel} from "./studio.js";
import {runCommercial} from "./commercial-ai.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export const aiModels={moderation:"@cf/meta/llama-guard-3-8b",text:"@cf/meta/llama-3.1-8b-instruct",image:"@cf/black-forest-labs/flux-1-schnell"};
export async function testAI(ai,mode){
 const start=Date.now();try{
 if(mode==="moderation"){if(!await moderateStudio(ai,"Crie um logotipo roxo com uma letra Z."))throw Error("moderation");}
 else if(mode==="text"){if(!await moderateStudio(ai,"Sugira três nomes para uma loja de design."))throw Error("moderation");const text=await runCommercial(ai,{topic:"marketing",prompt:"Escreva uma frase de boas-vindas para uma loja de design, sem inventar ofertas."});if(!await moderateStudio(ai,text))throw Error("moderation");}
 else if(mode==="image"){const prompt="Logotipo abstrato geométrico roxo sobre fundo escuro, sem pessoas, sem palavras.";if(!await moderateStudio(ai,prompt))throw Error("moderation");const r=await runStudioModel(ai,{mode:"image",format:"avatar",prompt});const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<100||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error("image");}
 else throw Error("invalid");
 return {ok:true,model:aiModels[mode],duration_ms:Date.now()-start};
 }catch(e){console.warn("ai_diagnostic_failed",{mode,error:e?.name});return {ok:false,model:aiModels[mode],duration_ms:Date.now()-start,error:"Modelo não respondeu corretamente. Confira disponibilidade, permissões e cota na Cloudflare."};}
}
export async function aiControl(request,env,user,body){
 if(user.role!=="owner")return json({error:"Acesso exclusivo do dono."},403);
 if(request.method==="GET")return json({binding:openAIReady(env)&&!!env.CHAT_RATE_LIMITER,media:!!env.SALE_IMAGES,diagnostics:!!env.AI_DIAGNOSTICS_LIMITER,models});
 if(request.method!=="POST"||!Object.hasOwn(aiModels,body?.mode||""))return json({error:"Teste inválido."},400);
 if(!openAIReady(env)||!env.AI_DIAGNOSTICS_LIMITER||!env.CHAT_RATE_LIMITER)return json({error:"Bindings de IA ou diagnóstico ainda não configurados."},503);
 if(!(await env.AI_DIAGNOSTICS_LIMITER.limit({key:user.id})).success)return json({error:"Aguarde um minuto entre os testes."},429);
 const start=Date.now();try{
 const prompt="Crie um logotipo geométrico roxo com letra Z, sem pessoas.";
 if(!await moderateOpenAI(env,prompt))throw Error("moderation");
 if(body.mode!=="moderation"){const r=await generateOpenAI(env,{mode:body.mode==="image"?"image":"ideas",prompt:body.mode==="text"?"Escreva uma frase de boas-vindas.":prompt,format:"avatar",history:[]});if(body.mode==="text"&&!await moderateOpenAI(env,(await r.json()).text))throw Error("moderation");}
 return json({ok:true,model:models[body.mode],duration_ms:Date.now()-start});
 }catch{return json({ok:false,model:models[body.mode],duration_ms:Date.now()-start,error:"Confira credencial, saldo e acesso aos modelos OpenAI."});}
}
