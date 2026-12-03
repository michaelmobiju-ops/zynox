CREATE TABLE IF NOT EXISTS marketplace_profiles(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),visible INTEGER NOT NULL DEFAULT 0 CHECK(visible IN(0,1)),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN(0,1)),category TEXT NOT NULL,description TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS marketplace_visibility ON marketplace_profiles(visible,status,featured);
CREATE TABLE IF NOT EXISTS marketplace_reports(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),user_id TEXT NOT NULL REFERENCES users(id),reason TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','resolved')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_report_open ON marketplace_reports(store_id,user_id) WHERE status='open';
CREATE TABLE IF NOT EXISTS marketplace_reviews(
 store_id TEXT NOT NULL REFERENCES stores(id),user_id TEXT NOT NULL REFERENCES users(id),rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),comment TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(store_id,user_id)
);
