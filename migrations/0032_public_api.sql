CREATE TABLE IF NOT EXISTS api_credentials(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,token_hint TEXT NOT NULL,scopes TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,revoked_at TEXT,last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS api_credentials_store ON api_credentials(store_id,created_at);
CREATE TRIGGER IF NOT EXISTS api_credential_cap BEFORE INSERT ON api_credentials WHEN (SELECT count(*) FROM api_credentials WHERE store_id=NEW.store_id AND revoked_at IS NULL)>=10 BEGIN SELECT RAISE(ABORT,'api_credential_cap'); END;
CREATE TABLE IF NOT EXISTS api_rate(
 store_id TEXT NOT NULL REFERENCES stores(id),minute INTEGER NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(store_id,minute)
);
CREATE INDEX IF NOT EXISTS api_rate_age ON api_rate(minute);
CREATE TABLE IF NOT EXISTS api_webhooks(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),url TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS api_webhook_cap BEFORE INSERT ON api_webhooks WHEN (SELECT count(*) FROM api_webhooks WHERE store_id=NEW.store_id AND enabled=1)>=3 BEGIN SELECT RAISE(ABORT,'api_webhook_cap'); END;
CREATE TABLE IF NOT EXISTS api_webhook_deliveries(
 id TEXT PRIMARY KEY,webhook_id TEXT NOT NULL REFERENCES api_webhooks(id),order_id TEXT NOT NULL REFERENCES orders(id),event TEXT NOT NULL CHECK(event IN('sale.paid','sale.delivered')),status TEXT NOT NULL CHECK(status IN('sending','sent','failed','uncertain')),attempts INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(webhook_id,order_id,event)
);
CREATE INDEX IF NOT EXISTS api_webhook_deliveries_endpoint ON api_webhook_deliveries(webhook_id,created_at);
