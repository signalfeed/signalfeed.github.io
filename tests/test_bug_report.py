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
        self.assertIn('id="bug-submit" disabled>Send report', page)
        self.assertIn('id="bug-reference"', page)
        self.assertIn('id="bug-receipt-brief"', page)
        self.assertIn('src="intake-client.js?', page)
        self.assertIn('src="bug-report.js?', page)
        self.assertNotIn("docs.google.com/forms", page)
        self.assertNotIn("window.open", read("bug-report.js"))
        self.assertIn("window.sfIntake.send(data,attempt.request_id", read("bug-report.js"))
        self.assertIn("Workbench Teams (planned)", page)
        self.assertIn("Backlog Operations Console (planned)", page)
        self.assertIn("Accessibility Watchlist (planned)", page)
        self.assertIn("public_link:page.value.trim()", read("bug-report.js"))
        self.assertIn('href="https://signalfeed.dev/bug-report.html"', page)
        self.assertIn("/bug-report.html", read("sitemap.xml"))

    def test_each_tool_has_a_specific_bug_route(self):
        routes = {
            "checker.html": "PDF%20quick%20check",
            "preflight.html": "PDF%20pre-flight%20check",
            "snapshot.html": "Free%20PDF%20backlog%20snapshot",
            "find.html": "Backlog%20finder",
            "pdf-remediation-cost-estimator.html": "PDF%20remediation%20cost%20estimator",
            "title-ii-pdf-backlog-index.html": "Title%20II%20PDF%20Backlog%20Index",
        }
        for page, item in routes.items():
            text = read(page)
            self.assertIn(f"/bug-report.html?item={item}", text, page)
            self.assertIn(f"&amp;from=/{page}", text, page)
        for option in ("PDF quick check", "PDF pre-flight check", "Free PDF backlog snapshot", "Backlog finder", "PDF remediation cost estimator", "Title II PDF Backlog Index"):
            self.assertIn(f'value="{option}"', read("bug-report.html"))

    def test_finder_and_national_index_reach_published_services(self):
        finder = read("find.html")
        self.assertIn("$149 PDF backlog sizing", finder)
        self.assertIn("3 business days", finder)
        self.assertIn('href="pdf-backlog-sizing.html"', finder)
        index = read("title-ii-pdf-backlog-index.html")
        self.assertIn("$149 PDF backlog sizing", index)
        self.assertIn("3 business days", index)
        self.assertIn("$1,495 service covers one eligible city website, takes 10 business days", index)
        self.assertIn("credits the $149 sizing fee", index)
        self.assertIn('href="pdf-backlog-sizing.html"', index)
        self.assertIn('href="inventory-sample.html"', index)

    def test_generated_pages_keep_their_ctas_and_routes(self):
        self.assertIn("$1,495 service covers one eligible city website", read("src/title-ii-pdf-backlog-index.json"))
        self.assertIn("bug-report.html?item=Title%20II%20PDF%20Backlog%20Index", read("src/title-ii-pdf-backlog-index.json"))
        self.assertIn("bug-report.html?item=PDF%20remediation%20cost%20estimator", read("src/pdf-remediation-cost-estimator.json"))

    def test_free_snapshot_has_published_next_steps(self):
        page = read("snapshot.html")
        self.assertIn("$149 PDF backlog sizing", page)
        self.assertIn("$1,495 document inventory", page)
        self.assertIn("/pdf-backlog-sizing.html", page)
        self.assertIn("/inventory-sample.html", page)
        self.assertIn("3 business days", page)
        self.assertIn("10 business days", page)

    def test_direct_bug_entry_is_neutral(self):
        page = read("bug-report.html")
        self.assertIn('<option value="Other SignalFeed page" selected>', page)
        self.assertNotIn('<option value="PDF backlog sizing — order page" selected>', page)

    def test_home_snapshot_claim_is_current(self):
        page = read("index.html")
        self.assertNotIn("In build: a URL snapshot", page)
        self.assertNotIn("Not open yet", page)
        self.assertIn('href="snapshot.html"', page)
        self.assertIn('href="bug-report.html?item=Other%20SignalFeed%20page&amp;from=/"', page)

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
