CREATE TABLE IF NOT EXISTS shield_settings(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),attempt_limit INTEGER NOT NULL DEFAULT 8 CHECK(attempt_limit BETWEEN 1 AND 30),pending_limit INTEGER NOT NULL DEFAULT 3 CHECK(pending_limit BETWEEN 1 AND 20),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS shield_blacklist(
 store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(store_id,discord_id)
);
CREATE TABLE IF NOT EXISTS shield_attempts(
 store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,window INTEGER NOT NULL,total INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(store_id,discord_id,window)
);
CREATE INDEX IF NOT EXISTS shield_attempts_age ON shield_attempts(window);
CREATE TABLE IF NOT EXISTS shield_events(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS shield_events_store ON shield_events(store_id,created_at);
CREATE INDEX IF NOT EXISTS shield_events_age ON shield_events(created_at);
CREATE TRIGGER IF NOT EXISTS shield_order_guard BEFORE INSERT ON orders
WHEN NEW.status='pending'
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM customers c JOIN shield_blacklist b ON b.store_id=c.store_id AND b.discord_id=c.discord_id WHERE c.id=NEW.customer_id AND c.store_id=NEW.store_id) THEN RAISE(ABORT,'shield_blocked') END;
 SELECT CASE WHEN (SELECT count(*) FROM orders o WHERE o.store_id=NEW.store_id AND o.customer_id=NEW.customer_id AND o.status='pending' AND (datetime(o.created_at)>datetime('now','-10 minutes') OR EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id AND m.status='pending') OR EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='pending')))>=COALESCE((SELECT pending_limit FROM shield_settings WHERE store_id=NEW.store_id),3) AND NOT EXISTS(SELECT 1 FROM orders WHERE id=NEW.id) THEN RAISE(ABORT,'shield_pending_limit') END;
END;
