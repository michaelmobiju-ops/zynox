import {botTokenForStore} from "./custom-bots.js";
import {getBranding,brandEmbed} from "./branding.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const kinds=["promotion","launch","restock","vip","seasonal"];
export function campaignInput(b,now=Date.now()){
 if(!b||!kinds.includes(b.kind)||typeof b.channel_id!=="string"||!/^\d{17,22}$/.test(b.channel_id))return null;
 const out={kind:b.kind,channel_id:b.channel_id};
 for(const [k,n] of Object.entries({name:80,title:256,message:1600,image_url:500})){const v=b[k]??"";if(typeof v!=="string"||v.length>n||(!v.trim()&&k!=="image_url"))return null;out[k]=v.trim();}
 if(out.image_url){try{const u=new URL(out.image_url);if(u.protocol!=="https:"||u.username||u.password)return null;}catch{return null;}}
 if(typeof b.scheduled_at!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(b.scheduled_at))return null;
 const t=Date.parse(b.scheduled_at);if(!Number.isFinite(t)||new Date(t).toISOString()!==b.scheduled_at||t<now-60000||t>now+90*86400000)return null;
 out.scheduled_at=new Date(t).toISOString();out.coupon_id=typeof b.coupon_id==="string"&&b.coupon_id?b.coupon_id:null;
 return out;
}
async function channelAllowed(token,channel,guild){
 if(!token)return false;const r=await fetch("https://discord.com/api/v10/channels/"+encodeURIComponent(channel),{headers:{Authorization:"Bot "+token},signal:AbortSignal.timeout(5000)});
 if(!r.ok)return false;const c=await r.json();return c.guild_id===guild&&[0,5].includes(c.type);
}
const eligible="u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions x WHERE x.user_id=u.id AND x.status='active' AND (x.lifetime=1 OR datetime(x.expires_at)>datetime('now')))) AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=m.store_id AND (c.enabled=0 OR c.removed_at IS NOT NULL))";
export async function marketingApi(request,env,store,body){
 const db=env.DB,id=store.id;
 if(request.method==="GET"){
 const rows=(await db.prepare("SELECT m.*,c.code,(SELECT count(*) FROM coupon_redemptions r JOIN orders o ON o.id=r.order_id WHERE r.coupon_id=m.coupon_id AND r.released_at IS NULL AND o.store_id=m.store_id AND o.status IN('paid','delivering','delivered') AND m.sent_at IS NOT NULL AND datetime(r.created_at)>=datetime(m.sent_at) AND (EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='paid' AND p.amount_cents=o.total_cents) OR EXISTS(SELECT 1 FROM manual_pix_orders x WHERE x.order_id=o.id AND x.store_id=o.store_id AND x.status='confirmed' AND x.amount_cents=o.total_cents))) AS coupon_orders FROM marketing_campaigns m LEFT JOIN coupons c ON c.id=m.coupon_id AND c.store_id=m.store_id WHERE m.store_id=? ORDER BY m.created_at DESC,m.id LIMIT 100").bind(id).all()).results;
 const coupons=(await db.prepare("SELECT id,code FROM coupons WHERE store_id=? AND active=1 AND (expires_at IS NULL OR datetime(expires_at)>datetime('now')) ORDER BY code LIMIT 100").bind(id).all()).results;
 return json({rows,coupons});
 }
 if(request.method!=="POST"||!body)return fail("Dados inválidos.");
 if(body.action==="cancel"){
  const r=await db.prepare("UPDATE marketing_campaigns SET status='cancelled' WHERE id=? AND store_id=? AND status IN('draft','scheduled')").bind(body.id,id).run();return r.meta.changes?json({success:true}):fail("Campanha não pode ser cancelada.",409);
 }
 if(body.action==="schedule"){
  const r=await db.prepare("UPDATE marketing_campaigns SET status='scheduled' WHERE id=? AND store_id=? AND status='draft' AND datetime(scheduled_at)>=datetime('now','-1 minute')").bind(body.id,id).run();return r.meta.changes?json({success:true}):fail("Rascunho indisponível ou horário vencido.",409);
 }
 if(body.action!=="create")return fail("Ação inválida.");
 const b=campaignInput(body);if(!b||typeof body.draft!=="boolean")return fail("Confira o canal, textos e horário (até 90 dias).");
 const token=await botTokenForStore(env,id);if(!await channelAllowed(token,b.channel_id,store.guild_id))return fail("Canal não autorizado ou indisponível.",403);
 if(b.coupon_id&&!await db.prepare("SELECT id FROM coupons WHERE id=? AND store_id=? AND active=1").bind(b.coupon_id,id).first())return fail("Cupom indisponível.");
 try{await db.prepare("INSERT INTO marketing_campaigns(id,store_id,name,kind,channel_id,title,message,image_url,coupon_id,scheduled_at,status) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),id,b.name,b.kind,b.channel_id,b.title,b.message,b.image_url,b.coupon_id,b.scheduled_at,body.draft?"draft":"scheduled").run();}
 catch(e){if(String(e).includes("marketing_limit"))return fail("Limite de 30 campanhas pendentes por loja.",409);throw e;}
 return json({success:true},201);
}
export async function runMarketing(env){
 const db=env.DB;
 await db.prepare("UPDATE marketing_campaigns SET status='uncertain',error_code='stale_send' WHERE status='sending' AND datetime(claimed_at)<datetime('now','-10 minutes')").run();
 await db.prepare("UPDATE marketing_campaigns SET status='failed',error_code='schedule_expired' WHERE status='scheduled' AND datetime(scheduled_at)<datetime('now','-24 hours')").run();
 const rows=(await db.prepare("SELECT m.*,s.guild_id FROM marketing_campaigns m JOIN stores s ON s.id=m.store_id JOIN users u ON u.id=s.owner_id WHERE m.status='scheduled' AND datetime(m.scheduled_at)<=datetime('now') AND "+eligible+" ORDER BY m.scheduled_at,m.id LIMIT 5").all()).results;
 for(const m of rows){
  let state="failed",error="channel_unavailable",messageId=null;
  try{
   const claim=await db.prepare("UPDATE marketing_campaigns SET status='sending',claimed_at=CURRENT_TIMESTAMP WHERE id=? AND status='scheduled' AND EXISTS(SELECT 1 FROM stores s JOIN users u ON u.id=s.owner_id WHERE s.id=marketing_campaigns.store_id AND "+eligible.replaceAll("m.store_id","marketing_campaigns.store_id")+")").bind(m.id).run();
   if(!claim.meta.changes)continue;
   const token=await botTokenForStore(env,m.store_id);
   if(await channelAllowed(token,m.channel_id,m.guild_id)){
    let coupon="";
    if(m.coupon_id){const c=await db.prepare("SELECT code FROM coupons WHERE id=? AND store_id=? AND active=1 AND (expires_at IS NULL OR datetime(expires_at)>datetime('now')) AND (max_uses IS NULL OR coalesce(uses,0)<max_uses)").bind(m.coupon_id,m.store_id).first();if(!c){await db.prepare("UPDATE marketing_campaigns SET status='failed',error_code='coupon_unavailable' WHERE id=?").bind(m.id).run();continue;}coupon="\n\nCupom: "+c.code;}
    const embed=brandEmbed({title:m.title,description:m.message+coupon,color:0x7135ff,...(m.image_url?{image:{url:m.image_url}}:{})},await getBranding(env,m.store_id),{accent:true,banner:true});
    state="uncertain";error="send_uncertain";
    const r=await fetch("https://discord.com/api/v10/channels/"+encodeURIComponent(m.channel_id)+"/messages",{method:"POST",headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},body:JSON.stringify({embeds:[embed],allowed_mentions:{parse:[]},nonce:m.id.replaceAll("-","").slice(0,25),enforce_nonce:true}),signal:AbortSignal.timeout(6000)});
    if(r.ok){const d=await r.json();messageId=d.id||null;state="sent";error=null;}else if(r.status<500){state="failed";error="discord_"+r.status;}
   }
  }catch(e){console.warn("marketing_send_error",{campaign_id:m.id,error:e?.name});}
  await db.prepare("UPDATE marketing_campaigns SET status=?,error_code=?,discord_message_id=?,sent_at=CASE WHEN ?='sent' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=? AND status='sending'").bind(state,error,messageId,state,m.id).run();
 }
}
