// Only expire reservations for which no payment record exists.
export async function releaseExpiredCoupons(env){
 const result=await env.DB.batch([
  env.DB.prepare("UPDATE orders SET status='expired' WHERE id IN (SELECT o.id FROM orders o JOIN coupon_redemptions r ON r.order_id=o.id WHERE o.status='pending' AND r.released_at IS NULL AND datetime(o.created_at,'+10 minutes')<=datetime('now') AND NOT EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id) AND NOT EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id) LIMIT 100)"),
  env.DB.prepare("UPDATE coupon_redemptions SET released_at=datetime('now') WHERE order_id IN (SELECT o.id FROM orders o JOIN coupon_redemptions r ON r.order_id=o.id WHERE o.status='expired' AND r.released_at IS NULL AND NOT EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id) AND NOT EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id) LIMIT 100)"),
  env.DB.prepare("UPDATE stock SET status='available',reserved_until=NULL WHERE status='reserved' AND reserved_until<=datetime('now') AND id IN (SELECT os.stock_id FROM order_stock os JOIN coupon_redemptions r ON r.order_id=os.order_id WHERE r.released_at IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM order_stock os JOIN orders o ON o.id=os.order_id WHERE os.stock_id=stock.id AND o.status IN ('pending','paid','delivering','delivered'))")
 ]);
 console.info("coupon_reservations_released",{expired:result[0].meta.changes,released:result[1].meta.changes});
}
