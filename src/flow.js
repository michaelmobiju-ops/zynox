import {botTokenForStore} from "./custom-bots.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error,status=400)=>json({error},status);
export function normalizeFlow(b){
 if(!b||typeof b.name!=="string"||!b.name.trim()||b.name.length>80||!["sale_paid","delivery_completed","low_stock"].includes(b.trigger_type)||!["notification","discord"].includes(b.action_type)||typeof b.template!=="string"||!b.template.trim()||b.template.length>800||!Number.isInteger(b.threshold)||b.threshold<0||b.threshold>1000000)return null;
 if(b.action_type==="discord"&&(typeof b.channel_id!=="string"||!/^\d{17,22}$/.test(b.channel_id)))return null;
 return {name:b.name.trim(),trigger:b.trigger_type,action:b.action_type,threshold:b.threshold,channel:b.action_type==="discord"?b.channel_id:null,template:b.template.trim()};
}
const money=c=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(c/100);
export function renderFlow(template,event){
 const values={produto:event.product||"",valor:money(event.amount||0),estoque:String(event.available??""),pedido:event.order_id||"",variacao:event.variant||""};
 return template.replace(/\{(produto|valor|estoque|pedido|variacao)\}/g,(_,k)=>values[k]).slice(0,1800);
}
async function channelAllowed(token,channel,guild){
 const r=await fetch("https://discord.com/api/v10/channels/"+encodeURIComponent(channel),{headers:{Authorization:"Bot "+token},signal:AbortSignal.timeout(5000)});
 if(!r.ok)return false;const d=await r.json();return d.guild_id===guild&&[0,5].includes(d.type);
}
const eligible="u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now')))) AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=f.store_id AND (c.enabled=0 OR c.removed_at IS NOT NULL))";
export async function flowApi(request,env,store,body){
 const db=env.DB,id=store.id;
 if(request.method==="GET"){
  const rules=(await db.prepare("SELECT * FROM flow_rules WHERE store_id=? ORDER BY created_at DESC,id").bind(id).all()).results;
  const runs=(await db.prepare("SELECT r.id,r.status,r.event_key,r.created_at,f.name FROM flow_runs r JOIN flow_rules f ON f.id=r.rule_id WHERE f.store_id=? ORDER BY r.created_at DESC,r.id LIMIT 100").bind(id).all()).results;
  return json({rules,runs});
 }
 if(request.method!=="POST")return fail("Método inválido.",405);
 if(body.action==="toggle"){
  if(typeof body.enabled!=="boolean"||typeof body.id!=="string")return fail("Dados inválidos.");
  const r=await db.prepare("UPDATE flow_rules SET enabled=?,enabled_since=CASE WHEN enabled=0 AND ?=1 THEN CURRENT_TIMESTAMP ELSE enabled_since END WHERE id=? AND store_id=?").bind(body.enabled?1:0,body.enabled?1:0,body.id,id).run();
  return r.meta.changes?json({success:true}):fail("Regra não encontrada.",404);
 }
 if(body.action!=="create")return fail("Ação inválida.");
 const b=normalizeFlow(body);if(!b)return fail("Confira a regra e a mensagem.");
 if(b.action==="discord"){const token=await botTokenForStore(env,id);if(!token||!await channelAllowed(token,b.channel,store.guild_id))return fail("Canal indisponível ou fora do servidor.",403);}
 try{await db.prepare("INSERT INTO flow_rules(id,store_id,name,trigger_type,threshold,action_type,channel_id,template) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),id,b.name,b.trigger,b.threshold,b.action,b.channel,b.template).run();}
 catch(e){if(String(e).includes("flow_rule_limit"))return fail("Limite de 20 regras por loja.",409);throw e;}
 return json({success:true},201);
}
async function events(db,f){
 if(f.trigger_type==="low_stock"){
  return (await db.prepare("SELECT 'stock:'||v.id||':'||date('now') event_key,p.name product,v.name variant,(SELECT count(*) FROM stock WHERE variant_id=v.id AND status='available') available FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND p.status='active' AND v.infinite_stock=0 AND (SELECT count(*) FROM stock WHERE variant_id=v.id AND status='available')<=? AND NOT EXISTS(SELECT 1 FROM flow_runs r WHERE r.rule_id=? AND r.event_key='stock:'||v.id||':'||date('now')) ORDER BY v.id LIMIT 5").bind(f.store_id,f.threshold,f.id).all()).results;
 }
 const stamp=f.trigger_type==="sale_paid"?"o.paid_at":"o.delivered_at";
 return (await db.prepare("SELECT o.id event_key,o.id order_id,o.total_cents amount,p.name product,v.name variant FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id WHERE o.store_id=? AND "+stamp+" IS NOT NULL AND datetime("+stamp+")>=datetime(?) AND datetime("+stamp+")>=datetime('now','-7 days') AND o.status IN('paid','delivering','delivered') AND o.total_cents>=? AND (EXISTS(SELECT 1 FROM payments pay WHERE pay.order_id=o.id AND pay.status='paid' AND pay.amount_cents=o.total_cents) OR EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id AND m.store_id=o.store_id AND m.status='confirmed' AND m.amount_cents=o.total_cents)) AND NOT EXISTS(SELECT 1 FROM flow_runs r WHERE r.rule_id=? AND r.event_key=o.id) ORDER BY "+stamp+",o.id LIMIT 5").bind(f.store_id,f.enabled_since,f.threshold,f.id).all()).results;
}
export async function runFlows(env){
 const db=env.DB;
 await db.prepare("UPDATE flow_runs SET status='uncertain',finished_at=CURRENT_TIMESTAMP WHERE status='running' AND datetime(created_at)<datetime('now','-10 minutes')").run();
 const rules=(await db.prepare("SELECT f.*,s.owner_id,s.guild_id FROM flow_rules f JOIN stores s ON s.id=f.store_id JOIN users u ON u.id=s.owner_id WHERE f.enabled=1 AND "+eligible+" ORDER BY COALESCE(f.last_scan,''),f.id LIMIT 10").all()).results;
 for(const f of rules){
  try{
   await db.prepare("UPDATE flow_rules SET last_scan=CURRENT_TIMESTAMP WHERE id=?").bind(f.id).run();
   for(const e of await events(db,f)){
    const run=crypto.randomUUID();
    const claimed=await db.prepare("INSERT INTO flow_runs(id,rule_id,event_key,status) SELECT ?,f.id,?,'running' FROM flow_rules f JOIN stores s ON s.id=f.store_id JOIN users u ON u.id=s.owner_id WHERE f.id=? AND f.enabled=1 AND "+eligible+" ON CONFLICT(rule_id,event_key) DO NOTHING").bind(run,e.event_key,f.id).run();
    if(!claimed.meta.changes)continue;
    const msg=renderFlow(f.template,e);
    let state="failed";
    try{
     if(f.action_type==="notification"){
      await db.batch([db.prepare("INSERT OR IGNORE INTO notifications(id,user_id,title,message) VALUES(?,?,?,?)").bind("flow:"+run,f.owner_id,f.name,msg),db.prepare("UPDATE flow_runs SET status='success',finished_at=CURRENT_TIMESTAMP WHERE id=?").bind(run)]);continue;
     }
     const token=await botTokenForStore(env,f.store_id);
     if(token&&await channelAllowed(token,f.channel_id,f.guild_id)){
      state="uncertain";
      const r=await fetch("https://discord.com/api/v10/channels/"+encodeURIComponent(f.channel_id)+"/messages",{method:"POST",headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},body:JSON.stringify({content:msg,allowed_mentions:{parse:[]},nonce:run.replaceAll("-","").slice(0,25),enforce_nonce:true}),signal:AbortSignal.timeout(5000)});
      state=r.ok?"success":r.status>=500?"uncertain":"failed";
     }
    }catch{}
    await db.prepare("UPDATE flow_runs SET status=?,finished_at=CURRENT_TIMESTAMP WHERE id=?").bind(state,run).run();
   }
  }catch(e){console.warn("flow_scan_failed",{rule_id:f.id,error:e?.name});}
 }
}
