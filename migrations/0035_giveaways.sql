CREATE TABLE IF NOT EXISTS giveaways(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),title TEXT NOT NULL,prize TEXT NOT NULL,channel_id TEXT NOT NULL,message_id TEXT,role_id TEXT,winner_count INTEGER NOT NULL CHECK(winner_count BETWEEN 1 AND 10),ends_at TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('publishing','open','closed','cancelled','uncertain')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,draw_id TEXT,result_status TEXT NOT NULL DEFAULT 'pending' CHECK(result_status IN('pending','sending','sent','failed','uncertain'))
);
CREATE INDEX IF NOT EXISTS giveaways_due ON giveaways(status,ends_at);
CREATE TRIGGER IF NOT EXISTS giveaways_cap BEFORE INSERT ON giveaways WHEN (SELECT count(*) FROM giveaways WHERE store_id=NEW.store_id AND status IN('publishing','open'))>=5 BEGIN SELECT RAISE(ABORT,'giveaway_cap'); END;
CREATE TABLE IF NOT EXISTS giveaway_entries(
 giveaway_id TEXT NOT NULL REFERENCES giveaways(id),discord_id TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(giveaway_id,discord_id)
);
CREATE TRIGGER IF NOT EXISTS giveaway_entry_cap BEFORE INSERT ON giveaway_entries WHEN (SELECT count(*) FROM giveaway_entries WHERE giveaway_id=NEW.giveaway_id)>=5000 BEGIN SELECT RAISE(ABORT,'giveaway_entry_cap'); END;
CREATE TABLE IF NOT EXISTS giveaway_winners(
 giveaway_id TEXT NOT NULL REFERENCES giveaways(id),discord_id TEXT NOT NULL,position INTEGER NOT NULL,PRIMARY KEY(giveaway_id,discord_id),UNIQUE(giveaway_id,position)
);
