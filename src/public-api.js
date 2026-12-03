const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
const hash=async text=>hex(await crypto.subtle.digest("SHA-256",enc.encode(text)));
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...headers}});
const fail=(error,status=400)=>json({error},status);
export const apiScopes=["products:read","stock:read","orders:read"];
export function validScopes(s){return Array.isArray(s)&&s.length>0&&s.length<=apiScopes.length&&new Set(s).size===s.length&&s.every(x=>apiScopes.includes(x));}
const eligible="u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions sub WHERE sub.user_id=u.id AND sub.status='active' AND (sub.lifetime=1 OR datetime(sub.expires_at)>datetime('now')))) AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=s.id AND (c.enabled=0 OR c.removed_at IS NOT NULL))";
const paid="o.status IN('paid','delivering','delivered') AND (EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='paid' AND p.amount_cents=o.total_cents) OR EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id AND m.store_id=o.store_id AND m.status='confirmed' AND m.amount_cents=o.total_cents))";
export function approvedWebhook(url,allowlist){
 if(typeof url!=="string"||url.length>500||typeof allowlist!=="string")return false;
 try{const u=new URL(url);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash&&!u.search&&!u.port&&u.href===url&&allowlist.split(",").map(x=>x.trim()).includes(url);}catch{return false;}
}
export async function signWebhook(secret,message){
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return hex(await crypto.subtle.sign("HMAC",key,enc.encode(message)));
}
const webhookSecret=(env,id)=>signWebhook(env.API_WEBHOOK_SECRET,"zynox-webhook-v1:"+id);
const webhooksConfigured=env=>typeof env.API_WEBHOOK_SECRET==="string"&&env.API_WEBHOOK_SECRET.length>=32&&!!env.API_WEBHOOK_ALLOWLIST;
export function storeWebhookAllowed(env,storeId,url){try{const entries=JSON.parse(env.API_WEBHOOK_ALLOWLIST||"{}");return !!entries&&Object.hasOwn(entries,storeId)&&Array.isArray(entries[storeId])&&entries[storeId].some(x=>typeof x==="string"&&approvedWebhook(url,x));}catch{return false;}}
export async function apiManagement(request,env,store,body){
 const db=env.DB,id=store.id;
 if(request.method==="GET"){
  const credentials=(await db.prepare("SELECT id,name,token_hint,scopes,created_at,revoked_at,last_used_at FROM api_credentials WHERE store_id=? ORDER BY created_at DESC LIMIT 100").bind(id).all()).results;
  const webhooks=(await db.prepare("SELECT id,url,enabled,created_at FROM api_webhooks WHERE store_id=? ORDER BY created_at DESC LIMIT 50").bind(id).all()).results;
  const deliveries=(await db.prepare("SELECT d.id,d.webhook_id,d.event,d.status,d.attempts,d.updated_at FROM api_webhook_deliveries d JOIN api_webhooks w ON w.id=d.webhook_id WHERE w.store_id=? ORDER BY d.updated_at DESC LIMIT 100").bind(id).all()).results;
  return json({credentials,webhooks,deliveries,webhooks_configured:webhooksConfigured(env),scopes:apiScopes});
 }
 if(request.method!=="POST"||!body)return fail("Dados inválidos.");
 if(body.action==="create"){
  const name=typeof body.name==="string"?body.name.trim():"";if(!name||name.length>80||!validScopes(body.scopes))return fail("Confira nome e permissões.");
  const token="zyapi_"+hex(crypto.getRandomValues(new Uint8Array(32))),cid=crypto.randomUUID();
  try{await db.prepare("INSERT INTO api_credentials(id,store_id,name,token_hash,token_hint,scopes) VALUES(?,?,?,?,?,?)").bind(cid,id,name,await hash(token),token.slice(-8),JSON.stringify(body.scopes)).run();}catch(e){if(String(e).includes("api_credential_cap"))return fail("Máximo de 10 credenciais ativas.",409);throw e;}
  return json({id:cid,token},201);
 }
 if(body.action==="revoke"){const r=await db.prepare("UPDATE api_credentials SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND store_id=? AND revoked_at IS NULL").bind(body.id,id).run();return r.meta.changes?json({success:true}):fail("Credencial indisponível.",404);}
 if(body.action==="webhook_create"){
  if(!webhooksConfigured(env)||!storeWebhookAllowed(env,id,body.url))return fail("Endpoint não autorizado. Solicite a configuração ao administrador da ZYNOX.",403);
  const wid=crypto.randomUUID();
  try{await db.prepare("INSERT INTO api_webhooks(id,store_id,url) VALUES(?,?,?)").bind(wid,id,body.url).run();}catch(e){if(String(e).includes("api_webhook_cap"))return fail("Máximo de 3 webhooks ativos.",409);throw e;}
  return json({id:wid,secret:await webhookSecret(env,wid)},201);
 }
 if(body.action==="webhook_disable"){const r=await db.prepare("UPDATE api_webhooks SET enabled=0 WHERE id=? AND store_id=? AND enabled=1").bind(body.id,id).run();return r.meta.changes?json({success:true}):fail("Webhook indisponível.",404);}
 return fail("Ação inválida.");
}
export async function publicApi(request,env){
 const url=new URL(request.url),scopes={"/api/v1/products":"products:read","/api/v1/stock":"stock:read","/api/v1/orders":"orders:read"};
 if(!Object.hasOwn(scopes,url.pathname))return fail("Rota não encontrada.",404);
 if(request.method!=="GET")return fail("Método inválido.",405);
 const token=request.headers.get("Authorization")||"";if(!/^Bearer zyapi_[0-9a-f]{64}$/.test(token))return fail("Credencial inválida.",401);
 const db=env.DB;
 if(env.PUBLIC_API_LIMITER){const key=request.headers.get("CF-Connecting-IP")||"unknown";if(!(await env.PUBLIC_API_LIMITER.limit({key})).success)return fail("Muitas requisições.",429);}
 const c=await db.prepare("SELECT a.id,a.store_id,a.scopes FROM api_credentials a JOIN stores s ON s.id=a.store_id JOIN users u ON u.id=s.owner_id WHERE a.token_hash=? AND a.revoked_at IS NULL AND "+eligible).bind(await hash(token.slice(7))).first();
 if(!c)return fail("Credencial inválida ou acesso indisponível.",401);
 if(!JSON.parse(c.scopes).includes(scopes[url.pathname]))return fail("Permissão insuficiente.",403);
 const minute=Math.floor(Date.now()/60000);
 const slot=await db.prepare("INSERT INTO api_rate(store_id,minute,count) VALUES(?,?,1) ON CONFLICT(store_id,minute) DO UPDATE SET count=count+1 WHERE count<60 RETURNING count").bind(c.store_id,minute).first();
 if(!slot)return json({error:"Limite de 60 requisições por minuto por loja."},429,{"Retry-After":String(60-Math.floor(Date.now()/1000)%60)});
 const cursor=url.searchParams.get("cursor")||"";if(cursor.length>100)return fail("Cursor inválido.");
 const query={
 "products:read":"SELECT p.id,p.name,p.description,p.image_url,(SELECT min(v.price_cents) FROM variants v WHERE v.product_id=p.id) starting_price_cents FROM products p WHERE p.store_id=? AND p.status='active' AND p.id>? ORDER BY p.id LIMIT 51",
 "stock:read":"SELECT v.id,v.product_id,v.name,v.price_cents,v.infinite_stock,(SELECT count(*) FROM stock st WHERE st.variant_id=v.id AND st.status='available') available FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND p.status='active' AND v.id>? ORDER BY v.id LIMIT 51",
 "orders:read":"SELECT o.id,o.variant_id,o.quantity,o.total_cents,o.status,o.created_at,o.paid_at,o.delivered_at FROM orders o WHERE o.store_id=? AND o.id>? ORDER BY o.id LIMIT 51"
 }[scopes[url.pathname]];
 const rows=(await db.prepare(query).bind(c.store_id,cursor).all()).results;
 await db.prepare("UPDATE api_credentials SET last_used_at=CURRENT_TIMESTAMP WHERE id=? AND (last_used_at IS NULL OR datetime(last_used_at)<datetime('now','-5 minutes'))").bind(c.id).run();
 return json({data:rows.slice(0,50),next_cursor:rows.length>50?rows[49].id:null});
}
export async function runApiWebhooks(env){
 const db=env.DB;
 await db.prepare("DELETE FROM api_rate WHERE minute<?").bind(Math.floor(Date.now()/60000)-1440).run();
 if(!webhooksConfigured(env))return;
 await db.prepare("UPDATE api_webhook_deliveries SET status='uncertain',updated_at=CURRENT_TIMESTAMP WHERE status='sending' AND datetime(updated_at)<datetime('now','-10 minutes')").run();
 const hooks=(await db.prepare("SELECT w.* FROM api_webhooks w JOIN stores s ON s.id=w.store_id JOIN users u ON u.id=s.owner_id WHERE w.enabled=1 AND "+eligible+" ORDER BY coalesce(w.last_scan_at,''),w.id LIMIT 20").all()).results;
 let sent=0;
 for(const w of hooks){
 await db.prepare("UPDATE api_webhooks SET last_scan_at=CURRENT_TIMESTAMP WHERE id=?").bind(w.id).run();
 if(!storeWebhookAllowed(env,w.store_id,w.url))continue;
 for(const [event,stamp] of [["sale.paid","paid_at"],["sale.delivered","delivered_at"]]){
 const rows=(await db.prepare("SELECT o.id,o.total_cents,o.quantity,o.variant_id,o."+stamp+" event_at FROM orders o WHERE o.store_id=? AND "+paid+" AND datetime(o."+stamp+")>=datetime(?) AND datetime(o."+stamp+")>=datetime('now','-7 days') AND NOT EXISTS(SELECT 1 FROM api_webhook_deliveries d WHERE d.webhook_id=? AND d.order_id=o.id AND d.event=?) ORDER BY o."+stamp+",o.id LIMIT 3").bind(w.store_id,w.created_at,w.id,event).all()).results;
 for(const o of rows){
 if(sent>=10)return;
 const id=crypto.randomUUID(),claim=await db.prepare("INSERT INTO api_webhook_deliveries(id,webhook_id,order_id,event,status) SELECT ?,w.id,?,?,'sending' FROM api_webhooks w JOIN stores s ON s.id=w.store_id JOIN users u ON u.id=s.owner_id WHERE w.id=? AND w.enabled=1 AND "+eligible+" ON CONFLICT(webhook_id,order_id,event) DO NOTHING").bind(id,o.id,event,w.id).run();
 if(!claim.meta.changes)continue;sent++;
 const body=JSON.stringify({id,event,store_id:w.store_id,data:o}),timestamp=String(Math.floor(Date.now()/1000)),signature=await signWebhook(await webhookSecret(env,w.id),timestamp+"."+body);
 let state="uncertain";
 try{const r=await fetch(w.url,{method:"POST",redirect:"manual",headers:{"Content-Type":"application/json","X-Zynox-Event":event,"X-Zynox-Timestamp":timestamp,"X-Zynox-Signature":"sha256="+signature},body,signal:AbortSignal.timeout(4000)});state=r.ok?"sent":r.status>=500?"uncertain":"failed";await r.body?.cancel();}catch{}
 await db.prepare("UPDATE api_webhook_deliveries SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(state,id).run();
 }
 }
 }
}
