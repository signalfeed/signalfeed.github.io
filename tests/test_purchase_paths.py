import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORDER = ROOT / "order/pdf-backlog-sizing.html"
DELIVERY = ROOT / "d/f8fbb1a1d6722d80d96453684b88f2dc/index.html"
INVENTORY_ORDER = ROOT / "order/document-inventory.html"
INVENTORY_DELIVERY = ROOT / "d/774f394e7fbc750d162464451f49f9b8/index.html"


class PurchasePathsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.order = ORDER.read_text()
        cls.delivery = DELIVERY.read_text()
        cls.inventory_order = INVENTORY_ORDER.read_text()
        cls.inventory_delivery = INVENTORY_DELIVERY.read_text()
        cls.catalog = (ROOT / "offerings.html").read_text()
        cls.item = (ROOT / "pdf-backlog-sizing.html").read_text()
        cls.inventory_item = (ROOT / "inventory-sample.html").read_text()

    def test_sizing_order_is_one_click_from_catalog(self):
        self.assertIn('href="/order/pdf-backlog-sizing.html"', self.catalog)
        self.assertIn("PDF backlog sizing", self.catalog)
        self.assertIn("$149", self.catalog)
        self.assertIn("3 BUSINESS DAYS", self.catalog)
        self.assertIn('id="sizing-order"', self.item)
        self.assertIn("Pay $149 for", self.item)
        self.assertIn("client_reference_id", self.item)

    def test_order_page_has_published_scope_price_and_term(self):
        for phrase in (
            "$149",
            "one public website with at least 20 measurable PDFs",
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
        self.assertIn('href="/request.html?service=pdf&amp;topic=sizing"', self.order)
        self.assertNotIn("docs.google.com/forms", self.order)

    def test_delivery_page_is_a_marked_service_step(self):
        self.assertIn('data-delivery-kind="service"', self.delivery)
        self.assertIn('name="robots" content="noindex', self.delivery)
        self.assertIn("Send the website details", self.delivery)
        self.assertIn("3 business days", self.delivery)
        self.assertIn("full refund", self.delivery)
        self.assertIn("Nothing is charged on this page", self.delivery)
        self.assertIn('href="/request.html?service=pdf&amp;topic=sizingdetails"', self.delivery)
        self.assertNotIn("docs.google.com/forms", self.delivery)
        self.assertNotIn('href="pto-tracker-excel.xlsx"', self.delivery)

    def test_inventory_order_is_one_click_from_catalog(self):
        self.assertIn('href="/order/document-inventory.html"', self.catalog)
        self.assertIn('href="/order/document-inventory.html?price=1495"', self.inventory_item)
        self.assertIn("Order the inventory", self.inventory_item)
        self.assertIn("sample report", self.catalog)

    def test_inventory_order_has_published_scope_price_and_term(self):
        for phrase in (
            "$1,495",
            "one eligible city website",
            "$149 sizing fee is credited",
            "10 business days",
            "priority list",
            "failed PDF/UA rules",
            "not a conformance audit",
            "No card is charged on this page",
        ):
            self.assertIn(phrase, self.inventory_order)
        self.assertNotIn("buy.stripe.com", self.inventory_order)
        self.assertIn('href="/request.html?service=pdf&amp;topic=pdfinventory"', self.inventory_order)
        self.assertNotIn("docs.google.com/forms", self.inventory_order)

    def test_inventory_delivery_is_a_marked_service_step(self):
        self.assertIn('data-delivery-kind="service"', self.inventory_delivery)
        self.assertIn('name="robots" content="noindex', self.inventory_delivery)
        self.assertIn("Send the website details", self.inventory_delivery)
        self.assertIn("10 business days", self.inventory_delivery)
        self.assertIn("Nothing is charged on this page", self.inventory_delivery)
        self.assertIn('href="/request.html?service=pdf&amp;topic=pdfinventorydetails"', self.inventory_delivery)
        self.assertNotIn("docs.google.com/forms", self.inventory_delivery)

    def test_workbench_is_the_comprehensive_free_tool_with_a_bug_path(self):
        self.assertIn('href="workbench.html"', self.catalog)
        self.assertIn("PDF workbench", self.catalog)
        self.assertIn("report a bug", self.catalog)
        self.assertIn("Report a bug", (ROOT / "workbench.html").read_text())
        self.assertIn("Open GitHub issue", (ROOT / "workbench.html").read_text())

    def test_both_pages_offer_a_bug_report_path(self):
        self.assertIn("Report a problem", self.order)
        self.assertIn("Report a problem", self.delivery)
        self.assertIn("feedback.html", self.order)
        self.assertIn("feedback.html", self.delivery)


if __name__ == "__main__":
    unittest.main()
