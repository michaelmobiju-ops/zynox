const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export const planIds=["starter","pro","premium"];
export const modules=["analytics","marketing","flow","marketplace","api","backup","migration","branding","giveaways","invites"];
export function normalizePlan(b){
 if(!b||!planIds.includes(b.plan)||typeof b.name!=="string"||!b.name.trim()||b.name.length>40||typeof b.description!=="string"||!b.description.trim()||b.description.length>300||!Array.isArray(b.benefits)||b.benefits.length>15||b.benefits.some(x=>typeof x!=="string"||!x.trim()||x.length>160)||!Array.isArray(b.prices_cents)||b.prices_cents.length!==6||b.prices_cents.some(x=>!Number.isInteger(x)||x<0||x>100000000))return null;
 if(![[b.store_limit,10000],[b.product_limit,100000]].every(([x,max])=>x===null||Number.isInteger(x)&&x>=1&&x<=max))return null;
 if(!b.management_modules||typeof b.management_modules!=="object"||Array.isArray(b.management_modules)||Object.keys(b.management_modules).some(k=>!modules.includes(k)||typeof b.management_modules[k]!=="boolean"))return null;
 return {...b,name:b.name.trim(),description:b.description.trim(),benefits:b.benefits.map(x=>x.trim())};
}
export async function listPlans(env){
 const rows=(await env.DB.prepare("SELECT * FROM plan_catalog ORDER BY CASE plan WHEN 'starter' THEN 1 WHEN 'pro' THEN 2 ELSE 3 END").all()).results;
 return rows.map(r=>({...r,benefits:JSON.parse(r.benefits),prices_cents:JSON.parse(r.prices_cents),management_modules:JSON.parse(r.management_modules)}));
}
export async function publicPlans(request,env){
 if(request.method!=="GET")return json({error:"Método inválido."},405);
 const plans=await listPlans(env),limits=(await env.DB.prepare("SELECT plan,images,ideas,unlimited FROM studio_plan_limits WHERE plan IN('starter','pro','premium')").all()).results;
 return json({plans:plans.map(p=>({...p,studio:limits.find(l=>l.plan===p.plan)||null})),checkout_available:false});
}
export async function plansControl(request,env,user,body){
 if(user.role!=="owner")return json({error:"Acesso exclusivo do dono."},403);
 if(request.method==="GET")return json({plans:await listPlans(env),modules});
 if(request.method!=="POST")return json({error:"Método inválido."},405);
 const b=normalizePlan(body);if(!b)return json({error:"Configuração inválida."},400);
 await env.DB.batch([env.DB.prepare("UPDATE plan_catalog SET name=?,description=?,benefits=?,prices_cents=?,store_limit=?,product_limit=?,management_modules=?,updated_at=CURRENT_TIMESTAMP WHERE plan=?").bind(b.name,b.description,JSON.stringify(b.benefits),JSON.stringify(b.prices_cents),b.store_limit,b.product_limit,JSON.stringify(b.management_modules),b.plan),env.DB.prepare("INSERT INTO audit_logs(id,user_id,action,details) VALUES(?,?,'PLAN_UPDATED',?)").bind(crypto.randomUUID(),user.id,JSON.stringify({plan:b.plan,name:b.name,store_limit:b.store_limit,product_limit:b.product_limit,management_modules:b.management_modules,prices_cents:b.prices_cents}))]);
 return json({success:true});
}
export async function managementAllowed(env,user,path){
 if(user.role!=="subscriber")return true;
 const module=path.split("/")[3];if(!modules.includes(module))return true;
 const row=await env.DB.prepare("SELECT p.management_modules FROM subscriptions s JOIN plan_catalog p ON p.plan=s.plan WHERE s.user_id=? AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))").bind(user.id).first();
 return !!row&&JSON.parse(row.management_modules)[module]!==false;
}
