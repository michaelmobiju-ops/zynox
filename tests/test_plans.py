import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class PlanQuota(unittest.TestCase):
 def test_limits_preserve_existing_and_isolate(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT); CREATE TABLE subscriptions(user_id TEXT,plan TEXT,status TEXT,lifetime INTEGER,expires_at TEXT); CREATE TABLE stores(id TEXT PRIMARY KEY,owner_id TEXT,guild_id TEXT UNIQUE); CREATE TABLE products(id TEXT PRIMARY KEY,store_id TEXT,status TEXT); INSERT INTO users VALUES('a','subscriber'),('b','owner'); INSERT INTO subscriptions VALUES('a','starter','active',1,NULL);")
  db.executescript((ROOT/'migrations'/'0037_plans.sql').read_text())
  db.execute("UPDATE plan_catalog SET store_limit=1,product_limit=1 WHERE plan='starter'")
  db.execute("INSERT INTO stores VALUES('s','a','g')")
  with self.assertRaisesRegex(sqlite3.IntegrityError,'plan_store_quota'):db.execute("INSERT INTO stores VALUES('s2','a','g2')")
  db.execute("INSERT INTO stores VALUES('s3','b','g3')")
  db.execute("INSERT INTO products VALUES('p','s','draft')")
  with self.assertRaisesRegex(sqlite3.IntegrityError,'plan_product_quota'):db.execute("INSERT INTO products VALUES('p2','s','draft')")
  db.execute("UPDATE products SET status='archived' WHERE id='p'")
  db.execute("INSERT INTO products VALUES('p2','s','draft')")
  db.close()
