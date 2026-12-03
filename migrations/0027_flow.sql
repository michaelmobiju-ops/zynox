CREATE TABLE IF NOT EXISTS flow_rules(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,trigger_type TEXT NOT NULL CHECK(trigger_type IN('sale_paid','delivery_completed','low_stock')),threshold INTEGER NOT NULL DEFAULT 0 CHECK(threshold BETWEEN 0 AND 1000000),action_type TEXT NOT NULL CHECK(action_type IN('notification','discord')),channel_id TEXT,template TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,enabled_since TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_scan TEXT
);
CREATE INDEX IF NOT EXISTS flow_rules_scan ON flow_rules(enabled,last_scan);
CREATE TRIGGER IF NOT EXISTS flow_rule_limit BEFORE INSERT ON flow_rules WHEN (SELECT count(*) FROM flow_rules WHERE store_id=NEW.store_id)>=20
BEGIN SELECT RAISE(ABORT,'flow_rule_limit'); END;
CREATE TABLE IF NOT EXISTS flow_runs(
 id TEXT PRIMARY KEY,rule_id TEXT NOT NULL REFERENCES flow_rules(id),event_key TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('running','success','failed','uncertain')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,finished_at TEXT,UNIQUE(rule_id,event_key)
);
CREATE INDEX IF NOT EXISTS flow_runs_rule ON flow_runs(rule_id,created_at);
