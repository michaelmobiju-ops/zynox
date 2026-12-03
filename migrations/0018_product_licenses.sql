CREATE TABLE IF NOT EXISTS product_licenses(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),label TEXT NOT NULL,key_hash TEXT NOT NULL UNIQUE,key_hint TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','suspended','revoked')),expires_at TEXT,device_limit INTEGER NOT NULL CHECK(device_limit BETWEEN 1 AND 20),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS product_license_store ON product_licenses(store_id,created_at);
CREATE TABLE IF NOT EXISTS product_license_devices(
 license_id TEXT NOT NULL REFERENCES product_licenses(id),device_hash TEXT NOT NULL,activated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(license_id,device_hash)
);
CREATE TABLE IF NOT EXISTS product_license_events(
 id TEXT PRIMARY KEY,license_id TEXT NOT NULL REFERENCES product_licenses(id),action TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS product_license_device_guard BEFORE INSERT ON product_license_devices
WHEN NOT EXISTS(SELECT 1 FROM product_license_devices WHERE license_id=NEW.license_id AND device_hash=NEW.device_hash)
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM product_licenses l WHERE l.id=NEW.license_id AND l.status='active' AND (l.expires_at IS NULL OR datetime(l.expires_at)>datetime('now')) AND (SELECT count(*) FROM product_license_devices WHERE license_id=l.id)<l.device_limit) THEN RAISE(ABORT,'license_device_denied') END;
END;
CREATE TRIGGER IF NOT EXISTS product_license_device_log AFTER INSERT ON product_license_devices
BEGIN INSERT INTO product_license_events(id,license_id,action) VALUES(lower(hex(randomblob(16))),NEW.license_id,'activated'); END;
