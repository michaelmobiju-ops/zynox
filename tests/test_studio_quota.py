import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class StudioQuota(unittest.TestCase):
 def test_quota(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE users(id TEXT PRIMARY KEY);")
  db.executescript((ROOT/'migrations'/'0024_studio.sql').read_text())
  for i in range(3):db.execute("INSERT INTO studio_usage(id,user_id,day,mode) VALUES(?,?,?,?)",(str(i),'a','2026-12-03','image'))
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO studio_usage(id,user_id,day,mode) VALUES('4','a','2026-12-03','image')")
  for i in range(7):db.execute("INSERT INTO studio_usage(id,user_id,day,mode) VALUES(?,?,?,?)",('b'+str(i),'b'+str(i),'2026-12-03','image'))
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO studio_usage(id,user_id,day,mode) VALUES('11','c','2026-12-03','image')")
  db.execute("INSERT INTO studio_usage(id,user_id,day,mode) VALUES('12','a','2026-12-03','ideas')")
  db.close()
