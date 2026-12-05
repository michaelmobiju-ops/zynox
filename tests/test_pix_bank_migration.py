import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class PixBankMigration(unittest.TestCase):
 def test_existing_settings_and_orders_survive(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE stores(id TEXT PRIMARY KEY); CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE orders(id TEXT PRIMARY KEY); INSERT INTO stores VALUES('s'); INSERT INTO orders VALUES('o');")
  for path in ["0005_manual_pix.sql","0039_pix_merchant_city.sql"]:
   db.executescript((ROOT/"migrations"/path).read_text())
  db.execute("INSERT INTO manual_pix_settings(store_id,bank,key_type,pix_key,recipient,enabled,merchant_city) VALUES('s','nubank','EMAIL','sample@example.com','Teste',0,'São Paulo')")
  db.execute("INSERT INTO manual_pix_orders(order_id,store_id,amount_cents) VALUES('o','s',100)")
  db.executescript((ROOT/"migrations"/"0040_pix_bank_options.sql").read_text())
  self.assertEqual(db.execute("SELECT bank,pix_key,enabled,merchant_city FROM manual_pix_settings").fetchone(),("nubank","sample@example.com",0,"São Paulo"))
  self.assertEqual(db.execute("SELECT order_id,amount_cents FROM manual_pix_orders").fetchone(),("o",100))
  db.execute("UPDATE manual_pix_settings SET bank='inter'")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE manual_pix_settings SET bank='invalid'")
  db.close()
