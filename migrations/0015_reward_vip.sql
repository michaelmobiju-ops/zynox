ALTER TABLE reward_settings ADD COLUMN vip_role_id TEXT;
CREATE TABLE IF NOT EXISTS reward_vip_grants(store_id TEXT NOT NULL REFERENCES stores(id),customer_id TEXT NOT NULL REFERENCES customers(id),role_id TEXT NOT NULL,PRIMARY KEY(store_id,customer_id,role_id));
