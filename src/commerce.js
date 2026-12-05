import {announcementPayload,productMessage,refreshProduct,refreshVariant,refreshAnnouncement} from "./product-announcement.js";
import {scheduleCartClose} from "./cart-auto-close.js";
import {pixSettings,normalizePixText} from "./private-pix.js";
import {managementAllowed} from "./plans.js";
import {invitesApi} from "./invites.js";
import {giveawayApi} from "./giveaways.js";
import {migrationApi} from "./migration.js";
import {backupApi} from "./backup.js";
import {apiManagement} from "./public-api.js";
import {marketplaceSeller} from "./marketplace.js";
import {marketingApi} from "./marketing.js";
import {analyticsApi} from "./analytics.js";
import {shieldApi} from "./shield.js";
import {flowApi} from "./flow.js";
import {brandingApi} from "./branding.js";
import {productLicenseApi} from "./product-licenses.js";
import {crmApi} from "./crm.js";
import {rewardsApi} from "./rewards.js";
import {couponAnalytics} from "./coupon-analytics.js";
import {deliveryCenter} from "./delivery-center.js";
import {ticketPanelApi} from "./ticket-panels.js";
import {announceSale} from "./sale-notifications.js";
import {picpayToken} from "./picpay.js";
import {deliver} from "./payment-webhook.js";
import {getSession} from "./auth.js";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error,status=400)=>json({error},status);
export async function commerce(request,env,storeChannels,ctx){
 const url=new URL(request.url),path=url.pathname;
 const user=await getSession(request,env);
 if(!user)return fail("Autenticação necessária.",401);
 if(user.role==="subscriber"&&!await env.DB.prepare("SELECT id FROM subscriptions WHERE user_id=? AND status='active' AND (lifetime=1 OR datetime(expires_at)>datetime('now'))").bind(user.id).first())return fail("Assinatura necessária.",403);
 if(request.method!=="GET"&&(request.method!=="POST"||request.headers.get("Origin")!==url.origin))return fail("Acesso negado.",403);
 let body={};if(request.method==="POST"){try{body=await request.json()}catch{return fail("Dados inválidos.");}}
 const store=await env.DB.prepare("SELECT * FROM stores WHERE id=? AND owner_id=?").bind(String(body.store_id||url.searchParams.get("store")||""),user.id).first();
 if(!store)return fail("Loja não encontrada.",404);
 if(!await managementAllowed(env,user,path))return fail("Gerenciamento deste módulo indisponível no seu plano.",403);
 const call=(p,opts={})=>fetch("https://discord.com/api/v10"+p,{...opts,headers:{Authorization:"Bot "+env.DISCORD_BOT_TOKEN,"Content-Type":"application/json"},signal:AbortSignal.timeout(8000)});
 const list=async(sql,...args)=>(await env.DB.prepare(sql).bind(...args).all()).results;
 if(path==="/api/commerce/analytics"||path==="/api/commerce/analytics/export")return analyticsApi(request,env,store);
 if(path==="/api/commerce/shield")return shieldApi(request,env,store,body);
 if(path==="/api/commerce/invites")return invitesApi(request,env,store,body);
 if(path==="/api/commerce/giveaways")return giveawayApi(request,env,store,body);
 if(path==="/api/commerce/migration")return migrationApi(request,env,store,body,storeChannels);
 if(path==="/api/commerce/backup")return backupApi(request,env,store,body);
 if(path==="/api/commerce/api")return apiManagement(request,env,store,body);
 if(path==="/api/commerce/marketplace")return marketplaceSeller(request,env,store,body);
 if(path==="/api/commerce/marketing")return marketingApi(request,env,store,body);
 if(path==="/api/commerce/flow")return flowApi(request,env,store,body);
 if(path==="/api/commerce/branding")return brandingApi(request,env,store,body);
 if(path==="/api/commerce/product-licenses"||path.startsWith("/api/commerce/product-licenses/"))return productLicenseApi(request,env,store,body);
 if(path==="/api/commerce/crm"||path.startsWith("/api/commerce/crm/"))return crmApi(request,env,store,body);
 if(path==="/api/commerce/rewards"||path.startsWith("/api/commerce/rewards/"))return rewardsApi(request,env,store,body);
 if(path==="/api/commerce/deliveries"||path==="/api/commerce/deliveries/retry")return deliveryCenter(request,env,store,body);
 if(path==="/api/commerce/ticket-panels"){
  if(request.method==="POST"){
   const channel=String(body.channel_id||"");
   const check=await storeChannels(new Request(url.origin+"/api/store/channels?store="+encodeURIComponent(store.id),{headers:{Cookie:request.headers.get("Cookie")||""}}),env);
   if(!check.ok||!(await check.json()).channels?.some(c=>c.id===channel&&c.available))return fail("Canal não autorizado para este servidor.",403);
  }
  return ticketPanelApi(request,env,store,body);
 }
 if(path==="/api/commerce/bot-nickname"&&request.method==="POST"){
  const nickname=String(body.nickname||"").trim();
  if(!nickname||nickname.length>32)return fail("Informe um apelido de até 32 caracteres.");
  if(!env.DISCORD_BOT_TOKEN)return fail("Bot Discord não configurado.",503);
  const response=await fetch("https://discord.com/api/v10/guilds/"+encodeURIComponent(store.guild_id)+"/members/@me",{method:"PATCH",headers:{Authorization:"Bot "+env.DISCORD_BOT_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({nick:nickname}),signal:AbortSignal.timeout(8000)});
  if(!response.ok)return fail("Não foi possível mudar o apelido. Confira as permissões do bot.",502);
  return json({success:true,nickname});
 }
 if(path==="/api/commerce/settings"&&request.method==="GET")return json({store:{id:store.id,name:store.name,guild_id:store.guild_id}});
 if(path==="/api/commerce/settings"&&request.method==="POST"){
  const name=typeof body.name==="string"?body.name.trim():"";
  if(!name||name.length>100)return fail("Informe um nome de loja com até 100 caracteres.");
  await env.DB.prepare("UPDATE stores SET name=? WHERE id=? AND owner_id=?").bind(name,store.id,user.id).run();
  return json({success:true,name});
 }
 if(path==="/api/commerce/sale-notifications"&&request.method==="GET"){
   let settings=null;
   try{settings=await env.DB.prepare("SELECT channel_id,template,enabled,image_url FROM sale_notifications WHERE store_id=?").bind(store.id).first();}
   catch(error){if(!String(error).includes("sale_notifications"))throw error;}
   return json({settings,migration_needed:settings===null&&!(await (async()=>{try{await env.DB.prepare("SELECT 1 FROM sale_notifications LIMIT 1").first();return true;}catch{return false;}})())});
 }
 if(path==="/api/commerce/sale-notifications"&&request.method==="POST"){
   const channel=String(body.channel_id||""),template=String(body.template||"classic"),imageUrl=String(body.image_url||"").trim();
    const presetImage=/^\/notification-(classic|compact|premium)\.svg$/.test(imageUrl);
    if(imageUrl&&(imageUrl.length>2048||(!presetImage&&!/^https:\/\/[^\s]+\.(?:png|jpe?g|gif|webp)(?:\?[^\s]*)?$/i.test(imageUrl))))return fail("Selecione um modelo pronto ou use um link HTTPS direto para PNG, JPG, WEBP ou GIF.");
   if(!/^\d{17,20}$/.test(channel)||!["classic","compact","premium"].includes(template))return fail("Canal ou modelo inválido.");
   const check=await storeChannels(new Request(url.origin+"/api/store/channels?store="+encodeURIComponent(store.id),{headers:{Cookie:request.headers.get("Cookie")||""}}),env);
   if(!check.ok||!(await check.json()).channels?.some(c=>c.id===channel&&c.available))return fail("O bot não pode publicar neste canal.",403);
   try{await env.DB.prepare("INSERT INTO sale_notifications(store_id,channel_id,template,enabled,image_url) VALUES(?,?,?,1,?) ON CONFLICT(store_id) DO UPDATE SET channel_id=excluded.channel_id,template=excluded.template,enabled=1,image_url=excluded.image_url").bind(store.id,channel,template,imageUrl||null).run();}
   catch(error){if(String(error).includes("sale_notifications"))return fail("Atualize o banco D1 com as migrações 0007 e 0010.",503);throw error;}
   return json({success:true});
 }
 if(path==="/api/commerce/automations"&&request.method==="GET"){
  const rows=await list("SELECT o.id,o.status,o.paid_at,o.delivered_at,p.name AS product_name FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id WHERE o.store_id=? AND o.status IN ('paid','delivering','delivered') ORDER BY o.paid_at DESC LIMIT 50",store.id);
  return json({delivery:{configured:Boolean(env.DISCORD_BOT_TOKEN&&env.STOCK_ENCRYPTION_KEY),automatic:true,infinite_supported:false},payments:{sandbox_enabled:env.ENABLE_SANDBOX_PAYMENTS==="true"},rows});
 }
 if(path==="/api/commerce/integrations"&&request.method==="GET"){
  const gateways=await list("SELECT provider,status,is_primary FROM gateways WHERE store_id=?",store.id);
  return json({discord:{linked:true,guild_id:store.guild_id,bot_configured:Boolean(env.DISCORD_BOT_TOKEN)},gateways,features:{wallet:false,ai:false,real_payments:false}});
 }
 if(path==="/api/commerce/products"&&request.method==="GET")return json({products:await list("SELECT * FROM products WHERE store_id=? AND status!='archived' ORDER BY created_at DESC",store.id),variants:await list("SELECT v.*,(SELECT count(*) FROM stock s WHERE s.variant_id=v.id AND s.status='available') AS available FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=?",store.id)});
 if(path==="/api/commerce/products"&&request.method==="POST"){
  const name=String(body.name||"").trim(),description=String(body.description||""),image=String(body.image_url||""),color=String(body.color||"#7135FF"),button=String(body.button_text||"Comprar"),channel=String(body.channel_id||"");
  const variants=body.variants;
  if(!name||name.length>256||description.length>4096||image.length>2048||(image&&!/^https:\/\//i.test(image))||!/^#[0-9a-f]{6}$/i.test(color)||!button||button.length>80||!/^\d{17,20}$/.test(channel)||!Array.isArray(variants)||variants.length<1||variants.length>25||variants.some(v=>!v||typeof v.name!=="string"||!v.name.trim()||v.name.length>80||!Number.isSafeInteger(v.price_cents)||v.price_cents<1||v.price_cents>100000000))return fail("Dados do produto inválidos.");
  const check=await storeChannels(new Request(url.origin+"/api/store/channels?product=1&store="+encodeURIComponent(store.id),{headers:{Cookie:request.headers.get("Cookie")||""}}),env);
  if(!check.ok||!(await check.json()).channels?.some(c=>c.id===channel&&c.available))return fail("Canal não autorizado.",403);
  if(!body.has_variations&&variants.length!==1)return fail("Produto sem variações deve ter apenas um preço.");
  const existing=body.product_id?await env.DB.prepare("SELECT * FROM products WHERE id=? AND store_id=?").bind(String(body.product_id),store.id).first():null;
  if(body.product_id&&!existing)return fail("Produto não encontrado.",404);
  if(existing&&(!["draft","active"].includes(existing.status)||(existing.message_id&&existing.channel_id!==channel)))return fail("Produto em publicação ou canal de anúncio já definido.",409);
  const id=existing?.id||crypto.randomUUID(),old=existing?await list("SELECT * FROM variants WHERE product_id=?",id):[];
  const ids=variants.filter(v=>v.id).map(v=>v.id);
  if(new Set(ids).size!==ids.length||ids.some(x=>!old.some(v=>v.id===x)))return fail("Variações inválidas.");
  if(old.some(v=>!ids.includes(v.id)))return fail("Variações existentes não podem ser removidas nesta versão, para preservar estoque e pedidos.",409);
  const prepared=variants.map(v=>({...v,id:v.id||crypto.randomUUID(),keys:typeof v.keys==="string"?[...new Set(v.keys.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))]:[]}));
  if(prepared.some(v=>v.keys.length>50||v.keys.some(k=>k.length>1000))||prepared.reduce((n,v)=>n+v.keys.length,0)>50)return fail("Limite de 50 novas keys por salvamento.");
  const statements=[existing?env.DB.prepare("UPDATE products SET name=?,description=?,image_url=?,color=?,button_text=?,has_variations=?,channel_id=? WHERE id=? AND store_id=?").bind(name,description,image,color,button,body.has_variations?1:0,channel,id,store.id):env.DB.prepare("INSERT INTO products(id,store_id,name,description,image_url,color,button_text,has_variations,channel_id,status) VALUES(?,?,?,?,?,?,?,?,?,'draft')").bind(id,store.id,name,description,image,color,button,body.has_variations?1:0,channel)];
  let enc,key,mac;const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
  if(prepared.some(v=>v.keys.length)){
   if(!env.STOCK_ENCRYPTION_KEY||env.STOCK_ENCRYPTION_KEY.length<32)return fail("Configure STOCK_ENCRYPTION_KEY na Cloudflare.",503);
   enc=new TextEncoder();const material=await crypto.subtle.importKey("raw",enc.encode(env.STOCK_ENCRYPTION_KEY),"HKDF",false,["deriveKey"]);
   const derive=(info,algorithm,usages)=>crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("zynox-stock-v1"),info:enc.encode(info)},material,algorithm,false,usages);
   key=await derive("encryption",{name:"AES-GCM",length:256},["encrypt"]);mac=await derive("fingerprint",{name:"HMAC",hash:"SHA-256",length:256},["sign"]);
  }
  for(const v of prepared){
   const previous=old.find(x=>x.id===v.id);
   if(previous&&v.infinite!==undefined&&Boolean(previous.infinite_stock)!==Boolean(v.infinite))return fail("Altere o modo de estoque pelo controle específico da variação.",409);
   if(previous?.infinite_stock&&v.keys.length)return fail("Desative estoque infinito antes de adicionar keys.",409);
   if(!previous&&v.infinite&&v.keys.length!==1)return fail("Estoque infinito exige exatamente uma key.");
   statements.push(previous?env.DB.prepare("UPDATE variants SET name=?,price_cents=? WHERE id=? AND product_id=?").bind(v.name.trim(),v.price_cents,v.id,id):env.DB.prepare("INSERT INTO variants(id,product_id,name,price_cents,infinite_stock) VALUES(?,?,?,?,?)").bind(v.id,id,v.name.trim(),v.price_cents,v.infinite?1:0));
   for(const value of v.keys){
    const iv=crypto.getRandomValues(new Uint8Array(12)),encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(v.id)},key,enc.encode(value)),fingerprint=hex(await crypto.subtle.sign("HMAC",mac,enc.encode(v.id+"\0"+value)));
    statements.push(env.DB.prepare("INSERT INTO stock(id,variant_id,key_encrypted,key_fingerprint) VALUES(?,?,?,?) ON CONFLICT(variant_id,key_fingerprint) DO NOTHING").bind(crypto.randomUUID(),v.id,hex(iv)+":"+hex(encrypted),fingerprint));
   }
  }
  try{await env.DB.batch(statements);}catch(e){if(String(e).includes("plan_product_quota"))return fail("Limite de produtos do plano atingido.",409);throw e;}
  const announcement=existing?await refreshProduct(env,id,store.id):"not_published";
  return json({success:true,id,announcement},existing?200:201);
 }
 if(path==="/api/commerce/products/delete"&&request.method==="POST"){
   const id=String(body.product_id||"");
   const p=await env.DB.prepare("SELECT id,store_id,channel_id,message_id,status FROM products WHERE id=? AND store_id=?").bind(id,store.id).first();
   if(!p)return fail("Produto não encontrado.",404);
   if(p.status==="archived")return json({success:true});
   if(p.message_id){
    const response=await productMessage(env,p,"DELETE");
    if(!response.ok&&response.status!==404)return fail("Não foi possível remover o anúncio do Discord. Confira as permissões do bot.",502);
   }
   await env.DB.prepare("UPDATE products SET status='archived',message_id=NULL WHERE id=? AND store_id=?").bind(id,store.id).run();
   return json({success:true,archived:true});
  }
 if(path==="/api/commerce/stock/list"&&request.method==="GET"){
  const variantId=url.searchParams.get("variant_id")||"";
  const variant=await env.DB.prepare("SELECT v.id,v.infinite_stock FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=?").bind(variantId,store.id).first();
  if(!variant)return fail("Variação não encontrada.",404);
  const rows=await env.DB.prepare("SELECT id,status,created_at FROM stock WHERE variant_id=? ORDER BY created_at DESC LIMIT 150").bind(variantId).all();
  return json({infinite:Boolean(variant.infinite_stock),items:rows.results});
 }
 if(path==="/api/commerce/stock/replace"&&request.method==="POST"){
  const variantId=String(body.variant_id||""),stockId=String(body.stock_id||""),value=String(body.key||"").trim();
  if(!value||value.length>1000)return fail("Informe uma key válida (até 1000 caracteres).");
  if(!env.STOCK_ENCRYPTION_KEY||env.STOCK_ENCRYPTION_KEY.length<32)return fail("Configure STOCK_ENCRYPTION_KEY na Cloudflare.",503);
  const enc=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
  const material=await crypto.subtle.importKey("raw",enc.encode(env.STOCK_ENCRYPTION_KEY),"HKDF",false,["deriveKey"]);
  const derive=(info,algorithm,usages)=>crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("zynox-stock-v1"),info:enc.encode(info)},material,algorithm,false,usages);
  const key=await derive("encryption",{name:"AES-GCM",length:256},["encrypt"]);
  const mac=await derive("fingerprint",{name:"HMAC",hash:"SHA-256",length:256},["sign"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(variantId)},key,enc.encode(value));
  const fingerprint=hex(await crypto.subtle.sign("HMAC",mac,enc.encode(variantId+String.fromCharCode(0)+value)));
  try{
   const result=await env.DB.prepare("UPDATE stock SET key_encrypted=?,key_fingerprint=? WHERE id=? AND variant_id=? AND status='available' AND EXISTS(SELECT 1 FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=?  ) AND NOT EXISTS(SELECT 1 FROM order_stock os WHERE os.stock_id=?)").bind(hex(iv)+":"+hex(encrypted),fingerprint,stockId,variantId,variantId,store.id,stockId).run();
   if(!result.meta.changes)return fail("Key não editável: reservada, utilizada ou vinculada a pedido.",409);
   return json({success:true});
  }catch{return fail("Key já cadastrada nesta variação ou atualização indisponível.",409);}
 }
 if(path==="/api/commerce/stock/remove"&&request.method==="POST"){
  const variantId=String(body.variant_id||""),stockId=String(body.stock_id||"");
  const result=await env.DB.prepare("DELETE FROM stock WHERE id=? AND variant_id=? AND status='available' AND EXISTS(SELECT 1 FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=? AND v.infinite_stock=0) AND NOT EXISTS(SELECT 1 FROM order_stock os WHERE os.stock_id=?)").bind(stockId,variantId,variantId,store.id,stockId).run();
  if(!result.meta.changes)return fail("Key não disponível para remoção ou já vinculada a pedido.",409);
  return json({success:true,announcement:await refreshVariant(env,variantId,store.id)});
 }
 if(path==="/api/commerce/stock/mode"&&request.method==="POST"){
  if(typeof body.infinite!=="boolean")return fail("Modo inválido.");
  const v=await env.DB.prepare("SELECT v.id FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=?").bind(String(body.variant_id||""),store.id).first();
  if(!v)return fail("Variação não encontrada.",404);
  const result=await env.DB.prepare("UPDATE variants SET infinite_stock=? WHERE id=? AND NOT EXISTS(SELECT 1 FROM orders WHERE variant_id=? AND status IN ('pending','paid','delivering')) AND (?=0 OR ((SELECT count(*) FROM stock WHERE variant_id=? AND status='available')=1 AND NOT EXISTS(SELECT 1 FROM stock WHERE variant_id=? AND status='reserved')))").bind(body.infinite?1:0,v.id,v.id,body.infinite?1:0,v.id,v.id).run();
  if(!result.meta.changes)return fail("Estoque infinito exige exatamente uma key disponível e nenhum pedido pendente.",409);
  return json({success:true,announcement:await refreshVariant(env,v.id,store.id)});
 }
 if(path==="/api/commerce/stock"&&request.method==="POST"){
  const v=await env.DB.prepare("SELECT v.id,v.infinite_stock FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=?").bind(String(body.variant_id||""),store.id).first();
  if(!v)return fail("Variação não encontrada.",404);
  if(v.infinite_stock)return fail("Desative o estoque infinito antes de adicionar keys.",409);
  if(!env.STOCK_ENCRYPTION_KEY||env.STOCK_ENCRYPTION_KEY.length<32)return fail("Configure STOCK_ENCRYPTION_KEY na Cloudflare.",503);
  if(typeof body.keys!=="string"||body.keys.length>50000)return fail("Estoque inválido.");
  const keys=[...new Set(body.keys.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
  if(!keys.length||keys.length>50||keys.some(k=>k.length>1000))return fail("Envie de 1 a 50 keys por vez.");
  const enc=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
  const material=await crypto.subtle.importKey("raw",enc.encode(env.STOCK_ENCRYPTION_KEY),"HKDF",false,["deriveKey"]);
  const derive=(info,algorithm,usages)=>crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("zynox-stock-v1"),info:enc.encode(info)},material,algorithm,false,usages);
  const key=await derive("encryption",{name:"AES-GCM",length:256},["encrypt"]);
  const mac=await derive("fingerprint",{name:"HMAC",hash:"SHA-256",length:256},["sign"]);
  const statements=[];
  for(const value of keys){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(v.id)},key,enc.encode(value));
   const fingerprint=hex(await crypto.subtle.sign("HMAC",mac,enc.encode(v.id+"\0"+value)));
   statements.push(env.DB.prepare("INSERT INTO stock(id,variant_id,key_encrypted,key_fingerprint) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM variants WHERE id=? AND infinite_stock=0) ON CONFLICT(variant_id,key_fingerprint) DO NOTHING").bind(crypto.randomUUID(),v.id,hex(iv)+":"+hex(encrypted),fingerprint,v.id));
  }
  const results=await env.DB.batch(statements);
  return json({success:true,added:results.reduce((n,x)=>n+x.meta.changes,0),announcement:await refreshVariant(env,v.id,store.id)});
 }
 if(path==="/api/commerce/publish"&&request.method==="POST"){
  const p=await env.DB.prepare("SELECT * FROM products WHERE id=? AND store_id=?").bind(String(body.product_id||""),store.id).first();
  if(!p)return fail("Produto não encontrado.",404);
  const check=await storeChannels(new Request(url.origin+"/api/store/channels?product=1&store="+encodeURIComponent(store.id),{headers:{Cookie:request.headers.get("Cookie")||""}}),env);
  if(!check.ok||!(await check.json()).channels?.some(c=>c.id===p.channel_id&&c.available))return fail("Canal não autorizado.",403);
  const payload=await announcementPayload(env,p);
  const locked=await env.DB.prepare("UPDATE products SET status='publishing' WHERE id=? AND store_id=? AND status IN ('draft','active')").bind(p.id,store.id).run();
  if(!locked.meta.changes)return fail("Publicação em andamento ou requer revisão.",409);
  let response;
  try{response=await productMessage(env,p,p.message_id?"PATCH":"POST",{...payload,...(!p.message_id?{nonce:p.id.replaceAll("-","").slice(0,25),enforce_nonce:true}:{})});}catch{return fail("Resultado incerto; confira o Discord antes de repetir.",502);}
  if(!response.ok){await env.DB.prepare("UPDATE products SET status=? WHERE id=?").bind(p.status,p.id).run();return fail("Discord recusou a publicação.",502);}
  const message=await response.json();
  await env.DB.prepare("UPDATE products SET message_id=?,status='active' WHERE id=? AND store_id=?").bind(message.id,p.id,store.id).run();
  return json({success:true,message_id:message.id});
 }
 if(path==="/api/commerce/overview"&&request.method==="GET"){
  const orders=await list("SELECT o.id,o.status,o.total_cents,o.created_at,o.paid_at,o.delivered_at,c.username,p.name AS product_name,v.name AS variant_name FROM orders o JOIN customers c ON c.id=o.customer_id JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id WHERE o.store_id=? ORDER BY o.created_at DESC LIMIT 100",store.id);
  const stats=await env.DB.prepare("SELECT count(*) AS orders,COALESCE(SUM(CASE WHEN status IN ('paid','delivering','delivered') THEN total_cents ELSE 0 END),0) AS sales_cents,COALESCE(SUM(CASE WHEN status IN ('paid','delivering','delivered') THEN 1 ELSE 0 END),0) AS paid,COALESCE(SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END),0) AS pending,COALESCE(SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END),0) AS delivered FROM orders WHERE store_id=?").bind(store.id).first();
  const customers=await list("SELECT c.discord_id,c.username,c.created_at,count(o.id) AS orders,COALESCE(SUM(CASE WHEN o.status IN ('paid','delivering','delivered') THEN o.total_cents ELSE 0 END),0) AS spent_cents FROM customers c LEFT JOIN orders o ON o.customer_id=c.id AND o.store_id=c.store_id WHERE c.store_id=? GROUP BY c.id ORDER BY c.created_at DESC LIMIT 100",store.id);
  const customerCount=await env.DB.prepare("SELECT count(*) AS total FROM customers WHERE store_id=?").bind(store.id).first();
  return json({orders,stats:{...stats,customers:customerCount.total},customers,coupons:await list("SELECT * FROM coupons WHERE store_id=?",store.id),wallet:[],gateways:await list("SELECT id,provider,status,is_primary FROM gateways WHERE store_id=?",store.id),tickets:await list("SELECT id,subject,status,created_at FROM tickets WHERE store_id=? ORDER BY created_at DESC LIMIT 100",store.id)});
 }
 if(path==="/api/commerce/picpay/test"&&request.method==="POST"){
  if(env.ENABLE_PICPAY_SANDBOX!=="true")return fail("Homologação PicPay ainda desativada.",503);
  if(!env.LOGIN_RATE_LIMITER)return fail("Limite de requisições não configurado.",503);
  const limit=await env.LOGIN_RATE_LIMITER.limit({key:"picpay:"+user.id});
  if(!limit.success)return fail("Aguarde antes de tentar novamente.",429);
  try{await picpayToken(String(body.client_id||""),String(body.client_secret||""));}catch{return fail("Não foi possível validar as credenciais de homologação.",422);}
  return json({success:true,environment:"sandbox",connected:false,message:"Autenticação validada. Cobranças ainda desativadas."});
 }
 if(path==="/api/commerce/manual-pix"&&request.method==="GET"){
  const settings=await pixSettings(env.DB,store.id);
  const orders=await list("SELECT m.order_id,m.amount_cents,m.status,m.confirmed_at,o.status AS order_status FROM manual_pix_orders m JOIN orders o ON o.id=m.order_id WHERE m.store_id=? ORDER BY o.created_at DESC LIMIT 100",store.id);
  return json({settings,orders});
 }
 if(path==="/api/commerce/manual-pix"&&request.method==="POST"){
  if(body.enabled===false){await env.DB.prepare("UPDATE manual_pix_settings SET enabled=0 WHERE store_id=?").bind(store.id).run();return json({success:true});}
  const bank=String(body.bank||""),type=String(body.key_type||""),key=String(body.pix_key||"").trim(),recipient=String(body.recipient||"").trim();
  const patterns={CPF:/^\d{11}$/,CNPJ:/^\d{14}$/,EMAIL:/^[^\s@]+@[^\s@]+\.[^\s@]+$/,PHONE:/^\+55\d{10,11}$/,EVP:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i};
  if(!["nubank","mercadopago","picpay","itau","inter","bradesco","caixa","bb","santander","other"].includes(bank)||!Object.hasOwn(patterns,type)||!patterns[type].test(key)||key.length>150||!recipient||recipient.length>100||/[\r\n]/.test(recipient))return fail("Informe banco, titular e chave Pix válidos. Use apenas dígitos no CPF/CNPJ e +55 no telefone.");
  if(body.accept_disclosure!==true)return fail("Confirme que a chave será exibida privadamente ao comprador.");
  try{
  const city=typeof body.merchant_city==="string"?body.merchant_city.trim():null;
  if(city!==null&&(city.length>80||(city&&!normalizePixText(city,15))))return fail("Informe uma cidade válida.");
  if(city!==null){try{await env.DB.prepare("INSERT INTO manual_pix_settings(store_id,bank,key_type,pix_key,recipient,merchant_city,enabled) VALUES(?,?,?,?,?,?,1) ON CONFLICT(store_id) DO UPDATE SET bank=excluded.bank,key_type=excluded.key_type,pix_key=excluded.pix_key,recipient=excluded.recipient,merchant_city=excluded.merchant_city,enabled=1").bind(store.id,bank,type,key,recipient,city).run();}
  catch(e){if(!/no such column|has no column named merchant_city/i.test(String(e)))throw e;if(city)return fail("Aplique a migração 0039 para habilitar QR Code Pix.",503);await env.DB.prepare("INSERT INTO manual_pix_settings(store_id,bank,key_type,pix_key,recipient,enabled) VALUES(?,?,?,?,?,1) ON CONFLICT(store_id) DO UPDATE SET bank=excluded.bank,key_type=excluded.key_type,pix_key=excluded.pix_key,recipient=excluded.recipient,enabled=1").bind(store.id,bank,type,key,recipient).run();}}
  else{await env.DB.prepare("INSERT INTO manual_pix_settings(store_id,bank,key_type,pix_key,recipient,enabled) VALUES(?,?,?,?,?,1) ON CONFLICT(store_id) DO UPDATE SET bank=excluded.bank,key_type=excluded.key_type,pix_key=excluded.pix_key,recipient=excluded.recipient,enabled=1").bind(store.id,bank,type,key,recipient).run();}
  }catch(e){if(/CHECK constraint failed.*bank/i.test(String(e)))return fail("Este banco exige a migração 0040. Até lá, selecione Outro banco.",503);throw e;}
  return json({success:true});
 }
 if(path==="/api/commerce/manual-pix/confirm"&&request.method==="POST"){
  const id=String(body.order_id||""),reference=String(body.bank_reference||"").trim();
  if(body.verified!==true||!/^E[0-9A-Za-z]{31}$/.test(reference))return fail("Confira o crédito no extrato e informe o ID de transação Pix (EndToEndId de 32 caracteres).");
  const row=await env.DB.prepare("SELECT m.*,o.status AS order_status,o.total_cents FROM manual_pix_orders m JOIN orders o ON o.id=m.order_id WHERE m.order_id=? AND m.store_id=?").bind(id,store.id).first();
  if(!row)return fail("Pedido Pix manual não encontrado.",404);
  if(row.status!=="pending"||row.order_status!=="pending")return fail("Pedido já processado ou indisponível.",409);
  if(row.amount_cents!==row.total_cents)return fail("Valor divergente.",409);
  let result;
  try{result=await env.DB.batch([
   env.DB.prepare("UPDATE manual_pix_orders SET status='confirmed',confirmed_by=?,bank_reference=?,confirmed_at=datetime('now') WHERE order_id=? AND store_id=? AND status='pending' AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status='pending')").bind(user.id,reference,id,store.id,id),
   env.DB.prepare("UPDATE orders SET status='paid',paid_at=datetime('now') WHERE id=? AND store_id=? AND status='pending' AND EXISTS(SELECT 1 FROM manual_pix_orders WHERE order_id=? AND status='confirmed' AND bank_reference=?)").bind(id,store.id,id,reference)
  ]);}catch{return fail("Referência já utilizada ou confirmação indisponível.",409);}
  if(!result[0].meta.changes||!result[1].meta.changes)return fail("Pedido já processado ou confirmação incompleta.",409);
  const cartCloseScheduled=scheduleCartClose(ctx,env,id,store.id);
  if(ctx?.waitUntil)ctx.waitUntil(refreshAnnouncement(env,id));else await refreshAnnouncement(env,id);
  try{await announceSale(env,id);}catch{}
  let delivery="pending";try{delivery=await deliver(env,id);}catch{}
  return json({success:true,status:delivery==="delivered"?"delivered":"paid",delivery,cartCloseScheduled});
 }
 if(path==="/api/commerce/manual-pix/retry-delivery"&&request.method==="POST"){
  const id=String(body.order_id||"");
  const row=await env.DB.prepare("SELECT o.status FROM orders o JOIN manual_pix_orders m ON m.order_id=o.id WHERE o.id=? AND o.store_id=? AND m.status='confirmed'").bind(id,store.id).first();
  if(!row)return fail("Pedido confirmado não encontrado.",404);
  if(row.status==="delivering")return fail("Entrega em análise. Confira a mensagem enviada antes de qualquer reenvio.",409);
  if(row.status!=="paid"&&row.status!=="delivered")return fail("Pedido indisponível.",409);
  let delivery="pending";try{delivery=await deliver(env,id);}catch{}
  return json({success:true,delivery});
 }
 if(path==="/api/commerce/pix"&&request.method==="POST"){
  if(env.ENABLE_SANDBOX_PAYMENTS!=="true")return fail("Cobranças desativadas até a homologação.",503);
  const order=await env.DB.prepare("SELECT o.*,v.name AS variant_name,v.infinite_stock,p.name AS product_name FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id WHERE o.id=? AND o.store_id=? AND o.status='pending'").bind(String(body.order_id||""),store.id).first();
  if(!order)return fail("Pedido pendente não encontrado.",404);
  if(await env.DB.prepare("SELECT order_id FROM manual_pix_orders WHERE order_id=?").bind(order.id).first())return fail("Este pedido utiliza Pix manual.",409);
  if(order.infinite_stock)return fail("Cobrança automática para estoque infinito ainda não homologada.",409);
  const reserved=await env.DB.prepare("SELECT s.id FROM order_stock os JOIN stock s ON s.id=os.stock_id WHERE os.order_id=? AND s.status='reserved'").bind(order.id).first();
  if(!reserved)return fail("Reserva de estoque expirou. Crie um novo pedido.",409);
  const buyerName=String(body.buyer_name||"").trim(),email=String(body.buyer_email||"").trim().toLowerCase();
  if(buyerName.length<2||buyerName.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return fail("Informe nome e e-mail válidos para gerar o Pix.");
  const gateway=await env.DB.prepare("SELECT * FROM gateways WHERE store_id=? AND is_primary=1 AND status='connected'").bind(store.id).first();
  if(!gateway)return fail("Conecte um provedor de pagamento primeiro.",409);
  if(gateway.provider!=="asaas_sandbox")return fail("Nesta fase, apenas cobranças Asaas Sandbox são permitidas.",409);
  if(!env.GATEWAY_ENCRYPTION_KEY||env.GATEWAY_ENCRYPTION_KEY.length<32)return fail("Chave de criptografia não configurada.",503);
  const [ivHex,cipherHex]=String(gateway.credentials_encrypted||"").split(":");
  if(!ivHex||!cipherHex)return fail("Credencial armazenada inválida.",500);
  const bytes=h=>Uint8Array.from(h.match(/../g)||[],x=>parseInt(x,16));
  const cryptoKey=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.GATEWAY_ENCRYPTION_KEY),"AES-GCM",false,["decrypt"]);
  let token;try{token=new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(ivHex)},cryptoKey,bytes(cipherHex)));}catch{return fail("Não foi possível abrir a credencial.",500);}
  const externalReference="zynox_"+order.id;
  const previous=await env.DB.prepare("SELECT id,pix_code,qr_code,expires_at FROM payments WHERE order_id=? AND status='pending'").bind(order.id).first();
  if(previous)return json({success:true,payment:previous});
  let externalId,pixCode,qrCode,expiresAt;
  if(gateway.provider==="asaas"||gateway.provider==="asaas_sandbox"){
   const base=gateway.provider==="asaas"?"https://api.asaas.com/v3":"https://api-sandbox.asaas.com/v3";
   const headers={"access_token":token,"Content-Type":"application/json"};
   const customerRes=await fetch(base+"/customers",{method:"POST",headers,body:JSON.stringify({name:buyerName,email,externalReference}),signal:AbortSignal.timeout(12000)});
   if(!customerRes.ok)return fail("Asaas não conseguiu cadastrar o pagador.",502);
   const customer=await customerRes.json();
   const dueDate=new Date(Date.now()+10*60*1000).toISOString().slice(0,10);
   const paymentRes=await fetch(base+"/payments",{method:"POST",headers,body:JSON.stringify({customer:customer.id,billingType:"PIX",value:order.total_cents/100,dueDate,description:(order.product_name+" - "+order.variant_name).slice(0,500),externalReference}),signal:AbortSignal.timeout(12000)});
   if(!paymentRes.ok)return fail("Asaas não conseguiu gerar a cobrança Pix.",502);
   const payment=await paymentRes.json();externalId=payment.id;expiresAt=payment.dueDate;
   const qrRes=await fetch(base+"/payments/"+encodeURIComponent(externalId)+"/pixQrCode",{headers,signal:AbortSignal.timeout(12000)});
   if(!qrRes.ok)return fail("Cobrança criada, mas não foi possível obter o QR Code. Consulte o painel Asaas.",502);
   const qr=await qrRes.json();pixCode=qr.payload;qrCode=qr.encodedImage;
  }else if(gateway.provider==="mercadopago"){
   const paymentRes=await fetch("https://api.mercadopago.com/v1/payments",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json","X-Idempotency-Key":order.id},body:JSON.stringify({transaction_amount:order.total_cents/100,description:(order.product_name+" - "+order.variant_name).slice(0,255),payment_method_id:"pix",external_reference:externalReference,payer:{email,first_name:buyerName}}),signal:AbortSignal.timeout(12000)});
   if(!paymentRes.ok)return fail("Mercado Pago não conseguiu gerar a cobrança Pix.",502);
   const payment=await paymentRes.json();externalId=String(payment.id);pixCode=payment.point_of_interaction?.transaction_data?.qr_code;qrCode=payment.point_of_interaction?.transaction_data?.qr_code_base64;expiresAt=payment.date_of_expiration;
  }else return fail("Provedor não suportado para Pix.",400);
  if(!externalId||!pixCode)return fail("O provedor não retornou os dados Pix.",502);
  await env.DB.prepare("UPDATE stock SET reserved_until=datetime('now','+24 hours') WHERE id IN (SELECT stock_id FROM order_stock WHERE order_id=?) AND status='reserved'").bind(order.id).run();
  const id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO payments(id,order_id,gateway_id,external_id,amount_cents,pix_code,qr_code,status,expires_at) VALUES(?,?,?,?,?,?,?,'pending',?)").bind(id,order.id,gateway.id,externalId,order.total_cents,pixCode,qrCode||null,""+(expiresAt||"")).run();
  return json({success:true,payment:{id,external_id:externalId,amount_cents:order.total_cents,pix_code:pixCode,qr_code:qrCode||null,expires_at:expiresAt||null}},201);
 }
 if(path==="/api/commerce/gateways"&&request.method==="POST"){
  const provider=String(body.provider||""),token=String(body.api_token||"").trim();
  const endpoints={mercadopago:{url:"https://api.mercadopago.com/users/me",headers:t=>({Authorization:"Bearer "+t})},asaas:{url:"https://api.asaas.com/v3/myAccount",headers:t=>({access_token:t})},asaas_sandbox:{url:"https://api-sandbox.asaas.com/v3/myAccount",headers:t=>({access_token:t})}};
  if(!endpoints[provider]||token.length<20||token.length>4000)return fail("Provedor ou token inválido.");
  if(!env.GATEWAY_ENCRYPTION_KEY||env.GATEWAY_ENCRYPTION_KEY.length<32)return fail("Configure GATEWAY_ENCRYPTION_KEY nos secrets da Cloudflare.",503);
  const test=await fetch(endpoints[provider].url,{headers:{...endpoints[provider].headers(token),Accept:"application/json"},signal:AbortSignal.timeout(10000)});
  if(!test.ok)return fail("O provedor recusou a credencial. Confira a chave e o ambiente.",422);
  const raw=await test.json();
  const iv=crypto.getRandomValues(new Uint8Array(12)),key=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.GATEWAY_ENCRYPTION_KEY),"AES-GCM",false,["encrypt"]);
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(token));
  const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
  const encrypted=hex(iv)+":"+hex(cipher),existing=await env.DB.prepare("SELECT id FROM gateways WHERE store_id=? AND provider=?").bind(store.id,provider).first(),id=existing?.id||crypto.randomUUID();
  await env.DB.prepare("UPDATE gateways SET is_primary=0 WHERE store_id=?").bind(store.id).run();
  await env.DB.prepare("INSERT INTO gateways(id,store_id,provider,credentials_encrypted,is_primary,status) VALUES(?,?,?,?,1,'connected') ON CONFLICT(id) DO UPDATE SET credentials_encrypted=excluded.credentials_encrypted,is_primary=1,status='connected'").bind(id,store.id,provider,encrypted).run();
  return json({success:true,gateway:{id,provider,status:"connected",account:raw.nickname||raw.name||raw.email||"Conta verificada"}},201);
 }
 if(path==="/api/commerce/wallet"||path.startsWith("/api/commerce/wallet/"))return fail("EM BREVE !",503);
 if(path==="/api/commerce/coupons/history"&&request.method==="GET"){
  try{return json(await couponAnalytics(env,store.id));}
  catch(error){if(String(error).includes("no such table: coupon_redemptions"))return fail("Aplique a migração 0011 no banco D1.",503);throw error;}
 }
 if(path==="/api/commerce/coupons/toggle"&&request.method==="POST"){
  if(typeof body.active!=="boolean"||typeof body.coupon_id!=="string")return fail("Dados inválidos.");
  const result=await env.DB.prepare("UPDATE coupons SET active=? WHERE id=? AND store_id=?").bind(body.active?1:0,body.coupon_id,store.id).run();
  return result.meta.changes?json({success:true}):fail("Cupom não encontrado.",404);
 }
 if(path==="/api/commerce/coupons"&&request.method==="POST"){
  const code=String(body.code||"").trim().toUpperCase(),discount=Number(body.discount),productId=String(body.product_id||"");
  const fixed=body.fixed_cents==null?null:Number(body.fixed_cents),allProducts=body.all_products===true;
  const perCustomer=body.per_customer_limit==null||body.per_customer_limit===""?null:Number(body.per_customer_limit);
  if(fixed!==null&&(!Number.isSafeInteger(fixed)||fixed<1||fixed>100000000))return fail("Desconto em reais inválido.");
  if(perCustomer!==null&&(!Number.isSafeInteger(perCustomer)||perCustomer<1||perCustomer>1000000))return fail("Limite por cliente inválido.");
  const maxUses=body.max_uses==null||body.max_uses===""?null:Number(body.max_uses);
  const expiry=body.expires_at==null||body.expires_at===""?null:Date.parse(body.expires_at);
  if(!/^[A-Z0-9_-]{2,32}$/.test(code)||(fixed===null&&(!Number.isInteger(discount)||discount<1||discount>99))||(!allProducts&&!productId))return fail("Selecione um produto e informe um desconto de 1 a 99%.");
  if(maxUses!==null&&(!Number.isSafeInteger(maxUses)||maxUses<1||maxUses>1000000))return fail("Limite de usos inválido.");
  if(expiry!==null&&(!Number.isFinite(expiry)||expiry<=Date.now()))return fail("Informe uma validade futura.");
  const product=allProducts?true:await env.DB.prepare("SELECT id FROM products WHERE id=? AND store_id=? AND status!='archived'").bind(productId,store.id).first();
  if(!product)return fail("Produto não encontrado nesta loja.",404);
  const result=await env.DB.prepare("INSERT INTO coupons(id,store_id,product_id,code,discount,max_uses,expires_at,fixed_cents,per_customer_limit,all_products) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(store_id,code) DO NOTHING").bind(crypto.randomUUID(),store.id,allProducts?null:productId,code,fixed===null?discount:1,maxUses,expiry===null?null:new Date(expiry).toISOString(),fixed,perCustomer,allProducts?1:0).run();
  return result.meta.changes?json({success:true}):fail("Cupom já existe.",409);
 }
 return fail("Funcionalidade indisponível.",404);
}
