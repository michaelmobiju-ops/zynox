CREATE TABLE IF NOT EXISTS invite_settings(store_id TEXT PRIMARY KEY REFERENCES stores(id),enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),goal INTEGER NOT NULL DEFAULT 10 CHECK(goal BETWEEN 1 AND 1000),points INTEGER NOT NULL DEFAULT 0 CHECK(points BETWEEN 0 AND 1000),role_id TEXT);
CREATE TABLE IF NOT EXISTS invite_codes(store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,code TEXT NOT NULL UNIQUE,PRIMARY KEY(store_id,discord_id));
CREATE TABLE IF NOT EXISTS invite_referrals(store_id TEXT NOT NULL REFERENCES stores(id),invitee_id TEXT NOT NULL,inviter_id TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),points INTEGER NOT NULL DEFAULT 0 CHECK(points BETWEEN 0 AND 1000),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,decided_at TEXT,PRIMARY KEY(store_id,invitee_id),CHECK(invitee_id<>inviter_id));
CREATE INDEX IF NOT EXISTS invite_rank ON invite_referrals(store_id,inviter_id,status);
CREATE TABLE IF NOT EXISTS invite_vip_grants(store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,role_id TEXT NOT NULL,PRIMARY KEY(store_id,discord_id,role_id));
CREATE VIEW IF NOT EXISTS reward_invite_points AS SELECT r.store_id,c.id customer_id,r.points,r.created_at FROM invite_referrals r JOIN customers c ON c.store_id=r.store_id AND c.discord_id=r.inviter_id WHERE r.status='approved' AND r.points>0;
DROP TRIGGER IF EXISTS reward_redeem_guard;
CREATE TRIGGER reward_redeem_guard BEFORE INSERT ON reward_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM reward_catalog r JOIN reward_settings s ON s.store_id=r.store_id JOIN customers c ON c.id=NEW.customer_id AND c.store_id=r.store_id WHERE r.id=NEW.reward_id AND r.store_id=NEW.store_id AND r.active=1 AND s.enabled=1 AND r.cost=NEW.cost AND r.name=NEW.reward_name AND coalesce((SELECT sum(points) FROM reward_ledger l WHERE l.store_id=NEW.store_id AND l.customer_id=NEW.customer_id),0)+coalesce((SELECT sum(points) FROM reward_invite_points i WHERE i.store_id=NEW.store_id AND i.customer_id=NEW.customer_id),0)>=NEW.cost) THEN RAISE(ABORT,'reward_unavailable') END;
END;
