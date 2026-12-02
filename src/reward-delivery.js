import {botTokenForStore} from "./custom-bots.js";
import {decryptStock} from "./payment-webhook.js";
export async function deliverRewards(env){
 const db=env.DB;
 const rows=(await db.prepare("SELECT r.id,r.store_id,r.stock_id,r.reward_name,c.discord_id,st.variant_id,st.key_encrypted FROM reward_redemptions r JOIN customers c ON c.id=r.customer_id AND c.store_id=r.store_id JOIN stock st ON st.id=r.stock_id WHERE r.status='pending' AND r.delivery_state='queued' AND st.status='reserved' ORDER BY r.created_at,r.id LIMIT 10").all()).results;
 for(const r of rows){
  let attempted=false,claimed=false;
  try{
   const token=await botTokenForStore(env,r.store_id);if(!token||!env.STOCK_ENCRYPTION_KEY)continue;
   const value=await decryptStock(r.key_encrypted,r.variant_id,env.STOCK_ENCRYPTION_KEY);
   const lock=await db.prepare("UPDATE reward_redemptions SET delivery_state='sending' WHERE id=? AND delivery_state='queued' AND status='pending'").bind(r.id).run();if(!lock.meta.changes)continue;claimed=true;
   const headers={Authorization:"Bot "+token,"Content-Type":"application/json"};
   const dm=await fetch("https://discord.com/api/v10/users/@me/channels",{method:"POST",headers,body:JSON.stringify({recipient_id:r.discord_id}),signal:AbortSignal.timeout(5000)});
   if(!dm.ok)throw Error("dm");const channel=await dm.json();if(!/^\d{17,22}$/.test(channel.id||""))throw Error("channel");
   const nonce=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("reward:"+r.id))),b=>b.toString(16).padStart(2,"0")).join("").slice(0,24);
   attempted=true;
   const sent=await fetch("https://discord.com/api/v10/channels/"+channel.id+"/messages",{method:"POST",headers,body:JSON.stringify({content:"Recompensa resgatada!\n"+r.reward_name+"\nSua key: "+value,nonce,enforce_nonce:true,allowed_mentions:{parse:[]}}),signal:AbortSignal.timeout(5000)});
   if(!sent.ok){if(sent.status>=400&&sent.status<500)attempted=false;throw Error("send");}
   await db.batch([db.prepare("UPDATE stock SET status='sold',reserved_until=NULL WHERE id=? AND status='reserved'").bind(r.stock_id),db.prepare("UPDATE reward_redemptions SET delivery_state='sent',status='fulfilled' WHERE id=? AND delivery_state='sending'").bind(r.id)]);
  }catch{if(claimed)await db.prepare("UPDATE reward_redemptions SET delivery_state=? WHERE id=? AND delivery_state='sending'").bind(attempted?"review":"queued",r.id).run();console.warn("reward_delivery_failed",{id:r.id});}
 }
}
