import re
import unittest
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from html import unescape

ROOT = Path(__file__).resolve().parents[1]

class PreflightOffer(unittest.TestCase):
    def test_written_question_before_payment(self):
        page = (ROOT / 'preflight.html').read_text()
        questions = re.findall('data-ga-event="preflight_request" href="([^"]+)"',page)
        self.assertGreaterEqual(len(questions),2)
        self.assertLess(page.index(questions[0]),page.index('href="https://buy.stripe.com/'))
        for question in questions:
            url = urlparse(unescape(question))
            self.assertEqual(url.hostname, 'docs.google.com')
            self.assertTrue(url.path.endswith('/viewform'))
            self.assertIn('pre-flight', parse_qs(url.query)['entry.1343052519'][0])

    def test_refund_and_report_terms(self):
        for file in ('preflight.html','preflight-intake.html','preflight-received.html'):
            page = (ROOT / file).read_text()
            self.assertIn('full refund minus processing fees even after delivery',page)
            self.assertNotRegex(page.lower(),r'fee is earned|refund if out of scope|fit call|not-a-rebuild call')
