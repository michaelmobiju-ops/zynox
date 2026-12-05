import {deliver} from "./payment-webhook.js";

// Recover only confirmed, orders of up to ten units with a known unsent delivery.
// Never unlock delivering orders: Discord may already have accepted the message.
export async function recoverPaidOrders(env,{deliverOrder=deliver}={}){
 const rows=(await env.DB.prepare(`SELECT o.id FROM orders o
 WHERE o.status='paid' AND o.delivered_at IS NULL AND o.quantity BETWEEN 1 AND 10
 AND o.paid_at IS NOT NULL AND datetime(o.paid_at) <= datetime('now','-5 minutes')
 AND datetime(o.paid_at) >= datetime('now','-24 hours')
 AND (EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id AND m.store_id=o.store_id AND m.status='confirmed' AND m.amount_cents=o.total_cents)
 OR EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='paid' AND p.amount_cents=o.total_cents))
 ORDER BY o.paid_at ASC,o.id LIMIT 10`).all()).results||[];
 const stats={selected:rows.length,delivered:0,pending:0,errors:0};
 for(const row of rows){
  try{if(await deliverOrder(env,row.id)==="delivered")stats.delivered++;else stats.pending++;}
  catch{stats.errors++;console.warn("delivery_recovery_failed",{order_id:row.id});}
 }
 console.info("delivery_recovery",stats);
 return stats;
}
