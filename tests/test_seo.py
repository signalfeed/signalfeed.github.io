import json
import pathlib
import re
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = "https://signalfeed.dev/"


class SeoTest(unittest.TestCase):
    def test_robots_points_to_sitemap(self):
        text = (ROOT / "robots.txt").read_text()
        self.assertIn("Sitemap: https://signalfeed.dev/sitemap.xml", text)

    def test_sitemap_has_the_buyer_paths(self):
        tree = ET.parse(ROOT / "sitemap.xml")
        locs = [node.text for node in tree.getroot().iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
        self.assertGreaterEqual(len(locs), 280)
        for path in ("preflight.html", "contact.html", "inventory-sample.html", "checker.html", "offerings.html"):
            self.assertIn(SITE + path, locs)
        for path in ("preflight-intake.html", "preflight-received.html"):
            self.assertIn(SITE + path, locs)
        self.assertTrue(all(loc.startswith(SITE) for loc in locs))

    def test_preflight_has_service_offer(self):
        text = (ROOT / "preflight.html").read_text()
        blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)
        services = [json.loads(block) for block in blocks]
        service = next(item for item in services if item.get("@type") == "Service")
        self.assertEqual(service["offers"]["price"], "49")
        self.assertEqual(service["offers"]["priceCurrency"], "USD")
        self.assertEqual(service["offers"]["url"], SITE + "preflight.html")

    def test_indexnow_key_file(self):
        keys = sorted(ROOT.glob("[0-9a-f]" * 32 + ".txt"))
        self.assertEqual(len(keys), 1)
        key = keys[0].stem
        self.assertEqual(len(key), 32)
        self.assertEqual(keys[0].read_text().strip(), key)


if __name__ == "__main__":
    unittest.main()
