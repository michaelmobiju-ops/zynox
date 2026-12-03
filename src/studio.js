import {getSession} from "./auth.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const formats={avatar:"square avatar or logo for a Discord bot, centered readable icon, ample margins",banner:"wide horizontal banner composition, all important elements within the center horizontal third, cinematic composition",portrait:"vertical poster layout, centered subject and generous margins",square:"square social media artwork, centered composition",image:"professional digital artwork, clean composition"};
export function studioInput(body){
 if(!body||typeof body.prompt!=="string"||!["image","ideas"].includes(body.mode))return null;
 const prompt=body.prompt.trim();if(!prompt||prompt.length>1500)return null;
 if(body.mode==="image"&&!Object.hasOwn(formats,body.format))return null;
 return {prompt,mode:body.mode,format:body.mode==="image"?body.format:null};
}
export async function moderateStudio(ai,prompt){
 const r=await ai.run("@cf/meta/llama-guard-3-8b",{messages:[{role:"user",content:prompt}],max_tokens:64,temperature:0});
 const result=typeof r.response==="string"?r.response.trim().toLowerCase():"";
 if(result==="safe")return true;
 if(/^unsafe(?:\s|$)/.test(result))return false;
 throw Error("moderation unavailable");
}
export async function runStudioModel(ai,input){
 if(input.mode==="ideas"){
  const result=await ai.run("@cf/google/gemma-4-26b-a4b-it",{messages:[{role:"system",content:"Você é ZYNOX Studio, assistente de branding. Responda em português brasileiro apenas com ideias criativas de nomes, slogans, identidade visual ou conceitos solicitados. Seja conciso e original. Não forneça instruções perigosas, ilegais ou de outros assuntos. Não invente verificação de marcas ou disponibilidade de nomes."},{role:"user",content:input.prompt}],max_completion_tokens:550,stream:false,store:false});
  const text=result?.choices?.[0]?.message?.content??result?.response;
  if(typeof text!=="string"||!text.trim())throw Error("empty");
  return json({type:"ideas",text:text.trim().slice(0,6000)});
 }
 const result=await ai.run("@cf/black-forest-labs/flux-1-schnell",{prompt:"Create a professional "+formats[input.format]+". Safe, non-explicit creative artwork for a digital store or Discord bot. User design brief: "+input.prompt,steps:8});
 if(typeof result.image!=="string"||result.image.length>8000000)throw Error("invalid image");
 const bytes=Uint8Array.from(atob(result.image),c=>c.charCodeAt(0));
 if(bytes.length<3||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw Error("invalid image");
 return new Response(bytes,{headers:{"Content-Type":"image/jpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
export function studioDatabaseError(e){return /no such table|no such column|has no column named/i.test(String(e?.message||e));}
export async function studioApi(request,env){
 const user=await getSession(request,env);if(!user)return fail("Autenticação necessária.",401);
 const privileged=["owner","admin"].includes(user.role);
 const subscription=privileged?null:await env.DB.prepare("SELECT plan FROM subscriptions WHERE user_id=? AND status='active' AND (lifetime=1 OR datetime(expires_at)>datetime('now'))").bind(user.id).first();
 if(!privileged&&!subscription)return fail("Assinatura necessária.",403);
 const plan=privileged?"staff":subscription.plan;
 const url=new URL(request.url);
 if(url.pathname==="/api/studio/status"&&request.method==="GET"){
  try{
  const day=new Date().toISOString().slice(0,10);
  const usage=(await env.DB.prepare("SELECT mode,count(*) AS total,sum(CASE WHEN user_id=? THEN 1 ELSE 0 END) AS own FROM studio_usage WHERE day=? GROUP BY mode").bind(user.id,day).all()).results;
  const remaining=(mode,own,global)=>{const r=usage.find(x=>x.mode===mode);const a=own===null?Infinity:own-(r?.own||0),b=global===null?Infinity:global-(r?.total||0),n=Math.min(a,b);return n===Infinity?null:Math.max(0,n);};
  const configs=(await env.DB.prepare("SELECT plan,images,ideas,unlimited FROM studio_plan_limits WHERE plan IN(?, 'global')").bind(plan).all()).results;
  const limits=configs.find(r=>r.plan===plan),global=configs.find(r=>r.plan==="global");
  if(!limits||!global)return fail("Configuração de cotas da IA incompleta. Verifique as migrações do D1.",503);
  const ownImages=limits.unlimited?null:limits.images,ownIdeas=limits.unlimited?null:limits.ideas;
  return json({available:typeof env.AI?.run==="function",plan,limits:{images:ownImages,ideas:ownIdeas},global_cap_enabled:!global.unlimited,remaining:{images:remaining("image",ownImages,global.unlimited?null:global.images),ideas:remaining("ideas",ownIdeas,global.unlimited?null:global.ideas)},reset:"UTC"});
  }catch(e){if(studioDatabaseError(e))return fail("Banco da IA não atualizado. Verifique as migrações D1 0024, 0025, 0026 e 0038.",503);throw e;}
 }
 if(url.pathname!=="/api/studio/generate"||request.method!=="POST")return fail("Rota inválida.",404);
 if(request.headers.get("Origin")!==url.origin)return fail("Origem inválida.",403);
 if(typeof env.AI?.run!=="function")return fail("IA ainda não configurada.",503);
 let body;try{const raw=await request.text();if(raw.length>8000)return fail("Mensagem muito longa.",413);body=JSON.parse(raw);}catch{return fail("Dados inválidos.");}
 const input=studioInput(body);if(!input)return fail("Escolha o modo e descreva seu pedido em até 1.500 caracteres.");
 const day=new Date().toISOString().slice(0,10);
 try{await env.DB.prepare("INSERT INTO studio_usage(id,user_id,day,mode) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,day,input.mode).run();}
 catch(e){if(studioDatabaseError(e))return fail("Banco da IA não atualizado. Verifique as migrações D1.",503);if(String(e).includes("studio_access_denied"))return fail("Acesso ao Studio indisponível.",403);if(String(e).includes("studio_daily_limit"))return fail("Limite diário do Studio atingido. Tente novamente após a renovação diária.",429);throw e;}
 try{if(!await moderateStudio(env.AI,input.prompt))return fail("Pedido não permitido pelas regras de conteúdo do Studio.",422);const response=await runStudioModel(env.AI,input);if(input.mode==="ideas"){const result=await response.clone().json();if(!await moderateStudio(env.AI,result.text))return fail("A resposta não pôde ser disponibilizada.",422);}return response;}catch{return fail("Não foi possível gerar o conteúdo agora. Confira a disponibilidade e os limites da IA.",502);}
}
export async function cleanStudioUsage(env){await env.DB.prepare("DELETE FROM studio_usage WHERE id IN(SELECT id FROM studio_usage WHERE day<date('now','-30 days') LIMIT 500)").run();}
