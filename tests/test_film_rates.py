"""Keep the public editing rates, examples and quote entry points together."""
from html import unescape
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
RATES = ROOT / 'film-editing'
PAGE = (RATES / 'index.html').read_text()


class EditingRates(unittest.TestCase):
    def test_prices_match_the_offer_and_form(self):
        offers = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', PAGE, re.S)[1])['offers']
        data = [(offer['url'].split('#')[1], offer['price'], offer['priceCurrency']) for offer in offers]
        self.assertEqual(data, [('short', '25', 'USD'), ('four', '80', 'USD'), ('creator', '45', 'USD'), ('podcast', '75', 'USD')])
        brief = (ROOT / 'request.js').read_text()
        for slug, amount, _ in data:
            row = PAGE.split(f'<article id="{slug}">', 1)[1].split('</article>', 1)[0]
            self.assertIn(f'<b>${amount}</b>', row)
            self.assertIn(f'href="/request.html?service=other&topic=editing&edit={slug}"', unescape(row))
            self.assertIn('$' + amount, brief.split("['" + slug + "', '", 1)[1].split(']', 1)[0])
        self.assertIn('one round of revisions', PAGE)
        self.assertIn('<small>$20 each</small>', PAGE)
        self.assertNotIn('checkout', PAGE)

    def test_rate_card_and_examples(self):
        link = re.search(r'href="(/film-editing/[^"]+\.pdf)" download', PAGE)[1]
        pdf = (ROOT / link.lstrip('/')).read_bytes()
        self.assertTrue(pdf.startswith(b'%PDF-') and pdf.rstrip().endswith(b'%%EOF'))
        self.assertIn('https://signalfeed.dev/film-editing/</loc>', (ROOT / 'sitemap.xml').read_text())
        for slug in ('the-intern', 'on-mic', 'a-roll-of-color', 'three-finishes'):
            self.assertIn(f'href="/work/{slug}/"', PAGE)
            self.assertTrue((ROOT / 'work' / slug / 'index.html').is_file())
            self.assertIn(f'src="/work/media/{slug}.webp"', PAGE)
            self.assertTrue((ROOT / 'work' / 'media' / (slug + '.webp')).is_file())
        for slug, target in [('the-intern', 'portrait'), ('on-mic', 'episode')]:
            self.assertIn(f'href="/work/{slug}/#{target}"', PAGE)
            self.assertIn(f'id="{target}"', (ROOT / 'work' / slug / 'index.html').read_text())
