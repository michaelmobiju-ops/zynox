ALTER TABLE coupon_redemptions ADD COLUMN released_at TEXT;
DROP TRIGGER IF EXISTS coupon_redemption_guard;
CREATE TRIGGER IF NOT EXISTS coupon_redemption_guard BEFORE INSERT ON coupon_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM orders o JOIN variants v ON v.id=o.variant_id
 JOIN coupons c ON c.id=NEW.coupon_id AND c.store_id=o.store_id AND (c.product_id=v.product_id OR c.all_products=1)
 WHERE o.id=NEW.order_id AND o.status='pending' AND o.quantity=1
 AND o.total_cents=v.price_cents AND NEW.original_cents=v.price_cents
 AND c.active=1 AND (c.fixed_cents IS NOT NULL OR c.discount BETWEEN 1 AND 99)
 AND (c.expires_at IS NULL OR datetime(c.expires_at)>datetime('now'))
 AND (c.max_uses IS NULL OR coalesce(c.uses,0)<c.max_uses)
 AND (c.per_customer_limit IS NULL OR (SELECT count(*) FROM coupon_redemptions r JOIN orders prior ON prior.id=r.order_id WHERE r.released_at IS NULL AND r.coupon_id=c.id AND prior.customer_id=o.customer_id AND prior.store_id=o.store_id)<c.per_customer_limit)
 AND NEW.discount_cents=min(v.price_cents-1,coalesce(c.fixed_cents,CAST(v.price_cents*c.discount/100 AS INTEGER)))
 AND NEW.discount_cents>0
 ) THEN RAISE(ABORT,'coupon_unavailable') END;
END;
CREATE TRIGGER IF NOT EXISTS coupon_release_guard BEFORE UPDATE OF released_at ON coupon_redemptions
WHEN NEW.released_at IS NOT OLD.released_at
BEGIN
 SELECT CASE WHEN OLD.released_at IS NOT NULL OR NEW.released_at IS NULL OR NOT EXISTS(
 SELECT 1 FROM orders o WHERE o.id=OLD.order_id AND o.status='expired'
 AND NOT EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id)
 ) THEN RAISE(ABORT,'coupon_release_unsafe') END;
END;
CREATE TRIGGER IF NOT EXISTS coupon_release_apply AFTER UPDATE OF released_at ON coupon_redemptions
WHEN OLD.released_at IS NULL AND NEW.released_at IS NOT NULL
BEGIN
 UPDATE coupons SET uses=max(0,coalesce(uses,0)-1) WHERE id=OLD.coupon_id;
END;
