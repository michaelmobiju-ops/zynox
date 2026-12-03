import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class LicenseSecurity(unittest.TestCase):
 def test_limit_is_atomic_and_scoped(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE stores(id TEXT PRIMARY KEY); CREATE TABLE product_licenses(status TEXT,expires_at TEXT); INSERT INTO stores VALUES('a'),('b');")
  db.executescript((ROOT/'migrations'/'0021_license_security.sql').read_text())
  sql="INSERT INTO license_validation_minutes(store_id,minute,attempts) VALUES(?,?,1) ON CONFLICT(store_id,minute) DO UPDATE SET attempts=attempts+1 WHERE attempts<? RETURNING attempts"
  self.assertEqual(db.execute(sql,('a',1,2)).fetchone(),(1,))
  self.assertEqual(db.execute(sql,('a',1,2)).fetchone(),(2,))
  self.assertIsNone(db.execute(sql,('a',1,2)).fetchone())
  self.assertEqual(db.execute(sql,('b',1,2)).fetchone(),(1,))
  self.assertEqual(db.execute(sql,('a',2,2)).fetchone(),(1,))
  db.close()
