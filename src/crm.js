const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error,status=400)=>json({error},status);
const aggregate="SELECT c.id,c.username,c.discord_id,c.created_at,coalesce(m.tags_json,'[]') AS tags_json,count(CASE WHEN o.status IN ('paid','delivering','delivered') THEN 1 END) AS purchases,coalesce(sum(CASE WHEN o.status IN ('paid','delivering','delivered') THEN o.total_cents ELSE 0 END),0) AS spent_cents,max(CASE WHEN o.status IN ('paid','delivering','delivered') THEN o.paid_at END) AS last_paid FROM customers c LEFT JOIN orders o ON o.customer_id=c.id AND o.store_id=c.store_id LEFT JOIN crm_profiles m ON m.customer_id=c.id AND m.store_id=c.store_id WHERE c.store_id=? GROUP BY c.id";
export function normalizeTags(value){
 if(!Array.isArray(value)||value.length>15||value.some(x=>typeof x!=="string"||!x.trim()||x.trim().length>32))return null;
 return [...new Set(value.map(x=>x.trim()))];
}
export function csvCell(value){
 let s=String(value??"");
 if(/^[\s\uFEFF]*[=+@-]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
}
export async function crmApi(request,env,store,body){
 const db=env.DB,id=store.id,url=new URL(request.url),path=url.pathname;
 if(request.method==="GET"&&(path==="/api/commerce/crm"||path==="/api/commerce/crm/export")){
  const q=(url.searchParams.get("q")||"").trim().slice(0,100);
  const segment=url.searchParams.get("segment")||"all";
  const predicates={all:"1=1",new:"purchases=0",single:"purchases=1",recurring:"purchases>=2",inactive:"last_paid IS NOT NULL AND datetime(last_paid)<datetime('now','-30 days')",recent:"last_paid IS NOT NULL AND datetime(last_paid)>=datetime('now','-30 days')"};
  if(!Object.hasOwn(predicates,segment))return fail("Segmento inválido.");
  const page=Math.min(10000,Math.max(0,Math.floor(Number(url.searchParams.get("page"))||0)));
  const filter=" FROM ("+aggregate+") WHERE "+predicates[segment]+" AND (instr(lower(coalesce(username,'')),lower(?))>0 OR instr(discord_id,?)>0 OR instr(lower(tags_json),lower(?))>0 OR ?='')";
  if(path==="/api/commerce/crm/export"){
   const rows=(await db.prepare("SELECT *"+filter+" ORDER BY spent_cents DESC,id LIMIT 5001").bind(id,q,q,q,q).all()).results;
   if(rows.length>5000)return fail("Mais de 5.000 clientes. Selecione um segmento ou refine a busca.",422);
   const header=["Cliente","ID Discord","Compras confirmadas","Total gasto (centavos)","Última compra","Cadastro","Tags"];
   const lines=[header,...rows.map(r=>[r.username,r.discord_id,r.purchases,r.spent_cents,r.last_paid,r.created_at,JSON.parse(r.tags_json||"[]").join(" | ")])];
   return new Response("\uFEFF"+lines.map(row=>row.map(csvCell).join(";")).join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=zynox-clientes.csv","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  }
  const rows=(await db.prepare("SELECT *"+filter+" ORDER BY spent_cents DESC,id LIMIT 50 OFFSET ?").bind(id,q,q,q,q,page*50).all()).results;
  const count=await db.prepare("SELECT count(*) AS total"+filter).bind(id,q,q,q,q).first();
  const stats=await db.prepare("SELECT count(*) AS customers,coalesce(sum(purchases>=2),0) AS recurring,coalesce(sum(spent_cents),0) AS revenue_cents,coalesce(sum(CASE WHEN last_paid IS NOT NULL AND datetime(last_paid)<datetime('now','-30 days') THEN 1 ELSE 0 END),0) AS inactive FROM ("+aggregate+")").bind(id).first();
  return json({rows,total:count.total,page,stats});
 }
 if(request.method==="GET"&&path==="/api/commerce/crm/profile"){
  const customerId=url.searchParams.get("customer")||"";
  const customer=await db.prepare("SELECT * FROM ("+aggregate+") WHERE id=?").bind(id,customerId).first();
  if(!customer)return fail("Cliente não encontrado.",404);
  const profile=await db.prepare("SELECT tags_json,notes,updated_at FROM crm_profiles WHERE store_id=? AND customer_id=?").bind(id,customerId).first();
  const orders=(await db.prepare("SELECT o.id,o.status,o.total_cents,o.quantity,o.created_at,o.paid_at,o.delivered_at,p.name AS product_name,v.name AS variant_name FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id WHERE o.store_id=? AND o.customer_id=? ORDER BY o.created_at DESC,o.id LIMIT 100").bind(id,customerId).all()).results;
  const tickets=(await db.prepare("SELECT id,subject,status,created_at FROM tickets WHERE store_id=? AND customer_id=? ORDER BY created_at DESC,id LIMIT 100").bind(id,customerId).all()).results;
  const coupons=(await db.prepare("SELECT c.code,r.discount_cents,r.released_at,r.created_at,o.status FROM coupon_redemptions r JOIN orders o ON o.id=r.order_id JOIN coupons c ON c.id=r.coupon_id AND c.store_id=o.store_id WHERE o.store_id=? AND o.customer_id=? ORDER BY r.created_at DESC,r.order_id LIMIT 100").bind(id,customerId).all()).results;
  const points=await db.prepare("SELECT coalesce(sum(points),0) AS balance,coalesce(sum(CASE WHEN kind='purchase' THEN points ELSE 0 END),0) AS earned FROM reward_ledger WHERE store_id=? AND customer_id=?").bind(id,customerId).first();
  const settings=await db.prepare("SELECT enabled,vip_threshold FROM reward_settings WHERE store_id=?").bind(id).first();
  const rewards=(await db.prepare("SELECT reward_name,cost,status,delivery_state,created_at FROM reward_redemptions WHERE store_id=? AND customer_id=? ORDER BY created_at DESC,id LIMIT 100").bind(id,customerId).all()).results;
  const level=!settings?.enabled?null:points.earned>=settings.vip_threshold?"VIP":points.earned>=Math.ceil(settings.vip_threshold/2)?"Prata":"Bronze";
  return json({customer,profile,orders,tickets,coupons,points,level,rewards});
 }
 if(request.method==="POST"&&path==="/api/commerce/crm/profile"){
  const customerId=typeof body.customer_id==="string"?body.customer_id:"",tags=normalizeTags(body.tags),notes=body.notes;
  if(!customerId||!tags||typeof notes!=="string"||notes.length>2000)return fail("Dados inválidos: até 15 tags e 2.000 caracteres de observações.");
  if(!await db.prepare("SELECT id FROM customers WHERE id=? AND store_id=?").bind(customerId,id).first())return fail("Cliente não encontrado.",404);
  await db.prepare("INSERT INTO crm_profiles(store_id,customer_id,tags_json,notes) VALUES(?,?,?,?) ON CONFLICT(store_id,customer_id) DO UPDATE SET tags_json=excluded.tags_json,notes=excluded.notes,updated_at=CURRENT_TIMESTAMP").bind(id,customerId,JSON.stringify(tags),notes.trim()).run();
  return json({success:true});
 }
 return fail("Rota inválida.",404);
}
