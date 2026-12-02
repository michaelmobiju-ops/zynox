CREATE TABLE IF NOT EXISTS reward_settings(store_id TEXT PRIMARY KEY REFERENCES stores(id),enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),points_per_real INTEGER NOT NULL DEFAULT 1 CHECK(points_per_real BETWEEN 1 AND 100),vip_threshold INTEGER NOT NULL DEFAULT 1000 CHECK(vip_threshold>0),started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reward_catalog(id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)));
CREATE TABLE IF NOT EXISTS reward_redemptions(id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),customer_id TEXT NOT NULL REFERENCES customers(id),reward_id TEXT NOT NULL REFERENCES reward_catalog(id),reward_name TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','fulfilled')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reward_ledger(id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),customer_id TEXT NOT NULL REFERENCES customers(id),points INTEGER NOT NULL CHECK(points<>0),kind TEXT NOT NULL CHECK(kind IN('purchase','redeem')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS reward_ledger_customer ON reward_ledger(store_id,customer_id);
CREATE INDEX IF NOT EXISTS reward_redemptions_store ON reward_redemptions(store_id,created_at);
CREATE TRIGGER IF NOT EXISTS reward_purchase_guard BEFORE INSERT ON reward_ledger WHEN NEW.kind='purchase'
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM orders o JOIN reward_settings s ON s.store_id=o.store_id JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id WHERE NEW.id='purchase:'||o.id AND o.store_id=NEW.store_id AND o.customer_id=NEW.customer_id AND o.status IN('paid','delivering','delivered') AND s.enabled=1 AND datetime(o.paid_at)>=datetime(s.started_at) AND NEW.points=CAST(o.total_cents*s.points_per_real/100 AS INTEGER)) THEN RAISE(ABORT,'invalid_reward_purchase') END;
END;
CREATE TRIGGER IF NOT EXISTS reward_redeem_guard BEFORE INSERT ON reward_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM reward_catalog r JOIN reward_settings s ON s.store_id=r.store_id JOIN customers c ON c.id=NEW.customer_id AND c.store_id=r.store_id WHERE r.id=NEW.reward_id AND r.store_id=NEW.store_id AND r.active=1 AND s.enabled=1 AND r.cost=NEW.cost AND r.name=NEW.reward_name AND coalesce((SELECT sum(points) FROM reward_ledger l WHERE l.store_id=NEW.store_id AND l.customer_id=NEW.customer_id),0)>=NEW.cost) THEN RAISE(ABORT,'reward_unavailable') END;
END;
CREATE TRIGGER IF NOT EXISTS reward_redeem_debit AFTER INSERT ON reward_redemptions
BEGIN
 INSERT INTO reward_ledger(id,store_id,customer_id,points,kind) VALUES('redeem:'||NEW.id,NEW.store_id,NEW.customer_id,-NEW.cost,'redeem');
END;
