import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class FinalizationSecurity(unittest.TestCase):
 def test_active_store_guard_and_missing_global_limit(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,status TEXT);CREATE TABLE subscriptions(user_id TEXT,plan TEXT,status TEXT,lifetime INTEGER,expires_at TEXT);CREATE TABLE stores(id TEXT PRIMARY KEY,owner_id TEXT);CREATE TABLE server_controls(store_id TEXT,enabled INTEGER,removed_at TEXT);CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,status TEXT);CREATE TABLE studio_plan_limits(plan TEXT PRIMARY KEY,images INTEGER,ideas INTEGER,unlimited INTEGER);CREATE TABLE studio_usage(id TEXT PRIMARY KEY,user_id TEXT,day TEXT,mode TEXT);INSERT INTO users VALUES('u','subscriber','active');INSERT INTO stores VALUES('s','u');INSERT INTO studio_plan_limits VALUES('premium',0,0,1);")
  db.executescript((ROOT/'migrations'/'0038_finalization_security.sql').read_text())
  with self.assertRaisesRegex(sqlite3.IntegrityError,'order_store_unavailable'):db.execute("INSERT INTO orders VALUES('a','s','pending')")
  db.execute("INSERT INTO subscriptions VALUES('u','premium','active',1,NULL)")
  db.execute("INSERT INTO orders VALUES('a','s','pending')")
  with self.assertRaisesRegex(sqlite3.IntegrityError,'studio_daily_limit'):db.execute("INSERT INTO studio_usage VALUES('x','u','2026-12-03','ideas')")
  db.execute("INSERT INTO studio_plan_limits VALUES('global',0,0,1)")
  db.execute("INSERT INTO studio_usage VALUES('x','u','2026-12-03','ideas')")
  db.execute("INSERT INTO server_controls VALUES('s',0,NULL)")
  with self.assertRaisesRegex(sqlite3.IntegrityError,'order_store_unavailable'):db.execute("INSERT INTO orders VALUES('b','s','pending')")
  db.execute("UPDATE orders SET status='paid' WHERE id='a'")
  db.close()
