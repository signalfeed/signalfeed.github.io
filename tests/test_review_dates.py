import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December"]


def ld_blocks(text):
    return [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)]


class ReviewDateTest(unittest.TestCase):
    def test_review_dates_are_machine_readable_and_match_structured_data(self):
        pages = 0
        for page in sorted(ROOT.glob("*.html")):
            text = page.read_text(errors="replace")
            meta = re.search(r'<p class="article-meta">(.*?)</p>', text, re.S)
            if not meta or "Last reviewed" not in meta.group(1):
                continue
            pages += 1
            tag = re.search(r'Last reviewed <time datetime="(\d{4})-(\d{2})-(\d{2})">([A-Z][a-z]+) (\d{4})</time>',
                            meta.group(1))
            self.assertIsNotNone(tag, f"{page.name}: review date is not wrapped in <time>")
            year, month, _, name, shown_year = tag.groups()
            self.assertEqual((year, int(month)), (shown_year, MONTHS.index(name) + 1), page.name)
            iso = "-".join(tag.groups()[:3])
            for block in ld_blocks(text):
                if "dateModified" in block:
                    self.assertEqual(block["dateModified"], iso, f"{page.name}: dateModified differs from the review date")
        self.assertGreater(pages, 200)

    def test_title_ii_guide_is_an_article_with_the_rule_as_citation(self):
        text = (ROOT / "title-ii-pdf-guide.html").read_text()
        blocks = ld_blocks(text)
        self.assertNotIn("Product", [b.get("@type") for b in blocks])
        article = next(b for b in blocks if b.get("@type") == "Article")
        h1 = re.sub(r"<[^>]+>", "", re.search(r"<h1>(.*?)</h1>", text, re.S).group(1)).strip()
        self.assertEqual(article["headline"], h1)
        self.assertEqual(article["publisher"]["name"], "SignalFeed")
        self.assertEqual(article["publisher"]["alternateName"], "SignalFeed.dev")
        self.assertTrue(any("ecfr.gov" in c["url"] and "part-35/subpart-H" in c["url"] for c in article["citation"]))

    def test_cost_page_count_matches_its_table(self):
        text = (ROOT / "pdf-remediation-cost.html").read_text()
        cells = re.findall(r"<tr><th scope=\"row\">[^<]*</th>(?:<td>[^<]*</td>){3}<td>(\d+)</td>", text)
        stated = re.search(r"The table below summarizes ([\d,]+) of them", text)
        self.assertIsNotNone(stated)
        self.assertEqual(int(stated.group(1).replace(",", "")), sum(int(c) for c in cells))


if __name__ == "__main__":
    unittest.main()
