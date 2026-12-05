import {pixSettings,paymentCard,originalPixValue} from "./private-pix.js";
import {cartBot,checkPrivateCart,openPrivateCart,closePrivateCart} from "./private-cart.js";
import {checkoutRef,quantityLimit} from "./checkout-quantity.js";
import {shieldCheck,shieldEvent} from "./shield.js";
export async function cart(interaction,env){
 const reply=(content,components=[])=>({type:4,data:{content,components,flags:64,allowed_mentions:{parse:[]}}});
 const custom=interaction.data?.custom_id||"";
 const action=["buy:","choose:","quantity:","checkout:","coupon:","coupon-submit:","close-cart:","copy-cart-pix:"].find(x=>custom.startsWith(x));
 if(!action)return null;
 const raw=custom.slice(action.length),parsed=action==="checkout:"?checkoutRef(raw):{id:raw,quantity:1};if(!parsed)return reply("Quantidade inválida.");
 const ref=parsed.id,quantity=parsed.quantity;
 const variantRef=["quantity:","checkout:","coupon:","coupon-submit:"].includes(action)?await env.DB.prepare("SELECT product_id FROM variants WHERE id=?").bind(ref).first():null;
 const productId=variantRef?.product_id||ref;
 const p=await env.DB.prepare("SELECT p.*,s.guild_id,u.discord_id owner_discord FROM products p JOIN stores s ON s.id=p.store_id JOIN users u ON u.id=s.owner_id WHERE p.id=? AND p.status='active'").bind(productId).first();
 if(!p||p.guild_id!==interaction.guild_id||(action==="buy:"&&(p.channel_id!==interaction.channel_id||p.message_id!==interaction.message?.id)))return reply("Produto indisponível.");
 const activeStore=await env.DB.prepare("SELECT s.id FROM stores s JOIN users u ON u.id=s.owner_id WHERE s.id=? AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions sub WHERE sub.user_id=u.id AND sub.status='active' AND (sub.lifetime=1 OR datetime(sub.expires_at)>datetime('now')))) AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=s.id AND (c.enabled=0 OR c.removed_at IS NOT NULL))").bind(p.store_id).first();
 if(!activeStore)return reply("Esta loja está temporariamente indisponível.");
 const actor=interaction.member?.user?.id||interaction.user?.id;if(!actor)return reply("Conta indisponível.");
 const bot=await cartBot(env,p,interaction);if(!bot)return reply("Bot da loja indisponível.");
 const inPrivate=interaction.channel_id!==p.channel_id;
 if(inPrivate&&!await checkPrivateCart(bot,p,actor,interaction.channel_id))return reply("Carrinho inválido ou pertence a outro comprador.");
 if(action==="copy-cart-pix:"){
  if(!inPrivate)return reply("Carrinho inválido.");
  const order=await env.DB.prepare("SELECT o.id FROM orders o JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id JOIN manual_pix_orders m ON m.order_id=o.id AND m.store_id=o.store_id WHERE o.id=? AND o.store_id=? AND c.discord_id=? AND o.status='pending' AND m.status='pending'").bind("cart:"+interaction.channel_id,p.store_id,actor).first();
  const value=order&&originalPixValue(interaction.message,bot.id,order.id);return reply(value||"Pix indisponível. Confira o pedido.");
 }
 if(action==="close-cart:"){if(!inPrivate)return reply("Carrinho inválido.");return reply(await closePrivateCart(bot,p,actor,interaction.channel_id)?"Carrinho fechado. Pedidos existentes permanecem no histórico.":"Não foi possível fechar o carrinho.");}
 const denied=await shieldCheck(env.DB,p.store_id,actor,action==="checkout:"||action==="coupon-submit:");
 if(denied)return reply(denied==="attempt_limit"?"Muitas tentativas. Tente novamente em alguns minutos.":"Compra indisponível para esta conta. Entre em contato com o suporte.");
 await env.DB.batch([
  env.DB.prepare("UPDATE orders SET status='expired' WHERE store_id=? AND status='pending' AND NOT EXISTS(SELECT 1 FROM payments WHERE order_id=orders.id) AND NOT EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=orders.id AND status IN ('pending','confirmed')) AND datetime(created_at,'+10 minutes')<=datetime('now')").bind(p.store_id),
  env.DB.prepare("UPDATE stock SET status='available',reserved_until=NULL WHERE status='reserved' AND reserved_until<=datetime('now') AND variant_id IN (SELECT id FROM variants WHERE product_id=?) AND NOT EXISTS(SELECT 1 FROM order_stock os JOIN orders o ON o.id=os.order_id WHERE os.stock_id=stock.id AND o.status IN ('pending','paid','delivering'))").bind(productId)
 ]);
 const variants=(await env.DB.prepare("SELECT v.*,(SELECT count(*) FROM stock WHERE variant_id=v.id AND status='available') AS available FROM variants v WHERE product_id=?").bind(productId).all()).results;
 const available=variants.filter(v=>v.available>0);
 if(!available.length)return reply("Produto sem estoque.");
 if(action==="buy:"){const controls=[{type:1,components:[{type:3,custom_id:"choose:"+p.id,placeholder:"Selecione a variação",options:available.slice(0,25).map(v=>({label:v.name,value:v.id,description:"R$ "+(v.price_cents/100).toFixed(2)}))}]}];try{return reply("Seu carrinho: <#"+await openPrivateCart(bot,p,actor,controls)+">");}catch(e){return reply(e.message||"Não foi possível abrir o carrinho.");}}
 if(action==="quantity:"){
  const v=available.find(x=>x.id===ref),n=String(interaction.data?.values?.[0]||"");if(!v||!/^(?:[1-9]|10)$/.test(n)||Number(n)>quantityLimit(v))return reply("Quantidade indisponível.");
  return reply("Selecionado: "+p.name+" — "+v.name+"\nQuantidade: "+n+"\nTotal: R$ "+(v.price_cents*Number(n)/100).toFixed(2)+"\nCupons disponíveis apenas para uma unidade nesta versão.",[{type:1,components:[{type:2,style:3,label:"Continuar para Pix",custom_id:"checkout:"+v.id+":"+n},...(n==="1"?[{type:2,style:2,label:"Aplicar cupom",custom_id:"coupon:"+v.id}]:[])]}]);
 }
 if(action==="coupon:"){
  if(interaction.type!==3||!available.some(v=>v.id===ref))return reply("Variação indisponível.");
  return {type:9,data:{custom_id:"coupon-submit:"+ref,title:"Aplicar cupom",components:[{type:1,components:[{type:4,custom_id:"coupon_code",label:"Código do cupom",style:1,min_length:2,max_length:32,required:true}]}]}};
 }
 if(action==="checkout:"||action==="coupon-submit:"){
  const isCoupon=action==="coupon-submit:";
  if(isCoupon&&interaction.type!==5)return reply("Interação inválida.");
  const code=isCoupon?String(interaction.data?.components?.flatMap(x=>x.components||[]).find(x=>x.custom_id==="coupon_code")?.value||"").trim().toUpperCase():null;
  if(isCoupon&&!/^[A-Z0-9_-]{2,32}$/.test(code))return reply("Código de cupom inválido.");

  const v=available.find(v=>v.id===ref);
  if(!v||quantity>quantityLimit(v))return reply("Variação ou quantidade indisponível.");
  const discordId=interaction.member?.user?.id||interaction.user?.id,username=interaction.member?.user?.username||interaction.user?.username||"Cliente";
  if(!discordId)return reply("Não foi possível identificar sua conta Discord.");
  await env.DB.prepare("INSERT INTO customers(id,store_id,discord_id,username) VALUES(?,?,?,?) ON CONFLICT(store_id,discord_id) DO UPDATE SET username=excluded.username").bind(crypto.randomUUID(),p.store_id,discordId,username).run();
  const customer=await env.DB.prepare("SELECT id FROM customers WHERE store_id=? AND discord_id=?").bind(p.store_id,discordId).first();
  const orderId=inPrivate?"cart:"+interaction.channel_id:"discord:"+interaction.id;
  const db=env.DB;
  const configuredPix=await pixSettings(db,p.store_id);
  if(inPrivate){if(!configuredPix?.enabled)return reply("Pix ainda não configurado.");if(await db.prepare("SELECT id FROM orders WHERE id=? AND store_id=?").bind(orderId,p.store_id).first())return reply("Este carrinho já possui um pedido. Confira a mensagem de pagamento ou fale com o vendedor.");}
  const coupon=isCoupon?await db.prepare("SELECT id,discount,fixed_cents FROM coupons WHERE store_id=? AND (product_id=? OR all_products=1) AND code=? AND active=1 AND (fixed_cents IS NOT NULL OR discount BETWEEN 1 AND 99) AND (expires_at IS NULL OR datetime(expires_at)>datetime('now')) AND (max_uses IS NULL OR coalesce(uses,0)<max_uses)").bind(p.store_id,p.id,code).first():null;
  if(isCoupon&&!coupon)return reply("Cupom inválido, expirado ou sem usos disponíveis.");
  const discount=coupon?Math.min(v.price_cents-1,(coupon.fixed_cents??Math.floor(v.price_cents*coupon.discount/100))):0;
  if(isCoupon&&discount<=0)return reply("Cupom não aplicável a este valor.");
  try{await db.batch([
   db.prepare("INSERT OR IGNORE INTO orders(id,store_id,customer_id,variant_id,quantity,total_cents,status) SELECT ?,?,?,v.id,?,v.price_cents*?,'pending' FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=? AND p.status='active' AND (v.infinite_stock=0 OR ?=1) AND (SELECT count(*) FROM stock WHERE variant_id=v.id AND status='available')>=?").bind(orderId,p.store_id,customer.id,quantity,quantity,v.id,p.store_id,quantity,quantity),
   db.prepare("INSERT OR IGNORE INTO order_stock(order_id,stock_id) SELECT o.id,s.id FROM orders o JOIN stock s ON s.variant_id=o.variant_id WHERE o.id=? AND o.status='pending' AND s.status='available' AND NOT EXISTS(SELECT 1 FROM order_stock WHERE order_id=o.id) ORDER BY s.created_at,s.id LIMIT ?").bind(orderId,quantity),
   db.prepare("UPDATE stock SET status='reserved',reserved_until=datetime('now','+10 minutes') WHERE id IN (SELECT os.stock_id FROM order_stock os JOIN orders o ON o.id=os.order_id JOIN variants v ON v.id=o.variant_id WHERE o.id=? AND o.status='pending' AND v.infinite_stock=0) AND status='available'").bind(orderId),
   ...(coupon?[db.prepare("INSERT INTO coupon_redemptions(order_id,coupon_id,original_cents,discount_cents) SELECT o.id,?,?,? FROM orders o WHERE o.id=? AND o.status='pending' AND EXISTS(SELECT 1 FROM order_stock WHERE order_id=o.id) AND NOT EXISTS(SELECT 1 FROM coupon_redemptions WHERE order_id=o.id) AND NOT EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=o.id)").bind(coupon.id,v.price_cents,discount,orderId)]:[]),
   ...(inPrivate?[db.prepare("INSERT OR IGNORE INTO manual_pix_orders(order_id,store_id,amount_cents) SELECT o.id,o.store_id,o.total_cents FROM orders o WHERE o.id=? AND o.store_id=? AND o.customer_id=? AND o.variant_id=? AND o.quantity=? AND o.status='pending' AND o.total_cents=? AND (SELECT count(*) FROM order_stock WHERE order_id=o.id)=o.quantity AND NOT EXISTS(SELECT 1 FROM payments WHERE order_id=o.id)").bind(orderId,p.store_id,customer.id,v.id,quantity,v.price_cents*quantity-discount),db.prepare("UPDATE stock SET reserved_until=datetime('now','+24 hours') WHERE status='reserved' AND id IN (SELECT stock_id FROM order_stock WHERE order_id=?) AND EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=? AND status='pending')").bind(orderId,orderId)]:[])
  ]);}catch(error){if(String(error?.message).includes("order_store_unavailable"))return reply("Esta loja está temporariamente indisponível.");if(/shield_blocked|shield_pending_limit/.test(String(error?.message))){await shieldEvent(db,p.store_id,discordId,String(error.message).includes("shield_blocked")?"blacklist":"pending_limit");return reply("Não foi possível criar uma nova reserva. Confira seus pedidos pendentes ou fale com o suporte.");}if(isCoupon){console.warn("coupon_checkout_failed",{order_id:orderId});return reply("Cupom indisponível ou sistema de descontos ainda não atualizado. Nenhum Pix foi gerado.");}throw error;}
  const order=await db.prepare("SELECT o.id,o.total_cents,o.quantity,o.variant_id FROM orders o JOIN order_stock os ON os.order_id=o.id JOIN variants v ON v.id=o.variant_id JOIN stock st ON st.id=os.stock_id AND st.variant_id=o.variant_id AND ((v.infinite_stock=0 AND st.status='reserved' AND st.reserved_until>datetime('now')) OR (v.infinite_stock=1 AND st.status='available')) WHERE o.id=? AND o.customer_id=? AND o.status='pending' AND o.quantity=? GROUP BY o.id HAVING count(*)=o.quantity").bind(orderId,customer.id,quantity).first();
  if(!order||order.variant_id!==v.id||order.total_cents!==v.price_cents*quantity-discount)return reply("Estoque indisponível ou pedido já criado.");
  if(isCoupon){const applied=await db.prepare("SELECT coupon_id FROM coupon_redemptions WHERE order_id=?").bind(orderId).first();if(applied?.coupon_id!==coupon.id)return reply("Cupom não aplicado. Nenhum Pix foi gerado.");}
  const pix=configuredPix;
  if(pix?.enabled){
   await db.batch([
    db.prepare("INSERT OR IGNORE INTO manual_pix_orders(order_id,store_id,amount_cents) SELECT id,store_id,total_cents FROM orders WHERE id=? AND status='pending' AND NOT EXISTS(SELECT 1 FROM payments WHERE order_id=orders.id)").bind(orderId),
    db.prepare("UPDATE stock SET reserved_until=datetime('now','+24 hours') WHERE status='reserved' AND id IN (SELECT stock_id FROM order_stock WHERE order_id=?) AND EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=? AND status='pending')").bind(orderId,orderId)
   ]);
   const manual=await db.prepare("SELECT status FROM manual_pix_orders WHERE order_id=?").bind(orderId).first();
   if(!manual||manual.status!=="pending")return reply("Pedido indisponível.");
   if(inPrivate)return paymentCard(p,v,order,pix,code);
   return reply("Pix manual — "+p.name+" / "+v.name+(isCoupon?"\nCupom: "+code:"")+"\nQuantidade: "+order.quantity+"\nValor: R$ "+(order.total_cents/100).toFixed(2)+"\nTitular: "+pix.recipient+"\nTipo: "+pix.key_type+"\nChave Pix: "+pix.pix_key+"\nPedido: "+orderId+"\nConfira o titular no aplicativo do banco. A entrega depende da confirmação do vendedor no extrato.");
  }
  return reply("Reserva criada por 10 minutos.\n"+p.name+" — "+v.name+"\nQuantidade: "+order.quantity+"\nTotal: R$ "+(order.total_cents/100).toFixed(2)+"\nPedido: "+orderId+"\nPix ainda não configurado.");
 }
 if(action==="choose:"){
  const v=available.find(v=>v.id===interaction.data?.values?.[0]);
  if(!v)return reply("Variação indisponível.");
  return reply("Selecionado: "+p.name+" — "+v.name+"\nPreço unitário: R$ "+(v.price_cents/100).toFixed(2),[...(quantityLimit(v)>1?[{type:1,components:[{type:3,custom_id:"quantity:"+v.id,placeholder:"Escolha a quantidade",options:Array.from({length:quantityLimit(v)},(_,i)=>({label:String(i+1)+" unidade(s)",value:String(i+1),description:"R$ "+(v.price_cents*(i+1)/100).toFixed(2)}))}]}]:[]),{type:1,components:[{type:2,style:3,label:"Comprar 1 unidade",custom_id:"checkout:"+v.id},{type:2,style:2,label:"Aplicar cupom",custom_id:"coupon:"+v.id}]}]);
 }
 return reply("Carrinho privado — "+p.name+"\n"+available.map(v=>v.name+" — R$ "+(v.price_cents/100).toFixed(2)).join("\n"),[{type:1,components:[{type:3,custom_id:"choose:"+p.id,placeholder:"Selecione a variação",options:available.slice(0,25).map(v=>({label:v.name,value:v.id,description:"R$ "+(v.price_cents/100).toFixed(2)}))}]}]);
}
