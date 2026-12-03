const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
export const validDiscordId=id=>typeof id==="string"&&/^\d{17,22}$/.test(id);
export function validShieldSettings(b){return !!b&&Number.isInteger(b.attempt_limit)&&b.attempt_limit>=1&&b.attempt_limit<=30&&Number.isInteger(b.pending_limit)&&b.pending_limit>=1&&b.pending_limit<=20;}
export async function shieldEvent(db,store,discord,reason){
 await db.prepare("INSERT INTO shield_events(id,store_id,discord_id,reason) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM shield_events WHERE store_id=? AND discord_id=? AND reason=? AND datetime(created_at)>datetime('now','-5 minutes'))").bind(crypto.randomUUID(),store,discord,reason,store,discord,reason).run();
}
export async function shieldCheck(db,store,discord,checkout=false){
 if(!validDiscordId(discord))return "identity";
 if(await db.prepare("SELECT 1 FROM shield_blacklist WHERE store_id=? AND discord_id=?").bind(store,discord).first()){await shieldEvent(db,store,discord,"blacklist");return "blacklist";}
 if(!checkout)return null;
 const window=Math.floor(Date.now()/600000);
 const result=await db.prepare("INSERT INTO shield_attempts(store_id,discord_id,window,total) VALUES(?,?,?,1) ON CONFLICT(store_id,discord_id,window) DO UPDATE SET total=total+1 WHERE total<COALESCE((SELECT attempt_limit FROM shield_settings WHERE store_id=excluded.store_id),8) RETURNING total").bind(store,discord,window).first();
 if(!result){await shieldEvent(db,store,discord,"attempt_limit");return "attempt_limit";}
 return null;
}
export async function shieldApi(request,env,store,body){
 const db=env.DB,id=store.id;
 if(request.method==="GET"){
  const settings=await db.prepare("SELECT attempt_limit,pending_limit FROM shield_settings WHERE store_id=?").bind(id).first()||{attempt_limit:8,pending_limit:3};
  const blacklist=(await db.prepare("SELECT discord_id,reason,created_at FROM shield_blacklist WHERE store_id=? ORDER BY created_at DESC LIMIT 500").bind(id).all()).results;
  const events=(await db.prepare("SELECT discord_id,reason,created_at FROM shield_events WHERE store_id=? ORDER BY created_at DESC LIMIT 100").bind(id).all()).results;
  return json({settings,blacklist,events});
 }
 if(request.method!=="POST"||!body)return fail("Dados inválidos.");
 if(body.action==="settings"){
  if(!validShieldSettings(body))return fail("Limites inválidos.");
  await db.prepare("INSERT INTO shield_settings(store_id,attempt_limit,pending_limit) VALUES(?,?,?) ON CONFLICT(store_id) DO UPDATE SET attempt_limit=excluded.attempt_limit,pending_limit=excluded.pending_limit,updated_at=CURRENT_TIMESTAMP").bind(id,body.attempt_limit,body.pending_limit).run();return json({success:true});
 }
 if(!validDiscordId(body.discord_id))return fail("ID Discord inválido.");
 if(body.action==="block"){
  const reason=typeof body.reason==="string"?body.reason.trim():"";if(!reason||reason.length>200)return fail("Informe um motivo de até 200 caracteres.");
  await db.prepare("INSERT INTO shield_blacklist(store_id,discord_id,reason) VALUES(?,?,?) ON CONFLICT(store_id,discord_id) DO UPDATE SET reason=excluded.reason").bind(id,body.discord_id,reason).run();return json({success:true});
 }
 if(body.action==="unblock"){await db.prepare("DELETE FROM shield_blacklist WHERE store_id=? AND discord_id=?").bind(id,body.discord_id).run();return json({success:true});}
 return fail("Ação inválida.");
}
export async function cleanShield(env){
 await env.DB.batch([env.DB.prepare("DELETE FROM shield_attempts WHERE window<?").bind(Math.floor(Date.now()/600000)-144),env.DB.prepare("DELETE FROM shield_events WHERE id IN(SELECT id FROM shield_events WHERE datetime(created_at)<datetime('now','-30 days') LIMIT 500)")]);
}
