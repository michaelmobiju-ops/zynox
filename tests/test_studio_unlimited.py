import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class StudioUnlimited(unittest.TestCase):
 def test_unlimited_and_optional_cap(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,status TEXT); CREATE TABLE subscriptions(user_id TEXT,plan TEXT,status TEXT,lifetime INTEGER,expires_at TEXT); INSERT INTO users VALUES('a','subscriber','active'),('b','subscriber','active'),('o','owner','active'); INSERT INTO subscriptions VALUES('a','starter','active',1,NULL),('b','premium','active',1,NULL);")
  for f in ['0024_studio.sql','0025_studio_limits.sql','0026_studio_unlimited.sql']:db.executescript((ROOT/'migrations'/f).read_text())
  def use(id,user,mode='image'):db.execute("INSERT INTO studio_usage(id,user_id,day,mode) VALUES(?,?,?,?)",(id,user,'2026-12-03',mode))
  for i in range(60):use('p'+str(i),'b');use('t'+str(i),'o','ideas')
  use('a1','a');use('a2','a')
  with self.assertRaisesRegex(sqlite3.IntegrityError,'studio_daily_limit'):use('a3','a')
  db.execute("UPDATE studio_plan_limits SET unlimited=0,images=1 WHERE plan='global'")
  with self.assertRaisesRegex(sqlite3.IntegrityError,'studio_daily_limit'):use('p61','b')
  db.close()
