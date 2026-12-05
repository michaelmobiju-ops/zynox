import {deliver} from "./payment-webhook.js";
const confirmed="(EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id AND m.store_id=o.store_id AND m.status='confirmed' AND m.amount_cents=o.total_cents) OR EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='paid' AND p.amount_cents=o.total_cents))";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function deliveryCenter(request,env,store,body,{deliverOrder=deliver}={}){
 const url=new URL(request.url);
 if(request.method==="GET"&&url.pathname==="/api/commerce/deliveries"){
  const stats=await env.DB.prepare("SELECT count(CASE WHEN status='paid' THEN 1 END) AS pending,count(CASE WHEN status='delivering' THEN 1 END) AS review,count(CASE WHEN status='delivered' THEN 1 END) AS delivered FROM orders WHERE store_id=?").bind(store.id).first();
  const rows=(await env.DB.prepare("SELECT o.id,o.status,o.quantity,o.paid_at,o.delivered_at,p.name AS product_name,v.name AS variant_name,c.username,CASE WHEN o.status='paid' AND o.delivered_at IS NULL AND o.quantity BETWEEN 1 AND 10 AND "+confirmed+" THEN 1 ELSE 0 END AS can_retry FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id JOIN customers c ON c.id=o.customer_id WHERE o.store_id=? AND o.status IN ('paid','delivering','delivered') ORDER BY o.paid_at DESC,o.id LIMIT 100").bind(store.id).all()).results;
  return json({stats,rows});
 }
 if(request.method==="POST"&&url.pathname==="/api/commerce/deliveries/retry"){
  const id=typeof body.order_id==="string"?body.order_id:"";
  if(!id||id.length>128)return json({error:"Pedido inválido."},400);
  const row=await env.DB.prepare("SELECT o.id,o.status,o.quantity,o.delivered_at,"+confirmed+" AS confirmed FROM orders o WHERE o.id=? AND o.store_id=?").bind(id,store.id).first();
  if(!row)return json({error:"Pedido não encontrado."},404);
  if(row.status!=="paid"||row.delivered_at||(!Number.isInteger(row.quantity)||row.quantity<1||row.quantity>10)||!row.confirmed)return json({error:"Pedido não elegível para reenvio seguro."},409);
  let result;try{result=await deliverOrder(env,id);}catch{console.warn("manual_delivery_retry_failed",{order_id:id});return json({error:"Não foi possível concluir a entrega."},502);}
  return json({delivery:result});
 }
 return json({error:"Método ou rota inválida."},405);
}
