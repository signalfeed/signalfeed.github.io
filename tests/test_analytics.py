import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class AnalyticsAssetTest(unittest.TestCase):
    def setUp(self):
        self.js = (ROOT / "analytics.js").read_text()

    def test_measurement_id(self):
        self.assertIn("G-LFZY0PMM7Q", self.js)
        self.assertEqual(self.js.count("G-LFZY0PMM7Q"), 1)

    def test_click_events(self):
        for name in ("begin_checkout", "form_open", "contact_click", "upwork_click", "newsletter_click"):
            self.assertIn("ev('%s'" % name, self.js)

    def test_named_event_branch(self):
        self.assertIn("data-ga-event", self.js)
        self.assertIn("preflight_request", (ROOT / "preflight.html").read_text())

    def test_purchase_map(self):
        for product, value in (
            ("44955a8d014a2ecd83597f9607bcc288", 24),
            ("cc03783737fdd1d10c53dacf29e44e57", 12),
            ("e5924686d7b14ea27196b489c89747b0", 12),
        ):
            match = re.search(r"'%s': \['[^']+', '[^']+', (\d+)\]" % product, self.js)
            self.assertIsNotNone(match, product)
            self.assertEqual(int(match.group(1)), value)
        self.assertEqual(self.js.count("ev('purchase'"), 1)
        self.assertIn("value: it[2]", self.js)

    def test_free_tool_ctas_have_named_events(self):
        ctas = [
            ("index.html", "snapshot_from_home", 'href="snapshot.html"'),
            ("snapshot.html", "sizing_from_snapshot", 'href="/pdf-backlog-sizing.html"'),
            ("snapshot.html", "inventory_from_snapshot", 'href="/inventory-sample.html"'),
            ("find.html", "sizing_from_find", 'href="pdf-backlog-sizing.html"'),
            ("title-ii-pdf-backlog-index.html", "sizing_from_backlog_index", 'href="pdf-backlog-sizing.html"'),
            ("title-ii-pdf-backlog-index.html", "inventory_from_backlog_index", 'href="inventory-sample.html"'),
        ]
        for page, event, href in ctas:
            text = (ROOT / page).read_text()
            self.assertIn(f'data-ga-event="{event}" {href}', text, page)

    def test_preflight_checkout(self):
        html = (ROOT / "preflight.html").read_text()
        pay = "https://buy.stripe.com/dRm7sLfpx1XQ3EEcr23ks06"
        self.assertIn("$49", html)
        self.assertIn("Pay $49 on Stripe", html)
        self.assertIn(pay, html)
        self.assertGreaterEqual(html.count(pay), 2)
        self.assertLess(html.find(pay), html.find("<h2"))
        self.assertIn("$49", (ROOT / "preflight-intake.html").read_text())

    def test_guides_link_to_preflight(self):
        for page in ("title-ii-pdf-guide.html", "pdf-remediation-cost.html", "verapdf-pdf-ua-errors.html"):
            self.assertIn('href="preflight.html"', (ROOT / page).read_text(), page)

    def test_preflight_funnel_links(self):
        self.assertIn('href="preflight-intake.html"', (ROOT / "offerings.html").read_text())
        self.assertIn('href="preflight-received.html"', (ROOT / "preflight-intake.html").read_text())

    def test_preflight_intake_form(self):
        html = (ROOT / "preflight-intake.html").read_text()
        self.assertNotIn('name="robots" content="noindex"', html)
        self.assertIn('rel="canonical" href="https://signalfeed.dev/preflight-intake.html"', html)
        self.assertIn('action="https://formsubmit.co/1454ef10ae5c317041bde90277e8f747"', html)
        for field in ("email", "stripe_receipt", "file_url", "page_count", "notes"):
            self.assertIn('name="%s"' % field, html)
        self.assertIn('value="https://signalfeed.dev/preflight-received.html"', html)
        self.assertIn("New $49 pre-flight order — SignalFeed", html)
        self.assertNotIn("docs.google.com/forms", html)
        received = (ROOT / "preflight-received.html").read_text()
        self.assertNotIn('name="robots" content="noindex"', received)
        self.assertIn('rel="canonical" href="https://signalfeed.dev/preflight-received.html"', received)
        self.assertIn("two business days", received)
        self.assertIn("$49", received)

    def test_price_ladder(self):
        self.assertIn("$4 a page", (ROOT / "automatic-pdf-accessibility-rebuild.html").read_text())
        self.assertIn("$40 minimum", (ROOT / "automatic-pdf-accessibility-rebuild.html").read_text())
        self.assertIn("FROM $40 / 10 PAGES", (ROOT / "offerings.html").read_text())
        self.assertIn("$1,495", (ROOT / "inventory-sample.html").read_text())
        self.assertIn("$149 sizing fee is credited", (ROOT / "inventory-sample.html").read_text())
        self.assertIn("$1,495", (ROOT / "offerings.html").read_text())
        self.assertNotIn("FROM $45 / 10 PAGES", (ROOT / "offerings.html").read_text())

    def test_tag_on_every_root_page(self):
        pages = sorted(ROOT.glob("*.html"))
        self.assertGreaterEqual(len(pages), 280)
        missing, duplicate = [], []
        for page in pages:
            text = page.read_text(errors="replace")
            if "<head" not in text:
                continue
            if re.search(r'<meta[^>]+name=["\']robots["\'][^>]+content=["\'][^"\']*noindex', text, re.I):
                continue
            n = len(re.findall(r'src="/analytics\.js(?:\?v=[a-f0-9]{8})?"', text))
            if n == 0:
                missing.append(page.name)
            elif n > 1:
                duplicate.append(page.name)
        self.assertEqual(missing, [])
        self.assertEqual(duplicate, [])


if __name__ == "__main__":
    unittest.main()
