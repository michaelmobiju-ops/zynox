ALTER TABLE reward_catalog ADD COLUMN variant_id TEXT REFERENCES variants(id);
ALTER TABLE reward_redemptions ADD COLUMN delivery_state TEXT NOT NULL DEFAULT 'manual' CHECK(delivery_state IN('manual','queued','sending','review','sent'));
ALTER TABLE reward_redemptions ADD COLUMN stock_id TEXT REFERENCES stock(id);
CREATE UNIQUE INDEX IF NOT EXISTS reward_stock_unique ON reward_redemptions(stock_id) WHERE stock_id IS NOT NULL;
CREATE TRIGGER IF NOT EXISTS reward_allocate_stock AFTER INSERT ON reward_redemptions
WHEN (SELECT variant_id FROM reward_catalog WHERE id=NEW.reward_id) IS NOT NULL
BEGIN
 UPDATE reward_redemptions SET stock_id=(SELECT st.id FROM stock st JOIN variants v ON v.id=st.variant_id JOIN products p ON p.id=v.product_id JOIN reward_catalog rc ON rc.variant_id=v.id WHERE rc.id=NEW.reward_id AND p.store_id=NEW.store_id AND p.status='active' AND v.infinite_stock=0 AND st.status='available' ORDER BY st.created_at,st.id LIMIT 1),delivery_state='queued' WHERE id=NEW.id;
 SELECT CASE WHEN (SELECT stock_id FROM reward_redemptions WHERE id=NEW.id) IS NULL THEN RAISE(ABORT,'reward_stock_unavailable') END;
 UPDATE stock SET status='reserved',reserved_until=NULL WHERE id=(SELECT stock_id FROM reward_redemptions WHERE id=NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS reward_stock_protect BEFORE UPDATE OF status ON stock
WHEN OLD.status='reserved' AND NEW.status NOT IN ('reserved','sold') AND EXISTS(SELECT 1 FROM reward_redemptions WHERE stock_id=OLD.id AND status='pending')
BEGIN SELECT RAISE(ABORT,'reward_stock_reserved'); END;
