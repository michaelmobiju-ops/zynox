import {getSession} from "./auth.js";
import {customBots} from "./custom-bots.js";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
export const destinations=["avatar","bot_banner","store_banner","product","sale_banner"];
export function validArtwork(bytes,type){
 if(!(bytes instanceof Uint8Array)||bytes.length<10||bytes.length>5*1024*1024)return false;
 return type==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:type==="image/png"&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b);
}
export async function studioApply(request,env){
 const user=await getSession(request,env);if(!user)return fail("Autenticação necessária.",401);
 if(!["owner","admin"].includes(user.role)&&!await env.DB.prepare("SELECT id FROM subscriptions WHERE user_id=? AND status='active' AND (lifetime=1 OR datetime(expires_at)>datetime('now'))").bind(user.id).first())return fail("Assinatura necessária.",403);
 const url=new URL(request.url),id=url.searchParams.get("store")||"";
 if(request.method==="GET"){
  const stores=(await env.DB.prepare("SELECT s.id,s.name,EXISTS(SELECT 1 FROM custom_bots b WHERE b.store_id=s.id) AS custom_bot FROM stores s WHERE s.owner_id=? ORDER BY s.name LIMIT 100").bind(user.id).all()).results;
  if(!id)return json({stores,media_available:!!env.SALE_IMAGES});
  if(!stores.some(s=>s.id===id))return fail("Loja não autorizada.",403);
  const products=(await env.DB.prepare("SELECT id,name FROM products WHERE store_id=? AND status<>'archived' ORDER BY name LIMIT 100").bind(id).all()).results;
  const sale=await env.DB.prepare("SELECT store_id FROM sale_notifications WHERE store_id=? AND enabled=1").bind(id).first();
  return json({stores,products,sale_configured:!!sale,media_available:!!env.SALE_IMAGES});
 }
 if(request.method!=="POST"||request.headers.get("Origin")!==url.origin)return fail("Acesso negado.",403);
 if(url.searchParams.get("confirm")!=="yes")return fail("Confirme a substituição da imagem.");
 const store=await env.DB.prepare("SELECT id FROM stores WHERE id=? AND owner_id=?").bind(id,user.id).first();
 if(!store)return fail("Loja não autorizada.",403);
 const target=url.searchParams.get("target"),product=url.searchParams.get("product")||"";
 if(!destinations.includes(target))return fail("Destino inválido.");
 const bot=target==="avatar"||target==="bot_banner";
 if(!bot&&!env.SALE_IMAGES)return fail("Armazenamento de imagens R2 ainda não configurado.",503);
 if(target==="product"&&!await env.DB.prepare("SELECT id FROM products WHERE id=? AND store_id=? AND status<>'archived'").bind(product,id).first())return fail("Produto não encontrado.",404);
 if(target==="sale_banner"&&!await env.DB.prepare("SELECT store_id FROM sale_notifications WHERE store_id=? AND enabled=1").bind(id).first())return fail("Configure primeiro as notificações de venda.",409);
 const type=request.headers.get("Content-Type")||"",cap=bot?1048576:5242880;
 if(Number(request.headers.get("Content-Length")||0)>cap)return fail("Imagem grande demais.",413);
 const reader=request.body?.getReader();if(!reader)return fail("Envie a imagem.");
 const parts=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>cap){await reader.cancel();return fail("Imagem grande demais.",413);}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
 if(!validArtwork(bytes,type))return fail("Imagem PNG ou JPEG inválida.",415);
 if(bot){
  let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  const headers=new Headers(request.headers);headers.set("Content-Type","application/json");headers.delete("Content-Length");
  return customBots(new Request(url.origin+"/api/custom-bot/profile",{method:"POST",headers,body:JSON.stringify({store_id:id,kind:target==="avatar"?"avatar":"banner",image:"data:"+type+";base64,"+btoa(binary)})}),env);
 }
 const key=crypto.randomUUID()+"."+(type==="image/png"?"png":"jpg"),imageUrl=url.origin+"/media/sales/"+key;
 await env.SALE_IMAGES.put(key,bytes,{httpMetadata:{contentType:type},customMetadata:{storeId:id}});
 try{
  let result;
  if(target==="store_banner")result=await env.DB.prepare("INSERT INTO store_branding(store_id,banner_url) VALUES(?,?) ON CONFLICT(store_id) DO UPDATE SET banner_url=excluded.banner_url,updated_at=CURRENT_TIMESTAMP").bind(id,imageUrl).run();
  if(target==="product")result=await env.DB.prepare("UPDATE products SET image_url=? WHERE id=? AND store_id=? AND status<>'archived'").bind(imageUrl,product,id).run();
  if(target==="sale_banner")result=await env.DB.prepare("UPDATE sale_notifications SET image_url=? WHERE store_id=? AND enabled=1").bind(imageUrl,id).run();
  if(!result.meta.changes){await env.SALE_IMAGES.delete(key);return fail("Destino indisponível.",409);}
 }catch(e){await env.SALE_IMAGES.delete(key).catch(()=>{});throw e;}
 return json({success:true,url:imageUrl,republish:target==="product"});
}
