"""Keep every arrival in the public demo aligned with both downloadable examples."""
from pathlib import Path
import re
import sqlite3
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class Rollwerk(unittest.TestCase):
    def test_balances(self):
        expected = {
            20: (300, 100, 600),
            30: (180, 0, 450),
            35: (120, -50, 375),
            45: (0, -150, 225),
            50: (-60, -200, 150),
        }
        with sqlite3.connect(':memory:') as sql:
            for suffix in ('', '-de'):
                text = (ROOT / ('work/media/rollwerk' + suffix + '-sql.txt')).read_text()
                for time, amounts in expected.items():
                    actual = sql.execute(text.replace('(VALUES (35))', f'(VALUES ({time}))')).fetchall()
                    self.assertEqual(actual, [(line, duration, max(0, n), max(0, -n))
                                              for line, duration, n in zip('ABC', (45, 30, 60), amounts)])

    def test_journeys(self):
        for lang, path, target in [('de', 'de/', '/work/rollwerk/de/projekt/'),
                                    ('en', '', '/request.html?service=dashboard&amp;work=rollwerk')]:
            page = (ROOT / 'work/rollwerk' / path / 'index.html').read_text()
            self.assertIn(f'<html lang="{lang}">', page)
            self.assertIn(f'href="{target}"', page)
            self.assertEqual(re.findall(r'data-min="(\d+)"', page), ['20', '30', '35', '45', '50'])
            self.assertIn('data-min="35" aria-pressed="true"', page)
            self.assertIn('50 m', page)
        form = (ROOT / 'work/rollwerk/de/projekt/index.html').read_text()
        self.assertIn('lang="de"', form)
        self.assertIn('service=dashboard&amp;work=rollwerk', form)
        self.assertIn('"sample": "Rollwerk"', form)
        self.assertNotIn('Cabina 33', form)
        subprocess.run(['node', 'tests/rollwerk.mjs'], cwd=ROOT, check=True, timeout=12)
