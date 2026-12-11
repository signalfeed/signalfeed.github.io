import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "snapshot.html"
FORM_ACTION = (
    "https://docs.google.com/forms/d/e/"
    "1FAIpQLSeW9i_A6U1wCdDEtv9paZdCrC5SlrTCVPSvzuYtyeowbaynSw/viewform"
)


class SnapshotPageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = PAGE.read_text()

    def test_request_form_is_usable_without_javascript(self):
        page = self.page
        self.assertIn(f'action="{FORM_ACTION}"', page)
        self.assertIn('method="get"', page)
        self.assertIn('name="usp"', page)
        self.assertIn('name="entry.1343052519"', page)
        self.assertIn('id="site-url"', page)
        self.assertIn('for="site-url"', page)
        self.assertIn('type="url"', page)
        self.assertIn('required', page)
        self.assertIn('aria-describedby="url-help"', page)
        self.assertIn("Free PDF backlog snapshot request:", page)
        self.assertIn("location.assign", page)
        self.assertIn("window.gtag('event', 'snapshot_request'", page)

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
