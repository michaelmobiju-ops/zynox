DROP TRIGGER IF EXISTS studio_usage_limit;
CREATE TRIGGER studio_usage_limit BEFORE INSERT ON studio_usage
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.user_id AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))))) THEN RAISE(ABORT,'studio_access_denied') END;
 SELECT CASE WHEN (SELECT count(*) FROM studio_usage WHERE day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN 9223372036854775807 ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan='global'),0)
 OR (SELECT count(*) FROM studio_usage WHERE user_id=NEW.user_id AND day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN 9223372036854775807 ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan=(SELECT CASE WHEN u.role IN('owner','admin') THEN 'staff' ELSE (SELECT s.plan FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))) END FROM users u WHERE u.id=NEW.user_id)),0)
 THEN RAISE(ABORT,'studio_daily_limit') END;
END;

CREATE TRIGGER IF NOT EXISTS order_store_active_guard BEFORE INSERT ON orders
WHEN NEW.status='pending' AND NOT EXISTS(
 SELECT 1 FROM stores s JOIN users u ON u.id=s.owner_id WHERE s.id=NEW.store_id AND u.status='active'
 AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions sub WHERE sub.user_id=u.id AND sub.status='active' AND (sub.lifetime=1 OR datetime(sub.expires_at)>datetime('now'))))
 AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=s.id AND (c.enabled=0 OR c.removed_at IS NOT NULL))
)
BEGIN SELECT RAISE(ABORT,'order_store_unavailable'); END;
