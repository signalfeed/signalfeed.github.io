import html
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
RULES = [
    ("human-review promise", r"(a person (reviews|checks)|reviewed by (a person|hand)|review by a person|human review of every|careful human review|checked by hand on a sample|goes to a person instead)"),
    ("form/complex offer", r"(\$\d+\s*(/|per)\s*form|\$\d+ complex page|permit forms\s*·|accessible pdfs, forms)"),
    ("owner identity", r"(aaron|rabinowe|umich\.edu|aaronsignalfeed|aaron\.signalfeed)"),
    ("dead email route", r"email us the file"),
    ("free paid-report substitute", r"(report back free|free veraPDF report|send (you )?the reports? free|run veraPDF.*for free)"),
]


def plain(path):
    text = path.read_text(errors="replace")
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", text, flags=re.S)
    return html.unescape(re.sub(r"<[^>]+>", " ", text))


class ClaimsTest(unittest.TestCase):
    def test_no_forbidden_claims(self):
        problems = []
        pages = sorted(ROOT.glob("*.html")) + [ROOT / "checker.js", ROOT / "src" / "checker-script.html"]
        for page in pages:
            text = plain(page)
            for name, rx in RULES:
                for match in re.finditer(rx, text, re.I):
                    problems.append(f"{page.name}: {name}: {match.group(0)!r}")
        self.assertEqual(problems, [])


if __name__ == "__main__":
    unittest.main()
