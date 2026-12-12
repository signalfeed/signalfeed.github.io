"""Lock the owner-approved home hero, pre-flight audience line and result standard.

E2/E3 changed this copy by hand, and on Dec 12 the owner put the star back to
"Public information, made useful." with "Bring us the messy version." moved into
the lede. A later rebuild or copy pass should fail here instead of quietly
dropping any of it.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = (ROOT / "index.html").read_text()
PREFLIGHT = (ROOT / "preflight.html").read_text()

STAR = "Public information, made useful."
MESSY = "Bring us the messy version."
SUBHEAD = ("A PDF a screen reader can't follow. A 300-page budget. A spreadsheet you don't quite trust. "
           "Send it over, and we'll do the work, check every file, and show you what passed, at a price that makes sense.")
STANDARD = ("Every file is checked against PDF/UA before it ships, and you get the report. "
            "We don't offer manual audits or screen-reader testing.")
AUDIENCE = ("For anyone with a PDF that needs to work for every reader, from public offices and schools "
            "to nonprofits and businesses.")
TITLE = "SignalFeed — Public information, made useful."
DESC = ("Public information, made useful. Messy PDFs, long reports and data you don't quite trust, "
        "made usable and checked. Start with a $49 PDF check.")


def plain(fragment):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", fragment)).strip()


class HomePositioningTest(unittest.TestCase):
    def test_hero_headline_is_the_star(self):
        h1 = re.search(r'<h1 id="hero-title">(.*?)</h1>', HOME, re.S).group(1)
        self.assertEqual(plain(h1), STAR)

    def test_hero_highlight_is_useful(self):
        h1 = re.search(r'<h1 id="hero-title">(.*?)</h1>', HOME, re.S).group(1)
        self.assertIn('<em>made</em> <span class="mark">useful.</span>', h1)
        self.assertNotIn("messy", h1.lower())

    def test_messy_line_leads_the_lede_in_bold_without_a_highlight(self):
        lede = re.search(r'<p class="lede">(.*?)</p>', HOME, re.S).group(1)
        self.assertTrue(lede.startswith(f'<strong>{MESSY}</strong>'), lede[:80])
        self.assertNotIn('class="mark"', lede)
        self.assertNotIn("lede .mark", (ROOT / "styles.css").read_text())
        self.assertTrue(plain(lede).startswith(f"{MESSY} {SUBHEAD}"))
        self.assertIn(SUBHEAD, HOME)

    def test_title_and_description(self):
        self.assertIn(f"<title>{TITLE}</title>", HOME)
        self.assertIn(f'<meta property="og:title" content="{TITLE}">', HOME)
        desc = re.search(r'<meta name="description" content="([^"]*)"', HOME).group(1)
        self.assertEqual(desc, DESC)
        self.assertLessEqual(len(desc), 160)
        self.assertIn(desc, HOME)  # og and twitter descriptions match

    def test_share_card_matches_the_star(self):
        self.assertIn('content="https://signalfeed.dev/assets/og/signalfeed-20261211.jpg"', HOME)
        alt = re.search(r'<meta property="og:image:alt" content="([^"]*)"', HOME).group(1)
        self.assertIn(STAR, alt)
        self.assertNotIn("messy", alt.lower())

    def test_no_share_card_carries_the_messy_headline(self):
        cards = sorted((ROOT / "assets/og").glob("*.svg"))
        self.assertTrue(cards, "no og card sources found")
        hits = [c.name for c in cards if MESSY.lower() in c.read_text(encoding="utf-8").lower()]
        self.assertEqual(hits, [], "og card source still headlines the messy line: " + ", ".join(hits))

    def test_result_standard_on_home_and_preflight(self):
        self.assertIn(STANDARD, HOME)
        self.assertIn(STANDARD, PREFLIGHT)

    def test_public_intake_and_rebuild_scope(self):
        self.assertIn("Share a public link only. Leave out personal, health and confidential information.", HOME)
        self.assertIn("Automated checks for rebuilt PDFs</strong><br>" + STANDARD, HOME)
        self.assertIn("Rebuilds are sold separately.</strong> " + STANDARD, PREFLIGHT)

    def test_preflight_audience_line(self):
        self.assertIn(AUDIENCE, PREFLIGHT)

    def test_no_city_in_public_copy(self):
        for name, text in (("index.html", HOME), ("preflight.html", PREFLIGHT)):
            self.assertNotIn("Milwaukee", text, name)
            self.assertNotIn("addressLocality", text, name)


if __name__ == "__main__":
    unittest.main()

