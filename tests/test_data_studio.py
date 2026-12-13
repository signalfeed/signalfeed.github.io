from pathlib import Path
import json
import re
import unittest
from html import unescape
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Studio(unittest.TestCase):
    def test_offer_to_request(self):
        home = (ROOT / 'index.html').read_text()
        studio = (ROOT / 'data-studio.html').read_text()
        catalog = json.loads(studio.split('<script type="application/ld+json">')[1].split('</script>')[0])
        self.assertEqual(len(catalog['itemListElement']), 4)
        for offer in catalog['itemListElement']:
            target = urlsplit(offer['url']).fragment
            name = offer['itemOffered']['name']
            price = '$' + offer['price']
            self.assertIn(f'data-studio.html#{target}', home)
            self.assertIn(f'<span>{name}</span><strong>{price}</strong>', home)
            section = studio.split(f'<section id="{target}"')[1].split('</section>')[0]
            self.assertIn(price + ' USD', section)
            form = urlsplit(unescape(re.search(r'href="(https://docs.google.com/forms/[^"]+)"', section)[1]))
            self.assertTrue(form.path.endswith('/viewform'))
            self.assertEqual(parse_qs(form.query)['entry.1343052519'][0].splitlines()[0], f'{name} ({price})')
            self.assertTrue((ROOT / f'assets/studio/{target}.png').is_file())
