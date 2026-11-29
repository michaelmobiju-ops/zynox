export function discountAmount(subtotal,percent){return Math.min(Math.max(0,subtotal-1),Math.floor(subtotal*percent/100));}
export async function couponTables(db){try{await db.prepare("SELECT 1 FROM checkout_coupon_quotes LIMIT 1").first();await db.prepare("SELECT 1 FROM checkout_order_coupons LIMIT 1").first();return true;}catch{return false;}}
export const validCoupon="c.active=1 AND (c.max_uses IS NULL OR c.uses<c.max_uses) AND (c.expires_at IS NULL OR datetime(c.expires_at)>datetime('now'))";
