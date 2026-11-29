CREATE TABLE IF NOT EXISTS checkout_coupon_quotes (
 channel_id TEXT PRIMARY KEY,
 store_id TEXT NOT NULL REFERENCES stores(id),
 buyer_id TEXT NOT NULL,
 coupon_id TEXT NOT NULL REFERENCES coupons(id)
);
CREATE TABLE IF NOT EXISTS checkout_order_coupons (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 coupon_id TEXT NOT NULL REFERENCES coupons(id),
 subtotal_cents INTEGER NOT NULL,
 discount_cents INTEGER NOT NULL
);
