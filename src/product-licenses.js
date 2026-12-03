const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
export const hash=async value=>hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
const alphabet="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const generateProductKey=()=>"ZYNOX-"+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>alphabet[b&31]).join("");
export const validProductKey=key=>typeof key==="string"&&/^(?:ZYNOX-[0-9A-HJKMNP-TV-Z]{16}|ZL-[0-9A-F]{48})$/.test(key);
const daysValid=x=>Number.isInteger(x)&&x>=1&&x<=36500;
export async function productLicenseApi(request,env,store,body){
 const db=env.DB,id=store.id,url=new URL(request.url),path=url.pathname;
 if(request.method==="GET"&&path==="/api/commerce/product-licenses"){
  const q=(url.searchParams.get("q")||"").trim().slice(0,100);
  const page=Math.min(10000,Math.max(0,Math.floor(Number(url.searchParams.get("page"))||0)));
  const filter=" FROM product_licenses l WHERE l.store_id=? AND (instr(lower(l.label),lower(?))>0 OR instr(l.key_hint,upper(?))>0 OR ?='')";
  const rows=(await db.prepare("SELECT l.id,l.label,l.key_hint,l.status,l.expires_at,l.device_limit,l.created_at,(l.account_hash IS NOT NULL) AS account_bound,(SELECT count(*) FROM product_license_devices WHERE license_id=l.id) AS devices"+filter+" ORDER BY l.created_at DESC,l.id LIMIT 50 OFFSET ?").bind(id,q,q,q,page*50).all()).results;
  const count=await db.prepare("SELECT count(*) AS total"+filter).bind(id,q,q,q).first();
  return json({rows,total:count.total,page});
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
 if(path==="/api/commerce/product-licenses/create"){
  const label=typeof body.label==="string"?body.label.trim():"",quantity=body.quantity,days=body.days,limit=body.device_limit;
  if(!label||label.length>100||!Number.isInteger(quantity)||quantity<1||quantity>50||!Number.isInteger(limit)||limit<1||limit>20||typeof body.lifetime!=="boolean"||(!body.lifetime&&!daysValid(days)))return fail("Configuração inválida.");
  const expires=body.lifetime?null:new Date(Date.now()+days*86400000).toISOString();
  const keys=[],statements=[];
  for(let i=0;i<quantity;i++){const key=generateProductKey(),lid=crypto.randomUUID();keys.push(key);statements.push(db.prepare("INSERT INTO product_licenses(id,store_id,label,key_hash,key_hint,expires_at,device_limit) VALUES(?,?,?,?,?,?,?)").bind(lid,id,label,await hash(key),key.slice(-8),expires,limit),db.prepare("INSERT INTO product_license_events(id,license_id,action) VALUES(?,?,'created')").bind(crypto.randomUUID(),lid));}
  await db.batch(statements);return json({keys,expires_at:expires},201);
 }
 if(path==="/api/commerce/product-licenses/manage"){
  const lid=body.id,action=body.action;if(typeof lid!=="string"||!["suspend","resume","revoke","renew","reset","edit"].includes(action))return fail("Ação inválida.");
  const l=await db.prepare("SELECT id,status FROM product_licenses WHERE store_id=? AND id=?").bind(id,lid).first();if(!l)return fail("Licença inexistente.",404);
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
 if(Number(request.headers.get("Content-Length")||0)>4096)return fail("Dados inválidos.",413);
 let b;try{const raw=await request.text();if(raw.length>4096)return fail("Dados inválidos.",413);b=JSON.parse(raw);}catch{return fail("Dados inválidos.");}
 const key=b?.key,device=b?.device_id,account=b?.account_id;
 if(!validProductKey(key)||typeof device!=="string"||device.length<8||device.length>200||typeof account!=="string"||!account.trim()||account.length>200||account!==account.trim())return fail("Dados inválidos: key, account_id e device_id obrigatórios.");
 const token=request.headers.get("Authorization")||"";
 if(!/^Bearer zlx_[0-9a-f]{64}$/.test(token))return fail("Credencial de integração necessária.",401);
 const db=env.DB,credential=await db.prepare("SELECT store_id FROM product_license_api_credentials WHERE token_hash=?").bind(await hash(token.slice(7))).first();
 if(!credential)return fail("Credencial inválida.",401);
 const l=await db.prepare("SELECT id,label,expires_at FROM product_licenses WHERE store_id=? AND key_hash=? AND status='active' AND (expires_at IS NULL OR datetime(expires_at)>datetime('now'))").bind(credential.store_id,await hash(key)).first();
 if(!l)return json({valid:false},403);
 const accountHash=await hash(JSON.stringify([l.id,account])),deviceHash=await hash(l.id+":"+device);
 try{
 const results=await db.batch([
 db.prepare("UPDATE product_licenses SET account_hash=? WHERE id=? AND store_id=? AND account_hash IS NULL AND status='active' AND (expires_at IS NULL OR datetime(expires_at)>datetime('now'))").bind(accountHash,l.id,credential.store_id),
 db.prepare("INSERT INTO product_license_devices(license_id,device_hash) SELECT id,? FROM product_licenses WHERE id=? AND store_id=? AND account_hash=? AND status='active' AND (expires_at IS NULL OR datetime(expires_at)>datetime('now')) ON CONFLICT(license_id,device_hash) DO UPDATE SET last_seen=CURRENT_TIMESTAMP").bind(deviceHash,l.id,credential.store_id,accountHash)
 ]);
 if(!results[1].meta.changes)return json({valid:false},403);
 }catch(e){if(String(e?.message).includes("license_device_denied"))return json({valid:false},403);throw e;}
 return json({valid:true,label:l.label,expires_at:l.expires_at});
}
