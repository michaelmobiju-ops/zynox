import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class RewardStock(unittest.TestCase):
 def test_reservation_and_no_double_allocation(self):
  db=sqlite3.connect(":memory:")
  db.executescript("""
  CREATE TABLE stores(id TEXT PRIMARY KEY);
  CREATE TABLE customers(id TEXT PRIMARY KEY,store_id TEXT);
  CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,customer_id TEXT,status TEXT,paid_at TEXT,total_cents INTEGER);
  CREATE TABLE products(id TEXT PRIMARY KEY,store_id TEXT,status TEXT);
  CREATE TABLE variants(id TEXT PRIMARY KEY,product_id TEXT,infinite_stock INTEGER);
  CREATE TABLE stock(id TEXT PRIMARY KEY,variant_id TEXT,status TEXT,reserved_until TEXT,created_at TEXT);
  INSERT INTO stores VALUES('s');
  INSERT INTO customers VALUES('c','s');
  INSERT INTO orders VALUES('o','s','c','paid','2026-01-01',2000);
  INSERT INTO products VALUES('p','s','active');
  INSERT INTO variants VALUES('v','p',0);
  INSERT INTO stock VALUES('k','v','available',NULL,'2026-01-01');
  """)
  for name in ('0014_rewards.sql','0016_reward_delivery.sql'):
   db.executescript((ROOT/'migrations'/name).read_text())
  db.execute("INSERT INTO reward_settings(store_id,enabled,started_at) VALUES('s',1,'2025-01-01')")
  db.execute("INSERT INTO reward_ledger(id,store_id,customer_id,points,kind) VALUES('purchase:o','s','c',20,'purchase')")
  db.execute("INSERT INTO reward_catalog(id,store_id,name,cost,variant_id) VALUES('r','s','Produto',5,'v')")
  db.execute("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) VALUES('a','s','c','r','Produto',5)")
  self.assertEqual(db.execute("SELECT status FROM stock").fetchone()[0],'reserved')
  self.assertEqual(db.execute("SELECT delivery_state FROM reward_redemptions").fetchone()[0],'queued')
  with self.assertRaises(sqlite3.IntegrityError): db.execute("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) VALUES('b','s','c','r','Produto',5)")
  self.assertEqual(db.execute("SELECT sum(points) FROM reward_ledger").fetchone()[0],15)
  with self.assertRaises(sqlite3.IntegrityError): db.execute("UPDATE stock SET status='available'")
  db.close()
