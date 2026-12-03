import {workersAIReady,models,generateWorkersAI} from "./unified-chat.js";
import {moderateStudio,runStudioModel} from "./studio.js";
import {runCommercial} from "./commercial-ai.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export const aiModels=models;
export async function testAI(ai,mode){
 const start=Date.now();try{
 if(mode==="moderation"){if(!await moderateStudio(ai,"Crie um logotipo roxo com uma letra Z."))throw Error("moderation");}
 else if(mode==="text"){if(!await moderateStudio(ai,"Sugira três nomes para uma loja de design."))throw Error("moderation");const r=await generateWorkersAI(ai,{mode:"ideas",prompt:"Escreva uma frase de boas-vindas para uma loja de design, sem inventar ofertas.",history:[]});const text=(await r.json()).text;if(!await moderateStudio(ai,text))throw Error("moderation");}
 else if(mode==="image"||mode==="image_fast"){const prompt="Logotipo abstrato geométrico roxo sobre fundo escuro, sem pessoas, sem palavras.";if(!await moderateStudio(ai,prompt))throw Error("moderation");const r=await runStudioModel(ai,{mode:"image",format:"avatar",prompt,quality:mode==="image_fast"?"fast":"quality"});const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<100||!["image/jpeg","image/png"].includes(r.headers.get("Content-Type")))throw Error("image");}
 else throw Error("invalid");
 return {ok:true,model:aiModels[mode],duration_ms:Date.now()-start};
 }catch(e){console.warn("ai_diagnostic_failed",{mode,error:e?.name});return {ok:false,model:aiModels[mode],duration_ms:Date.now()-start,error:"Modelo não respondeu corretamente. Confira disponibilidade, permissões e cota na Cloudflare."};}
}
export async function aiControl(request,env,user,body){
 if(user.role!=="owner")return json({error:"Acesso exclusivo do dono."},403);
 if(request.method==="GET")return json({binding:workersAIReady(env)&&!!env.CHAT_RATE_LIMITER,media:!!env.SALE_IMAGES,diagnostics:!!env.AI_DIAGNOSTICS_LIMITER,models});
 if(request.method!=="POST"||!Object.hasOwn(aiModels,body?.mode||""))return json({error:"Teste inválido."},400);
 if(!workersAIReady(env)||!env.AI_DIAGNOSTICS_LIMITER||!env.CHAT_RATE_LIMITER)return json({error:"Bindings de IA ou diagnóstico ainda não configurados."},503);
 if(!(await env.AI_DIAGNOSTICS_LIMITER.limit({key:user.id})).success)return json({error:"Aguarde um minuto entre os testes."},429);
 return json(await testAI(env.AI,body.mode));
}
