CREATE INDEX IF NOT EXISTS analytics_orders_paid ON orders(store_id,paid_at);
CREATE INDEX IF NOT EXISTS analytics_orders_created ON orders(store_id,created_at);
