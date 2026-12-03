CREATE TABLE IF NOT EXISTS store_backup_settings(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),last_auto_at TEXT
);
CREATE TABLE IF NOT EXISTS store_backups(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),kind TEXT NOT NULL CHECK(kind IN('manual','automatic','pre_restore')),ciphertext TEXT NOT NULL,size_bytes INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS store_backups_age ON store_backups(store_id,created_at);
CREATE INDEX IF NOT EXISTS store_backups_auto ON store_backup_settings(enabled,last_auto_at);
CREATE TRIGGER IF NOT EXISTS store_backup_cap BEFORE INSERT ON store_backups WHEN (SELECT count(*) FROM store_backups WHERE store_id=NEW.store_id)>=30
BEGIN SELECT RAISE(ABORT,'backup_limit'); END;
