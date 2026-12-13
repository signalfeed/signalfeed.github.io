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
            self.assertIsNone(url.hostname)
            self.assertEqual(url.path, 'request.html')
            self.assertEqual(parse_qs(url.query), {'service': ['pdf'], 'topic': ['preflight']})

    def test_project_intake_topics_are_direct(self):
        for filename, service, topic in [
            ('remediation-partners.html', 'pdf', 'partner'),
            ('workbench.html', 'pdf', 'report'),
            ('snapshot.html', 'pdf', 'snapshot'),
            ('benchmarking.html', 'other', 'benchmark'),
        ]:
            page = (ROOT / filename).read_text()
            self.assertIn(f'href="request.html?service={service}&amp;topic={topic}"', page)
            for link in re.findall(r'href="([^"]+)"', page):
                if 'docs.google.com/forms' in link:
                    self.assertIn('Feedback%3A', link, filename)
        order = (ROOT / 'order.html').read_text()
        self.assertIn('request.html?service=other&topic=permit', order)
        self.assertNotIn('docs.google.com/forms', order)

    def test_refund_and_report_terms(self):
        for file in ('preflight.html','preflight-intake.html','preflight-received.html'):
            page = (ROOT / file).read_text()
            self.assertIn('full refund minus processing fees even after delivery',page)
            self.assertNotRegex(page.lower(),r'fee is earned|refund if out of scope|fit call|not-a-rebuild call')

    def test_written_service_across_site(self):
        for path in [*ROOT.glob('*.html'), ROOT / 'checker.js', ROOT / 'src/checker-script.html']:
            match = re.search(r'\b(?:fit|rebuild|discovery|quick)\s+call\b', path.read_text(), re.I)
            self.assertIsNone(match, path.name)
        self.assertIn('written report', (ROOT / 'checker.js').read_text())

    def test_private_intake_not_advertised(self):
        self.assertIn('noindex', (ROOT / 'sizing-intake.html').read_text())
        self.assertNotIn('/sizing-intake.html', (ROOT / 'sitemap.xml').read_text())
