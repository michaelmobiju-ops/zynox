import pathlib
import sqlite3
import unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class CouponRelease(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(":memory:")
  self.db.executescript("""
  CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,variant_id TEXT,status TEXT,quantity INTEGER,total_cents INTEGER,customer_id TEXT);
  CREATE TABLE variants(id TEXT,product_id TEXT,price_cents INTEGER);
  CREATE TABLE coupons(id TEXT PRIMARY KEY,store_id TEXT,product_id TEXT,active INTEGER,discount INTEGER,expires_at TEXT,max_uses INTEGER,uses INTEGER);
  CREATE TABLE payments(order_id TEXT);
  CREATE TABLE manual_pix_orders(order_id TEXT);
  INSERT INTO variants VALUES('v','p',1000);
  INSERT INTO coupons VALUES('c','s','p',1,20,NULL,1,0);
  INSERT INTO orders VALUES('o','s','v','pending',1,1000,'u'),('o2','s','v','pending',1,1000,'u');
  """)
  for name in ('0011_coupon_redemptions.sql','0012_advanced_coupons.sql','0013_coupon_release.sql'):
   self.db.executescript((ROOT/'migrations'/name).read_text())
  self.db.execute("UPDATE coupons SET per_customer_limit=1")
  self.redeem('o')
 def tearDown(self): self.db.close()
 def redeem(self,order):
  self.db.execute("INSERT INTO coupon_redemptions(order_id,coupon_id,original_cents,discount_cents) VALUES(?,'c',1000,200)",(order,))
 def release(self):
  self.db.execute("UPDATE coupon_redemptions SET released_at='2026-12-02' WHERE order_id='o'")
 def test_expired_usage_restored_once(self):
  self.db.execute("UPDATE orders SET status='expired' WHERE id='o'")
  self.release()
  self.assertEqual(self.db.execute("SELECT uses FROM coupons").fetchone()[0],0)
  self.release()
  self.assertEqual(self.db.execute("SELECT uses FROM coupons").fetchone()[0],0)
  self.redeem('o2')
  self.assertEqual(self.db.execute("SELECT count(*) FROM coupon_redemptions").fetchone()[0],2)
 def test_pending_and_payment_records_block_release(self):
  with self.assertRaises(sqlite3.IntegrityError): self.release()
  self.db.execute("UPDATE orders SET status='expired' WHERE id='o'")
  for table in ('payments','manual_pix_orders'):
   self.db.execute("INSERT INTO "+table+" VALUES('o')")
   with self.assertRaises(sqlite3.IntegrityError): self.release()
   self.db.execute("DELETE FROM "+table)
