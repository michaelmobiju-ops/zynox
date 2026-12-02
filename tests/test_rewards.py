import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Rewards(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(":memory:")
  self.db.executescript("""
  CREATE TABLE stores(id TEXT PRIMARY KEY);
  CREATE TABLE customers(id TEXT PRIMARY KEY,store_id TEXT);
  CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,customer_id TEXT,status TEXT,paid_at TEXT,total_cents INTEGER);
  INSERT INTO stores VALUES('s'),('x');
  INSERT INTO customers VALUES('u','s'),('other','x');
  INSERT INTO orders VALUES('o','s','u','paid','2026-01-01',1000);
  """)
  self.db.executescript((ROOT/'migrations'/'0014_rewards.sql').read_text())
  self.db.execute("INSERT INTO reward_settings VALUES('s',1,1,100,'2025-01-01')")
  self.db.execute("INSERT INTO reward_catalog VALUES('r','s','Produto',7,1)")
 def tearDown(self): self.db.close()
 def test_points_and_redemption(self):
  self.db.execute("INSERT INTO reward_ledger(id,store_id,customer_id,points,kind) VALUES('purchase:o','s','u',10,'purchase')")
  with self.assertRaises(sqlite3.IntegrityError): self.db.execute("INSERT INTO reward_ledger(id,store_id,customer_id,points,kind) VALUES('purchase:o','s','u',10,'purchase')")
  self.db.execute("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) VALUES('a','s','u','r','Produto',7)")
  self.assertEqual(self.db.execute("SELECT sum(points) FROM reward_ledger").fetchone()[0],3)
  with self.assertRaises(sqlite3.IntegrityError): self.db.execute("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) VALUES('b','s','u','r','Produto',7)")
 def test_other_store_and_forged_points(self):
  with self.assertRaises(sqlite3.IntegrityError): self.db.execute("INSERT INTO reward_ledger(id,store_id,customer_id,points,kind) VALUES('purchase:o','s','u',999,'purchase')")
  with self.assertRaises(sqlite3.IntegrityError): self.db.execute("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) VALUES('b','s','other','r','Produto',7)")
