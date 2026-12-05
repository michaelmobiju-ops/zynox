import pathlib,re,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class CheckoutQuantity(unittest.TestCase):
 def test_reserve_and_check_complete_quantity(self):
  db=sqlite3.connect(":memory:")
  db.executescript("""CREATE TABLE products(id TEXT,store_id TEXT,status TEXT);
CREATE TABLE variants(id TEXT,product_id TEXT,price_cents INTEGER,infinite_stock INTEGER);
CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,customer_id TEXT,variant_id TEXT,quantity INTEGER,total_cents INTEGER,status TEXT);
CREATE TABLE stock(id TEXT,variant_id TEXT,status TEXT,reserved_until TEXT,created_at TEXT);
CREATE TABLE order_stock(order_id TEXT,stock_id TEXT,PRIMARY KEY(order_id,stock_id));
INSERT INTO products VALUES('p','s','active');INSERT INTO variants VALUES('v','p',1000,0);
INSERT INTO stock VALUES('a','v','available',NULL,'1'),('b','v','available',NULL,'2'),('c','v','available',NULL,'3');""")
  sql=re.findall(r'prepare\("([^"]+)"\)',(ROOT/'src'/'cart.js').read_text())
  get=lambda prefix:next(s for s in sql if s.startswith(prefix))
  order=get("INSERT OR IGNORE INTO orders")
  alloc=get("INSERT OR IGNORE INTO order_stock")
  reserve=get("UPDATE stock SET status='reserved'")
  verify=get("SELECT o.id,o.total_cents,o.quantity")
  db.execute(order,('o','s','c',2,2,'v','s',2,2))
  db.execute(alloc,('o',2));db.execute(reserve,('o',))
  self.assertEqual(db.execute(verify,('o','c',2)).fetchone(),('o',2000,2,'v'))
  db.execute(order,('o2','s','c',2,2,'v','s',2,2))
  self.assertIsNone(db.execute("SELECT id FROM orders WHERE id='o2'").fetchone())
  db.execute("UPDATE stock SET status='available' WHERE id='a'")
  self.assertIsNone(db.execute(verify,('o','c',2)).fetchone())
  db.close()
