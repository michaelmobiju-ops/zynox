import pathlib
import sqlite3
import unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class CouponGuard(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(":memory:")
  self.db.executescript("""
  CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,variant_id TEXT,status TEXT,quantity INTEGER,total_cents INTEGER);
  CREATE TABLE variants(id TEXT,product_id TEXT,price_cents INTEGER);
  CREATE TABLE coupons(id TEXT PRIMARY KEY,store_id TEXT,product_id TEXT,active INTEGER,discount INTEGER,expires_at TEXT,max_uses INTEGER,uses INTEGER);
  INSERT INTO variants VALUES('v','p',1000);
  INSERT INTO coupons VALUES('c','s','p',1,20,NULL,1,0);
  INSERT INTO orders VALUES('o','s','v','pending',1,1000),('o2','s','v','pending',1,1000),('other','x','v','pending',1,1000);
  """)
  self.db.executescript((ROOT/'migrations'/'0011_coupon_redemptions.sql').read_text())
 def tearDown(self): self.db.close()
 def redeem(self,order,discount=200):
  self.db.execute("INSERT INTO coupon_redemptions(order_id,coupon_id,original_cents,discount_cents) VALUES(?,'c',1000,?)",(order,discount))
 def test_price_and_limit(self):
  self.redeem('o')
  self.assertEqual(self.db.execute("SELECT total_cents FROM orders WHERE id='o'").fetchone()[0],800)
  self.assertEqual(self.db.execute("SELECT uses FROM coupons").fetchone()[0],1)
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('o2')
 def test_tampered_and_other_store(self):
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('o',900)
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('other')
 def test_expired(self):
  self.db.execute("UPDATE coupons SET expires_at='2000-01-01'")
  with self.assertRaises(sqlite3.IntegrityError): self.redeem('o')
