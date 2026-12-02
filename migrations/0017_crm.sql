CREATE TABLE IF NOT EXISTS crm_profiles (
 store_id TEXT NOT NULL REFERENCES stores(id),
 customer_id TEXT NOT NULL REFERENCES customers(id),
 tags_json TEXT NOT NULL DEFAULT '[]',
 notes TEXT NOT NULL DEFAULT '',
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(store_id,customer_id)
);
CREATE INDEX IF NOT EXISTS crm_orders_customer ON orders(store_id,customer_id,status,paid_at);
CREATE TRIGGER IF NOT EXISTS crm_profile_store_guard BEFORE INSERT ON crm_profiles
WHEN NOT EXISTS(SELECT 1 FROM customers WHERE id=NEW.customer_id AND store_id=NEW.store_id)
BEGIN SELECT RAISE(ABORT,'crm_customer_scope'); END;
