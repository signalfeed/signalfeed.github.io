"""Protect the visible name, shared links and private intake on future rebuilds."""
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SignalFeedIdentity(unittest.TestCase):
    def test_every_public_page_carries_the_domain(self):
        for path in ROOT.rglob('*.html'):
            if (path.relative_to(ROOT).parts[0] in {'src', 'tests', 'downloads', 'node_modules', '.git'}
                    or path.name.startswith('google') or path.name == 'verapdf-pdf-ua-errors.html'):
                continue
            page = path.read_text()
            if not re.search(r'<html\b', page, re.I):
                continue
            with self.subTest(page=path.name):
                logos = re.findall(r'<img class="sf-wordmark[^>]+>', page)
                self.assertTrue(logos)
                for img in logos:
                    self.assertIn('alt="SignalFeed.dev"', img)
                    file = 'signalfeed-dark.svg' if 'sf-inverse' in img else 'signalfeed.svg'
                    self.assertIn(f'src="/assets/brand/{file}?v=sf2"', img)
                    self.assertTrue((ROOT/'assets/brand'/file).is_file())
                self.assertIn('/assets/brand/identity.css?v=', page)
                self.assertIn('/assets/signalfeed-mark.svg', page)
                self.assertIn('/assets/brand/apple-touch-icon.png', page)
                self.assertNotIn('card over a printing press', page)
                for image in re.findall(r'content="https://signalfeed.dev/(assets/og/[^"?]+)', page):
                    self.assertTrue((ROOT/image).is_file(), image)

    def test_display_type_stays_upright(self):
        # Keep ordinary prose and the lettering inside artwork independent.
        for route in ('invoice-comparison.html', 'motion/index.html', 'data-studio.html',
                      'work/index.html', 'work/alder-row/index.html'):
            page = (ROOT / route).read_text()
            with self.subTest(route=route):
                heading = re.search(r'<h1\b[^>]*>(.*?)</h1>', page, re.S).group(1)
                self.assertNotRegex(heading, r'<(?:em|i)\b')
        for path in ('styles.css', 'invoice-comparison.css', 'motion/motion.css',
                     'studio.css', 'assets/preflight.css', 'work/work.css'):
            css = (ROOT / path).read_text()
            for selector, rules in re.findall(r'([^{}]+)\{([^{}]*)\}', css):
                if re.search(r'\bh1\b|\.summary\s+\.line\b', selector):
                    with self.subTest(path=path, selector=selector.strip()):
                        self.assertNotRegex(rules, r'font(?:-style)?\s*:[^;}]*\b(?:italic|oblique)\b')

    def test_examples_and_intake(self):
        home = (ROOT/'index.html').read_text()
        pricing = (ROOT/'pricing.html').read_text()
        self.assertLess(pricing.index('id="evidence"'), pricing.index('id="services"'))
        for target in ('invoice-comparison.html', 'listen/after-dark/', 'learn/packing/'):
            self.assertIn(f'href="{target}"', pricing)
        for target in ('request.html', 'request.html?mode=services'):
            for page in (home, pricing):
                self.assertIn(f'href="{target}"', page)
        self.assertIn('id="project-request"', (ROOT/'request.html').read_text())
        for file in ('moon', 'price', 'documents'):
            drawing = ElementTree.parse(ROOT/f'assets/brand/{file}.svg')
            self.assertEqual(drawing.getroot().get('viewBox'), '0 0 720 280')
        with ZipFile(ROOT/'assets/studio/sales-example.xlsx') as book:
            self.assertTrue(book.read('xl/media/signalfeed-dark.png').startswith(b'\x89PNG'))
            for sheet in range(1, 5):
                drawing = book.read(f'xl/drawings/drawing{sheet}.xml')
                self.assertEqual(drawing.count(b'descr="SignalFeed.dev"'), 1)
                refs = book.read(f'xl/drawings/_rels/drawing{sheet}.xml.rels')
                self.assertIn(b'Target="../media/signalfeed-dark.png"', refs)
        for file in ('invoice-comparison', 'show-planner'):
            with ZipFile(ROOT/f'assets/studio/{file}.xlsx') as book:
                self.assertEqual(book.read('xl/media/signalfeed.png'),
                                 (ROOT/'assets/brand/signalfeed-signature.png').read_bytes())
                self.assertFalse(any(b'TargetMode="External"' in book.read(p) for p in book.namelist()))
