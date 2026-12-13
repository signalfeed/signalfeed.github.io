"""Protect paid template listings independently of the free PDF example."""
from pathlib import Path
from io import BytesIO
from xml.etree import ElementTree as ET
import re
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


class MeetingPackTests(unittest.TestCase):
    def test_pack_matches_order(self):
        packs = list((ROOT / 'd').glob('*/full-template-pack.zip'))
        self.assertEqual(len(packs), 1)
        with ZipFile(packs[0]) as archive:
            self.assertIsNone(archive.testzip())
            ns = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
            for name in ('agenda.docx','minutes.docx','notice.docx'):
                with ZipFile(BytesIO(archive.read(name))) as doc:
                    self.assertIsNone(doc.testzip())
                    xml = ET.fromstring(doc.read('word/document.xml'))
                    headers = list(xml.iter(ns+'tblHeader'))
                    self.assertTrue(headers)
                    for header in headers:
                        self.assertIsNone(header.get(ns+'val'))
            self.assertCountEqual(archive.namelist(), [
                'agenda.docx', 'minutes.docx', 'notice.docx', 'budget.xlsx',
                'agenda.html', 'minutes.html', 'notice.html', 'budget.html'])
        order = (ROOT / 'order/qfybb.html').read_text()
        for term in ('$24', 'eight files', 'Word', 'Excel', 'HTML'):
            self.assertIn(term, order)

    def test_paid_offer_does_not_promote_pdf_deliverables(self):
        count = 0
        for path in [ROOT / 'accessible-meeting-agendas.html',
                     *ROOT.glob('title-ii-pdf-backlog-*.html')]:
            for paragraph in path.read_text().split('</p>'):
                if '/order/qfybb.html' not in paragraph:
                    continue
                offer = paragraph.split('/order/qfybb.html', 1)[1]
                self.assertNotRegex(offer, re.compile(
                    r'PDF/UA|tagged PDFs?|example PDFs?|check reports?|hearing notice', re.I), path.name)
                for word in ('$24', 'Word', 'Excel', 'HTML'):
                    self.assertIn(word, offer, path.name)
                count += 1
        self.assertGreaterEqual(count, 128)

    def test_guide_scope(self):
        for slug in ('scanned-minutes-accessible', 'accessible-budget-tables',
                     'accessible-word-to-pdf', 'accessible-meeting-agendas'):
            page = (ROOT / (slug + '.html')).read_text()
            self.assertNotIn('checked against WCAG 2.1 AA', page)
            self.assertIn('href="preflight.html"', page)
            self.assertIn('200 pages', page)
