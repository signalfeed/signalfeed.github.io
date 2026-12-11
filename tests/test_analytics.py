import pathlib
import re
import unittest
from urllib.parse import parse_qs, urlparse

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

    def test_checker_linkedin_share(self):
        text = (ROOT / "checker.html").read_text()
        self.assertIn('data-ga-event="share_checker_linkedin"', text)
        match = re.search(
            r'href="(https://www\.linkedin\.com/sharing/share-offsite/\?url=[^"]+)"',
            text,
        )
        self.assertIsNotNone(match)
        self.assertIn('target="_blank"', text)
        self.assertIn('rel="noopener"', text)
        self.assertIn(
            'aria-label="Share the free checker on LinkedIn (opens in a new tab)"',
            text,
        )
        self.assertIn("Share the free checker on LinkedIn", text)
        target = parse_qs(urlparse(match.group(1)).query)["url"][0]
        self.assertEqual(
            target,
            "https://signalfeed.dev/checker.html?utm_source=linkedin&utm_medium=social&utm_campaign=checker_share",
        )

    def test_site_interaction_events(self):
        for name in (
            "site_scroll", "site_form_start", "site_form_submit",
            "site_form_error", "site_outbound_click", "site_file_download",
            "generate_lead",
        ):
            self.assertIn("'%s'" % name, self.js)
        self.assertIn("window.sfTrack = ev", self.js)
        self.assertIn("page_location", self.js)
        self.assertIn("session_id", self.js)
        self.assertIn("requestIdleCallback", self.js)
        self.assertIn("addEventListener('load'", self.js)
        self.assertIn("passive: true", self.js)
        self.assertIn("data-sf-focus", self.js)
        self.assertIn("data-sf-invalid", self.js)
        self.assertNotIn("e.target.value", self.js)
        self.assertLess(len(self.js.encode("utf-8")), 12000)

    def test_tool_events(self):
        checker = (ROOT / "checker.js").read_text()
        finder = (ROOT / "find.js").read_text()
        workbench = (ROOT / "workbench.js").read_text()
        estimator = (ROOT / "src" / "pdf-remediation-cost-estimator.json").read_text()
        self.assertIn("checker_start", checker)
        self.assertIn("checker_complete", checker)
        self.assertIn("finder_search", finder)
        self.assertIn("finder_export", finder)
        self.assertIn("workbench_complete", workbench)
        self.assertIn("workbench_export", workbench)
        self.assertIn("estimator_use", estimator)
        self.assertIn("window.sfTrack('estimator_use')", estimator)
        self.assertNotIn("complex_pct", estimator)
        self.assertNotIn("scanned_pct", estimator)

    def test_data_portal_events(self):
        portal = (ROOT / "data" / "portal.js").read_text()
        for name in ("data_filter", "data_pack", "data_export", "data_account", "data_buy"):
            self.assertIn('"%s"' % name, portal)
        self.assertIn("search_length: search.value.trim().length", portal)
        self.assertNotIn("search: search.value", portal)
        self.assertNotIn("email:", portal.split("track(", 1)[1])

    def test_every_html_uses_current_analytics_version(self):
        import hashlib
        current = hashlib.sha1((ROOT / "analytics.js").read_bytes()).hexdigest()[:8]
        missing, stale = [], []
        for page in ROOT.rglob("*.html"):
            # src/ holds HTML fragments, and the google file is a site
            # verification token, not a served page.
            if "src" in page.parts or page.name.startswith("google"):
                continue
            text = page.read_text(errors="replace")
            versions = __import__("re").findall(r'/analytics\.js\?v=([a-f0-9]{8})', text)
            if not versions:
                missing.append(str(page.relative_to(ROOT)))
            elif set(versions) != {current}:
                stale.append((str(page.relative_to(ROOT)), sorted(set(versions))))
            if not __import__("re").search(r'<script src="/analytics\.js\?v=[a-f0-9]{8}" defer>', text):
                self.fail("analytics must be deferred: %s" % page)
        self.assertEqual(missing, [])
        self.assertEqual(stale, [])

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
        self.assertIn("docs.google.com/forms", html)
        self.assertIn('id="intake-retry"', html)
        self.assertIn('id="intake-error"', html)
        self.assertIn('min="1" max="200"', html)
        received = (ROOT / "preflight-received.html").read_text()
        self.assertNotIn('name="robots" content="noindex"', received)
        self.assertIn('rel="canonical" href="https://signalfeed.dev/preflight-received.html"', received)
        self.assertIn("two business days", received)
        self.assertIn("$49", received)

    def test_linkedin_company_link(self):
        for page in ROOT.rglob("*.html"):
            if {"downloads", "src"} & set(page.parts):
                continue
            text = page.read_text(errors="replace")
            if '<footer class="site-footer"' not in text and '<footer class="foot"' not in text:
                continue
            self.assertIn('data-ga-event="linkedin_company"', text, str(page))
            self.assertIn('href="https://www.linkedin.com/company/signalfeed-dev/"', text, str(page))
            self.assertIn('rel="me"', text, str(page))
            self.assertIn("Milwaukee, Wisconsin", text, str(page))
        self.assertIn("linkedin_company", (ROOT / "build.py").read_text())

    def test_cloudflare_beacon_loader(self):
        self.assertIn("cloudflareinsights.com/beacon.min.js", self.js)
        self.assertIn("2708d16146e24f04be8754759e05e1df", self.js)
        self.assertIn("data-cf-beacon", self.js)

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
