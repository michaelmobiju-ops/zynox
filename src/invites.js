import {botTokenForStore} from "./custom-bots.js";
import {safeVipRole} from "./reward-vip.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error,status=400)=>json({error},status);
const snow=x=>typeof x==="string"&&/^\d{17,22}$/.test(x);
export const inviteCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();
export const inviteCommands=[{name:"indicar",description:"Gerar seu código de indicação"},{name:"convite",description:"Registrar quem indicou você",options:[{name:"codigo",description:"Código de indicação",type:3,required:true}]},{name:"indicacoes",description:"Consultar ranking de indicações aprovadas"}];
const eligible="u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions sub WHERE sub.user_id=u.id AND sub.status='active' AND (sub.lifetime=1 OR datetime(sub.expires_at)>datetime('now')))) AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=s.id AND (c.enabled=0 OR c.removed_at IS NOT NULL))";
const discord=(token,path,method="GET",body)=>fetch("https://discord.com/api/v10"+path,{method,headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});
export function validInviteSettings(b){return !!b&&typeof b.enabled==="boolean"&&Number.isInteger(b.goal)&&b.goal>=1&&b.goal<=1000&&Number.isInteger(b.points)&&b.points>=0&&b.points<=1000&&(!b.role_id||snow(b.role_id));}
export async function invitesApi(request,env,store,b){
 const db=env.DB,id=store.id;
 if(request.method==="GET"){
 const settings=await db.prepare("SELECT * FROM invite_settings WHERE store_id=?").bind(id).first()||{enabled:0,goal:10,points:0,role_id:null};
 const referrals=(await db.prepare("SELECT * FROM invite_referrals WHERE store_id=? ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC LIMIT 100").bind(id).all()).results;
 const ranking=(await db.prepare("SELECT inviter_id,count(*) total,sum(points) points FROM invite_referrals WHERE store_id=? AND status='approved' GROUP BY inviter_id ORDER BY total DESC,inviter_id LIMIT 50").bind(id).all()).results;
 return json({settings,referrals,ranking});
 }
 if(request.method!=="POST"||!b)return fail("Dados inválidos.");
 if(b.action==="settings"){
 if(!validInviteSettings(b))return fail("Configuração inválida.");
 if(b.role_id&&!await safeVipRole(await botTokenForStore(env,id),store.guild_id,b.role_id))return fail("Escolha um cargo sem permissões administrativas.");
 await db.prepare("INSERT INTO invite_settings(store_id,enabled,goal,points,role_id) VALUES(?,?,?,?,?) ON CONFLICT(store_id) DO UPDATE SET enabled=excluded.enabled,goal=excluded.goal,points=excluded.points,role_id=excluded.role_id").bind(id,b.enabled?1:0,b.goal,b.points,b.role_id||null).run();return json({success:true});
 }
 if(b.action==="commands"){
 const token=await botTokenForStore(env,id),custom=await db.prepare("SELECT application_id FROM custom_bots WHERE store_id=?").bind(id).first(),app=custom?.application_id||env.DISCORD_CLIENT_ID;
 if(!token||!snow(app))return fail("Bot indisponível.",503);
 for(const cmd of inviteCommands){const r=await discord(token,"/applications/"+app+"/guilds/"+store.guild_id+"/commands","POST",cmd);if(!r.ok)return fail("Falha no registro de /"+cmd.name,502);}return json({success:true});
 }
 if(!["approve","reject"].includes(b.action)||!snow(b.invitee_id))return fail("Ação inválida.");
 const row=await db.prepare("SELECT * FROM invite_referrals WHERE store_id=? AND invitee_id=? AND status='pending'").bind(id,b.invitee_id).first();if(!row)return fail("Indicação indisponível.",409);
 if(b.action==="reject"){const r=await db.prepare("UPDATE invite_referrals SET status='rejected',decided_at=CURRENT_TIMESTAMP WHERE store_id=? AND invitee_id=? AND status='pending'").bind(id,b.invitee_id).run();return r.meta.changes?json({success:true}):fail("Indicação já analisada.",409);}
 if(b.confirm!=="VERIFICADO")return fail("Confirme a verificação da indicação.");
 const token=await botTokenForStore(env,id);if(!token)return fail("Bot indisponível.",503);
 const members=await Promise.all([row.invitee_id,row.inviter_id].map(x=>discord(token,"/guilds/"+store.guild_id+"/members/"+x)));
 if(members.some(r=>!r.ok))return fail("Os dois membros precisam estar no servidor.",409);
 const [invitee,inviter]=await Promise.all(members.map(r=>r.json()));
 if(invitee.user?.bot||inviter.user?.bot||Date.now()-Date.parse(invitee.joined_at)<86400000)return fail("Aguarde pelo menos 24 horas de permanência do indicado.",409);
 const settings=await db.prepare("SELECT i.*,coalesce(r.enabled,0) rewards_enabled FROM invite_settings i LEFT JOIN reward_settings r ON r.store_id=i.store_id WHERE i.store_id=? AND i.enabled=1").bind(id).first();if(!settings)return fail("Indicações desativadas.",409);
 const result=await db.batch([db.prepare("INSERT INTO customers(id,store_id,discord_id,username) VALUES(?,?,?,?) ON CONFLICT(store_id,discord_id) DO NOTHING").bind(crypto.randomUUID(),id,row.inviter_id,inviter.user?.username||"Membro"),db.prepare("UPDATE invite_referrals SET status='approved',points=?,decided_at=CURRENT_TIMESTAMP WHERE store_id=? AND invitee_id=? AND status='pending' AND NOT EXISTS(SELECT 1 FROM shield_blacklist b WHERE b.store_id=? AND b.discord_id IN(?,?))").bind(settings.rewards_enabled?settings.points:0,id,row.invitee_id,id,row.invitee_id,row.inviter_id)]);
 return result[1].meta.changes?json({success:true}):fail("Indicação bloqueada ou já analisada.",409);
}
export async function inviteInteraction(i,env){
 const name=i.data?.name;if(i.type!==2||!inviteCommands.some(c=>c.name===name))return null;
 const reply=content=>({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}}),actor=i.member?.user;
 if(!snow(actor?.id)||actor.bot||!i.guild_id)return reply("Use em um servidor.");
 const db=env.DB,s=await db.prepare("SELECT s.id FROM stores s JOIN users u ON u.id=s.owner_id JOIN invite_settings cfg ON cfg.store_id=s.id AND cfg.enabled=1 WHERE s.guild_id=? AND "+eligible).bind(i.guild_id).first();if(!s)return reply("Indicações desativadas.");
 if(await db.prepare("SELECT 1 FROM shield_blacklist WHERE store_id=? AND discord_id=?").bind(s.id,actor.id).first())return reply("Recurso indisponível.");
 if(name==="indicar"){
 await db.prepare("INSERT INTO invite_codes(store_id,discord_id,code) VALUES(?,?,?) ON CONFLICT(store_id,discord_id) DO NOTHING").bind(s.id,actor.id,inviteCode()).run();
 const row=await db.prepare("SELECT code FROM invite_codes WHERE store_id=? AND discord_id=?").bind(s.id,actor.id).first();return reply("Seu código: "+row.code+". O indicado deve usar /convite codigo após entrar no servidor. A loja verificará a indicação.");
 }
 if(name==="indicacoes"){
 const rows=(await db.prepare("SELECT inviter_id,count(*) total FROM invite_referrals WHERE store_id=? AND status='approved' GROUP BY inviter_id ORDER BY total DESC,inviter_id LIMIT 10").bind(s.id).all()).results;
 return reply("Ranking de indicações aprovadas\n"+(rows.map((r,j)=>(j+1)+". <@"+r.inviter_id+"> — "+r.total).join("\n")||"Sem indicações."));
 }
 const code=String(i.data.options?.find(o=>o.name==="codigo")?.value||"").trim().toUpperCase();
 if(!/^[0-9A-F]{16}$/.test(code))return reply("Código inválido.");
 const r=await db.prepare("INSERT INTO invite_referrals(store_id,invitee_id,inviter_id) SELECT store_id,?,discord_id FROM invite_codes WHERE store_id=? AND code=? AND discord_id<>? AND NOT EXISTS(SELECT 1 FROM shield_blacklist b WHERE b.store_id=invite_codes.store_id AND b.discord_id=invite_codes.discord_id) ON CONFLICT DO NOTHING").bind(actor.id,s.id,code,actor.id).run();
 return reply(r.meta.changes?"Indicação registrada para análise. Não gera pontos até ser aprovada.":"Código indisponível, próprio ou indicação já registrada.");
}
export async function syncInviteRoles(env){
 const db=env.DB,rows=(await db.prepare("SELECT s.id store_id,s.guild_id,cfg.role_id,r.inviter_id FROM invite_settings cfg JOIN stores s ON s.id=cfg.store_id JOIN users u ON u.id=s.owner_id JOIN invite_referrals r ON r.store_id=s.id AND r.status='approved' WHERE cfg.enabled=1 AND cfg.role_id IS NOT NULL AND "+eligible+" AND NOT EXISTS(SELECT 1 FROM invite_vip_grants g WHERE g.store_id=s.id AND g.discord_id=r.inviter_id AND g.role_id=cfg.role_id) AND NOT EXISTS(SELECT 1 FROM shield_blacklist b WHERE b.store_id=s.id AND b.discord_id=r.inviter_id) GROUP BY s.id,r.inviter_id HAVING count(*)>=cfg.goal LIMIT 10").all()).results;
 for(const r of rows){try{const token=await botTokenForStore(env,r.store_id);if(!await safeVipRole(token,r.guild_id,r.role_id))continue;const res=await discord(token,"/guilds/"+r.guild_id+"/members/"+r.inviter_id+"/roles/"+r.role_id,"PUT");if(res.ok)await db.prepare("INSERT OR IGNORE INTO invite_vip_grants(store_id,discord_id,role_id) VALUES(?,?,?)").bind(r.store_id,r.inviter_id,r.role_id).run();}catch{}}
}
