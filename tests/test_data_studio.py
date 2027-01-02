from pathlib import Path
import json
import re
import unittest
from html import unescape
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Studio(unittest.TestCase):
    def test_offer_to_request(self):
        pricing = (ROOT / 'pricing.html').read_text()
        studio = (ROOT / 'data-studio.html').read_text()
        catalog = json.loads(studio.split('<script type="application/ld+json">')[1].split('</script>')[0])
        self.assertEqual(len(catalog['itemListElement']), 4)
        for offer in catalog['itemListElement']:
            target = urlsplit(offer['url']).fragment
            name = offer['itemOffered']['name']
            price = '$' + offer['price']
            self.assertIn(f'request.html?service={target}', pricing)
            self.assertIn(f'<span>{name}</span><strong>{price}</strong>', pricing)
            section = studio.split(f'<section id="{target}"')[1].split('</section>')[0]
            self.assertIn(price + ' USD', section)
            form = urlsplit(re.search(r'class="btn btn-primary" href="([^"]+)"', section)[1])
            self.assertEqual(form.path, 'request.html')
            self.assertEqual(parse_qs(form.query), {'service': [target]})
            request = (ROOT / 'request.html').read_text()
            self.assertIn(f'value="{target}">{name}</option>', request)
            self.assertIn(f'<summary class="terms">{price} USD package', section)
            self.assertIn('id="request-scope"', request)
            self.assertIn('src="catalog.js?', request)
            asset = 'research.png' if target == 'research' else f'orbit-{target}.svg'
            self.assertIn(f'assets/studio/{asset}',studio)
            self.assertTrue((ROOT / 'assets' / 'studio' / asset).is_file())
