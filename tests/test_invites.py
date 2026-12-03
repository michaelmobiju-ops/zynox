import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class InvitesTest(unittest.TestCase):
 def test_referral_uniqueness_and_bonus_balance(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE stores(id TEXT PRIMARY KEY); CREATE TABLE customers(id TEXT PRIMARY KEY,store_id TEXT,discord_id TEXT); CREATE TABLE orders(id TEXT PRIMARY KEY,store_id TEXT,customer_id TEXT,status TEXT,paid_at TEXT,total_cents INTEGER); INSERT INTO stores VALUES('s'); INSERT INTO customers VALUES('c','s','a');")
  for name in ['0014_rewards.sql','0036_invites.sql']:db.executescript((ROOT/'migrations'/name).read_text())
  db.execute("INSERT INTO invite_referrals(store_id,invitee_id,inviter_id,status,points) VALUES('s','b','a','approved',10)")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO invite_referrals(store_id,invitee_id,inviter_id) VALUES('s','b','d')")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO invite_referrals(store_id,invitee_id,inviter_id) VALUES('s','a','a')")
  db.execute("INSERT INTO reward_settings(store_id,enabled) VALUES('s',1)")
  db.execute("INSERT INTO reward_catalog(id,store_id,name,cost) VALUES('r','s','Prize',8)")
  db.execute("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) VALUES('x','s','c','r','Prize',8)")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO reward_redemptions(id,store_id,customer_id,reward_id,reward_name,cost) VALUES('y','s','c','r','Prize',8)")
  db.close()
