import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class GiveawayDraw(unittest.TestCase):
 def test_unique_draw_claim_and_entries(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE stores(id TEXT PRIMARY KEY);")
  db.executescript((ROOT/'migrations'/'0035_giveaways.sql').read_text())
  db.execute("INSERT INTO giveaways(id,store_id,title,prize,channel_id,winner_count,ends_at,status) VALUES('g','s','S','P','C',2,'2000-01-01','open')")
  db.execute("INSERT INTO giveaway_entries(giveaway_id,discord_id) VALUES('g','a')")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO giveaway_entries(giveaway_id,discord_id) VALUES('g','a')")
  for claim,user in [('first','a'),('second','b')]:
   db.execute("UPDATE giveaways SET status='closed',draw_id=? WHERE id='g' AND status='open'",(claim,))
   db.execute("INSERT OR IGNORE INTO giveaway_winners(giveaway_id,discord_id,position) SELECT 'g',?,1 WHERE EXISTS(SELECT 1 FROM giveaways WHERE id='g' AND draw_id=?)",(user,claim))
  self.assertEqual(db.execute("SELECT discord_id FROM giveaway_winners").fetchall(),[('a',)])
  db.close()
