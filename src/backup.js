import {normalizeBranding} from "./branding.js";
import {validShieldSettings} from "./shield.js";
const enc=new TextEncoder(),dec=new TextDecoder();
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const maxBytes=400000;
const configured=env=>typeof env.BACKUP_ENCRYPTION_KEY==="string"&&env.BACKUP_ENCRYPTION_KEY.length>=32;
const b64=bytes=>{let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function key(secret,store){
 const material=await crypto.subtle.importKey("raw",enc.encode(secret),"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("zynox-backup-v1"),info:enc.encode(store)},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
export async function sealBackup(secret,store,id,data){
 const bytes=enc.encode(JSON.stringify(data));if(bytes.length>maxBytes)throw Error("backup_size");
 const iv=crypto.getRandomValues(new Uint8Array(12)),aad=enc.encode(JSON.stringify([1,store,id]));
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad},await key(secret,store),bytes);
 return {ciphertext:b64(iv)+"."+b64(new Uint8Array(cipher)),size_bytes:bytes.length};
}
export async function openBackup(secret,store,id,value){
 const parts=value.split(".");if(parts.length!==2||value.length>600000)throw Error("backup_invalid");
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(parts[0]),additionalData:enc.encode(JSON.stringify([1,store,id]))},await key(secret,store),unb64(parts[1]));
 const data=JSON.parse(dec.decode(plain));if(data.version!==1||data.store_id!==store)throw Error("backup_invalid");return data;
}
async function snapshot(env,store){
 const db=env.DB,id=store.id,query=sql=>db.prepare(sql).bind(id);
 const [branding,shield,products,variants,stock,flows]= (await db.batch([
  query("SELECT display_name,accent,footer,banner_url,delivery_message,sale_title FROM store_branding WHERE store_id=?"),
  query("SELECT attempt_limit,pending_limit FROM shield_settings WHERE store_id=?"),
  query("SELECT id,name,description,image_url,color,button_text,status FROM products WHERE store_id=? AND status<>'archived' ORDER BY id LIMIT 501"),
  query("SELECT v.id,v.product_id,v.name,v.price_cents,v.infinite_stock FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND p.status<>'archived' ORDER BY v.id LIMIT 1001"),
  query("SELECT st.id,st.variant_id,st.key_encrypted,st.key_fingerprint,st.status FROM stock st JOIN variants v ON v.id=st.variant_id JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND st.status='available' AND p.status<>'archived' ORDER BY st.id LIMIT 1001"),
  query("SELECT id,name,trigger_type,threshold,action_type,channel_id,template,enabled FROM flow_rules WHERE store_id=? ORDER BY id LIMIT 21")
 ])).map(r=>r.results);
 if(products.length>500||variants.length>1000||stock.length>1000||flows.length>20)throw Error("backup_size");
 return {version:1,store_id:id,created_at:new Date().toISOString(),branding:branding[0]||null,shield:shield[0]||null,products,variants,stock,flows};
}
async function createBackup(env,store,kind){
 const data=await snapshot(env,store),id=crypto.randomUUID(),sealed=await sealBackup(env.BACKUP_ENCRYPTION_KEY,store.id,id,data);
 await env.DB.prepare("INSERT INTO store_backups(id,store_id,kind,ciphertext,size_bytes) VALUES(?,?,?,?,?)").bind(id,store.id,kind,sealed.ciphertext,sealed.size_bytes).run();
 return {id,size_bytes:sealed.size_bytes};
}
function restoreStatements(db,store,data,sections){
 const id=store.id,stmts=[];
 if(sections.includes("branding")&&data.branding){
 const b=normalizeBranding(data.branding);if(!b)throw Error("backup_invalid");
 stmts.push(db.prepare("INSERT INTO store_branding(store_id,display_name,accent,footer,banner_url,delivery_message,sale_title) VALUES(?,?,?,?,?,?,?) ON CONFLICT(store_id) DO UPDATE SET display_name=excluded.display_name,accent=excluded.accent,footer=excluded.footer,banner_url=excluded.banner_url,delivery_message=excluded.delivery_message,sale_title=excluded.sale_title,updated_at=CURRENT_TIMESTAMP").bind(id,b.display_name,b.accent,b.footer,b.banner_url,b.delivery_message,b.sale_title));
 }
 if(sections.includes("shield")&&data.shield){
 const b=data.shield;if(!validShieldSettings(b))throw Error("backup_invalid");
 stmts.push(db.prepare("INSERT INTO shield_settings(store_id,attempt_limit,pending_limit) VALUES(?,?,?) ON CONFLICT(store_id) DO UPDATE SET attempt_limit=excluded.attempt_limit,pending_limit=excluded.pending_limit,updated_at=CURRENT_TIMESTAMP").bind(id,b.attempt_limit,b.pending_limit));
 }
 // Restore only presentation of still-existing products. Never overwrite stock, prices, orders, keys, rules or publish messages.
 if(sections.includes("products")){
 if(data.products.length>40)throw Error("restore_size");
 for(const p of data.products)stmts.push(db.prepare("UPDATE products SET name=?,description=?,image_url=?,color=?,button_text=? WHERE id=? AND store_id=? AND status<>'archived'").bind(p.name,p.description,p.image_url,p.color,p.button_text,p.id,id));
 }
 return stmts;
}
export async function backupApi(request,env,store,body){
 const db=env.DB,id=store.id,url=new URL(request.url);
 if(request.method==="GET"&&url.searchParams.has("download")){
 const row=await db.prepare("SELECT id,kind,ciphertext,size_bytes,created_at FROM store_backups WHERE id=? AND store_id=?").bind(url.searchParams.get("download"),id).first();
 if(!row)return fail("Backup não encontrado.",404);
 return new Response(JSON.stringify({version:1,store_id:id,...row}),{headers:{"Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename=zynox-backup-"+row.id+".zynox","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 if(request.method==="GET"){
 const settings=await db.prepare("SELECT enabled,last_auto_at FROM store_backup_settings WHERE store_id=?").bind(id).first()||{enabled:0,last_auto_at:null};
 const backups=(await db.prepare("SELECT id,kind,size_bytes,created_at FROM store_backups WHERE store_id=? ORDER BY created_at DESC,id LIMIT 30").bind(id).all()).results;
 return json({available:configured(env),settings,backups});
 }
 if(request.method!=="POST"||!body)return fail("Dados inválidos.");
 if(body.action==="delete"){
 const r=await db.prepare("DELETE FROM store_backups WHERE id=? AND store_id=?").bind(body.id,id).run();return r.meta.changes?json({success:true}):fail("Backup indisponível.",404);
 }
 if(!configured(env))return fail("Configure BACKUP_ENCRYPTION_KEY na Cloudflare.",503);
 if(body.action==="settings"){
 if(typeof body.enabled!=="boolean")return fail("Dados inválidos.");
 await db.prepare("INSERT INTO store_backup_settings(store_id,enabled) VALUES(?,?) ON CONFLICT(store_id) DO UPDATE SET enabled=excluded.enabled").bind(id,body.enabled?1:0).run();return json({success:true});
 }
 try{
 if(body.action==="create")return json(await createBackup(env,store,"manual"),201);
 if(!["inspect","restore"].includes(body.action))return fail("Ação inválida.");
 const row=await db.prepare("SELECT id,ciphertext,created_at FROM store_backups WHERE id=? AND store_id=?").bind(body.id,id).first();if(!row)return fail("Backup não encontrado.",404);
 const data=await openBackup(env.BACKUP_ENCRYPTION_KEY,id,row.id,row.ciphertext);
 const summary={created_at:row.created_at,products:data.products.length,variants:data.variants.length,stock:data.stock.length,flows:data.flows.length,branding:!!data.branding,shield:!!data.shield};
 if(body.action==="inspect")return json({integrity:true,summary});
 const sections=body.sections;
 if(body.confirm!=="RESTAURAR"||!Array.isArray(sections)||!sections.length||new Set(sections).size!==sections.length||sections.some(s=>!["branding","shield","products"].includes(s)))return fail("Selecione as seções e confirme a restauração.");
 const stmts=restoreStatements(db,store,data,sections);if(!stmts.length)return fail("Não há configurações selecionadas no backup.");
 const before=await createBackup(env,store,"pre_restore");
 const result=await db.batch([...stmts,db.prepare("INSERT INTO audit_logs(id,user_id,action,details) VALUES(?,?,'BACKUP_RESTORE',?)").bind(crypto.randomUUID(),store.owner_id,JSON.stringify({backup:row.id,before:before.id,sections}))]);
 return json({success:true,before:before.id,changes:result.slice(0,-1).reduce((n,r)=>n+(r.meta?.changes||0),0)});
 }catch(e){if(String(e).includes("backup_size"))return fail("A loja excede o limite desta versão: 400 KB, 500 produtos ou 1.000 itens/variações. Nenhum backup parcial foi criado.",413);if(String(e).includes("backup_limit"))return fail("Limite de 30 backups. Exclua um arquivo antigo primeiro.",409);if(String(e).includes("restore_size"))return fail("Restauração de produtos limitada a 40 registros por operação.",422);console.warn("backup_error",{store_id:id,error:e?.name});return fail("Não foi possível verificar ou processar o backup.",422);}
}
export async function runBackups(env){
 if(!configured(env))return;const db=env.DB;
 const stores=(await db.prepare("SELECT s.* FROM store_backup_settings b JOIN stores s ON s.id=b.store_id JOIN users u ON u.id=s.owner_id WHERE b.enabled=1 AND (b.last_auto_at IS NULL OR datetime(b.last_auto_at)<datetime('now','-1 day')) AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions x WHERE x.user_id=u.id AND x.status='active' AND (x.lifetime=1 OR datetime(x.expires_at)>datetime('now')))) ORDER BY coalesce(b.last_auto_at,''),s.id LIMIT 3").all()).results;
 for(const s of stores){
 const claim=await db.prepare("UPDATE store_backup_settings SET last_auto_at=CURRENT_TIMESTAMP WHERE store_id=? AND enabled=1 AND (last_auto_at IS NULL OR datetime(last_auto_at)<datetime('now','-1 day'))").bind(s.id).run();if(!claim.meta.changes)continue;
 try{await db.prepare("DELETE FROM store_backups WHERE store_id=? AND kind='automatic' AND datetime(created_at)<datetime('now','-7 days')").bind(s.id).run();await createBackup(env,s,"automatic");}
 catch(e){console.warn("backup_auto_failed",{store_id:s.id,error:e?.name});await db.prepare("INSERT INTO notifications(id,user_id,title,message) VALUES(?,?,?,?)").bind(crypto.randomUUID(),s.owner_id,"Backup automático não concluído","Confira o limite de arquivos e a configuração do ZYNOX Backup.").run();}
 }
}
