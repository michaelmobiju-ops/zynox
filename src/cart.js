import {couponTables,validCoupon,discountAmount} from "./checkout-coupons.js";
import {checkoutBrand} from "./checkout-brand.js";
import {confirmManual,releaseLegacyManual} from "./manual-stock.js";
import {refreshAnnouncement} from "./product-announcement.js";
import {botIdentityForStore} from "./custom-bots.js";
import {pixPayload,qrGif} from "./pix-qr.js";
import {deliver} from "./payment-webhook.js";
import {announceSale} from "./sale-notifications.js";
export async function cart(interaction,env,ctx){
 const reply=(content,components=[])=>({type:4,data:{content,components,flags:64,allowed_mentions:{parse:[]}}});
 const custom=interaction.data?.custom_id||"";
 let action=["buy:","pick:","choose:","quantity:","coupon:","coupon-submit:","uncoupon:","checkout:","close:","copy-pix:","confirm-sale:","confirm-pix:"].find(x=>custom.startsWith(x));
 if(!action)return null;
 let ref=custom.slice(action.length),quantity=1;
 if(["checkout:","coupon-submit:"].includes(action)){const parts=ref.split(":");ref=parts[0];quantity=parts.length===2?Number(parts[1]):1;if(parts.length>2||!Number.isInteger(quantity)||quantity<1||quantity>10)return reply("Quantidade inválida.");}
 if(action==="pick:"){ref=String(interaction.data?.values?.[0]||"");}
 const variantRef=["pick:","checkout:","quantity:","coupon:","coupon-submit:","uncoupon:"].includes(action)?await env.DB.prepare("SELECT product_id FROM variants WHERE id=?").bind(ref).first():null;
 const productId=variantRef?.product_id||ref;
 const p=await env.DB.prepare("SELECT p.*,s.guild_id,s.owner_id,u.discord_id AS owner_discord FROM products p JOIN stores s ON s.id=p.store_id JOIN users u ON u.id=s.owner_id WHERE p.id=? AND p.status='active'").bind(productId).first();
 const opening=["buy:","pick:"].includes(action);
 if(!p||p.guild_id!==interaction.guild_id||(opening&&(p.channel_id!==interaction.channel_id||p.message_id!==interaction.message?.id)))return reply("Produto indisponível.");
 const actor=interaction.member?.user?.id||interaction.user?.id;
 if(!actor)return reply("Não foi possível identificar sua conta.");
 const bot=await botIdentityForStore(env,p.store_id);
 if(!bot.token||String(bot.id)!==String(interaction.application_id))return reply("Bot da loja indisponível.");
 const call=(path,method="GET",body)=>fetch("https://discord.com/api/v10"+path,{method,headers:{Authorization:"Bot "+bot.token,...(body instanceof FormData?{}:{"Content-Type":"application/json"})},...(body?{body:body instanceof FormData?body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)});
 await releaseLegacyManual(env,p.store_id);
 let buyer=actor,privateChannel=null,chosen=variantRef?ref:null;
 const validChannel=(channel,customer)=>{const o=channel.permission_overwrites||[];return channel.guild_id===p.guild_id&&channel.type===0&&o.some(x=>x.id===p.guild_id&&x.type===0&&(BigInt(x.deny)&1024n)!==0n)&&!o.some(x=>![customer,bot.id,p.owner_discord].includes(x.id)&&(BigInt(x.allow)&1024n)!==0n);};
 if(!opening){
  const res=await call("/channels/"+interaction.channel_id);
  if(!res.ok)return reply("Carrinho não encontrado.");
  const channel=await res.json(),parts=String(channel.topic||"").split(":");
  if(parts[0]!=="ZYNOX_CART"||parts[1]!==p.id||!/^\d{17,20}$/.test(parts[2]||""))return reply("Carrinho inválido.");
  buyer=parts[2];chosen=parts[3]||null;privateChannel=channel.id;
  if(!validChannel(channel,buyer))return reply("As permissões do carrinho foram alteradas.");
  const owner=actor===p.owner_discord;
  if(["confirm-sale:","confirm-pix:"].includes(action)){if(!owner)return reply("Somente o dono autorizado da loja pode confirmar a venda.");}
  else if(actor!==buyer&&!(action==="close:"&&owner))return reply("Este carrinho não pertence a você.");
  if(["checkout:","quantity:","coupon:","coupon-submit:","uncoupon:"].includes(action)&&chosen&&chosen!==ref)return reply("Variação não pertence ao carrinho.");
  const orderId="cart:"+privateChannel;
  if(action==="copy-pix:"){
   const order=await env.DB.prepare("SELECT o.id FROM orders o JOIN manual_pix_orders m ON m.order_id=o.id JOIN customers cu ON cu.id=o.customer_id JOIN variants v ON v.id=o.variant_id WHERE o.id=? AND o.store_id=? AND cu.discord_id=? AND v.product_id=? AND o.status='pending' AND m.status='pending'").bind(orderId,p.store_id,buyer,p.id).first();
   if(!order)return reply("Este pedido não está aguardando pagamento.");
   // Copy the original payment message, never regenerate from mutable bank settings.
   if(String(interaction.message?.author?.id)!==String(bot.id))return reply("Mensagem de pagamento inválida.");
   const field=interaction.message?.embeds?.flatMap(e=>e.fields||[]).find(f=>f.name==="Pix copia e cola"||f.name.startsWith("Chave Pix ("));
   const value=field?.value;
   if(typeof value!=="string"||!value.trim()||value.length>1024)return reply("Código indisponível. Confira a mensagem de pagamento.");
   return reply(value);
  }
  if(action==="close:"){
   const order=await env.DB.prepare("SELECT status FROM orders WHERE id=? AND store_id=?").bind(orderId,p.store_id).first();
   // Closing the Discord channel never cancels a bank payment or releases its stock.
   // Pending and paid orders remain available in the authenticated sales panel.
   const deleted=await call("/channels/"+privateChannel,"DELETE");return reply(deleted.ok?(order&&["pending","paid","delivering"].includes(order.status)?"Carrinho fechado. O pedido permanece no histórico para conferência e entrega.":"Carrinho fechado."):"Não foi possível fechar o carrinho.");
  }
  if(action==="confirm-sale:"||action==="confirm-pix:"){
   // Manual owner attestation, not a bank-verified transaction.
   const reference=null;
   const row=await env.DB.prepare("SELECT m.status,o.status AS order_status,m.amount_cents,o.total_cents FROM manual_pix_orders m JOIN orders o ON o.id=m.order_id WHERE m.order_id=? AND m.store_id=?").bind(orderId,p.store_id).first();
   if(!row||row.status!=="pending"||row.order_status!=="pending"||row.amount_cents!==row.total_cents)return reply("Pedido indisponível para confirmação.");
   let confirmed;try{confirmed=await confirmManual(env,{orderId,storeId:p.store_id,ownerId:p.owner_id,reference});}catch{return reply("Confirmação indisponível. Confira o pedido no painel.");}
   if(!confirmed)return reply("Estoque esgotado ou pedido já processado. Se houve pagamento, confira o extrato e providencie a devolução ao comprador.");
   // Notify and start the close countdown as soon as the payment is committed.
   // Delivery and announcement refresh run independently of the channel lifetime.
   const closing=async()=>{
    const brand=await checkoutBrand(env,p.store_id);
    const notice=await call("/channels/"+privateChannel+"/messages","POST",{embeds:[{author:{name:brand.name+" • COMPRA FINALIZADA"},title:"✅ Pagamento confirmado!",description:"Obrigado pela sua compra! Sua entrega digital será processada por mensagem privada.",color:0x22c55e,fields:[{name:"Produto",value:String(p.name).slice(0,256),inline:true},{name:"Total pago",value:new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(row.total_cents/100),inline:true},{name:"Status do pagamento",value:"🟢 Confirmado"},{name:"⏳ Fechamento automático",value:"O carrinho será fechado em 10 segundos."}],...(p.image_url?{thumbnail:{url:p.image_url}}:{}),footer:{text:"ZYNOX • Obrigado pela preferência!"}}],allowed_mentions:{parse:[]}});
    if(!notice.ok)throw Error("Discord notice HTTP "+notice.status);
    await new Promise(resolve=>setTimeout(resolve,10000));
    const res=await call("/channels/"+privateChannel);
    if(res.status===404)return;
    if(!res.ok)throw Error("Discord channel HTTP "+res.status);
    const latest=await res.json();
    if(latest.topic!==channel.topic||!validChannel(latest,buyer))throw Error("Cart identity changed");
    const deleted=await call("/channels/"+privateChannel,"DELETE");
    if(!deleted.ok&&deleted.status!==404)throw Error("Discord delete HTTP "+deleted.status);
   };
   const completion=async()=>{try{await deliver(env,orderId);}catch(e){console.error("Cart delivery failed",orderId,String(e));}try{await refreshAnnouncement(env,orderId);}catch{}try{await announceSale(env,orderId);}catch{}};
   const closeTask=closing().catch(async e=>{console.error("Cart auto-close failed",orderId,String(e));try{await call("/channels/"+privateChannel+"/messages","POST",{content:"Não foi possível fechar automaticamente. Use Fechar carrinho.",allowed_mentions:{parse:[]}});}catch{}});
   const work=Promise.allSettled([closeTask,completion()]);
   if(ctx?.waitUntil)ctx.waitUntil(work);else await work;
   return reply("Venda confirmada. A entrega será processada e o carrinho será fechado após o aviso.");

  }
 }
 await env.DB.batch([
  env.DB.prepare("UPDATE orders SET status='expired' WHERE store_id=? AND status='pending' AND NOT EXISTS(SELECT 1 FROM payments WHERE order_id=orders.id) AND NOT EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=orders.id AND status IN ('pending','confirmed')) AND datetime(created_at,'+10 minutes')<=datetime('now')").bind(p.store_id),
  env.DB.prepare("UPDATE stock SET status='available',reserved_until=NULL WHERE status='reserved' AND reserved_until<=datetime('now') AND variant_id IN (SELECT id FROM variants WHERE product_id=?) AND NOT EXISTS(SELECT 1 FROM order_stock os JOIN orders o ON o.id=os.order_id WHERE os.stock_id=stock.id AND o.status IN ('pending','paid'))").bind(productId)
 ]);
 const variants=(await env.DB.prepare("SELECT v.*,(SELECT count(*) FROM stock WHERE variant_id=v.id AND status='available') AS available FROM variants v WHERE product_id=?").bind(productId).all()).results;
 const available=variants.filter(v=>v.available>0);
 if(!available.length)return reply("Produto sem estoque.");
 const couponsReady=await couponTables(env.DB);
 const brand=await checkoutBrand(env,p.store_id);
 const money=cents=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(cents/100);
 const cartEmbed=(variant,qty=1,coupon=null)=>({author:{name:brand.name+" • COMPRA PRIVADA"},title:"🛒 "+p.name,description:String(p.description||"Produto digital").slice(0,4000),color:brand.color??(parseInt(String(p.color||"#7C3AED").slice(1),16)||0x7c3aed),fields:[{name:"Produto",value:variant?.name||"Escolha uma opção",inline:true},{name:"Quantidade",value:variant?String(qty):"—",inline:true},...(coupon&&variant?[{name:"Subtotal",value:money(variant.price_cents*qty),inline:true},{name:"Cupom "+coupon.code,value:"−"+money(discountAmount(variant.price_cents*qty,coupon.discount)),inline:true}]:[]),{name:"Total",value:variant?money(variant.price_cents*qty-(coupon?discountAmount(variant.price_cents*qty,coupon.discount):0)):"A definir",inline:true},{name:"Entrega digital",value:"Após confirmação do pagamento."}],...(p.image_url?{thumbnail:{url:p.image_url}}:{}),footer:{text:"01 • Carrinho → 02 • Pagamento → 03 • Entrega • v9.2"}});
 const maxQty=v=>v.infinite_stock?1:Math.min(10,Number(v.available));
 const controls=(variant,qty=1,coupon=null)=>[...(maxQty(variant)>1?[{type:1,components:[{type:3,custom_id:"quantity:"+variant.id,placeholder:"Quantidade: "+qty,options:Array.from({length:maxQty(variant)},(_,j)=>({label:String(j+1)+" unidade(s)",value:String(j+1),description:money(variant.price_cents*(j+1)),default:j+1===qty}))}]}]:[]),{type:1,components:[{type:2,style:3,label:"Comprar",emoji:{name:"🛒"},custom_id:"checkout:"+variant.id+":"+qty},{type:2,style:2,label:coupon?"Remover cupom":"Aplicar cupom",custom_id:(coupon?"uncoupon:":"coupon:")+variant.id},{type:2,style:4,label:"Fechar carrinho",emoji:{name:"✖️"},custom_id:"close:"+p.id}]}];
 const publish=async(embed,components=[],payload=null)=>{
  let body={embeds:[embed],components,allowed_mentions:{parse:[]},...(opening?{content:"<@"+buyer+">, seu carrinho foi criado!",allowed_mentions:{parse:[],users:[buyer]}}:{})};
  if(payload){const form=new FormData();body.attachments=[{id:0,filename:"pix.gif"}];body.embeds[0].image={url:"attachment://pix.gif"};form.append("payload_json",JSON.stringify(body));form.append("files[0]",new Blob([qrGif(payload)],{type:"image/gif"}),"pix.gif");body=form;}
  const response=await call("/channels/"+privateChannel+"/messages","POST",body);
  return response.ok?reply("Carrinho: <#"+privateChannel+">"):reply("Não foi possível enviar a mensagem ao carrinho.");
 };
 if(opening){
  const selected=action==="pick:"?available.find(v=>v.id===ref):variants.length===1?available[0]:null;
  if(action==="pick:"&&!selected)return reply("Variação indisponível.");
  const topic="ZYNOX_CART:"+p.id+":"+buyer+(selected?":"+selected.id:"");
  const channels=await call("/guilds/"+p.guild_id+"/channels");if(!channels.ok)return reply("Não foi possível consultar os canais de compra.");
  const existing=(await channels.json()).find(ch=>ch.topic===topic&&validChannel(ch,buyer));
  if(existing)return reply("Seu carrinho já está aberto: <#"+existing.id+">");
  const overwrites=[{id:p.guild_id,type:0,deny:"1024",allow:"0"},{id:buyer,type:1,allow:"68608",deny:"0"},{id:bot.id,type:1,allow:"68608",deny:"0"}];
  if(p.owner_discord&&p.owner_discord!==buyer&&p.owner_discord!==bot.id)overwrites.push({id:p.owner_discord,type:1,allow:"68608",deny:"0"});
  const created=await call("/guilds/"+p.guild_id+"/channels","POST",{name:"carrinho-"+buyer.slice(-8),type:0,topic,permission_overwrites:overwrites});
  if(!created.ok)return reply("Não foi possível criar o carrinho privado. Confira Gerenciar Canais (HTTP "+created.status+").");
  privateChannel=(await created.json()).id;
  const embed=cartEmbed(selected);
  if(selected)return publish(embed,controls(selected));
  return publish(embed,[{type:1,components:[{type:3,custom_id:"choose:"+p.id,placeholder:"Selecione a variação",options:available.slice(0,25).map(v=>({label:v.name,value:v.id,description:money(v.price_cents)}))}]},{type:1,components:[{type:2,style:4,label:"Fechar carrinho",emoji:{name:"✖️"},custom_id:"close:"+p.id}]}]);
 }
 if(action==="choose:"){const selected=available.find(v=>v.id===interaction.data?.values?.[0]);if(!selected)return reply("Variação indisponível.");return publish(cartEmbed(selected),controls(selected));}

 const currentCoupon=async()=>couponsReady?env.DB.prepare("SELECT c.* FROM checkout_coupon_quotes q JOIN coupons c ON c.id=q.coupon_id WHERE q.channel_id=? AND q.store_id=? AND q.buyer_id=? AND c.store_id=q.store_id AND c.product_id=? AND "+validCoupon).bind(privateChannel,p.store_id,buyer,p.id).first():null;
 if(action==="coupon-submit:"){
  if(!couponsReady)return reply("Cupons indisponíveis.");
  const v=available.find(v=>v.id===ref);if(!v||quantity>maxQty(v))return reply("Quantidade indisponível.");
  const code=String(interaction.data?.components?.flatMap(r=>r.components||[]).find(x=>x.custom_id==="code")?.value||"").trim().toUpperCase();
  if(!/^[A-Z0-9_-]{2,32}$/.test(code))return reply("Código inválido.");
  const coupon=await env.DB.prepare("SELECT c.* FROM coupons c WHERE c.store_id=? AND c.product_id=? AND c.code=? AND c.discount<100 AND "+validCoupon).bind(p.store_id,p.id,code).first();
  if(!coupon||discountAmount(v.price_cents*quantity,coupon.discount)<1)return reply("Cupom inválido, expirado ou sem desconto aplicável.");
  if(await env.DB.prepare("SELECT id FROM orders WHERE id=?").bind("cart:"+privateChannel).first())return reply("O pagamento já foi gerado.");
  await env.DB.prepare("INSERT INTO checkout_coupon_quotes(channel_id,store_id,buyer_id,coupon_id) VALUES(?,?,?,?) ON CONFLICT(channel_id) DO UPDATE SET coupon_id=excluded.coupon_id WHERE store_id=excluded.store_id AND buyer_id=excluded.buyer_id").bind(privateChannel,p.store_id,buyer,coupon.id).run();
  return publish(cartEmbed(v,quantity,coupon),controls(v,quantity,coupon));
 }
 if(action==="coupon:"||action==="uncoupon:"){
  if(!couponsReady)return reply("Checkout v9.2: as tabelas de cupons não estão acessíveis no banco utilizado pelo bot. Ambiente: "+(env.APP_ENV||"indefinido")+".");
  const v=available.find(v=>v.id===ref);if(!v)return reply("Variação indisponível.");
  if(await env.DB.prepare("SELECT id FROM orders WHERE id=?").bind("cart:"+privateChannel).first())return reply("O pagamento já foi gerado.");
  const qty=Number(interaction.message?.components?.flatMap(r=>r.components||[]).find(x=>String(x.custom_id||"").startsWith("checkout:"))?.custom_id?.split(":")[2]||1);
  if(!Number.isInteger(qty)||qty<1||qty>maxQty(v)||String(interaction.message?.author?.id)!==String(bot.id))return reply("Carrinho inválido.");
  if(action==="coupon:"){
   return {type:9,data:{custom_id:"coupon-submit:"+v.id+":"+qty,title:"Aplicar cupom",components:[{type:1,components:[{type:4,custom_id:"code",label:"Código do cupom",style:1,required:true,min_length:2,max_length:32}]}]}};
  }
  await env.DB.prepare("DELETE FROM checkout_coupon_quotes WHERE channel_id=? AND store_id=? AND buyer_id=?").bind(privateChannel,p.store_id,buyer).run();
  const updated=await call("/channels/"+privateChannel+"/messages/"+interaction.message.id,"PATCH",{embeds:[cartEmbed(v,qty)],components:controls(v,qty),allowed_mentions:{parse:[]}});
  return reply(updated.ok?"Cupom removido.":"Não foi possível atualizar.");
 }
 if(action==="quantity:"){
  const v=available.find(v=>v.id===ref),qty=Number(interaction.data?.values?.[0]);
  if(!v||!Number.isInteger(qty)||qty<1||qty>maxQty(v))return reply("Quantidade indisponível.");
  if(await env.DB.prepare("SELECT id FROM orders WHERE id=? AND store_id=?").bind("cart:"+privateChannel,p.store_id).first())return reply("O pagamento já foi gerado.");
  if(String(interaction.message?.author?.id)!==String(bot.id))return reply("Mensagem inválida.");
  const coupon=await currentCoupon();
  const updated=await call("/channels/"+privateChannel+"/messages/"+interaction.message.id,"PATCH",{embeds:[cartEmbed(v,qty,coupon)],components:controls(v,qty,coupon),allowed_mentions:{parse:[]}});
  return reply(updated.ok?"Quantidade atualizada.":"Não foi possível atualizar a quantidade.");
 }
 if(action==="checkout:"){
  const v=available.find(v=>v.id===ref);
  if(!v||quantity>maxQty(v))return reply("Quantidade indisponível.");
  const discordId=interaction.member?.user?.id||interaction.user?.id,username=interaction.member?.user?.username||interaction.user?.username||"Cliente";
  if(!discordId)return reply("Não foi possível identificar sua conta Discord.");
  await env.DB.prepare("INSERT INTO customers(id,store_id,discord_id,username) VALUES(?,?,?,?) ON CONFLICT(store_id,discord_id) DO UPDATE SET username=excluded.username").bind(crypto.randomUUID(),p.store_id,discordId,username).run();
  const customer=await env.DB.prepare("SELECT id FROM customers WHERE store_id=? AND discord_id=?").bind(p.store_id,discordId).first();
  const orderId="cart:"+privateChannel;
  const db=env.DB;
  const pix=await db.prepare("SELECT bank,key_type,pix_key,recipient,merchant_city FROM manual_pix_settings WHERE store_id=? AND enabled=1").bind(p.store_id).first();
  if(!pix)return reply("Pix ainda não configurado. O dono precisa cadastrar a chave e o titular.");
  let payload=null;
  const prior=await db.prepare("SELECT status FROM orders WHERE id=? AND store_id=?").bind(orderId,p.store_id).first();if(prior)return reply("Este carrinho já possui um pedido. Confira as mensagens.");
  const coupon=await currentCoupon();
  if(couponsReady&&!coupon&&await db.prepare("SELECT channel_id FROM checkout_coupon_quotes WHERE channel_id=? AND store_id=? AND buyer_id=?").bind(privateChannel,p.store_id,buyer).first())return reply("Cupom indisponível. Remova ou substitua o cupom antes de pagar.");
  const discount=coupon?discountAmount(v.price_cents*quantity,coupon.discount):0;
  if(coupon&&discount<1)return reply("Cupom sem desconto aplicável.");
  await db.batch([
   db.prepare("INSERT OR IGNORE INTO orders(id,store_id,customer_id,variant_id,quantity,total_cents,status) SELECT ?,?,?,v.id,?,v.price_cents*?-?,'pending' FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=? AND p.status='active' AND (SELECT count(*) FROM stock WHERE variant_id=v.id AND status='available')>=? AND (v.infinite_stock=0 OR ?=1)"+(coupon?" AND EXISTS(SELECT 1 FROM coupons c WHERE c.id=? AND c.store_id=p.store_id AND c.product_id=p.id AND c.discount=? AND "+validCoupon+")": "")).bind(orderId,p.store_id,customer.id,quantity,quantity,discount,v.id,p.store_id,quantity,quantity,...(coupon?[coupon.id,coupon.discount]:[])),
   ...(coupon?[db.prepare("INSERT OR IGNORE INTO checkout_order_coupons(order_id,coupon_id,subtotal_cents,discount_cents) SELECT id,?,?,? FROM orders WHERE id=? AND store_id=? AND status='pending' AND total_cents=? AND NOT EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=orders.id)").bind(coupon.id,v.price_cents*quantity,discount,orderId,p.store_id,v.price_cents*quantity-discount),db.prepare("UPDATE coupons SET uses=uses+1 WHERE id=? AND store_id=? AND EXISTS(SELECT 1 FROM checkout_order_coupons q WHERE q.order_id=? AND q.coupon_id=coupons.id) AND NOT EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=?)").bind(coupon.id,p.store_id,orderId,orderId)]:[]),
   db.prepare("INSERT OR IGNORE INTO manual_pix_orders(order_id,store_id,amount_cents) SELECT id,store_id,total_cents FROM orders WHERE id=? AND status='pending' AND NOT EXISTS(SELECT 1 FROM payments WHERE order_id=orders.id)").bind(orderId)
  ]);
  const order=await db.prepare("SELECT id,total_cents,quantity,variant_id FROM orders WHERE id=? AND customer_id=? AND status='pending'").bind(orderId,customer.id).first();
  if(!order||order.variant_id!==v.id||order.quantity!==quantity||order.total_cents!==v.price_cents*quantity-discount)return reply("Estoque indisponível ou outro pagamento já gerado.");
  if(pix.merchant_city){try{payload=pixPayload({key:pix.pix_key,recipient:pix.recipient,city:pix.merchant_city,cents:order.total_cents});}catch{}}
  if(pix){
   const manual=await db.prepare("SELECT status FROM manual_pix_orders WHERE order_id=?").bind(orderId).first();
   if(!manual||manual.status!=="pending")return reply("Pedido indisponível.");
   const paymentEmbed={author:{name:brand.name+" • PAGAMENTO"},title:"💠 Pague com Pix",color:0x14b8a6,description:"Pagamento direto ao vendedor • ZYNOX. Confira o destinatário e o valor no banco. Estoque não reservado: confirme a disponibilidade antes de pagar. O dono só deve confirmar após verificar o crédito no extrato.",fields:[...(coupon?[{name:"Subtotal",value:money(order.total_cents+discount),inline:true},{name:"Desconto",value:"−"+money(discount),inline:true}]:[]),{name:"Total a pagar",value:"**"+money(order.total_cents)+"**",inline:true},{name:"Recebimento",value:"Direto na conta do vendedor",inline:true},{name:"Produto",value:p.name.slice(0,256)+" • "+v.name},{name:"Quantidade",value:String(order.quantity),inline:true},{name:payload?"Pix copia e cola":"Chave Pix ("+pix.key_type+")",value:payload||pix.pix_key},{name:"Status",value:"⏳ Aguardando confirmação do pagamento"},{name:"Pedido",value:orderId}],footer:{text:payload?"02 • Pagamento → 03 • Entrega • v9.2":"Pix por chave • QR indisponível sem cidade cadastrada • v9.2"}};
   return publish(paymentEmbed,[{type:1,components:[{type:2,style:1,label:"Copiar Pix",emoji:{name:"📋"},custom_id:"copy-pix:"+p.id},{type:2,style:3,label:"Confirmar compra (dono)",emoji:{name:"✅"},custom_id:"confirm-sale:"+p.id},{type:2,style:4,label:"Fechar carrinho",emoji:{name:"✖️"},custom_id:"close:"+p.id}]}],payload);
  }
  return reply("Pagamento indisponível.");
 }
 return reply("Interação indisponível.");
}
