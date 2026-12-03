ALTER TABLE product_licenses ADD COLUMN account_hash TEXT;
CREATE TABLE IF NOT EXISTS product_license_api_credentials(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),token_hash TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS product_license_account_immutable BEFORE UPDATE OF account_hash ON product_licenses
WHEN OLD.account_hash IS NOT NULL AND NEW.account_hash IS NOT OLD.account_hash
BEGIN SELECT RAISE(ABORT,'license_account_immutable'); END;
CREATE TRIGGER IF NOT EXISTS product_license_account_log AFTER UPDATE OF account_hash ON product_licenses
WHEN OLD.account_hash IS NULL AND NEW.account_hash IS NOT NULL
BEGIN INSERT INTO product_license_events(id,license_id,action) VALUES(lower(hex(randomblob(16))),NEW.id,'account_bound'); END;
