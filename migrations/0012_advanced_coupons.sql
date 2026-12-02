ALTER TABLE coupons ADD COLUMN fixed_cents INTEGER CHECK(fixed_cents IS NULL OR fixed_cents BETWEEN 1 AND 100000000);
ALTER TABLE coupons ADD COLUMN per_customer_limit INTEGER CHECK(per_customer_limit IS NULL OR per_customer_limit BETWEEN 1 AND 1000000);
ALTER TABLE coupons ADD COLUMN all_products INTEGER NOT NULL DEFAULT 0 CHECK(all_products IN (0,1));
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
 AND (c.per_customer_limit IS NULL OR (SELECT count(*) FROM coupon_redemptions r JOIN orders prior ON prior.id=r.order_id WHERE r.coupon_id=c.id AND prior.customer_id=o.customer_id AND prior.store_id=o.store_id)<c.per_customer_limit)
 AND NEW.discount_cents=min(v.price_cents-1,coalesce(c.fixed_cents,CAST(v.price_cents*c.discount/100 AS INTEGER)))
 AND NEW.discount_cents>0
 ) THEN RAISE(ABORT,'coupon_unavailable') END;
END;
