import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class ShieldGuard(unittest.TestCase):
 def test_block_and_pending_scope(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE stores(id TEXT PRIMARY KEY); CREATE TABLE customers(id TEXT PRIMARY KEY,store_id TEXT,discord_id TEXT); CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,customer_id TEXT,status TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE manual_pix_orders(order_id TEXT,status TEXT); CREATE TABLE payments(order_id TEXT,status TEXT); INSERT INTO stores VALUES('a'),('b'); INSERT INTO customers VALUES('c','a','123'),('d','b','123');")
  db.executescript((ROOT/'migrations'/'0028_shield.sql').read_text())
  db.execute("INSERT INTO shield_blacklist(store_id,discord_id,reason) VALUES('a','123','test')")
  def order(id,s,c,status='pending'):db.execute("INSERT INTO orders(id,store_id,customer_id,status) VALUES(?,?,?,?)",(id,s,c,status))
  with self.assertRaisesRegex(sqlite3.IntegrityError,'shield_blocked'):order('1','a','c')
  order('2','b','d')
  order('paid','a','c','paid')
  db.execute("DELETE FROM shield_blacklist WHERE store_id='a'")
  for i in range(3):order('a'+str(i),'a','c')
  with self.assertRaisesRegex(sqlite3.IntegrityError,'shield_pending_limit'):order('a4','a','c')
  db.execute("UPDATE orders SET status='delivered' WHERE id='a0'")
  order('a4','a','c')
  db.close()
