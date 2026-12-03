import pathlib,re,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class DashboardNavigation(unittest.TestCase):
 def test_grouped_modules_are_registered(self):
  html=(ROOT/'public'/'dashboard.html').read_text()
  js=(ROOT/'public'/'dashboard.js').read_text()
  pages=set(re.findall(r'data-page="([^"]+)"',html))
  names=js.split('const pageNames = {',1)[1].split('};',1)[0]
  self.assertTrue(pages.issubset(set(re.findall(r'^\s*(\w+):',names,re.M))))
  self.assertIn('id="menu-search"',html)
  self.assertIn('id="admin-navigation" hidden',html)
