CREATE TABLE IF NOT EXISTS marketing_campaigns(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN('promotion','launch','restock','vip','seasonal')),channel_id TEXT NOT NULL,title TEXT NOT NULL,message TEXT NOT NULL,image_url TEXT NOT NULL DEFAULT '',coupon_id TEXT REFERENCES coupons(id),scheduled_at TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('draft','scheduled','sending','sent','failed','uncertain','cancelled')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,claimed_at TEXT,sent_at TEXT,discord_message_id TEXT,error_code TEXT
);
CREATE INDEX IF NOT EXISTS marketing_due ON marketing_campaigns(status,scheduled_at);
CREATE INDEX IF NOT EXISTS marketing_store ON marketing_campaigns(store_id,created_at);
CREATE TRIGGER IF NOT EXISTS marketing_pending_cap BEFORE INSERT ON marketing_campaigns
WHEN (SELECT count(*) FROM marketing_campaigns WHERE store_id=NEW.store_id AND status IN('draft','scheduled','sending'))>=30
BEGIN SELECT RAISE(ABORT,'marketing_limit'); END;
