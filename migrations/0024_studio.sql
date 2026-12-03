CREATE TABLE IF NOT EXISTS studio_usage(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),day TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode IN('image','ideas')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS studio_usage_global ON studio_usage(day,mode);
CREATE INDEX IF NOT EXISTS studio_usage_user ON studio_usage(user_id,day,mode);
CREATE TRIGGER IF NOT EXISTS studio_usage_limit BEFORE INSERT ON studio_usage
BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM studio_usage WHERE day=NEW.day AND mode=NEW.mode)>=CASE NEW.mode WHEN 'image' THEN 10 ELSE 50 END OR (SELECT count(*) FROM studio_usage WHERE user_id=NEW.user_id AND day=NEW.day AND mode=NEW.mode)>=CASE NEW.mode WHEN 'image' THEN 3 ELSE 10 END THEN RAISE(ABORT,'studio_daily_limit') END;
END;
