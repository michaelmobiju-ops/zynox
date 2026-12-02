import {botTokenForStore} from "./custom-bots.js";
const snow=x=>/^\d{17,22}$/.test(String(x||""));
export async function safeVipRole(token,guild,role,request=fetch){
 if(!token||!snow(guild)||!snow(role)||guild===role)return false;
 const res=await request("https://discord.com/api/v10/guilds/"+guild+"/roles",{headers:{Authorization:"Bot "+token},signal:AbortSignal.timeout(5000)});
 if(!res.ok)return false;
 const roles=await res.json(),r=roles.find(x=>x.id===role);
 return !!r&&!r.managed&&String(r.permissions)==="0";
}
export async function syncVipRoles(env){
 const db=env.DB;
 const rows=(await db.prepare("SELECT s.id store_id,s.guild_id,c.id customer_id,c.discord_id,rs.vip_role_id FROM reward_settings rs JOIN stores s ON s.id=rs.store_id JOIN customers c ON c.store_id=s.id WHERE rs.enabled=1 AND rs.vip_role_id IS NOT NULL AND (SELECT coalesce(sum(points),0) FROM reward_ledger WHERE store_id=s.id AND customer_id=c.id AND kind='purchase')>=rs.vip_threshold AND NOT EXISTS(SELECT 1 FROM reward_vip_grants g WHERE g.store_id=s.id AND g.customer_id=c.id AND g.role_id=rs.vip_role_id) LIMIT 10").all()).results;
 for(const r of rows){try{
  const token=await botTokenForStore(env,r.store_id);
  if(!snow(r.discord_id)||!await safeVipRole(token,r.guild_id,r.vip_role_id))continue;
  const res=await fetch("https://discord.com/api/v10/guilds/"+r.guild_id+"/members/"+r.discord_id+"/roles/"+r.vip_role_id,{method:"PUT",headers:{Authorization:"Bot "+token},signal:AbortSignal.timeout(5000)});
  if(res.ok)await db.prepare("INSERT OR IGNORE INTO reward_vip_grants(store_id,customer_id,role_id) VALUES(?,?,?)").bind(r.store_id,r.customer_id,r.vip_role_id).run();
 }catch{console.warn("reward_vip_failed",{store_id:r.store_id});}}
}
