import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ShareCards(unittest.TestCase):
    def test_public_cards(self):
        agenda = (ROOT / 'data-center-agenda-watch.html').read_text()
        self.assertGreaterEqual(agenda.count('assets/og/agenda-watch-20261212.jpg'), 2)
        self.assertIn('SignalFeed Agenda Watch.', agenda)
        for old, stem, text in [
            ('remediation-partners', 'agency-pdf', 'Five-page pilot'),
            ('pdf-remediation-before-after', 'pdf-example', 'fictional meeting notice'),
            ('title-ii-pdf-backlog-index', 'pdf-backlog', 'scope and limits'),
        ]:
            asset = 'assets/og/' + stem + '-20261212.jpg'
            self.assertEqual((ROOT / asset).read_bytes(), (ROOT / 'assets/og' / (old + '.jpg')).read_bytes())
            pages = [ROOT / (old + '.html')]
            if stem == 'pdf-backlog':
                sources = (json.loads(p.read_text()) for p in (ROOT / 'src').glob('title-ii-pdf-backlog-*.json'))
                pages = [ROOT / a['slug'] for a in sources if a.get('og') == old]
            self.assertTrue(pages)
            for page in pages:
                html = page.read_text()
                for label in ('property="og:image"', 'name="twitter:image"'):
                    self.assertIn(label + ' content="https://signalfeed.dev/' + asset + '"', html, page.name)
                self.assertIn(text, html.split('property="og:image:alt"')[1].split('>')[0], page.name)
