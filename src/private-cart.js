import {qrGif} from "./pix-qr.js";
import {botTokenForStore} from "./custom-bots.js";
const snow=v=>typeof v==="string"&&/^\d{17,22}$/.test(v);
export const cartTopic=(product,buyer)=>"ZYNOX_CART:v1:"+product+":"+buyer;
const view=v=>{try{return (BigInt(v||"0")&1024n)!==0n;}catch{return false;}};
export function privateCartMatches(channel,p,buyer,bot){
 if(!channel||channel.guild_id!==p.guild_id||channel.type!==0||channel.topic!==cartTopic(p.id,buyer)||!snow(channel.id)||!snow(buyer)||!snow(bot)||!snow(p.owner_discord))return false;
 const o=channel.permission_overwrites;if(!Array.isArray(o))return false;
 const allowed=new Set([buyer,bot,p.owner_discord]);
 const everyone=o.filter(x=>x.id===p.guild_id&&x.type===0);
 return everyone.length===1&&view(everyone[0].deny)&&!view(everyone[0].allow)&&o.every(x=>x===everyone[0]||(x.type===1&&allowed.has(x.id)))&&[...allowed].every(id=>o.filter(x=>x.id===id&&x.type===1).length===1&&o.some(x=>x.id===id&&x.type===1&&view(x.allow)&&!view(x.deny)));
}
export async function cartBot(env,p,interaction){
 const row=await env.DB.prepare("SELECT application_id,bot_user_id FROM custom_bots WHERE store_id=?").bind(p.store_id).first();
 const app=String(row?.application_id||env.DISCORD_CLIENT_ID||""),id=String(row?.bot_user_id||app);
 if(!snow(app)||!snow(id)||app!==String(interaction.application_id))return null;
 const token=await botTokenForStore(env,p.store_id);return token?{id,token}:null;
}
function call(bot,path,method="GET",body){return fetch("https://discord.com/api/v10"+path,{method,headers:{Authorization:"Bot "+bot.token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(6500)});}
export async function checkPrivateCart(bot,p,buyer,id){
 if(!snow(id))return false;const r=await call(bot,"/channels/"+id);return r.ok&&privateCartMatches(await r.json(),p,buyer,bot.id);
}
export async function openPrivateCart(bot,p,buyer,components){
 if(![buyer,bot.id,p.guild_id,p.owner_discord].every(snow))throw Error("Identidade da loja indisponível.");
 const r=await call(bot,"/guilds/"+p.guild_id+"/channels");if(!r.ok)throw Error("Não foi possível consultar os canais.");
 const existing=(await r.json()).find(c=>privateCartMatches(c,p,buyer,bot.id));if(existing)return existing.id;
 const permissions=[{id:p.guild_id,type:0,allow:"0",deny:"1024"},...[...new Set([buyer,bot.id,p.owner_discord])].map(id=>({id,type:1,allow:"117760",deny:"0"}))];
 const created=await call(bot,"/guilds/"+p.guild_id+"/channels","POST",{name:"carrinho-"+buyer.slice(-8),type:0,topic:cartTopic(p.id,buyer),permission_overwrites:permissions});
 if(!created.ok)throw Error("Não foi possível criar o carrinho. Confira Gerenciar Canais.");
 const c=await created.json();if(!privateCartMatches(c,p,buyer,bot.id))throw Error("Permissões do carrinho não verificadas.");
 const message=await call(bot,"/channels/"+c.id+"/messages","POST",{embeds:[{title:"🛒 "+String(p.name).slice(0,240),description:"Selecione a variação. O vendedor confirma o Pix pelo painel após conferir o extrato.",color:0x7c3aed,footer:{text:"Administradores do servidor também podem acessar canais privados."}}],components:[...components,{type:1,components:[{type:2,style:4,label:"Fechar carrinho",custom_id:"close-cart:"+p.id}]}],allowed_mentions:{parse:[]}});
 if(!message.ok)throw Error("Canal criado, mas a mensagem falhou. Confira o Discord antes de repetir.");
 return c.id;
}
export async function closePrivateCart(bot,p,buyer,id){
 if(!await checkPrivateCart(bot,p,buyer,id))return false;
 return (await call(bot,"/channels/"+id,"DELETE")).ok;
}
export const deferCartAction=custom=>/^(buy:|choose:|quantity:|checkout:|coupon-submit:|close-cart:|copy-cart-pix:)/.test(String(custom||""));
export async function finishDeferredCart(interaction,result){
 const {flags,...data}=result?.type===4?result.data:{content:"Operação indisponível."};
 let body=JSON.stringify(data),headers={"Content-Type":"application/json"};
 if(result?.qr){try{const form=new FormData(),image=qrGif(result.qr);data.attachments=[{id:0,filename:"pix.gif"}];data.embeds[0].image={url:"attachment://pix.gif"};form.append("payload_json",JSON.stringify(data));form.append("files[0]",new Blob([image],{type:"image/gif"}),"pix.gif");body=form;headers={};}catch{/* Keep the original payment payload if QR rendering fails. */}}
 const r=await fetch("https://discord.com/api/v10/webhooks/"+encodeURIComponent(interaction.application_id)+"/"+encodeURIComponent(interaction.token)+"/messages/@original",{method:"PATCH",headers,body,signal:AbortSignal.timeout(8000)});
 if(!r.ok)console.warn("cart_response_failed",{status:r.status});
}
