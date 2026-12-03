import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class StudioPlanLimits(unittest.TestCase):
 def test_limits(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,status TEXT); CREATE TABLE subscriptions(user_id TEXT,plan TEXT,status TEXT,lifetime INTEGER,expires_at TEXT); INSERT INTO users VALUES('a','subscriber','active'),('b','subscriber','active'),('c','subscriber','active'); INSERT INTO subscriptions VALUES('a','starter','active',1,NULL),('b','premium','active',1,NULL);")
  for file in ['0024_studio.sql','0025_studio_limits.sql']:db.executescript((ROOT/'migrations'/file).read_text())
  db.execute("UPDATE studio_plan_limits SET images=1 WHERE plan='starter'")
  db.execute("UPDATE studio_plan_limits SET images=3 WHERE plan='premium'")
  db.execute("UPDATE studio_plan_limits SET images=2 WHERE plan='global'")
  def use(id,user):db.execute("INSERT INTO studio_usage(id,user_id,day,mode) VALUES(?,?,?,'image')",(id,user,'2026-12-03'))
  use('1','a')
  with self.assertRaisesRegex(sqlite3.IntegrityError,'studio_daily_limit'):use('2','a')
  use('3','b')
  with self.assertRaisesRegex(sqlite3.IntegrityError,'studio_daily_limit'):use('4','b')
  with self.assertRaisesRegex(sqlite3.IntegrityError,'studio_access_denied'):use('5','c')
  db.close()
