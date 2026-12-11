import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORDER = ROOT / "order/pdf-backlog-sizing.html"
DELIVERY = ROOT / "d/f8fbb1a1d6722d80d96453684b88f2dc/index.html"
FORM = "docs.google.com/forms"


class PurchasePathsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.order = ORDER.read_text()
        cls.delivery = DELIVERY.read_text()
        cls.catalog = (ROOT / "offerings.html").read_text()
        cls.item = (ROOT / "pdf-backlog-sizing.html").read_text()

    def test_sizing_order_is_one_click_from_catalog(self):
        self.assertIn('href="/order/pdf-backlog-sizing.html"', self.catalog)
        self.assertIn("PDF backlog sizing", self.catalog)
        self.assertIn("$149", self.catalog)
        self.assertIn("3 DAYS", self.catalog)
        self.assertIn('href="/order/pdf-backlog-sizing.html?price=149"', self.item)
        self.assertIn("Order the $149 sizing", self.item)

    def test_order_page_has_published_scope_price_and_term(self):
        for phrase in (
            "$149",
            "one US city, county, school district or public agency",
            "3 business days",
            "full refund",
            "PDF links found",
            "Page-count mix",
            "Documents",
            "not a conformance audit",
            "No card is charged on this page",
        ):
            self.assertIn(phrase, self.order)
        self.assertNotIn("buy.stripe.com", self.order)
        self.assertIn(FORM, self.order)
        self.assertIn("entry.1343052519", self.order)

    def test_delivery_page_is_a_marked_service_step(self):
        self.assertIn('data-delivery-kind="service"', self.delivery)
        self.assertIn('name="robots" content="noindex', self.delivery)
        self.assertIn("Send the entity details", self.delivery)
        self.assertIn("3 business days", self.delivery)
        self.assertIn("full refund", self.delivery)
        self.assertIn("Nothing is charged on this page", self.delivery)
        self.assertIn(FORM, self.delivery)
        self.assertIn("entry.1343052519", self.delivery)
        self.assertNotIn('href="pto-tracker-excel.xlsx"', self.delivery)

    def test_both_pages_offer_a_bug_report_path(self):
        self.assertIn("Report a problem", self.order)
        self.assertIn("Report a problem", self.delivery)
        self.assertIn("feedback.html", self.order)
        self.assertIn("feedback.html", self.delivery)


if __name__ == "__main__":
    unittest.main()
