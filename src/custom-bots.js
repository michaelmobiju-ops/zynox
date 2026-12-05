import {startGateway,validPresence} from "./bot-gateway.js";
import {getSession} from "./auth.js";
const respond=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const fail=(message,status=400)=>respond({error:message},status);
const enc=new TextEncoder();
async function key(env){
 if(!env.PASSWORD_PEPPER||env.PASSWORD_PEPPER.length<16)throw Error("Criptografia indisponível: configure PASSWORD_PEPPER.");
 const root=await crypto.subtle.importKey("raw",enc.encode(env.PASSWORD_PEPPER),"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("zynox-custom-bots-v1"),info:enc.encode("discord-bot-token")},root,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
const unhex=str=>Uint8Array.from(str.match(/../g)||[],x=>parseInt(x,16));
async function seal(env,value){const iv=crypto.getRandomValues(new Uint8Array(12));const bytes=await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(env),enc.encode(value));return hex(iv)+":"+hex(new Uint8Array(bytes));}
export async function customBotToken(env,record){const [iv,data]=record.token_cipher.split(":");return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unhex(iv)},await key(env),unhex(data)));}
export async function botTokenForStore(env,storeId){
 let record;
 try{record=await env.DB.prepare("SELECT token_cipher FROM custom_bots WHERE store_id=?").bind(storeId).first();}
 catch(error){if(!String(error).includes("no such table"))throw error;return env.DISCORD_BOT_TOKEN||null;}
 if(record)return customBotToken(env,record);
 return env.DISCORD_BOT_TOKEN||null;
}
async function discord(token,path,options={}){
 const response=await fetch("https://discord.com/api/v10"+path,{...options,headers:{Authorization:"Bot "+token,...options.headers},signal:AbortSignal.timeout(9000)});
 const data=await response.json().catch(()=>({}));
 return {ok:response.ok,status:response.status,data};
}
export function canManageGuild(guild,member,userId){
 if(!guild||!member||!userId||!Array.isArray(guild.roles)||!Array.isArray(member.roles))return false;
 if(guild.owner_id===userId)return true;
 try{const roles=new Set([guild.id,...member.roles]);const permissions=guild.roles.reduce((n,r)=>roles.has(r.id)?n|BigInt(r.permissions):n,0n);return (permissions&40n)!==0n;}catch{return false;}
}
export function botInvite(app,guild){if(!/^\d{17,22}$/.test(app)||!/^\d{17,22}$/.test(guild))return null;return "https://discord.com/oauth2/authorize?"+new URLSearchParams({client_id:app,guild_id:guild,scope:"bot applications.commands",permissions:"117776",disable_guild_select:"true"}).toString();}

export async function customBots(request,env){
 const url=new URL(request.url);
 const user=await getSession(request,env);
 if(!user)return fail("Autenticação necessária.",401);
 if(user.role==="subscriber"&&!await env.DB.prepare("SELECT id FROM subscriptions WHERE user_id=? AND status='active' AND (lifetime=1 OR datetime(expires_at)>datetime('now'))").bind(user.id).first())return fail("Assinatura necessária.",403);
 if(!["GET","POST"].includes(request.method))return fail("Método não permitido.",405);
 if(request.method==="POST"&&request.headers.get("Origin")!==url.origin)return fail("Origem não autorizada.",403);
 let body={};if(request.method==="POST"){try{body=await request.json()}catch{return fail("JSON inválido.");}}
 if(request.method==="GET"&&url.pathname==="/api/custom-bot/list"){
  const bots=(await env.DB.prepare("SELECT c.store_id,c.application_id,c.bot_name AS name,s.name AS store_name FROM custom_bots c JOIN stores s ON s.id=c.store_id WHERE s.owner_id=? ORDER BY c.bot_name").bind(user.id).all()).results;
  const stores=(await env.DB.prepare("SELECT id,name,guild_id FROM stores WHERE owner_id=? ORDER BY name").bind(user.id).all()).results;
  return respond({bots,stores,needsDiscord:!user.discord_id});
 }
 if(request.method==="POST"&&["/api/custom-bot/validate","/api/custom-bot/link"].includes(url.pathname)){
  const guildId=String(body.guild_id||""),token=typeof body.token==="string"?body.token.trim():"";
  if(!user.discord_id||!/^\d{17,22}$/.test(guildId)||token.length<40||token.length>300||!/^[A-Za-z0-9._-]+$/.test(token))return fail("Vincule sua conta Discord e informe servidor e token válidos.");
  const existing=await env.DB.prepare("SELECT id,owner_id FROM stores WHERE guild_id=?").bind(guildId).first();
  if(existing&&existing.owner_id!==user.id)return fail("Servidor indisponível.",403);
  const [identity,app]=await Promise.all([discord(token,"/users/@me"),discord(token,"/oauth2/applications/@me")]);
  if(!identity.ok||!identity.data.bot||!app.ok||!/^\d{17,22}$/.test(String(app.data.id))||!/^\d{17,22}$/.test(String(identity.data.id))||!/^[a-f0-9]{64}$/i.test(app.data.verify_key||""))return fail("Token ou aplicação inválida.",403);
  if(String(app.data.id)===String(env.DISCORD_CLIENT_ID))return fail("A aplicação principal da ZYNOX não pode ser vinculada como bot próprio.",403);
  const invite=botInvite(String(app.data.id),guildId);
  if(url.pathname.endsWith("/validate"))return respond({name:identity.data.username,invite_url:invite});
  const [guild,member]=await Promise.all([discord(token,"/guilds/"+guildId),discord(token,"/guilds/"+guildId+"/members/"+user.discord_id)]);
  if(!guild.ok&&(guild.status===403||guild.status===404))return respond({success:false,needs_install:true,invite_url:invite});
  if(!guild.ok||!member.ok||guild.data.id!==guildId||!canManageGuild(guild.data,member.data,user.discord_id))return fail("Não foi possível verificar suas permissões de gerenciamento no servidor.",403);
  if(existing){const linked=await env.DB.prepare("SELECT application_id FROM custom_bots WHERE store_id=?").bind(existing.id).first();if(linked&&linked.application_id!==app.data.id)return fail("A loja já possui outro bot conectado.",409);}
  const duplicate=await env.DB.prepare("SELECT store_id FROM custom_bots WHERE application_id=?").bind(app.data.id).first();
  if(duplicate&&duplicate.store_id!==existing?.id)return fail("Este bot já está conectado a outra loja.",409);
  const storeId=existing?.id||crypto.randomUUID(),cipher=await seal(env,token);
  try{await env.DB.batch([
   ...(!existing?[env.DB.prepare("INSERT INTO stores(id,owner_id,name,guild_id) VALUES(?,?,?,?) ON CONFLICT(guild_id) DO NOTHING").bind(storeId,user.id,String(guild.data.name||"Servidor").slice(0,100),guildId)]:[]),
   env.DB.prepare("INSERT INTO custom_bots(store_id,application_id,bot_user_id,public_key,token_cipher,bot_name) SELECT id,?,?,?,?,? FROM stores WHERE id=? AND owner_id=? AND guild_id=? ON CONFLICT(store_id) DO UPDATE SET token_cipher=excluded.token_cipher,public_key=excluded.public_key,bot_name=excluded.bot_name,updated_at=CURRENT_TIMESTAMP WHERE custom_bots.application_id=excluded.application_id AND custom_bots.bot_user_id=excluded.bot_user_id").bind(app.data.id,identity.data.id,app.data.verify_key,cipher,identity.data.username||"Bot",storeId,user.id,guildId)
  ]);}catch(e){if(String(e).includes("plan_store_quota"))return fail("Limite de lojas do plano atingido.",409);return fail("Não foi possível vincular o bot. Confira se o servidor ou aplicação já está em uso.",409);}
  const linked=await env.DB.prepare("SELECT c.application_id FROM custom_bots c JOIN stores s ON s.id=c.store_id WHERE s.id=? AND s.owner_id=? AND s.guild_id=?").bind(storeId,user.id,guildId).first();
  if(linked?.application_id!==app.data.id)return fail("Não foi possível concluir o vínculo.",409);
  return respond({success:true,store_id:storeId,interactions_url:url.origin+"/discord/interactions/"+app.data.id});
 }
 const storeId=String(body.store_id||url.searchParams.get("store")||"");
 const store=await env.DB.prepare("SELECT id,guild_id FROM stores WHERE id=? AND owner_id=?").bind(storeId,user.id).first();
 if(!store)return fail("Servidor não encontrado ou sem permissão.",404);
 const current=await env.DB.prepare("SELECT store_id,application_id,bot_user_id,bot_name,public_key,token_cipher FROM custom_bots WHERE store_id=?").bind(storeId).first();
 if(url.pathname==="/api/custom-bot/details"&&request.method==="GET"){
  if(!current)return fail("Bot não encontrado.",404);
  const token=await customBotToken(env,current);
  const safe=async path=>{try{return await discord(token,path);}catch{return {ok:false,status:0,data:{}};}};
  const [identity,app,member,gateway]=await Promise.all([safe("/users/@me"),safe("/oauth2/applications/@me"),safe("/guilds/"+store.guild_id+"/members/"+current.bot_user_id),startGateway(env,storeId,"status")]);
  const u=identity.data||{},cdn=(kind,hash)=>typeof hash==="string"&&/^(a_)?[a-f0-9]+$/i.test(hash)&&u.id?"https://cdn.discordapp.com/"+kind+"/"+u.id+"/"+hash+"."+(hash.startsWith("a_")?"gif":"png")+"?size=512":null;
  return respond({name:identity.ok?u.username:current.bot_name,nickname:member.ok?(member.data.nick||""):null,bio:app.ok?(app.data.description||""):null,avatar_url:identity.ok?cdn("avatars",u.avatar):null,banner_url:identity.ok?cdn("banners",u.banner):null,gateway,interactions_url:url.origin+"/discord/interactions/"+current.application_id,checks:{identity:identity.status,application:app.status,guild_member:member.status}});
 }
 if(url.pathname==="/api/custom-bot/presence"&&request.method==="POST"){
  if(!current)return fail("Bot não encontrado.",404);
  const activity=typeof body.activity==="string"?body.activity.trim():"",presence={status:body.status,activities:activity?[{name:activity,type:Number(body.type)}]:[],afk:false,since:null};
  if(!validPresence(presence)||![0,2,3,5].includes(Number(body.type)))return fail("Presença inválida.");
  const gateway=await startGateway(env,storeId,"presence",{presence});
  if(gateway.state==="unavailable")return fail("Gateway indisponível.",503);
  return respond({gateway});
 }
 if(url.pathname==="/api/custom-bot/power"&&request.method==="POST"){
  if(!current)return fail("Bot não encontrado.",404);
  if(!["enable","disable","restart"].includes(body.action)||((body.action==="enable"||body.action==="restart")&&body.confirm!==true))return fail("Confirme a ativação da presença.");
  const gateway=await startGateway(env,storeId,body.action);
  if(gateway.state==="unavailable")return fail("Gateway indisponível.",503);
  return respond({gateway});
 }
 if(url.pathname==="/api/custom-bot/commands"&&request.method==="POST"){
  if(!current)return fail("Bot não encontrado.",404);
  const token=await customBotToken(env,current),path="/applications/"+current.application_id+"/guilds/"+store.guild_id+"/commands";
  const commands=[{name:"ping",description:"Testar conexão"},{name:"zynox",description:"Conhecer a ZYNOX"},{name:"ajuda",description:"Comandos disponíveis"},{name:"painel",description:"Abrir o painel"}],results=[];
  for(const command of commands){const r=await discord(token,path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(command)});results.push({name:command.name,ok:r.ok,status:r.status});}
  return respond({success:results.every(r=>r.ok),results});
 }
 if(url.pathname==="/api/custom-bot/replace-token"&&request.method==="POST"){
  if(!current)return fail("Bot não encontrado.",404);
  const token=String(body.token||"").trim();if(token.length<40||token.length>300||!/^[A-Za-z0-9._-]+$/.test(token))return fail("Token inválido.");
  const [identity,app,member]=await Promise.all([discord(token,"/users/@me"),discord(token,"/oauth2/applications/@me"),discord(token,"/guilds/"+store.guild_id+"/members/"+current.bot_user_id)]);
  if(!identity.ok||!identity.data.bot||!app.ok||!member.ok||identity.data.id!==current.bot_user_id||app.data.id!==current.application_id)return fail("O token precisa pertencer ao mesmo bot e servidor.",403);
  const r=await env.DB.prepare("UPDATE custom_bots SET token_cipher=?,updated_at=CURRENT_TIMESTAMP WHERE store_id=? AND application_id=?").bind(await seal(env,token),storeId,current.application_id).run();
  if(!r.meta.changes)return fail("Bot alterado. Atualize a página.",409);
  const state=await startGateway(env,storeId,"status");return respond({success:true,gateway:state.enabled?await startGateway(env,storeId,"restart"):state});
 }
 if(url.pathname==="/api/custom-bot/save"&&request.method==="POST"){
  if(!current)return fail("Bot não encontrado.",404);
  const changes=body.changes,allowed=["avatar","banner","bio","nickname"];
  if(!changes||typeof changes!=="object"||Array.isArray(changes)||!Object.keys(changes).length||Object.keys(changes).some(k=>!allowed.includes(k)))return fail("Alterações inválidas.");
  for(const k of ["avatar","banner"])if(k in changes&&(typeof changes[k]!=="string"||changes[k].length>1400000||!/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(changes[k])))return fail("Imagem inválida ou superior a 1 MB.");
  if("bio" in changes&&(typeof changes.bio!=="string"||changes.bio.length>400))return fail("Biografia inválida.");
  if("nickname" in changes&&(typeof changes.nickname!=="string"||changes.nickname.length>32||/[\r\n]/.test(changes.nickname)))return fail("Apelido inválido.");
  const token=await customBotToken(env,current),results={};
  for(const k of allowed){if(!(k in changes))continue;const path=k==="bio"?"/applications/@me":k==="nickname"?"/guilds/"+store.guild_id+"/members/@me":"/users/@me",data=k==="bio"?{description:changes[k]}:k==="nickname"?{nick:changes[k].trim()||null}:{[k]:changes[k]};try{const r=await discord(token,path,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});results[k]={ok:r.ok,status:r.status};}catch{results[k]={ok:false,status:0};}}
  return respond({success:Object.values(results).every(r=>r.ok),results});
 }
 if(request.method==="GET")return respond({connected:!!current,bot:current?{application_id:current.application_id,bot_user_id:current.bot_user_id,name:current.bot_name,interactions_url:url.origin+"/discord/interactions/"+current.application_id}:null});
 if(url.pathname==="/api/custom-bot/connect"){
  const token=String(body.token||"").trim();
  if(token.length<40||token.length>300||!/^[A-Za-z0-9._-]+$/.test(token))return fail("Token do bot inválido.");
  const [identity,app,guild]=await Promise.all([
   discord(token,"/users/@me"),
   discord(token,"/oauth2/applications/@me"),
   discord(token,"/guilds/"+encodeURIComponent(store.guild_id)+"/members/@me")
  ]);
  if(!identity.ok||!identity.data.bot||!app.ok||!app.data.id)return fail("Token não autorizado pelo Discord ou aplicação não encontrada.",403);
  if(!guild.ok)return fail("Adicione seu bot ao servidor selecionado antes de conectá-lo.",409);
  if(!/^[a-f0-9]{64}$/i.test(app.data.verify_key||""))return fail("Chave pública da aplicação indisponível no Discord.",502);
  if(current&&current.application_id!==app.data.id)return fail("Desconecte o bot anterior antes de conectar outro.",409);
  const existing=await env.DB.prepare("SELECT store_id FROM custom_bots WHERE application_id=? AND store_id<>?").bind(app.data.id,storeId).first();
  if(existing)return fail("Este bot já está conectado a outra loja.",409);
  const cipher=await seal(env,token);
  await env.DB.prepare("INSERT INTO custom_bots(store_id,application_id,bot_user_id,public_key,token_cipher,bot_name) VALUES(?,?,?,?,?,?) ON CONFLICT(store_id) DO UPDATE SET token_cipher=excluded.token_cipher,public_key=excluded.public_key,bot_name=excluded.bot_name,updated_at=CURRENT_TIMESTAMP").bind(storeId,app.data.id,identity.data.id,app.data.verify_key,cipher,identity.data.username||"Bot").run();
  return respond({connected:true,bot:{application_id:app.data.id,name:identity.data.username},interactions_url:url.origin+"/discord/interactions/"+app.data.id});
 }
 if(url.pathname==="/api/custom-bot/profile"){
  if(!current)return fail("Conecte seu bot primeiro.",409);
  const kind=String(body.kind||"");
  const token=await customBotToken(env,current);
  if(kind==="avatar"||kind==="banner"){
   const data=String(body.image||"");
   if(data.length>1400000||!/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(data))return fail("Envie uma imagem PNG, JPG, GIF ou WEBP de até 1 MB.");
   const response=await discord(token,"/users/@me",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({[kind]:data})});
   if(!response.ok)return fail("Discord recusou a alteração de "+kind+" (HTTP "+response.status+").",502);
   return respond({success:true});
  }
  if(kind==="nickname"){
   if(typeof body.nickname!=="string"||body.nickname.length>32||/[\r\n]/.test(body.nickname))return fail("Apelido inválido.");
   const response=await discord(token,"/guilds/"+store.guild_id+"/members/@me",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({nick:body.nickname.trim()||null})});
   if(!response.ok)return fail("Discord recusou o apelido (HTTP "+response.status+").",502);return respond({success:true});
  }
  if(kind==="bio"){
   const description=String(body.description||"").trim();
   if(!description||description.length>400)return fail("Informe uma descrição de até 400 caracteres.");
   const response=await discord(token,"/applications/@me",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({description})});
   if(!response.ok)return fail("O Discord não permitiu editar a descrição desta aplicação (HTTP "+response.status+").",502);
   return respond({success:true});
  }
  return fail("Tipo de edição inválido.");
 }
 return fail("Rota não encontrada.",404);
}
