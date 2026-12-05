import {botTokenForStore} from "./custom-bots.js";
import {getBranding,brandEmbed} from "./branding.js";
// Physical stock excludes confirmed sales, but not unpaid reservations.
export const inventorySQL="SELECT v.id,v.name,v.price_cents,v.infinite_stock,(SELECT count(*) FROM stock st WHERE st.variant_id=v.id AND st.status IN ('available','reserved') AND (v.infinite_stock=1 OR NOT EXISTS(SELECT 1 FROM order_stock os JOIN orders o ON o.id=os.order_id WHERE os.stock_id=st.id AND o.status IN ('paid','delivering','delivered')))) AS on_hand FROM variants v WHERE v.product_id=? ORDER BY v.name,v.id LIMIT 25";
export const inventoryLabel=v=>v.infinite_stock&&Number(v.on_hand)>0?"Infinito":String(Math.max(0,Number(v.on_hand)||0));
export function announcement(p,options,brand){
 const price=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n/100);
 const fields=[];let chunk="";
 for(const v of options.slice(0,25)){
  const line=String(v.name).replace(/[\r\n]/g," ").slice(0,80)+" • "+price(v.price_cents)+" • Estoque: "+inventoryLabel(v);
  if(chunk&&(chunk+"\n"+line).length>1000){fields.push({name:fields.length?"Preços e estoque (continuação)":"Preços e estoque",value:chunk});chunk="";}
  chunk+=(chunk?"\n":"")+line;
 }
 if(chunk)fields.push({name:fields.length?"Preços e estoque (continuação)":"Preços e estoque",value:chunk});
 fields.push({name:"Compra",value:"Disponibilidade e valor final conferidos no carrinho. Reservas pendentes não são vendas confirmadas."});
 const embed=brandEmbed({title:String(p.name).slice(0,256),description:String(p.description||"").slice(0,1800)||undefined,color:/^#[0-9a-f]{6}$/i.test(p.color||"")?parseInt(p.color.slice(1),16):0x7c3aed,fields,...(brand?.display_name?{author:{name:brand.display_name}}:{}),...(p.image_url?{image:{url:p.image_url}}:{})},brand,{banner:true});
 const enabled=options.some(v=>Number(v.on_hand)>0);
 return {embeds:[embed],components:[{type:1,components:[{type:2,style:1,label:enabled?String(p.button_text||"Comprar").slice(0,80):"Sem estoque",custom_id:"buy:"+p.id,disabled:!enabled}]}],allowed_mentions:{parse:[]}};
}
export async function announcementPayload(env,p){
 const options=(await env.DB.prepare(inventorySQL).bind(p.id).all()).results;
 return announcement(p,options,await getBranding(env,p.store_id));
}
export async function productBotIdentity(env,storeId){
 const row=await env.DB.prepare("SELECT application_id,bot_user_id FROM custom_bots WHERE store_id=?").bind(storeId).first();
 return {id:String(row?.bot_user_id||env.DISCORD_CLIENT_ID||""),token:await botTokenForStore(env,storeId)};
}
export async function productMessage(env,p,method,payload,{request=fetch}={}){
 const bot=await productBotIdentity(env,p.store_id);
 if(!bot.token||!bot.id)throw Error("Bot indisponível.");
 const url="https://discord.com/api/v10/channels/"+encodeURIComponent(p.channel_id)+"/messages"+(p.message_id?"/"+encodeURIComponent(p.message_id):"");
 const headers={Authorization:"Bot "+bot.token,"Content-Type":"application/json"};
 return request(url,{method,headers,...(payload?{body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(8000)});
}
export async function refreshProduct(env,productId,storeId){
 try{
  const p=await env.DB.prepare("SELECT id,store_id,name,description,image_url,color,button_text,channel_id,message_id FROM products WHERE id=? AND store_id=? AND status='active'").bind(productId,storeId).first();
  if(!p?.message_id)return "not_published";
  const r=await productMessage(env,p,"PATCH",await announcementPayload(env,p));
  return r.ok?"updated":"pending";
 }catch{return "pending";}
}
export async function refreshVariant(env,variantId,storeId){
 try{const p=await env.DB.prepare("SELECT p.id FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=?").bind(variantId,storeId).first();return p?await refreshProduct(env,p.id,storeId):"not_published";}catch{return "pending";}
}
export async function refreshAnnouncement(env,orderId){
 try{const p=await env.DB.prepare("SELECT p.id,p.store_id FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id AND p.store_id=o.store_id WHERE o.id=? AND o.status IN ('paid','delivering','delivered')").bind(orderId).first();return p?await refreshProduct(env,p.id,p.store_id):"not_published";}catch{return "pending";}
}
