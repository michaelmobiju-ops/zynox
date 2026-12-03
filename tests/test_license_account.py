import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class LicenseAccount(unittest.TestCase):
 def test_account_cannot_change_and_device_reset_keeps_binding(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE stores(id TEXT PRIMARY KEY); INSERT INTO stores VALUES('s');")
  for m in ('0018_product_licenses.sql','0019_license_account.sql'):
   db.executescript((ROOT/'migrations'/m).read_text())
  db.execute("INSERT INTO product_licenses(id,store_id,label,key_hash,key_hint,device_limit) VALUES('l','s','p','h','hint',1)")
  def activate(account,device):
   with db:
    db.execute("UPDATE product_licenses SET account_hash=? WHERE id='l' AND account_hash IS NULL",(account,))
    return db.execute("INSERT INTO product_license_devices(license_id,device_hash) SELECT id,? FROM product_licenses WHERE id='l' AND account_hash=? ON CONFLICT(license_id,device_hash) DO UPDATE SET last_seen=CURRENT_TIMESTAMP",(device,account)).rowcount
  self.assertEqual(activate('a','d1'),1)
  self.assertEqual(activate('b','d1'),0)
  with self.assertRaises(sqlite3.IntegrityError): activate('a','d2')
  db.execute("DELETE FROM product_license_devices")
  self.assertEqual(activate('b','d2'),0)
  self.assertEqual(activate('a','d2'),1)
  with self.assertRaises(sqlite3.IntegrityError): db.execute("UPDATE product_licenses SET account_hash=NULL WHERE id='l'")
  db.close()
