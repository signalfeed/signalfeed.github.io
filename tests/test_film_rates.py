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
    def test_video_and_audio_are_distinct(self):
        self.assertIn('<title>Video and audio editing rates | SignalFeed</title>', PAGE)
        self.assertIn('Short video $25 · Podcast audio $75', PAGE)
        self.assertIn('MP3 · Audio only · Up to 35 minutes', PAGE)
        for name in ('offerings.html', 'request.js', 'request-send.js', 'catalog.js'):
            self.assertIn('Video and audio editing', (ROOT / name).read_text())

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

    def test_by_length_examples_and_estimator(self):
        rows = re.findall(r'<a href="([^"]+)" data-length="(\d+)"><span>([^<]+)</span> <b>\$(\d+)</b></a>', PAGE)
        self.assertEqual([t[2] for t in rows], ['15 min','30 min','1 hour','2 hours'])
        for uri, minutes, _, amount in rows:
            self.assertEqual(int(amount), 45 + 5 * max(int(minutes) - 6, 0))
            self.assertEqual(unescape(uri), '/request.html?service=other&topic=editing&edit=video&minutes=' + minutes)
        self.assertIn('id="long-form"', PAGE)
        self.assertIn('multi-hour', PAGE)
        self.assertIn('twice the finished length', PAGE)
        self.assertIn('Round partial minutes up', PAGE)
        self.assertLess(PAGE.index('length.js?'), PAGE.index('calculator.js?'))
        target = (ROOT / 'request.html').read_text()
        self.assertLess(target.index('length.js?'), target.index('request.js?'))
        for name in ('hours','minutes'):
            self.assertRegex(PAGE, f'<label><input [^>]*id="{name}"[^>]*> [^<]+</label>')
        self.assertIn('role="status"', PAGE)
