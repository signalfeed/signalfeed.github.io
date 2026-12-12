"""Lock the owner-approved home hero, pre-flight audience line and result standard.

E2/E3 changed this copy by hand. A later rebuild or copy pass should fail here
instead of quietly dropping it.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = (ROOT / "index.html").read_text()
PREFLIGHT = (ROOT / "preflight.html").read_text()

SUBHEAD = ("A PDF a screen reader can't follow. A 300-page budget. A spreadsheet you don't quite trust. "
           "Send it over, and we'll do the work, check every file, and show you what passed, at a price that makes sense.")
STANDARD = ("Every file is checked against PDF/UA before it ships, and you get the report. "
            "We don't offer manual audits or screen-reader testing.")
AUDIENCE = ("For anyone with a PDF that needs to work for every reader, from public offices and schools "
            "to nonprofits and businesses.")


class HomePositioningTest(unittest.TestCase):
    def test_hero_headline(self):
        h1 = re.search(r'<h1 id="hero-title">(.*?)</h1>', HOME, re.S).group(1)
        self.assertEqual(re.sub(r"<[^>]+>", "", h1).strip(), "Bring us the messy version.")

    def test_subhead_is_word_for_word(self):
        self.assertIn(SUBHEAD, HOME)

    def test_hero_highlight(self):
        h1 = re.search(r'<h1 id="hero-title">(.*?)</h1>', HOME, re.S).group(1)
        self.assertIn('<span class="mark"><em>messy</em> version.</span>', h1)

    def test_title_and_description(self):
        self.assertIn("<title>SignalFeed: Bring us the messy version.</title>", HOME)
        desc = re.search(r'<meta name="description" content="([^"]*)"', HOME).group(1)
        self.assertEqual(
            desc,
            "Messy PDFs, long reports and data you don't quite trust, made usable and checked. "
            "Fixed quotes. Start with a $49 PDF check.",
        )
        self.assertLessEqual(len(desc), 160)

    def test_result_standard_on_home_and_preflight(self):
        self.assertIn(STANDARD, HOME)
        self.assertIn(STANDARD, PREFLIGHT)

    def test_preflight_audience_line(self):
        self.assertIn(AUDIENCE, PREFLIGHT)

    def test_no_city_in_public_copy(self):
        for name, text in (("index.html", HOME), ("preflight.html", PREFLIGHT)):
            self.assertNotIn("Milwaukee", text, name)
            self.assertNotIn("addressLocality", text, name)


if __name__ == "__main__":
    unittest.main()
