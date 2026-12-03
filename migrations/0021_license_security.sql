CREATE TABLE IF NOT EXISTS license_validation_minutes(
 store_id TEXT NOT NULL REFERENCES stores(id),minute INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,denied INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(store_id,minute)
);
CREATE INDEX IF NOT EXISTS license_validation_minutes_age ON license_validation_minutes(minute);
CREATE TABLE IF NOT EXISTS license_validation_denials(
 store_id TEXT NOT NULL REFERENCES stores(id),minute INTEGER NOT NULL,reason TEXT NOT NULL,total INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(store_id,minute,reason)
);
CREATE INDEX IF NOT EXISTS license_validation_denials_age ON license_validation_denials(minute);
CREATE INDEX IF NOT EXISTS product_licenses_expiry ON product_licenses(status,expires_at);
