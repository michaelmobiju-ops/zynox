const plans=["starter","pro","premium","staff","global"];
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export function validStudioLimits(rows){
 if(!Array.isArray(rows)||rows.length!==plans.length)return false;
 return plans.every(p=>rows.filter(r=>r?.plan===p).length===1)&&rows.every(r=>Number.isInteger(r.images)&&r.images>=0&&r.images<=1000&&Number.isInteger(r.ideas)&&r.ideas>=0&&r.ideas<=5000&&typeof r.unlimited==="boolean"&&(["premium","staff"].includes(r.plan)?r.unlimited:["starter","pro"].includes(r.plan)?!r.unlimited:true));
}
export async function studioLimitsApi(request,env,user,body){
 if(user.role!=="owner")return json({error:"Acesso exclusivo do dono."},403);
 const db=env.DB;
 if(request.method==="GET"){
  const limits=(await db.prepare("SELECT plan,images,ideas,unlimited FROM studio_plan_limits").all()).results;
  const day=new Date().toISOString().slice(0,10),usage=(await db.prepare("SELECT mode,count(*) total FROM studio_usage WHERE day=? GROUP BY mode").bind(day).all()).results;
  return json({limits,usage});
 }
 if(request.method!=="POST")return json({error:"Método inválido."},405);
 if(!validStudioLimits(body?.limits))return json({error:"Limites inválidos."},400);
 await db.batch([...body.limits.map(r=>db.prepare("INSERT INTO studio_plan_limits(plan,images,ideas,unlimited) VALUES(?,?,?,?) ON CONFLICT(plan) DO UPDATE SET images=excluded.images,ideas=excluded.ideas,unlimited=excluded.unlimited").bind(r.plan,r.images,r.ideas,r.unlimited?1:0)),db.prepare("INSERT INTO audit_logs(id,user_id,action,details) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,"STUDIO_LIMITS_UPDATED",JSON.stringify(body.limits))]);
 return json({success:true});
}
