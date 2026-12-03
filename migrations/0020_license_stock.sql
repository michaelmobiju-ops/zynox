CREATE TABLE IF NOT EXISTS product_license_stock(
 license_id TEXT PRIMARY KEY REFERENCES product_licenses(id),stock_id TEXT NOT NULL UNIQUE REFERENCES stock(id)
);
CREATE TRIGGER IF NOT EXISTS license_stock_scope BEFORE INSERT ON product_license_stock
WHEN NOT EXISTS(SELECT 1 FROM product_licenses l JOIN stock st ON st.id=NEW.stock_id JOIN variants v ON v.id=st.variant_id JOIN products p ON p.id=v.product_id WHERE l.id=NEW.license_id AND l.store_id=p.store_id AND v.infinite_stock=0 AND st.status='available' AND l.account_hash IS NULL)
BEGIN SELECT RAISE(ABORT,'license_stock_scope'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_key_guard BEFORE UPDATE OF key_encrypted,key_fingerprint,variant_id ON stock
WHEN EXISTS(SELECT 1 FROM product_license_stock WHERE stock_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'managed_license_stock'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_delete_guard BEFORE DELETE ON stock
WHEN EXISTS(SELECT 1 FROM product_license_stock WHERE stock_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'managed_license_stock'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_activation_guard BEFORE UPDATE OF account_hash ON product_licenses
WHEN OLD.account_hash IS NULL AND NEW.account_hash IS NOT NULL AND EXISTS(SELECT 1 FROM product_license_stock ls JOIN stock st ON st.id=ls.stock_id WHERE ls.license_id=OLD.id AND st.status<>'sold')
BEGIN SELECT RAISE(ABORT,'license_not_delivered'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_sale_guard BEFORE UPDATE OF status ON stock
WHEN OLD.status='available' AND NEW.status IN('reserved','sold') AND EXISTS(SELECT 1 FROM product_license_stock ls JOIN product_licenses l ON l.id=ls.license_id WHERE ls.stock_id=OLD.id AND (l.status<>'active' OR (l.expires_at IS NOT NULL AND datetime(l.expires_at)<=datetime('now'))))
BEGIN SELECT RAISE(ABORT,'license_unavailable'); END;
