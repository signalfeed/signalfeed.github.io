import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


class BugReportPathTests(unittest.TestCase):
    def test_bug_report_page_has_reporter_fields(self):
        page = read("bug-report.html")
        for field in ("bug-item", "bug-page", "bug-what", "bug-steps", "bug-expected", "bug-email"):
            self.assertIn(f'id="{field}"', page)
        self.assertIn("entry.1343052519", page)
        self.assertIn("entry.279396479", page)
        self.assertIn("Press Send there to finish", page)
        self.assertIn("Workbench Teams (planned)", page)
        self.assertIn("Backlog Operations Console (planned)", page)
        self.assertIn("Accessibility Watchlist (planned)", page)
        self.assertIn("'Page: ' + page.value.trim()", page)
        self.assertIn('href="https://signalfeed.dev/bug-report.html"', page)
        self.assertIn("/bug-report.html", read("sitemap.xml"))

    def test_paid_order_and_delivery_pages_use_specific_bug_form(self):
        expected = {
            "order/pdf-backlog-sizing.html": "PDF%20backlog%20sizing%20order%20page",
            "d/f8fbb1a1d6722d80d96453684b88f2dc/index.html": "PDF%20backlog%20sizing%20delivery%20page",
            "order/document-inventory.html": "Document%20inventory%20order%20page",
            "d/774f394e7fbc750d162464451f49f9b8/index.html": "Document%20inventory%20delivery%20page",
        }
        for page, item in expected.items():
            text = read(page)
            self.assertIn(f"/bug-report.html?item={item}", text, page)
            self.assertNotIn("contact.html?subject=PDF", text, page)

    def test_workbench_fallback_is_the_specific_form(self):
        page = read("workbench.html")
        self.assertIn('/bug-report.html?item=PDF%20workbench', page)
        self.assertNotIn("contact.html?subject=PDF%20workbench", page)
        self.assertIn("github.com/signalfeed/signalfeed.github.io/issues/new", read("workbench.js"))
        self.assertIn("target.searchParams.set(\"from\", \"/workbench.html\")", read("workbench.js"))

    def test_order_prices_match_item_pages(self):
        pairs = [
            ("pdf-backlog-sizing.html", "order/pdf-backlog-sizing.html", "$149", "3 business days"),
            ("inventory-sample.html", "order/document-inventory.html", "$1,495", "10 business days"),
        ]
        for item, order, price, term in pairs:
            item_text = read(item)
            order_text = read(order)
            self.assertIn(price, item_text, item)
            self.assertIn(price, order_text, order)
            self.assertIn(term, item_text, item)
            self.assertIn(term, order_text, order)


if __name__ == "__main__":
    unittest.main()
