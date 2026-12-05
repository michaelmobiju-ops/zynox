import {privateCartMatches,cartBot} from "./private-cart.js";
import {getBranding} from "./branding.js";
const snow=/^\d{17,22}$/;
export function cartChannelId(id){return typeof id==="string"&&id.startsWith("cart:")&&snow.test(id.slice(5))?id.slice(5):null;}
export function confirmationEmbed(order,brand){
 return {title:"✅ Pagamento confirmado!",author:{name:String(brand?.display_name||"ZYNOX").slice(0,80)+" • COMPRA FINALIZADA"},description:"Obrigado pela compra! A entrega digital é processada separadamente por mensagem privada.",color:0x22c55e,fields:[{name:"Produto",value:String(order.product_name).slice(0,256)||"Produto",inline:true},{name:"Quantidade",value:String(order.quantity),inline:true},{name:"Total pago",value:new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(order.total_cents/100),inline:true},{name:"Fechamento automático",value:"O carrinho será fechado em 10 segundos."}],footer:{text:String(brand?.footer||"ZYNOX • Obrigado pela preferência!").slice(0,120)}};
}
const query="SELECT o.id,o.store_id,o.total_cents,o.quantity,p.id product_id,p.name product_name,s.guild_id,u.discord_id owner_discord,c.discord_id buyer FROM orders o JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id AND p.store_id=o.store_id JOIN stores s ON s.id=o.store_id JOIN users u ON u.id=s.owner_id JOIN manual_pix_orders m ON m.order_id=o.id AND m.store_id=o.store_id WHERE o.id=? AND o.store_id=? AND o.status IN ('paid','delivering','delivered') AND m.status='confirmed' AND m.amount_cents=o.total_cents AND m.confirmed_by=s.owner_id";
export async function closeConfirmedCart(env,orderId,storeId,{fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),getBot=cartBot,branding=getBranding}={}){
 const id=cartChannelId(orderId);if(!id)return "not_cart";
 const read=()=>env.DB.prepare(query).bind(orderId,storeId).first();
 const order=await read();if(!order)return "not_confirmed";
 const custom=await env.DB.prepare("SELECT application_id FROM custom_bots WHERE store_id=?").bind(storeId).first();
 const bot=await getBot(env,order,{application_id:custom?.application_id||env.DISCORD_CLIENT_ID});if(!bot)return "bot_unavailable";
 const p={id:order.product_id,guild_id:order.guild_id,owner_discord:order.owner_discord};
 const call=(method,body)=>fetcher("https://discord.com/api/v10/channels/"+id+(body?"/messages":""),{method,headers:{Authorization:"Bot "+bot.token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});
 const initial=await call("GET");if(initial.status===404)return "closed";if(!initial.ok)return "channel_unavailable";
 if(!privateCartMatches(await initial.json(),p,order.buyer,bot.id))return "channel_changed";
 const brand=await branding(env,storeId);
 const nonce=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("cart-close:"+orderId))),x=>x.toString(16).padStart(2,"0")).join("").slice(0,25);
 const notice=await call("POST",{embeds:[confirmationEmbed(order,brand)],nonce,enforce_nonce:true,allowed_mentions:{parse:[]}});
 if(!notice.ok)return "notice_failed";
 await sleep(10000);
 const latest=await read();
 if(!latest||latest.product_id!==order.product_id||latest.buyer!==order.buyer||latest.guild_id!==order.guild_id||latest.owner_discord!==order.owner_discord)return "order_changed";
 const current=await call("GET");if(current.status===404)return "closed";if(!current.ok)return "channel_unavailable";
 if(!privateCartMatches(await current.json(),p,order.buyer,bot.id))return "channel_changed";
 const deleted=await call("DELETE");return deleted.ok||deleted.status===404?"closed":"delete_failed";
}
export function scheduleCartClose(ctx,env,id,storeId){
 if(!cartChannelId(id)||typeof ctx?.waitUntil!=="function")return false;
 ctx.waitUntil(closeConfirmedCart(env,id,storeId).then(status=>{if(status!=="closed")console.warn("cart_auto_close_pending",{order_id:id,status});}).catch(()=>console.warn("cart_auto_close_failed",{order_id:id})));
 return true;
}
