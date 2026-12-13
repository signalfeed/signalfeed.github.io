"""Check the actual downloads and nested workbooks, including paid packs."""
from pathlib import Path
from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import unittest

ROOT = Path(__file__).resolve().parents[1]
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


class ExcelPackages(unittest.TestCase):
    def check_file(self, source):
        with ZipFile(source) as book:
            self.assertIsNone(book.testzip())
            self.assertEqual(len(set(book.namelist())), len(book.namelist()))
            if getattr(source,'name','') in {'sales-example.xlsx', 'show-planner.xlsx'}:
                props = ET.fromstring(book.read('xl/workbook.xml')).find(NS+'calcPr')
                self.assertEqual(props.get('calcMode','auto'),'auto')
                self.assertIn(props.get('iterate','0'), ('0','false'))
            styles = ET.fromstring(book.read('xl/styles.xml'))
            for font in styles.find(NS+'fonts'):
                parts = [e.tag.split('}')[-1] for e in font]
                if 'name' in parts and 'color' in parts:
                    self.assertLess(parts.index('color'), parts.index('name'))
            for part in book.namelist():
                if part.startswith('xl/worksheets/sheet') and part.endswith('.xml'):
                    sheet = ET.fromstring(book.read(part))
                    for view in sheet.iter(NS+'sheetView'):
                        panes = view.findall(NS+'pane')
                        self.assertLessEqual(len(panes), 1, part)
                        if panes:
                            self.assertIs(view[0], panes[0])
                    if part.endswith('/sheet2.xml') and getattr(source,'name','') == 'sales-example.xlsx':
                        pane = sheet.find('.//'+NS+'pane')
                        self.assertEqual(pane.get('topLeftCell'), 'A5')
                        self.assertEqual(pane.get('state'), 'frozen')

    def test_downloads(self):
        paths = list(ROOT.rglob('*.xlsx'))
        self.assertIn(ROOT/'assets/studio/sales-example.xlsx', paths)
        self.assertIn(ROOT/'assets/studio/show-planner.xlsx', paths)
        for path in paths:
            with self.subTest(file=path.name):
                self.check_file(path)
        for pack in ROOT.rglob('*.zip'):
            with ZipFile(pack) as archive:
                for name in archive.namelist():
                    if name.lower().endswith('.xlsx'):
                        with self.subTest(file=name):
                            self.check_file(BytesIO(archive.read(name)))
