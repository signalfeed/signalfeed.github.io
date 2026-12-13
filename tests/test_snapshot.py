import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "snapshot.html"


class SnapshotPageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = PAGE.read_text()

    def test_request_link_is_direct_without_sending_the_site_in_a_query(self):
        self.assertIn('href="request.html?service=pdf&amp;topic=snapshot"', self.page)
        self.assertNotIn('docs.google.com/forms', self.page)
        self.assertNotIn('id="site-url"', self.page)
        self.assertNotIn('location.assign', self.page)
        self.assertIn("site's own domain", self.page)
        self.assertTrue((ROOT / "request.html").exists())

    def test_honest_limits_are_present(self):
        for phrase in (
            "150 pages",
            "900 seconds",
            "20 PDFs",
            "10 MB",
            "robots.txt",
            "About half of the sites we test cannot be measured",
            "two business days",
            "on the site's own domain",
            "K-12",
            "not an audit",
            "conformance certificate",
        ):
            self.assertIn(phrase, self.page)

    def test_page_is_indexed_and_reachable(self):
        self.assertIn(
            "https://signalfeed.dev/snapshot.html",
            (ROOT / "sitemap.xml").read_text(),
        )
        self.assertIn('href="snapshot.html"', (ROOT / "checker.html").read_text())
        self.assertIn('href="snapshot.html"', (ROOT / "inventory-sample.html").read_text())
        self.assertIn(
            'data-ga-event="snapshot_from_inventory_sample"',
            (ROOT / "inventory-sample.html").read_text(),
        )
        self.assertIn(
            'href="preflight-received.html"',
            (ROOT / "preflight-intake.html").read_text(),
        )


if __name__ == "__main__":
    unittest.main()
