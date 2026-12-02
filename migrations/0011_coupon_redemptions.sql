-- Coupon redemption and atomic order-price enforcement.
CREATE TABLE IF NOT EXISTS coupon_redemptions (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 coupon_id TEXT NOT NULL REFERENCES coupons(id),
 original_cents INTEGER NOT NULL,
 discount_cents INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id);
CREATE TRIGGER IF NOT EXISTS coupon_redemption_guard BEFORE INSERT ON coupon_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM orders o JOIN variants v ON v.id=o.variant_id
 JOIN coupons c ON c.id=NEW.coupon_id AND c.store_id=o.store_id AND c.product_id=v.product_id
 WHERE o.id=NEW.order_id AND o.status='pending' AND o.quantity=1
 AND o.total_cents=v.price_cents AND NEW.original_cents=v.price_cents
 AND c.active=1 AND c.discount BETWEEN 1 AND 99
 AND (c.expires_at IS NULL OR datetime(c.expires_at)>datetime('now'))
 AND (c.max_uses IS NULL OR coalesce(c.uses,0)<c.max_uses)
 AND NEW.discount_cents=min(v.price_cents-1,CAST(v.price_cents*c.discount/100 AS INTEGER))
 AND NEW.discount_cents>0
 ) THEN RAISE(ABORT,'coupon_unavailable') END;
END;
CREATE TRIGGER IF NOT EXISTS coupon_redemption_apply AFTER INSERT ON coupon_redemptions
BEGIN
 UPDATE coupons SET uses=coalesce(uses,0)+1 WHERE id=NEW.coupon_id;
 UPDATE orders SET total_cents=NEW.original_cents-NEW.discount_cents WHERE id=NEW.order_id;
END;
