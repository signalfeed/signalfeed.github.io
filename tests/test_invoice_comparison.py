"""Keep the interactive comparison, public Excel example, and quote entry in sync."""
from collections import defaultdict
from decimal import Decimal
from hashlib import sha256
from html import unescape
from pathlib import Path
import re
import unittest
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SHEET = ROOT / 'assets/studio/invoice-comparison.xlsx'
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


class InvoiceExample(unittest.TestCase):
    def test_reviewed_workbook_and_demo(self):
        # This is the exact release opened and exercised in Excel for Mac.
        self.assertEqual(sha256(SHEET.read_bytes()).hexdigest(),
                         '3b9f86ffc8dc5ecc3361618ce62ba61a679e125a775cecd5f3f852a43940281f')
        with ZipFile(SHEET) as book:
            self.assertIsNone(book.testzip())
            self.assertFalse(any('vbaProject' in f or 'externalLinks' in f for f in book.namelist()))
            def cells(n):
                sheet = ET.fromstring(book.read(f'xl/worksheets/sheet{n}.xml'))
                return {c.get('r'): c.findtext(NS+'v') for c in sheet.iter(NS+'c')}
            summary, lists = cells(1), cells(2)
        self.assertEqual([summary[c+'6'] for c in 'BCDEF'], ['17951.53','17951.53','0','20','6'])
        records = defaultdict(lambda: [[], []])
        for side, (key, amt) in enumerate([('B','C'), ('F','G')]):
            for i in range(9,49):
                value = lists.get(f'{key}{i}')
                if value:
                    records[value][side].append(int(Decimal(lists[f'{amt}{i}'])*100))
        view = (ROOT/'invoice-comparison.js').read_text()
        stable = {k: a[0] for k,(a,b) in records.items() if len(a)==1 and a==b}
        self.assertIn(f'const fixedMatches = {len(stable)};', view)
        self.assertIn(f'const unchangedCents = {sum(stable.values())};', view)
        self.assertEqual(set(records)-set(stable), {'OR-142','OR-143','0045','45','OR-145','OR-146'})
        for n, name in enumerate(['left','right']):
            fragments = re.findall(rf'^ +{name}: (.*),$', view, re.M)
            visible = defaultdict(list)
            for index, cents in re.findall(r"\['([^']+)',(\d+)\]", ''.join(fragments)):
                visible[index].append(int(cents))
            self.assertEqual(dict(visible), {k: pair[n] for k,pair in records.items() if k not in stable and pair[n]})

    def test_offer_and_privacy(self):
        html = unescape((ROOT/'invoice-comparison.html').read_text())
        self.assertNotRegex(html, r'<(?:input|textarea|form)\b|buy\.stripe')
        self.assertIn('download href="assets/studio/invoice-comparison.xlsx"', html)
        self.assertIn('40 rows per list', html)
        self.assertEqual(html.count('href="request.html?service=other&topic=invoices&from=invoice-example"'), 2)
        self.assertIn('href="invoice-comparison.html"', (ROOT/'data-studio.html').read_text())
        self.assertNotRegex((ROOT/'invoice-comparison.js').read_text(),
                            r'\b(?:fetch|sendBeacon|XMLHttpRequest|localStorage|sessionStorage|innerHTML)\b')
