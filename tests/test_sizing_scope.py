"""Buyer-visible sizing terms across the estimate and order path."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class SizingScope(unittest.TestCase):
    def test_estimates_are_site_based(self):
        for page in ('pdf-backlog-sizing.html', 'order/pdf-backlog-sizing.html'):
            text = (ROOT / page).read_text()
            self.assertIn("one public website", text)
            self.assertNotRegex(text.lower(), r"one public entity|one us public agency|one us city|role address")
            self.assertIn("request.html?service=pdf&amp;topic=sizing", text)
            self.assertNotIn("docs.google.com/forms", text)

    def test_scope(self):
        for page in ('pdf-backlog-sizing.html', 'order/pdf-backlog-sizing.html', 'offerings.html'):
            with self.subTest(page=page):
                html = (ROOT / page).read_text()
                if page == 'offerings.html':
                    html = html.split('id="offering-pdf-backlog-sizing">')[1].split('</div>')[0]
                body = re.sub('<[^>]+>', '', html).lower()
                for word in ('estimate', 'measured', 'links'):
                    self.assertIn(word, body)
                if page != 'offerings.html':
                    for term in ('sample', '$149', 'fewer than 20 pdfs', 'full refund, minus processing fees'):
                        self.assertIn(term, body)
                if page == 'pdf-backlog-sizing.html':
                    for term in ('median', 'average', '$1,495', '$1,346'):
                        self.assertIn(term, body)
