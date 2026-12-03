export async function takeValidationSlot(db,store,minute,limit=120){
 const row=await db.prepare("INSERT INTO license_validation_minutes(store_id,minute,attempts) VALUES(?,?,1) ON CONFLICT(store_id,minute) DO UPDATE SET attempts=attempts+1 WHERE attempts<? RETURNING attempts").bind(store,minute,limit).first();
 return !!row;
}
export async function recordLicenseDenial(db,store,minute,reason){
 await db.batch([db.prepare("UPDATE license_validation_minutes SET denied=denied+1 WHERE store_id=? AND minute=?").bind(store,minute),db.prepare("INSERT INTO license_validation_denials(store_id,minute,reason) VALUES(?,?,?) ON CONFLICT(store_id,minute,reason) DO UPDATE SET total=total+1").bind(store,minute,reason)]);
}
export async function maintainLicenseSecurity(env){
 const db=env.DB,cutoff=Math.floor(Date.now()/60000)-30*1440;
 await db.batch([db.prepare("DELETE FROM license_validation_minutes WHERE minute IN(SELECT minute FROM license_validation_minutes WHERE minute<? LIMIT 500)").bind(cutoff),db.prepare("DELETE FROM license_validation_denials WHERE minute IN(SELECT minute FROM license_validation_denials WHERE minute<? LIMIT 500)").bind(cutoff)]);
 const rows=(await db.prepare("SELECT l.id,l.label,l.key_hint,l.expires_at,s.owner_id,CASE WHEN datetime(l.expires_at)<=datetime('now') THEN 'expired' ELSE 'soon' END AS stage FROM product_licenses l JOIN stores s ON s.id=l.store_id WHERE l.status='active' AND l.expires_at IS NOT NULL AND datetime(l.expires_at)<=datetime('now','+7 days') AND datetime(l.expires_at)>datetime('now','-7 days') AND NOT EXISTS(SELECT 1 FROM notifications n WHERE n.id='license:'||l.id||':'||l.expires_at||':'||CASE WHEN datetime(l.expires_at)<=datetime('now') THEN 'expired' ELSE 'soon' END) ORDER BY l.expires_at,l.id LIMIT 50").all()).results;
 if(rows.length)await db.batch(rows.map(r=>db.prepare("INSERT OR IGNORE INTO notifications(id,user_id,title,message) VALUES(?,?,?,?)").bind("license:"+r.id+":"+r.expires_at+":"+r.stage,r.owner_id,r.stage==="expired"?"Licença vencida":"Licença vence em até 7 dias",r.label+" · final "+r.key_hint+" · "+r.expires_at+" UTC")));
}
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
export const hash=async value=>hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
const alphabet="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const generateProductKey=()=>"ZYNOX-"+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>alphabet[b&31]).join("");
export const validProductKey=key=>typeof key==="string"&&/^(?:ZYNOX-[0-9A-HJKMNP-TV-Z]{16}|ZL-[0-9A-F]{48})$/.test(key);
export async function encryptLicenseStock(value,variant,secret){
 const enc=new TextEncoder(),material=await crypto.subtle.importKey("raw",enc.encode(secret),"HKDF",false,["deriveKey"]);
 const derive=(info,algorithm,usages)=>crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("zynox-stock-v1"),info:enc.encode(info)},material,algorithm,false,usages);
 const key=await derive("encryption",{name:"AES-GCM",length:256},["encrypt"]),mac=await derive("fingerprint",{name:"HMAC",hash:"SHA-256",length:256},["sign"]);
 const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(variant)},key,enc.encode(value));
 return {encrypted:hex(iv)+":"+hex(cipher),fingerprint:hex(await crypto.subtle.sign("HMAC",mac,enc.encode(variant+"\0"+value)))};
}
export function normalizeImportedKeys(value){
 if(!Array.isArray(value)||value.length<1||value.length>25||value.some(k=>typeof k!=="string"||!validProductKey(k.trim().toUpperCase())))return null;
 const keys=value.map(k=>k.trim().toUpperCase());return new Set(keys).size===keys.length?keys:null;
}
const csvCell=value=>{let s=String(value??"");if(/^[\s\uFEFF]*[=+@-]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
const daysValid=x=>Number.isInteger(x)&&x>=1&&x<=36500;
export async function productLicenseApi(request,env,store,body){
 const db=env.DB,id=store.id,url=new URL(request.url),path=url.pathname;
 if(request.method==="GET"&&(path==="/api/commerce/product-licenses"||path==="/api/commerce/product-licenses/export")){
  const q=(url.searchParams.get("q")||"").trim().slice(0,100);
  const page=Math.min(10000,Math.max(0,Math.floor(Number(url.searchParams.get("page"))||0)));
  const filter=" FROM product_licenses l WHERE l.store_id=? AND (instr(lower(l.label),lower(?))>0 OR instr(l.key_hint,upper(?))>0 OR ?='')";
  if(path.endsWith("/export")){
   const rows=(await db.prepare("SELECT l.label,l.key_hint,l.status,l.expires_at,l.device_limit,l.created_at"+filter+" ORDER BY l.created_at DESC,l.id LIMIT 5001").bind(id,q,q,q).all()).results;
   if(rows.length>5000)return fail("Refine a busca: limite de 5.000 registros.",422);
   const lines=[["Produto","Final da key","Status","Vencimento","Dispositivos","Criada em"],...rows.map(r=>[r.label,r.key_hint,r.status,r.expires_at,r.device_limit,r.created_at])];return new Response("\uFEFF"+lines.map(r=>r.map(csvCell).join(";")).join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=zynox-licenses.csv","Cache-Control":"no-store"}});
  }
  const rows=(await db.prepare("SELECT l.id,l.label,l.key_hint,l.status,l.expires_at,l.device_limit,l.created_at,(SELECT st.status FROM product_license_stock ls JOIN stock st ON st.id=ls.stock_id WHERE ls.license_id=l.id) AS stock_status,(l.account_hash IS NOT NULL) AS account_bound,(SELECT count(*) FROM product_license_devices WHERE license_id=l.id) AS devices"+filter+" ORDER BY l.created_at DESC,l.id LIMIT 50 OFFSET ?").bind(id,q,q,q,page*50).all()).results;
  const count=await db.prepare("SELECT count(*) AS total"+filter).bind(id,q,q,q).first();
  const variants=(await db.prepare("SELECT v.id,p.name||' — '||v.name AS name FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND p.status='active' AND v.infinite_stock=0 ORDER BY p.name,v.name LIMIT 100").bind(id).all()).results;
  return json({rows,total:count.total,page,variants});
 }
 if(request.method==="GET"&&path==="/api/commerce/product-licenses/security"){
  const since=Math.floor(Date.now()/60000)-1440;
  const stats=await db.prepare("SELECT coalesce(sum(attempts),0) AS attempts,coalesce(sum(denied),0) AS denied FROM license_validation_minutes WHERE store_id=? AND minute>=?").bind(id,since).first();
  const reasons=(await db.prepare("SELECT reason,sum(total) AS total FROM license_validation_denials WHERE store_id=? AND minute>=? GROUP BY reason ORDER BY total DESC").bind(id,since).all()).results;
  const upcoming=(await db.prepare("SELECT id,label,key_hint,expires_at FROM product_licenses WHERE store_id=? AND status='active' AND expires_at IS NOT NULL AND datetime(expires_at)>datetime('now') AND datetime(expires_at)<=datetime('now','+7 days') ORDER BY expires_at,id LIMIT 100").bind(id).all()).results;
  return json({stats,reasons,upcoming});
 }
 if(request.method==="GET"&&path==="/api/commerce/product-licenses/events"){
  const l=await db.prepare("SELECT id FROM product_licenses WHERE store_id=? AND id=?").bind(id,url.searchParams.get("id")||"").first();
  if(!l)return fail("Licença inexistente.",404);
  return json({events:(await db.prepare("SELECT action,created_at FROM product_license_events WHERE license_id=? ORDER BY created_at DESC,id LIMIT 100").bind(l.id).all()).results});
 }
 if(request.method!=="POST")return fail("Método inválido.",405);
 if(path==="/api/commerce/product-licenses/credential"){
  if(body.confirm!==true)return fail("Confirme a substituição da credencial.");
  const token="zlx_"+hex(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare("INSERT INTO product_license_api_credentials(store_id,token_hash) VALUES(?,?) ON CONFLICT(store_id) DO UPDATE SET token_hash=excluded.token_hash,created_at=CURRENT_TIMESTAMP").bind(id,await hash(token)).run();
  return json({token},201);
 }
 if(path==="/api/commerce/product-licenses/create"||path==="/api/commerce/product-licenses/import"){
  const imported=path.endsWith("/import"),provided=imported?normalizeImportedKeys(body.keys):null;
  if(imported&&!provided)return fail("Importe até 25 keys válidas e únicas.");
  const label=typeof body.label==="string"?body.label.trim():"",quantity=imported?provided.length:body.quantity,days=body.days,limit=body.device_limit;
  if(!label||label.length>100||!Number.isInteger(quantity)||quantity<1||quantity>50||!Number.isInteger(limit)||limit<1||limit>20||typeof body.lifetime!=="boolean"||(!body.lifetime&&!daysValid(days)))return fail("Configuração inválida.");
  const expires=body.lifetime?null:new Date(Date.now()+days*86400000).toISOString();
  const variant=typeof body.variant_id==="string"&&body.variant_id?body.variant_id:null;
  if(variant){
   if(quantity>25)return fail("Limite de 25 keys por lote com estoque.");
   if(!body.lifetime)return fail("Por enquanto, somente licenças vitalícias podem ser incluídas diretamente no estoque.");
   if(!env.STOCK_ENCRYPTION_KEY||env.STOCK_ENCRYPTION_KEY.length<32)return fail("Criptografia de estoque não configurada.",503);
   if(!await db.prepare("SELECT v.id FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=? AND v.infinite_stock=0 AND p.status='active'").bind(variant,id).first())return fail("Variação inválida.");
  }
  const keys=[],statements=[];
  for(let i=0;i<quantity;i++){
   const key=imported?provided[i]:generateProductKey(),lid=crypto.randomUUID();keys.push(key);
   statements.push(db.prepare("INSERT INTO product_licenses(id,store_id,label,key_hash,key_hint,expires_at,device_limit) VALUES(?,?,?,?,?,?,?)").bind(lid,id,label,await hash(key),key.slice(-8),expires,limit),db.prepare("INSERT INTO product_license_events(id,license_id,action) VALUES(?,?,'created')").bind(crypto.randomUUID(),lid));
   if(variant){const sid=crypto.randomUUID(),s=await encryptLicenseStock(key,variant,env.STOCK_ENCRYPTION_KEY);statements.push(db.prepare("INSERT INTO stock(id,variant_id,key_encrypted,key_fingerprint) VALUES(?,?,?,?)").bind(sid,variant,s.encrypted,s.fingerprint),db.prepare("INSERT INTO product_license_stock(license_id,stock_id) VALUES(?,?)").bind(lid,sid));}
  }
  try{await db.batch(statements);}catch(e){if(/UNIQUE constraint|license_stock_scope/.test(String(e?.message)))return fail("Key duplicada ou estoque indisponível. Nenhuma key foi incluída.",409);throw e;}
  return json({keys:variant||imported?[]:keys,quantity,stocked:!!variant,expires_at:expires},201);
 }
 if(path==="/api/commerce/product-licenses/manage"){
  const lid=body.id,action=body.action;if(typeof lid!=="string"||!["suspend","resume","revoke","renew","reset","edit"].includes(action))return fail("Ação inválida.");
  const l=await db.prepare("SELECT id,status,(SELECT st.status FROM product_license_stock ls JOIN stock st ON st.id=ls.stock_id WHERE ls.license_id=product_licenses.id) AS stock_status FROM product_licenses WHERE store_id=? AND id=?").bind(id,lid).first();if(!l)return fail("Licença inexistente.",404);
  if(l.stock_status&&l.stock_status!=="sold"&&["suspend","revoke","renew"].includes(action))return fail("A licença está no estoque e ainda não foi entregue.",409);
  if(l.status==="revoked")return fail("Licença revogada permanentemente.",409);
  let st;
  if(["suspend","resume","revoke"].includes(action))st=db.prepare("UPDATE product_licenses SET status=? WHERE id=? AND store_id=? AND status<>'revoked'").bind({suspend:"suspended",resume:"active",revoke:"revoked"}[action],lid,id);
  if(action==="renew"){if(!daysValid(body.days))return fail("Duração inválida.");st=db.prepare("UPDATE product_licenses SET expires_at=datetime(max(datetime(expires_at),datetime('now')),?) WHERE id=? AND store_id=? AND status<>'revoked' AND expires_at IS NOT NULL").bind("+"+body.days+" days",lid,id);}
  if(action==="edit"){const label=typeof body.label==="string"?body.label.trim():"",limit=body.device_limit;if(!label||label.length>100||!Number.isInteger(limit)||limit<1||limit>20)return fail("Dados inválidos.");st=db.prepare("UPDATE product_licenses SET label=?,device_limit=? WHERE id=? AND store_id=? AND status<>'revoked' AND (SELECT count(*) FROM product_license_devices WHERE license_id=?)<=?").bind(label,limit,lid,id,lid,limit);}
  if(action==="reset")st=db.prepare("DELETE FROM product_license_devices WHERE license_id IN(SELECT id FROM product_licenses WHERE id=? AND store_id=? AND status<>'revoked')").bind(lid,id);
  const results=await db.batch([st,db.prepare("INSERT INTO product_license_events(id,license_id,action) SELECT ?,?,? WHERE changes()>0").bind(crypto.randomUUID(),lid,action)]);
  return results[0].meta.changes?json({success:true}):fail("Nenhuma alteração permitida.",409);
 }
 return fail("Rota inválida.",404);
}
export async function validateProductLicense(request,env){
 if(request.method!=="POST")return fail("Método inválido.",405);
 if(env.LICENSE_RATE_LIMITER){const ip=request.headers.get("CF-Connecting-IP")||"unknown";const gate=await env.LICENSE_RATE_LIMITER.limit({key:ip});if(!gate.success)return Response.json({error:"Muitas requisições."},{status:429,headers:{"Retry-After":"60","Cache-Control":"no-store"}});}
 if(Number(request.headers.get("Content-Length")||0)>4096)return fail("Dados inválidos.",413);
 let b;try{const raw=await request.text();if(raw.length>4096)return fail("Dados inválidos.",413);b=JSON.parse(raw);}catch{return fail("Dados inválidos.");}
 const key=b?.key,device=b?.device_id,account=b?.account_id;
 if(!validProductKey(key)||typeof device!=="string"||device.length<8||device.length>200||typeof account!=="string"||!account.trim()||account.length>200||account!==account.trim())return fail("Dados inválidos: key, account_id e device_id obrigatórios.");
 const token=request.headers.get("Authorization")||"";
 if(!/^Bearer zlx_[0-9a-f]{64}$/.test(token))return fail("Credencial de integração necessária.",401);
 const db=env.DB,credential=await db.prepare("SELECT store_id FROM product_license_api_credentials WHERE token_hash=?").bind(await hash(token.slice(7))).first();
 if(!credential)return fail("Credencial inválida.",401);
 const minute=Math.floor(Date.now()/60000);
 if(!await takeValidationSlot(db,credential.store_id,minute))return Response.json({error:"Limite de validações atingido."},{status:429,headers:{"Retry-After":String(60-Math.floor(Date.now()/1000)%60),"Cache-Control":"no-store"}});
 const deny=async reason=>{await recordLicenseDenial(db,credential.store_id,minute,reason);return json({valid:false},403);};
 const l=await db.prepare("SELECT id,label,expires_at FROM product_licenses WHERE store_id=? AND key_hash=? AND status='active' AND (expires_at IS NULL OR datetime(expires_at)>datetime('now'))").bind(credential.store_id,await hash(key)).first();
 if(!l)return deny("key_invalid_or_inactive");
 const accountHash=await hash(JSON.stringify([l.id,account])),deviceHash=await hash(l.id+":"+device);
 try{
 const results=await db.batch([
 db.prepare("UPDATE product_licenses SET account_hash=? WHERE id=? AND store_id=? AND account_hash IS NULL AND status='active' AND (expires_at IS NULL OR datetime(expires_at)>datetime('now'))").bind(accountHash,l.id,credential.store_id),
 db.prepare("INSERT INTO product_license_devices(license_id,device_hash) SELECT id,? FROM product_licenses WHERE id=? AND store_id=? AND account_hash=? AND status='active' AND (expires_at IS NULL OR datetime(expires_at)>datetime('now')) ON CONFLICT(license_id,device_hash) DO UPDATE SET last_seen=CURRENT_TIMESTAMP").bind(deviceHash,l.id,credential.store_id,accountHash)
 ]);
 if(!results[1].meta.changes)return deny("account_mismatch_or_inactive");
 }catch(e){if(String(e?.message).includes("license_device_denied"))return deny("device_limit");if(String(e?.message).includes("license_not_delivered"))return deny("not_delivered");throw e;}
 return json({valid:true,label:l.label,expires_at:l.expires_at});
}
