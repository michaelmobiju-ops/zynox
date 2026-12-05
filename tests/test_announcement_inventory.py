import pathlib,re,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class AnnouncementInventory(unittest.TestCase):
 def test_unpaid_reservations_count_until_paid(self):
  db=sqlite3.connect(":memory:")
  db.executescript("""CREATE TABLE variants(id TEXT,name TEXT,product_id TEXT,price_cents INTEGER,infinite_stock INTEGER);
CREATE TABLE stock(id TEXT,variant_id TEXT,status TEXT);
CREATE TABLE orders(id TEXT,status TEXT);
CREATE TABLE order_stock(order_id TEXT,stock_id TEXT);
INSERT INTO variants VALUES('v','Normal','p',1000,0);
INSERT INTO stock VALUES('a','v','available'),('b','v','reserved'),('c','v','sold');
INSERT INTO orders VALUES('o','pending');INSERT INTO order_stock VALUES('o','b');""")
  sql=re.search(r'export const inventorySQL="([^"]+)"',(ROOT/'src'/'product-announcement.js').read_text()).group(1)
  self.assertEqual(db.execute(sql,('p',)).fetchone()[-1],2)
  db.execute("UPDATE orders SET status='paid'")
  self.assertEqual(db.execute(sql,('p',)).fetchone()[-1],1)
  db.execute("UPDATE stock SET status='sold' WHERE id='b'")
  self.assertEqual(db.execute(sql,('p',)).fetchone()[-1],1)
  db.close()
