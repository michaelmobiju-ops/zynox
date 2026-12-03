ALTER TABLE studio_plan_limits ADD COLUMN unlimited INTEGER NOT NULL DEFAULT 0 CHECK(unlimited IN(0,1));
UPDATE studio_plan_limits SET images=2,ideas=5 WHERE plan='starter';
UPDATE studio_plan_limits SET images=4,ideas=15 WHERE plan='pro';
UPDATE studio_plan_limits SET unlimited=1 WHERE plan IN('premium','staff','global');
DROP TRIGGER IF EXISTS studio_usage_limit;
CREATE TRIGGER studio_usage_limit BEFORE INSERT ON studio_usage
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.user_id AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))))) THEN RAISE(ABORT,'studio_access_denied') END;
 SELECT CASE WHEN (SELECT count(*) FROM studio_usage WHERE day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN NULL ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan='global'),9223372036854775807)
 OR (SELECT count(*) FROM studio_usage WHERE user_id=NEW.user_id AND day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN 9223372036854775807 ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan=(SELECT CASE WHEN u.role IN('owner','admin') THEN 'staff' ELSE (SELECT s.plan FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))) END FROM users u WHERE u.id=NEW.user_id)),0)
 THEN RAISE(ABORT,'studio_daily_limit') END;
END;
