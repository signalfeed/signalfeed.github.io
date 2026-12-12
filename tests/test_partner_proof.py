"""The public example and its check summary must describe the same files."""
from hashlib import sha256
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = ROOT / 'downloads/samples'


class PartnerProof(unittest.TestCase):
    def test_pilot_artifacts(self):
        page = (ROOT / 'remediation-partners.html').read_text()
        report = (SAMPLES / 'pilot-check.html').read_text()
        self.assertIn('fictional meeting notice', page)
        self.assertIn('downloads/samples/pilot-check.html', page)
        self.assertIn('PDF/UA-1', report)
        self.assertIn('screen-reader test', report)
        self.assertNotRegex(report.lower(), r'https?://|/users/|signalfeed')
        # Only the website's standard local analytics asset belongs on the web copy.
        self.assertEqual(report.count('<script'), 1)
        self.assertIn('<script src="/analytics.js?v=', report)
        self.assertEqual(len(re.findall(r'[0-9a-f]{64}', report)), 2)
        for name in ['pilot-original.pdf', 'pilot-tagged.pdf']:
            data = (SAMPLES / name).read_bytes()
            self.assertTrue(data.startswith(b'%PDF-'))
            self.assertIn('downloads/samples/' + name, page)
            self.assertIn(f'href="{name}"', report)
            self.assertIn(sha256(data).hexdigest(), report)
            self.assertNotRegex(data.lower(), rb'/producer\b|<pdf:producer>|/author\b|signalfeed|/users/')

    def test_scope_and_links(self):
        page = (ROOT / 'remediation-partners.html').read_text()
        self.assertIn('full refund minus processing fees', page)
        self.assertIn('manual screen-reader testing', page)
        self.assertIn('pdf-ua-errors-explained.html', page)
        for url in re.findall(r'href="([^"]+)"',page):
            path = url.split('?', 1)[0].split('#', 1)[0]
            if path and path.strip('/') != 'jobs' and ':' not in path and not path.startswith('//'):
                self.assertTrue((ROOT / path.lstrip('/')).exists(), url)
        for f in ['remediation-partners.html', 'inventory-sample.html', 'pdf-ua-errors-explained.html']:
            self.assertNotRegex((ROOT / f).read_text().lower(),
                                r'we use automated software|automated pipeline|libreoffice')

    def test_legacy_scope(self):
        page = (ROOT / 'pdf-remediation-before-after.html').read_text()
        self.assertIn('43 table tags', page)
        self.assertIn('90 row headers and 41 column headers', page)
        self.assertIn('Five blank cells', page)
        self.assertNotIn('sample-3-final.pdf', page)
        self.assertNotIn('screen readers switch pronunciation', page)
        self.assertIn('downloads/samples/pilot-check.html', page)
        self.assertIn('Both files use US Letter', (SAMPLES / 'pilot-check.html').read_text())
        panel = page.split('class="proof-panel"', 1)[1].split('</aside>', 1)[0]
        self.assertIn('pilot-tagged.pdf', panel)
        self.assertNotIn('sample-1-', panel)
