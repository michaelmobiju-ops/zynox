import pathlib
import re
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]

def sql_for(file, prefix):
    content = (ROOT / "src" / file).read_text()
    return next(s for s in re.findall(r'prepare\("([^"]+)"\)', content) if s.startswith(prefix))

class StockGuards(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript("""
        CREATE TABLE variants(id TEXT, product_id TEXT, infinite_stock INTEGER);
        CREATE TABLE stock(id TEXT, variant_id TEXT, status TEXT, reserved_until TEXT);
        CREATE TABLE orders(id TEXT, variant_id TEXT, status TEXT);
        CREATE TABLE order_stock(order_id TEXT, stock_id TEXT);
        INSERT INTO variants VALUES('v','p',0);
        INSERT INTO stock VALUES('s','v','reserved','2000-01-01');
        INSERT INTO orders VALUES('o','v','delivering');
        INSERT INTO order_stock VALUES('o','s');
        """)
    def tearDown(self):
        self.db.close()
    def test_delivering_stock_is_not_released(self):
        sql = sql_for("cart.js", "UPDATE stock SET status='available'")
        for state in ("pending", "paid", "delivering"):
            self.db.execute("UPDATE orders SET status=?", (state,))
            self.assertEqual(self.db.execute(sql, ("p",)).rowcount, 0)
        self.db.execute("UPDATE orders SET status='expired'")
        self.assertEqual(self.db.execute(sql, ("p",)).rowcount, 1)
    def test_stock_mode_cannot_change_during_delivery(self):
        sql = sql_for("commerce.js", "UPDATE variants SET infinite_stock=")
        self.assertEqual(self.db.execute(sql, (0,"v","v",0,"v","v")).rowcount,0)
        self.db.execute("UPDATE orders SET status='delivered'")
        self.assertEqual(self.db.execute(sql, (0,"v","v",0,"v","v")).rowcount,1)
