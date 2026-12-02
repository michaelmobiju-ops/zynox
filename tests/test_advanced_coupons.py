import pathlib
import sqlite3
import unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class AdvancedCoupons(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(":memory:")
  self.db.executescript("""
  CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,variant_id TEXT,status TEXT,quantity INTEGER,total_cents INTEGER,customer_id TEXT);
  CREATE TABLE variants(id TEXT,product_id TEXT,price_cents INTEGER);
  CREATE TABLE coupons(id TEXT PRIMARY KEY,store_id TEXT,product_id TEXT,active INTEGER,discount INTEGER,expires_at TEXT,max_uses INTEGER,uses INTEGER);
  INSERT INTO variants VALUES('v','p',1000),('v2','p2',1000);
  INSERT INTO coupons VALUES('c','s','p',1,20,NULL,NULL,0);
  INSERT INTO orders VALUES('o','s','v','pending',1,1000,'u'),('o2','s','v2','pending',1,1000,'u'),('o3','s','v2','pending',1,1000,'u2'),('other','x','v','pending',1,1000,'u');
  """)
  for name in ('0011_coupon_redemptions.sql','0012_advanced_coupons.sql'):
   self.db.executescript((ROOT/'migrations'/name).read_text())
 def tearDown(self): self.db.close()
 def redeem(self,order,discount):
  self.db.execute("INSERT INTO coupon_redemptions(order_id,coupon_id,original_cents,discount_cents) VALUES(?,'c',1000,?)",(order,discount))
 def test_fixed_global_customer_limit(self):
  self.db.execute("UPDATE coupons SET fixed_cents=500,all_products=1,per_customer_limit=1")
  self.redeem('o',500)
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('o2',500)
  self.redeem('o3',500)
  self.assertEqual(self.db.execute("SELECT total_cents FROM orders WHERE id='o3'").fetchone()[0],500)
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('other',500)
 def test_legacy_percentage_and_scope(self):
  self.redeem('o',200)
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('o3',200)
 def test_minimum_price(self):
  self.db.execute("UPDATE coupons SET fixed_cents=2000")
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('o',1000)
  self.redeem('o',999)
