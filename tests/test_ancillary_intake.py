"""Ancillary contact routes stay on SignalFeed and preserve their full context."""
import html
import re
import subprocess
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]


class AncillaryIntakeTests(unittest.TestCase):
    def test_interactive_feedback_and_support(self):
        subprocess.run(['node', str(ROOT / 'tests/ancillary_intake.mjs')], cwd=ROOT, check=True, timeout=25)

    def test_no_google_form_destinations_in_ancillary_pages(self):
        for name in ('index.html', 'checker.html', 'workbench.html', 'find.html', 'contact.html',
                     'feedback.html', 'feedback.js', 'bug-report.html', 'bug-report.js',
                     'preflight-intake.html', 'preflight-intake.js', 'build.py', 'contact-intake.html', 'contact-intake.js'):
            text = (ROOT / name).read_text()
            self.assertNotRegex(text, r'docs\.google\.com/forms|forms\.gle', name)
        for name in ('feedback.html', 'bug-report.html'):
            text = (ROOT / name).read_text()
            self.assertIn('data-private-request', text)
            self.assertIn('/contact-intake.html?subject=', text)
            self.assertIn('maxlength="254"', text)

    def test_standalone_form_works_without_scripts(self):
        text = (ROOT / 'contact-intake.html').read_text()
        self.assertIn('data-private-request', text)
        self.assertIn('rel="canonical" href="https://signalfeed.dev/contact-intake.html"', text)
        self.assertIn('method="post" action="https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request-form"', text)
        self.assertNotIn('disabled', re.search(r'<button id="contact-submit"[^>]*>', text).group())
        for name in ('service', 'message', 'email', 'source', 'organization', 'website'):
            self.assertIn(f'name="{name}"', text)
        for limit in (4000, 254, 1000, 120):
            self.assertIn(f'maxlength="{limit}"', text)
        self.assertIn('id="contact-receipt-brief"', text)
        self.assertIn('id="contact-download"', text)

    def test_invoice_routes_retain_product_and_price(self):
        products = {
            'pto-tracker-excel': ('PTO & Leave Tracker for Excel', '$12'),
            'income-expense-tracker-excel': ('Income & Expense Tracker for Excel', '$12'),
            'qfybb': ('Full template pack', '$24'),
        }
        for slug, (title, amount) in products.items():
            text = (ROOT / 'order' / (slug + '.html')).read_text()
            link = re.search(r'<a href="([^"]+)">Request an invoice</a>', text).group(1)
            route = urlparse(html.unescape(link))
            self.assertEqual(route.path, '/request.html')
            query = parse_qs(route.query)
            self.assertEqual(query['service'], ['other'])
            self.assertEqual(query['subject'], [f'Invoice request: {title} ({amount})'])
            self.assertNotIn('docs.google', text)
        template = (ROOT / 'build.py').read_text()
        self.assertIn('/request.html?service=other&amp;subject=Invoice%20request%3A%20{quote(_LABEL[_offer])}%20(%24{_price})', template)


if __name__ == '__main__':
    unittest.main()
