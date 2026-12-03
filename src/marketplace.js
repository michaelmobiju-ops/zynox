import {getSession} from "./auth.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
export const categories=["software","design","educacao","servicos","jogos","outros"];
const eligible="m.visible=1 AND m.status='approved' AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions x WHERE x.user_id=u.id AND x.status='active' AND (x.lifetime=1 OR datetime(x.expires_at)>datetime('now')))) AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=s.id AND (c.enabled=0 OR c.removed_at IS NOT NULL))";
const scope=" FROM marketplace_profiles m JOIN stores s ON s.id=m.store_id JOIN users u ON u.id=s.owner_id LEFT JOIN store_branding b ON b.store_id=s.id WHERE "+eligible;
const paid="o.status IN('paid','delivering','delivered') AND (EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='paid' AND p.amount_cents=o.total_cents) OR EXISTS(SELECT 1 FROM manual_pix_orders x WHERE x.order_id=o.id AND x.store_id=o.store_id AND x.status='confirmed' AND x.amount_cents=o.total_cents))";
export function profileInput(b){if(!b||typeof b.visible!=="boolean"||!categories.includes(b.category)||typeof b.description!=="string"||b.description.length>500||!b.description.trim())return null;return {visible:b.visible?1:0,category:b.category,description:b.description.trim()};}
export async function marketplaceSeller(request,env,store,body){
 const db=env.DB,id=store.id;
 if(request.method==="GET")return json({profile:await db.prepare("SELECT * FROM marketplace_profiles WHERE store_id=?").bind(id).first(),categories});
 if(request.method!=="POST")return fail("Método inválido.",405);
 const b=profileInput(body);if(!b)return fail("Confira a categoria e a descrição.");
 await db.prepare("INSERT INTO marketplace_profiles(store_id,visible,category,description) VALUES(?,?,?,?) ON CONFLICT(store_id) DO UPDATE SET visible=excluded.visible,category=excluded.category,description=excluded.description,status=CASE WHEN marketplace_profiles.category<>excluded.category OR marketplace_profiles.description<>excluded.description THEN 'pending' ELSE marketplace_profiles.status END,featured=CASE WHEN marketplace_profiles.category<>excluded.category OR marketplace_profiles.description<>excluded.description THEN 0 ELSE marketplace_profiles.featured END,updated_at=CURRENT_TIMESTAMP").bind(id,b.visible,b.category,b.description).run();
 return json({success:true});
}
export async function marketplacePublic(request,env){
 const url=new URL(request.url),db=env.DB,path=url.pathname;
 if(path==="/api/marketplace"&&request.method==="GET"){
  const q=(url.searchParams.get("q")||"").trim().slice(0,100),category=url.searchParams.get("category")||"",page=Math.min(1000,Math.max(0,Math.floor(Number(url.searchParams.get("page"))||0)));
  if(category&&!categories.includes(category))return fail("Categoria inválida.");
  const filter=" AND (?='' OR m.category=?) AND (?='' OR instr(lower(coalesce(nullif(b.display_name,''),s.name)),lower(?))>0 OR instr(lower(m.description),lower(?))>0 OR EXISTS(SELECT 1 FROM products p WHERE p.store_id=s.id AND p.status='active' AND instr(lower(p.name),lower(?))>0))";
  const args=[category,category,q,q,q,q];
  const stores=(await db.prepare("SELECT s.id,coalesce(nullif(b.display_name,''),s.name) name,b.banner_url,m.category,m.description,m.featured,(SELECT avg(r.rating) FROM marketplace_reviews r WHERE r.store_id=s.id AND r.status='approved') rating,(SELECT count(*) FROM marketplace_reviews r WHERE r.store_id=s.id AND r.status='approved') review_count"+scope+filter+" ORDER BY m.featured DESC,s.name,s.id LIMIT 21 OFFSET ?").bind(...args,page*20).all()).results;
  const products=q?(await db.prepare("SELECT p.id,p.name,p.image_url,s.id store_id,coalesce(nullif(b.display_name,''),s.name) store_name,(SELECT min(v.price_cents) FROM variants v WHERE v.product_id=p.id) price_cents"+scope.replace(" WHERE "," JOIN products p ON p.store_id=s.id WHERE ")+" AND p.status='active' AND (?='' OR m.category=?) AND instr(lower(p.name),lower(?))>0 ORDER BY p.name,p.id LIMIT 40").bind(category,category,q).all()).results:[];
  return json({stores:stores.slice(0,20),products,more:stores.length>20,categories});
 }
 if(path==="/api/marketplace/reviews"&&request.method==="GET"){
  const id=url.searchParams.get("store")||"";
  if(!await db.prepare("SELECT s.id"+scope+" AND s.id=?").bind(id).first())return fail("Loja indisponível.",404);
  const reviews=(await db.prepare("SELECT rating,comment,updated_at FROM marketplace_reviews WHERE store_id=? AND status='approved' ORDER BY updated_at DESC LIMIT 50").bind(id).all()).results;return json({reviews});
 }
 if(!["/api/marketplace/report","/api/marketplace/review"].includes(path)||request.method!=="POST")return fail("Rota inválida.",404);
 if(request.headers.get("Origin")!==url.origin)return fail("Origem inválida.",403);
 const user=await getSession(request,env);if(!user)return fail("Entre na sua conta para continuar.",401);
 let b;try{const raw=await request.text();if(raw.length>4000)return fail("Dados muito longos.",413);b=JSON.parse(raw);}catch{return fail("Dados inválidos.");}
 if(!b||typeof b.store_id!=="string")return fail("Loja inválida.");
 const store=await db.prepare("SELECT s.id,s.owner_id"+scope+" AND s.id=?").bind(b.store_id).first();if(!store)return fail("Loja indisponível.",404);
 if(path.endsWith("/report")){
  if(!["fraude","conteudo","propriedade_intelectual","outros"].includes(b.reason))return fail("Motivo inválido.");
  const r=await db.prepare("INSERT INTO marketplace_reports(id,store_id,user_id,reason) SELECT ?,?,?,? WHERE (SELECT count(*) FROM marketplace_reports WHERE user_id=? AND datetime(created_at)>datetime('now','-1 day'))<5 ON CONFLICT DO NOTHING").bind(crypto.randomUUID(),store.id,user.id,b.reason,user.id).run();return r.meta.changes?json({success:true}):fail("Já existe denúncia aberta ou limite diário atingido.",409);
 }
 if(!user.discord_id||store.owner_id===user.id||!Number.isInteger(b.rating)||b.rating<1||b.rating>5||typeof b.comment!=="string"||b.comment.length>500)return fail("Avaliação inválida.");
 if(!await db.prepare("SELECT o.id FROM orders o JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id WHERE o.store_id=? AND c.discord_id=? AND "+paid+" LIMIT 1").bind(store.id,user.discord_id).first())return fail("Somente compradores com pagamento confirmado podem avaliar.",403);
 await db.prepare("INSERT INTO marketplace_reviews(store_id,user_id,rating,comment) VALUES(?,?,?,?) ON CONFLICT(store_id,user_id) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,status='pending',updated_at=CURRENT_TIMESTAMP").bind(store.id,user.id,b.rating,b.comment.trim()).run();return json({success:true});
}
export async function marketplaceControl(request,env,user,b){
 const db=env.DB;
 if(request.method==="GET"){
 const profiles=(await db.prepare("SELECT m.*,s.name FROM marketplace_profiles m JOIN stores s ON s.id=m.store_id ORDER BY CASE m.status WHEN 'pending' THEN 0 ELSE 1 END,m.updated_at DESC LIMIT 100").all()).results;
 const reports=(await db.prepare("SELECT r.id,r.store_id,r.reason,r.created_at,s.name FROM marketplace_reports r JOIN stores s ON s.id=r.store_id WHERE r.status='open' ORDER BY r.created_at LIMIT 100").all()).results;
 const reviews=(await db.prepare("SELECT r.store_id,r.user_id,r.rating,r.comment,s.name FROM marketplace_reviews r JOIN stores s ON s.id=r.store_id WHERE r.status='pending' ORDER BY r.updated_at LIMIT 100").all()).results;
 return json({profiles,reports,reviews});
 }
 if(request.method!=="POST"||!b)return fail("Dados inválidos.");
 let stmt;
 if(b.action==="profile"&&["approved","rejected","pending"].includes(b.status)&&typeof b.featured==="boolean")stmt=db.prepare("UPDATE marketplace_profiles SET status=?,featured=? WHERE store_id=?").bind(b.status,b.status==="approved"&&b.featured?1:0,b.store_id);
 if(b.action==="review"&&["approved","rejected"].includes(b.status))stmt=db.prepare("UPDATE marketplace_reviews SET status=? WHERE store_id=? AND user_id=? AND status='pending'").bind(b.status,b.store_id,b.user_id);
 if(b.action==="resolve")stmt=db.prepare("UPDATE marketplace_reports SET status='resolved' WHERE id=? AND status='open'").bind(b.id);
 if(!stmt)return fail("Ação inválida.");
 const result=await db.batch([stmt,db.prepare("INSERT INTO audit_logs(id,user_id,action,details) SELECT ?,?,'MARKETPLACE_MODERATION',? WHERE changes()=1").bind(crypto.randomUUID(),user.id,JSON.stringify({action:b.action,store_id:b.store_id,status:b.status,id:b.id}))]);
 return result[0].meta.changes?json({success:true}):fail("Registro indisponível.",404);
}
