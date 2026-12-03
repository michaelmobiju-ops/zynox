import {safeVipRole} from "./reward-vip.js";
import {registerRewardCommands} from "./reward-commands.js";
import {botTokenForStore} from "./custom-bots.js";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error,status=400)=>json({error},status);
export async function accrueRewards(env){
 const result=await env.DB.prepare("INSERT INTO reward_ledger(id,store_id,customer_id,points,kind) SELECT 'purchase:'||o.id,o.store_id,o.customer_id,CAST(o.total_cents*s.points_per_real/100 AS INTEGER),'purchase' FROM orders o JOIN reward_settings s ON s.store_id=o.store_id JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id WHERE o.status IN('paid','delivering','delivered') AND s.enabled=1 AND datetime(o.paid_at)>=datetime(s.started_at) AND CAST(o.total_cents*s.points_per_real/100 AS INTEGER)>0 AND NOT EXISTS(SELECT 1 FROM reward_ledger l WHERE l.id='purchase:'||o.id) ORDER BY o.paid_at,o.id LIMIT 100 ON CONFLICT(id) DO NOTHING").run();
 return result.meta.changes;
}
export async function rewardsApi(request,env,store,body){
 const path=new URL(request.url).pathname,db=env.DB,id=store.id;
 if(request.method==="GET"&&path==="/api/commerce/rewards"){
  const settings=await db.prepare("SELECT * FROM reward_settings WHERE store_id=?").bind(id).first();
  const catalog=(await db.prepare("SELECT id,name,cost,active,variant_id FROM reward_catalog WHERE store_id=? ORDER BY name LIMIT 100").bind(id).all()).results;
  const ranking=(await db.prepare("SELECT c.username,c.id, sum(l.points) AS balance,sum(CASE WHEN l.kind IN('purchase','invite') THEN l.points ELSE 0 END) AS earned FROM (SELECT store_id,customer_id,points,kind,created_at,id FROM reward_ledger UNION ALL SELECT store_id,customer_id,points,'invite',created_at,'invite:'||customer_id FROM reward_invite_points) l JOIN customers c ON c.id=l.customer_id AND c.store_id=l.store_id WHERE l.store_id=? GROUP BY c.id,c.username ORDER BY earned DESC,c.id LIMIT 100").bind(id).all()).results;
  const redemptions=(await db.prepare("SELECT r.id,r.reward_name,r.cost,r.status,r.delivery_state,r.created_at,c.username FROM reward_redemptions r JOIN customers c ON c.id=r.customer_id AND c.store_id=r.store_id WHERE r.store_id=? ORDER BY r.created_at DESC LIMIT 100").bind(id).all()).results;
  const history=(await db.prepare("SELECT l.points,l.kind,l.created_at,c.username FROM (SELECT store_id,customer_id,points,kind,created_at,id FROM reward_ledger UNION ALL SELECT store_id,customer_id,points,'invite',created_at,'invite:'||customer_id FROM reward_invite_points) l JOIN customers c ON c.id=l.customer_id AND c.store_id=l.store_id WHERE l.store_id=? ORDER BY l.created_at DESC,l.id LIMIT 100").bind(id).all()).results;
  const variants=(await db.prepare("SELECT v.id,p.name||' — '||v.name AS name FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND p.status='active' AND v.infinite_stock=0 ORDER BY p.name,v.name LIMIT 100").bind(id).all()).results;
  return json({settings,catalog,ranking,redemptions,history,variants});
 }
 if(request.method!=="POST")return fail("Método inválido.",405);
 if(path==="/api/commerce/rewards/commands"){
  const custom=await db.prepare("SELECT application_id FROM custom_bots WHERE store_id=?").bind(id).first();
  const token=await botTokenForStore(env,id);
  if(!token)return fail("Bot não configurado.",503);
  const appId=custom?.application_id||env.DISCORD_CLIENT_ID;
  try{
   const result=await registerRewardCommands({token,applicationId:appId,guildId:store.guild_id});
   return json(result,result.success?200:502);
  }catch{return fail("Não foi possível registrar os comandos.",502);}
 }
 if(path==="/api/commerce/rewards/settings"){
  const rate=Number(body.points_per_real),vip=Number(body.vip_threshold);
  if(typeof body.enabled!=="boolean"||!Number.isInteger(rate)||rate<1||rate>100||!Number.isSafeInteger(vip)||vip<1||vip>100000000)return fail("Configuração inválida.");
  const role=body.vip_role_id?String(body.vip_role_id):null;
  if(role){try{if(!await safeVipRole(await botTokenForStore(env,id),store.guild_id,role))return fail("Cargo inválido. Escolha um cargo sem permissões de servidor.");}catch{return fail("Não foi possível verificar o cargo.",502);}}
  await db.prepare("INSERT INTO reward_settings(store_id,enabled,points_per_real,vip_threshold,vip_role_id) VALUES(?,?,?,?,?) ON CONFLICT(store_id) DO UPDATE SET enabled=excluded.enabled,points_per_real=excluded.points_per_real,vip_threshold=excluded.vip_threshold,vip_role_id=excluded.vip_role_id").bind(id,body.enabled?1:0,rate,vip,role).run();return json({success:true});
 }
 if(path==="/api/commerce/rewards/catalog"){
  const name=typeof body.name==="string"?body.name.trim():"",cost=Number(body.cost);
  if(!name||name.length>80||!Number.isSafeInteger(cost)||cost<1||cost>100000000)return fail("Recompensa inválida.");
  const variant=body.variant_id?String(body.variant_id):null;
  if(variant&&!await db.prepare("SELECT v.id FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=? AND p.status='active' AND v.infinite_stock=0").bind(variant,id).first())return fail("Variação inválida.");
  await db.prepare("INSERT INTO reward_catalog(id,store_id,name,cost,variant_id) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),id,name,cost,variant).run();return json({success:true});
 }
 if(path==="/api/commerce/rewards/toggle"){
  if(typeof body.active!=="boolean"||typeof body.reward_id!=="string")return fail("Dados inválidos.");
  const r=await db.prepare("UPDATE reward_catalog SET active=? WHERE id=? AND store_id=?").bind(body.active?1:0,body.reward_id,id).run();return r.meta.changes?json({success:true}):fail("Recompensa não encontrada.",404);
 }
 if(path==="/api/commerce/rewards/fulfill"){
  if(typeof body.redemption_id!=="string")return fail("Dados inválidos.");
  const r=await db.prepare("UPDATE reward_redemptions SET status='fulfilled' WHERE id=? AND store_id=? AND status='pending' AND delivery_state='manual'").bind(body.redemption_id,id).run();return r.meta.changes?json({success:true}):fail("Resgate indisponível.",409);
 }
 return fail("Rota inválida.",404);
}
export async function rewardsInteraction(interaction,env){
 const name=interaction.data?.name,custom=interaction.data?.custom_id||"";
 if(!(interaction.type===2&&["pontos","recompensas","ranking","resgatar"].includes(name))&&!(interaction.type===3&&custom.startsWith("reward:")))return null;
 const reply=(content,components=[])=>({type:4,data:{content,components,flags:64,allowed_mentions:{parse:[]}}});
 const discordId=interaction.member?.user?.id||interaction.user?.id;
 if(!discordId||!interaction.guild_id)return reply("Use este recurso em um servidor.");
 const db=env.DB;
 const store=await db.prepare("SELECT s.id,r.vip_threshold FROM stores s JOIN reward_settings r ON r.store_id=s.id WHERE s.guild_id=? AND r.enabled=1").bind(interaction.guild_id).first();
 if(!store)return reply("Fidelidade não habilitada neste servidor.");
 const customer=await db.prepare("SELECT id FROM customers WHERE store_id=? AND discord_id=?").bind(store.id,discordId).first();
 if(name==="ranking"){
  const rows=(await db.prepare("SELECT c.username,sum(l.points) AS earned FROM (SELECT store_id,customer_id,points,kind,created_at,id FROM reward_ledger UNION ALL SELECT store_id,customer_id,points,'invite',created_at,'invite:'||customer_id FROM reward_invite_points) l JOIN customers c ON c.id=l.customer_id AND c.store_id=l.store_id WHERE l.store_id=? AND l.kind IN('purchase','invite') GROUP BY c.id,c.username ORDER BY earned DESC,c.id LIMIT 10").bind(store.id).all()).results;
  return reply("Ranking de fidelidade (pontos acumulados)\n"+(rows.map((r,i)=>(i+1)+". "+String(r.username||"Cliente").slice(0,40)+" — "+r.earned).join("\n")||"Sem registros."));
 }
 if(!customer)return reply("Faça uma compra para participar do programa.");
 if(custom.startsWith("reward:")){
  const rewardId=custom.slice(7),redemptionId="discord:"+interaction.id;
  try{
   const existing=await db.prepare("SELECT id FROM reward_redemptions WHERE id=? AND store_id=? AND customer_id=?").bind(redemptionId,store.id,customer.id).first();
   if(existing)return reply("Resgate já registrado. Aguarde o vendedor.");
   const r=await db.prepare("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) SELECT ?,store_id,?,id,name,cost FROM reward_catalog WHERE id=? AND store_id=? AND active=1").bind(redemptionId,customer.id,rewardId,store.id).run();
   return reply(r.meta.changes?"Resgate registrado! Acompanhe sua DM ou aguarde o vendedor.":"Recompensa indisponível.");
  }catch{return reply("Saldo insuficiente ou recompensa indisponível.");}
 }
 const balance=await db.prepare("SELECT coalesce(sum(points),0) AS balance,coalesce(sum(CASE WHEN kind IN('purchase','invite') THEN points ELSE 0 END),0) AS earned FROM (SELECT store_id,customer_id,points,kind FROM reward_ledger UNION ALL SELECT store_id,customer_id,points,'invite' FROM reward_invite_points) WHERE store_id=? AND customer_id=?").bind(store.id,customer.id).first();
 const level=balance.earned>=store.vip_threshold?"VIP":balance.earned>=Math.ceil(store.vip_threshold/2)?"Prata":"Bronze";
 if(name==="pontos")return reply("Saldo: "+balance.balance+" pontos\nNível: "+level+"\nPontos acumulados: "+balance.earned);
 const rows=(await db.prepare("SELECT id,name,cost FROM reward_catalog WHERE store_id=? AND active=1 ORDER BY cost,id LIMIT 5").bind(store.id).all()).results;
 return reply("Saldo: "+balance.balance+" pontos\n"+(rows.map(r=>r.name+" — "+r.cost+" pts").join("\n")||"Sem recompensas disponíveis."),rows.length?[{type:1,components:rows.map((r,i)=>({type:2,style:1,label:"Resgatar "+(i+1),custom_id:"reward:"+r.id,disabled:balance.balance<r.cost}))}]:[]);
}
