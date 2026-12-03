import {getSession} from "./auth.js";
import {crmApi} from "./crm.js";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
export const permissions=["sales.read","inventory.read","tickets.read","crm.read","crm.edit","licenses.read","marketing.read"];
const departments=["Comercial","Suporte","Financeiro","Estoque","Marketing","Administração"];
export function normalizeStaff(body){
 const role=typeof body.role_name==="string"?body.role_name.trim():"",department=body.department,p=body.permissions;
 if(!role||role.length>60||!departments.includes(department)||!Array.isArray(p)||p.length>permissions.length||p.some(v=>!permissions.includes(v)))return null;
 const values=[...new Set(p)];if(values.includes("crm.edit")&&!values.includes("crm.read"))return null;
 return {role,department,permissions:values};
}
const eligible="EXISTS(SELECT 1 FROM users u WHERE u.id=s.owner_id AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions sub WHERE sub.user_id=u.id AND sub.status='active' AND (sub.lifetime=1 OR datetime(sub.expires_at)>datetime('now')))))";
const audit=(db,store,actor,action,target=null)=>db.prepare("INSERT INTO staff_audit(id,store_id,actor_id,action,target) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),store,actor,action,target);
const visible=row=>({...row,permissions:JSON.parse(row.permissions_json),permissions_json:undefined});
export async function staffApi(request,env){
 const user=await getSession(request,env);if(!user)return fail("Autenticação necessária.",401);
 const url=new URL(request.url),path=url.pathname,db=env.DB;
 if(!["GET","POST"].includes(request.method))return fail("Método inválido.",405);
 let body={};if(request.method==="POST"){if(request.headers.get("Origin")!==url.origin)return fail("Origem inválida.",403);try{body=await request.json();}catch{return fail("Dados inválidos.");}if(!body||typeof body!=="object")return fail("Dados inválidos.");}
 const id=String(body.store_id||url.searchParams.get("store")||"");
 if(path==="/api/staff/mine"&&request.method==="GET"){
  const rows=(await db.prepare("SELECT s.id store_id,s.name,m.role_name,m.department,m.permissions_json,m.status,m.invite_expires_at FROM store_staff m JOIN stores s ON s.id=m.store_id WHERE "+eligible+" AND ((m.user_id=? AND m.status='active') OR (m.discord_id=? AND m.status='invited' AND datetime(m.invite_expires_at)>datetime('now'))) ORDER BY s.name").bind(user.id,user.discord_id||"").all()).results;
  return json({stores:rows.map(visible)});
 }
 if(path==="/api/staff/accept"&&request.method==="POST"){
  if(!user.discord_id)return fail("Vincule uma conta Discord.",403);
  const result=await db.batch([db.prepare("UPDATE store_staff SET user_id=?,status='active',updated_at=CURRENT_TIMESTAMP WHERE store_id=? AND discord_id=? AND status='invited' AND datetime(invite_expires_at)>datetime('now') AND EXISTS(SELECT 1 FROM stores s WHERE s.id=store_staff.store_id AND "+eligible+")").bind(user.id,id,user.discord_id),db.prepare("INSERT INTO staff_audit(id,store_id,actor_id,action,target) SELECT ?,?,?,'accepted',? WHERE changes()=1").bind(crypto.randomUUID(),id,user.id,user.discord_id)]);
  return result[0].meta.changes?json({success:true}):fail("Convite indisponível.",404);
 }
 if(path.startsWith("/api/staff/manage")){
  const store=await db.prepare("SELECT s.id FROM stores s WHERE s.id=? AND s.owner_id=? AND "+eligible).bind(id,user.id).first();
  if(!store)return fail("Acesso exclusivo do proprietário da loja.",403);
  if(request.method==="GET"&&path==="/api/staff/manage"){
   const rows=(await db.prepare("SELECT discord_id,role_name,department,permissions_json,status,invited_at,invite_expires_at,updated_at FROM store_staff WHERE store_id=? ORDER BY updated_at DESC LIMIT 200").bind(id).all()).results;
   const history=(await db.prepare("SELECT a.action,a.target,a.created_at,u.username FROM staff_audit a JOIN users u ON u.id=a.actor_id WHERE a.store_id=? ORDER BY a.created_at DESC,a.id LIMIT 100").bind(id).all()).results;return json({members:rows.map(visible),history,permissions,departments});
  }
  if(request.method!=="POST"||path!=="/api/staff/manage")return fail("Rota inválida.",404);
  const target=body.discord_id,action=body.action;
  if(typeof target!=="string"||!/^\d{17,22}$/.test(target)||target===user.discord_id||!["invite","edit","suspend","resume","remove"].includes(action))return fail("Funcionário ou ação inválida.");
  let st;
  if(action==="invite"||action==="edit"){
   const n=normalizeStaff(body);if(!n)return fail("Cargo, departamento ou permissões inválidos.");
   if(action==="invite")st=db.prepare("INSERT INTO store_staff(store_id,discord_id,role_name,department,permissions_json,status,invite_expires_at) VALUES(?,?,?,?,?,'invited',datetime('now','+7 days')) ON CONFLICT(store_id,discord_id) DO UPDATE SET user_id=NULL,role_name=excluded.role_name,department=excluded.department,permissions_json=excluded.permissions_json,status='invited',invite_expires_at=excluded.invite_expires_at,updated_at=CURRENT_TIMESTAMP WHERE store_staff.status IN('removed','invited')").bind(id,target,n.role,n.department,JSON.stringify(n.permissions));
   else st=db.prepare("UPDATE store_staff SET role_name=?,department=?,permissions_json=?,updated_at=CURRENT_TIMESTAMP WHERE store_id=? AND discord_id=? AND status IN('active','suspended','invited')").bind(n.role,n.department,JSON.stringify(n.permissions),id,target);
  }else{
   const next={suspend:"suspended",resume:"active",remove:"removed"}[action],from={suspend:"active",resume:"suspended",remove:null}[action];
   st=db.prepare("UPDATE store_staff SET status=?,updated_at=CURRENT_TIMESTAMP WHERE store_id=? AND discord_id=? AND status<>'removed' AND (? IS NULL OR status=?)").bind(next,id,target,from,from);
  }
  const results=await db.batch([st,db.prepare("INSERT INTO staff_audit(id,store_id,actor_id,action,target) SELECT ?,?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),id,user.id,action,target)]);
  return results[0].meta.changes?json({success:true}):fail("Alteração indisponível.",409);
 }
 if(path.startsWith("/api/staff/work/")){
  const module=path.slice("/api/staff/work/".length);
  const required={sales:"sales.read",inventory:"inventory.read",tickets:"tickets.read",crm:request.method==="POST"?"crm.edit":"crm.read",licenses:"licenses.read",marketing:"marketing.read"}[module];
  if(!required||!Object.hasOwn({sales:1,inventory:1,tickets:1,crm:1,licenses:1,marketing:1},module)||request.method==="POST"&&module!=="crm")return fail("Rota inválida.",404);
  const member=await db.prepare("SELECT m.permissions_json FROM store_staff m JOIN stores s ON s.id=m.store_id WHERE m.store_id=? AND m.user_id=? AND m.status='active' AND "+eligible).bind(id,user.id).first();
  if(!member||!JSON.parse(member.permissions_json).includes(required))return fail("Sem permissão.",403);
  await audit(db,id,user.id,"access:"+required).run();
  if(module==="crm"){
   const target=new URL(url.origin+(url.searchParams.has("customer")||request.method==="POST"?"/api/commerce/crm/profile":"/api/commerce/crm"));target.search=url.search;
   return crmApi(new Request(target,{method:request.method}),env,{id},body);
  }
  const queries={sales:"SELECT o.id,o.status,o.total_cents,o.created_at,p.name product_name FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id WHERE o.store_id=? ORDER BY o.created_at DESC LIMIT 100",inventory:"SELECT p.name product_name,v.name variant_name,(SELECT count(*) FROM stock WHERE variant_id=v.id AND status='available') available FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND p.status<>'archived' ORDER BY p.name LIMIT 100",tickets:"SELECT id,subject,status,created_at FROM tickets WHERE store_id=? ORDER BY created_at DESC LIMIT 100",licenses:"SELECT label,key_hint,status,expires_at,device_limit FROM product_licenses WHERE store_id=? ORDER BY created_at DESC LIMIT 100",marketing:"SELECT code,active FROM coupons WHERE store_id=? ORDER BY code LIMIT 100"};
  return json({rows:(await db.prepare(queries[module]).bind(id).all()).results});
 }
 return fail("Rota inválida.",404);
}
