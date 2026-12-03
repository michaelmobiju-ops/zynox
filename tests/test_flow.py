import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class FlowRules(unittest.TestCase):
 def test_rule_limit_and_event_deduplication(self):
  db=sqlite3.connect(":memory:")
  db.executescript("CREATE TABLE stores(id TEXT PRIMARY KEY);")
  db.executescript((ROOT/'migrations'/'0027_flow.sql').read_text())
  for i in range(20):db.execute("INSERT INTO flow_rules(id,store_id,name,trigger_type,action_type,template) VALUES(?, 's','Nome','sale_paid','notification','Mensagem')",(str(i),))
  with self.assertRaisesRegex(sqlite3.IntegrityError,'flow_rule_limit'):db.execute("INSERT INTO flow_rules(id,store_id,name,trigger_type,action_type,template) VALUES('21','s','Nome','sale_paid','notification','Mensagem')")
  db.execute("INSERT INTO flow_runs(id,rule_id,event_key,status) VALUES('r','0','order','running')")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO flow_runs(id,rule_id,event_key,status) VALUES('r2','0','order','running')")
  db.execute("INSERT INTO flow_runs(id,rule_id,event_key,status) VALUES('r3','1','order','running')")
  db.close()
