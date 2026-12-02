// Operational probes: never return credentials or upstream response bodies.
export async function checkServices(env,{request=fetch,clock=Date.now}={}){
 const checked_at=new Date(clock()).toISOString();
 async function probe(name,fn){
  const start=clock();
  try{const status=await fn();return {name,status,latency_ms:Math.max(0,clock()-start)};}
  catch{return {name,status:"unavailable",latency_ms:Math.max(0,clock()-start)};}
 }
 const services=await Promise.all([
  probe("database",async()=>{const row=await env.DB.prepare("SELECT 1 AS ok").first();return row?.ok===1?"operational":"unavailable";}),
  probe("discord_rest",async()=>{
   if(!env.DISCORD_BOT_TOKEN)return "not_configured";
   const res=await request("https://discord.com/api/v10/users/@me",{headers:{Authorization:"Bot "+env.DISCORD_BOT_TOKEN},signal:AbortSignal.timeout(5000)});
   if(res.status===429)return "rate_limited";
   if(res.status===401||res.status===403)return "authentication_failed";
   return res.ok?"operational":"unavailable";
  }),
  probe("assets",async()=>{const res=await env.ASSETS.fetch(new Request("https://zynox.internal/index.html"));return res.ok?"operational":"unavailable";})
 ]);
 return {checked_at,status:services.every(s=>s.status==="operational")?"operational":"degraded",services};
}
export async function recordHealth(env){
 const result=await checkServices(env);
 if(result.status==="operational")console.info("zynox_health",JSON.stringify(result));
 else console.warn("zynox_health",JSON.stringify(result));
 return result;
}
