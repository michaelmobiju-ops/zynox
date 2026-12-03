CREATE TABLE IF NOT EXISTS store_staff(
 store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,user_id TEXT REFERENCES users(id),role_name TEXT NOT NULL,department TEXT NOT NULL,permissions_json TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('invited','active','suspended','removed')),invited_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,invite_expires_at TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(store_id,discord_id)
);
CREATE INDEX IF NOT EXISTS staff_user ON store_staff(user_id,status);
CREATE INDEX IF NOT EXISTS staff_discord ON store_staff(discord_id,status);
CREATE TABLE IF NOT EXISTS staff_audit(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),actor_id TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,target TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS staff_audit_store ON staff_audit(store_id,created_at);
