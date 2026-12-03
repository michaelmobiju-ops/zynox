CREATE TABLE IF NOT EXISTS studio_plan_limits(
 plan TEXT PRIMARY KEY CHECK(plan IN('starter','pro','premium','staff','global')),
 images INTEGER NOT NULL CHECK(images BETWEEN 0 AND 1000),
 ideas INTEGER NOT NULL CHECK(ideas BETWEEN 0 AND 5000)
);
INSERT OR IGNORE INTO studio_plan_limits VALUES('starter',3,10),('pro',3,10),('premium',3,10),('staff',3,10),('global',10,50);
DROP TRIGGER IF EXISTS studio_usage_limit;
CREATE TRIGGER studio_usage_limit BEFORE INSERT ON studio_usage
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.user_id AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))))) THEN RAISE(ABORT,'studio_access_denied') END;
 SELECT CASE WHEN (SELECT count(*) FROM studio_usage WHERE day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE NEW.mode WHEN 'image' THEN images ELSE ideas END FROM studio_plan_limits WHERE plan='global'),0)
 OR (SELECT count(*) FROM studio_usage WHERE user_id=NEW.user_id AND day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE NEW.mode WHEN 'image' THEN images ELSE ideas END FROM studio_plan_limits WHERE plan=(SELECT CASE WHEN u.role IN('owner','admin') THEN 'staff' ELSE (SELECT s.plan FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))) END FROM users u WHERE u.id=NEW.user_id)),0)
 THEN RAISE(ABORT,'studio_daily_limit') END;
END;
