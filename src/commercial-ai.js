import {getSession} from "./auth.js";
import {moderateStudio,studioApi,studioDatabaseError} from "./studio.js";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const topics={description:"Crie uma descrição comercial clara e verdadeira do produto informado.",marketing:"Crie um texto de divulgação profissional para o canal informado.",embed:"Escreva um modelo de anúncio para Discord com título, descrição e chamada à ação. Não publique nada.",strategy:"Sugira estratégias comerciais éticas e práticas, sem prometer resultados.",promotion:"Sugira promoções transparentes com condições claras, sem inventar preços.",setup:"Oriente sobre configuração de uma loja digital; não invente funções ou caminhos que não foram confirmados.",support:"Crie uma resposta de atendimento profissional, cordial e objetiva."};
export function commercialInput(body){
 if(!body||!Object.hasOwn(topics,body.topic)||typeof body.prompt!=="string")return null;
 const prompt=body.prompt.trim();if(!prompt||prompt.length>2000)return null;
 return {topic:body.topic,prompt};
}
export async function runCommercial(ai,input){
 const result=await ai.run("@cf/google/gemma-4-26b-a4b-it",{messages:[{role:"system",content:"Você é ZYNOX AI, assistente comercial para lojas digitais no Discord. Responda em português brasileiro. "+topics[input.topic]+" Use apenas informações do pedido; sinalize informações ausentes e não invente preços, estoque, garantias, funcionalidades, resultados ou dados de clientes. Não auxilie fraude, spam, comércio ilegal, evasão de regras ou violação de direitos. Não peça senhas, tokens, keys privadas nem dados pessoais. Não execute ações externas. Entregue texto pronto para revisar e copiar."},{role:"user",content:input.prompt}],max_completion_tokens:900,stream:false,store:false});
 const value=result?.choices?.[0]?.message?.content??result?.response;const text=typeof value==="string"?value.trim():"";if(!text)throw Error("empty response");
 return text.slice(0,8000);
}
export async function commercialApi(request,env){
 const url=new URL(request.url);
 if(url.pathname==="/api/ai/status"&&request.method==="GET"){url.pathname="/api/studio/status";return studioApi(new Request(url,request),env);}
 if(url.pathname!=="/api/ai/generate"||request.method!=="POST")return fail("Rota inválida.",404);
 if(request.headers.get("Origin")!==url.origin)return fail("Origem inválida.",403);
 const user=await getSession(request,env);if(!user)return fail("Autenticação necessária.",401);
 if(!["owner","admin"].includes(user.role)&&!await env.DB.prepare("SELECT id FROM subscriptions WHERE user_id=? AND status='active' AND (lifetime=1 OR datetime(expires_at)>datetime('now'))").bind(user.id).first())return fail("Assinatura necessária.",403);
 if(typeof env.AI?.run!=="function")return fail("IA ainda não configurada.",503);
 let body;try{const raw=await request.text();if(raw.length>10000)return fail("Mensagem muito longa.",413);body=JSON.parse(raw);}catch{return fail("Dados inválidos.");}
 const input=commercialInput(body);if(!input)return fail("Escolha uma categoria e escreva até 2.000 caracteres.");
 try{await env.DB.prepare("INSERT INTO studio_usage(id,user_id,day,mode) VALUES(?,?,?,'ideas')").bind(crypto.randomUUID(),user.id,new Date().toISOString().slice(0,10)).run();}
 catch(e){if(studioDatabaseError(e))return fail("Banco da IA não atualizado. Verifique as migrações D1.",503);if(String(e).includes("studio_access_denied"))return fail("Acesso indisponível.",403);if(String(e).includes("studio_daily_limit"))return fail("Limite diário de ideias e textos atingido.",429);throw e;}
 try{if(!await moderateStudio(env.AI,input.prompt))return fail("Pedido não permitido pelas regras de conteúdo.",422);const text=await runCommercial(env.AI,input);if(!await moderateStudio(env.AI,text))return fail("A resposta não pôde ser disponibilizada.",422);return json({text});}
 catch{return fail("Não foi possível gerar a resposta. Confira a disponibilidade da IA.",502);}
}
