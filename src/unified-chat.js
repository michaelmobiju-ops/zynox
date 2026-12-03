import {getSession} from "./auth.js";
import {studioApi,studioDatabaseError} from "./studio.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
export const models={text:"gpt-6.2-sol",image:"gpt-image-2.5-flare",moderation:"omni-moderation-latest"};
export const openAIReady=env=>typeof env.OPENAI_API_KEY==="string"&&env.OPENAI_API_KEY.trim().length>20;
const shapes={avatar:"1024x1024",square:"1024x1024",banner:"1536x1024",portrait:"1024x1536",image:"1024x1024"};
export function chatInput(b){
 if(!b||!["ideas","image"].includes(b.mode)||typeof b.prompt!=="string"||!b.prompt.trim()||b.prompt.length>2000)return null;
 if(b.mode==="image"&&!Object.hasOwn(shapes,b.format))return null;
 const history=b.history??[];if(!Array.isArray(history)||history.length>8||history.some(m=>!m||!["user","assistant"].includes(m.role)||typeof m.content!=="string"||m.content.length>2000)||history.reduce((n,m)=>n+m.content.length,0)>12000)return null;
 return {mode:b.mode,prompt:b.prompt.trim(),format:b.format,history};
}
class ProviderError extends Error{constructor(status,code){super("provider error");this.status=status;this.code=code;}}
async function call(env,path,body,request=fetch){
 const r=await request("https://api.openai.com/v1/"+path,{method:"POST",headers:{Authorization:"Bearer "+env.OPENAI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});
 if(!r.ok){let code;try{code=(await r.json()).error?.code;}catch{}throw new ProviderError(r.status,code);}
 return r.json();
}
export async function moderateOpenAI(env,input,request=fetch){
 const r=await call(env,"moderations",{model:models.moderation,input},request);
 if(!Array.isArray(r.results)||!r.results.length||r.results.some(x=>typeof x.flagged!=="boolean"))throw Error("invalid moderation");
 return r.results.every(x=>!x.flagged);
}
export async function generateOpenAI(env,input,request=fetch){
 if(input.mode==="image"){
  const r=await call(env,"images/generations",{model:models.image,prompt:"Crie uma arte profissional segura. "+(input.format==="banner"?"Composição horizontal com conteúdo no centro. ":"")+input.prompt,size:shapes[input.format],quality:"medium",n:1,output_format:"png"},request);
  const b=r.data?.[0]?.b64_json;if(typeof b!=="string"||b.length>14000000)throw Error("invalid image");
  const bytes=Uint8Array.from(atob(b),c=>c.charCodeAt(0));
  if(bytes.length<10||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))throw Error("invalid image");
  return new Response(bytes,{headers:{"Content-Type":"image/png","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 const r=await call(env,"responses",{model:models.text,store:false,reasoning:{effort:"low"},max_output_tokens:1500,instructions:"Você é o assistente ZYNOX AI, baseado em modelos OpenAI. Converse naturalmente em português brasileiro, ou no idioma solicitado. Ajude com dúvidas, ideias, nomes, marketing e organização de lojas. Não finja acesso a dados, pedidos, Discord, internet ou ações externas. Não solicite segredos ou dados pessoais. Respeite segurança e direitos de terceiros. Não invente informações. Responda ao último pedido considerando o contexto fornecido.",input:[...input.history,{role:"user",content:input.prompt}]},request);
 const text=(r.output||[]).filter(x=>x.type==="message").flatMap(x=>x.content||[]).map(x=>x.type==="output_text"?x.text:x.type==="refusal"?x.refusal:"").filter(Boolean).join("\n").trim();
 if(!text)throw Error("empty response");
 return json({type:"ideas",text:text.slice(0,8000)});
}
export async function unifiedChat(request,env){
 const url=new URL(request.url);
 if(url.pathname==="/api/chat/status"&&request.method==="GET"){
  url.pathname="/api/studio/status";const r=await studioApi(new Request(url,request),env);if(!r.ok)return r;
  const d=await r.json();return json({...d,available:openAIReady(env)&&!!env.CHAT_RATE_LIMITER,provider:"OpenAI"});
 }
 if(url.pathname!=="/api/chat/generate"||request.method!=="POST")return fail("Rota inválida.",404);
 if(request.headers.get("Origin")!==url.origin)return fail("Origem inválida.",403);
 const u=await getSession(request,env);if(!u)return fail("Autenticação necessária.",401);
 if(!["owner","admin"].includes(u.role)&&!await env.DB.prepare("SELECT id FROM subscriptions WHERE user_id=? AND status='active' AND (lifetime=1 OR datetime(expires_at)>datetime('now'))").bind(u.id).first())return fail("Assinatura necessária.",403);
 if(!openAIReady(env)||!env.CHAT_RATE_LIMITER)return fail("Conexão OpenAI não configurada. O DONO precisa adicionar o secret OPENAI_API_KEY e publicar.",503);
 let b;try{const raw=await request.text();if(raw.length>20000)return fail("Mensagem muito longa.",413);b=chatInput(JSON.parse(raw));}catch{return fail("Dados inválidos.");}
 if(!b)return fail("Mensagem inválida.");
 if(!(await env.CHAT_RATE_LIMITER.limit({key:u.id})).success)return fail("Muitas solicitações. Tente novamente em um minuto.",429);
 // Existing atomic D1 quota trigger remains authoritative. No daily cap on Premium.
 try{await env.DB.prepare("INSERT INTO studio_usage(id,user_id,day,mode) VALUES(?,?,?,?)").bind(crypto.randomUUID(),u.id,new Date().toISOString().slice(0,10),b.mode).run();}
 catch(e){if(studioDatabaseError(e))return fail("Banco da IA não atualizado.",503);if(String(e).includes("studio_access_denied"))return fail("Acesso indisponível.",403);if(String(e).includes("studio_daily_limit"))return fail("Limite diário atingido.",429);throw e;}
 try{if(!await moderateOpenAI(env,[...b.history.map(m=>m.content),b.prompt]))return fail("Pedido não permitido pelas regras de conteúdo.",422);const r=await generateOpenAI(env,b);if(b.mode==="ideas"&&!await moderateOpenAI(env,(await r.clone().json()).text))return fail("A resposta não pôde ser disponibilizada.",422);return r;}
 catch(e){if(e instanceof ProviderError){if(e.status===401||e.status===403)return fail("Credencial ou acesso ao modelo OpenAI indisponível.",503);if(e.status===429)return fail("Limite ou saldo da API OpenAI atingido. Confira a conta do provedor.",429);if(e.status===400&&e.code==="content_policy_violation")return fail("Pedido recusado pelo provedor.",422);}console.warn("openai_chat_failed",{error:e?.name,status:e?.status});return fail("Não foi possível obter resposta da OpenAI. Confira o acesso ao modelo e tente novamente.",502);}
}
