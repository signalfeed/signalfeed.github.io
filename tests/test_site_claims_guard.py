"""Guard the owner's public-wording rules after every build.

Rules protected here (AGENTS.md, 2026-12-11/12):
- no location in public (the address belongs only in email footers),
- no named validator, software, model or AI wording in our own copy,
- no untrue "no person reads your files",
- every refund promise states that processing fees are kept.

The published report artifacts under downloads/ are the validator's own unedited
output, so they may name it; nothing else may.
"""
import html
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

AI_PATTERNS = [
    re.compile(r"\bAI\b", re.I),
    re.compile(r"artificial intelligence", re.I),
]
BANNED = [
    (re.compile(r"veraPDF|verapdf"), "validator name"),
    (re.compile(r"Based in Milwaukee"), "city in public copy"),
    (re.compile(r"addressLocality"), "postal address in schema"),
    (re.compile(r"no person reads", re.I), "untrue file-handling claim"),
]
REFUND_OK = ("minus processing fees",)
REFUND_SKIP = ("non-refundable", "refund rows", "refund rule", "refunding")


def plain(text):
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html.unescape(text))


def wording_problems(name, text):
    found = []
    for pattern, label in BANNED:
        if pattern.search(text):
            found.append(f"{name}: {label}")
    for pattern in AI_PATTERNS:
        m = pattern.search(text)
        if m:
            found.append(f"{name}: banned wording '{m.group(0)}'")
    return found


# A speaker names an external campaign in the independent podcast transcript.
PODCAST_CAMPAIGN = (
    "So we created an activity called Refund for Freedom, where we help and empower users "
    "to get the license cost that they had to pay with the devices refunded."
)


def refund_problems(name, text):
    found = []
    for sentence in re.split(r"(?<=[.!?])\s+", plain(text)):
        if name == "work/on-mic/index.html" and sentence.strip() == PODCAST_CAMPAIGN:
            continue
        low = sentence.lower()
        if "refund" not in low or len(sentence) < 15:
            continue
        if any(ok in low for ok in REFUND_OK) or any(skip in low for skip in REFUND_SKIP):
            continue
        found.append(f"{name}: {sentence.strip()[:100]}")
    return found


def authored_pages():
    for page in ROOT.rglob("*.html"):
        if {"downloads", "src"} & set(page.parts):
            continue
        yield page


class SiteClaimsGuardTest(unittest.TestCase):
    def test_guide_and_agenda_wording_no_longer_exempt(self):
        button = '<button aria-controls="guide-pane" hidden>AI guide</button>'
        self.assertTrue(wording_problems("request.html", button))
        self.assertTrue(wording_problems("index.html", button))
        self.assertTrue(wording_problems("data-center-agenda-watch.html", "AI campus"))
        self.assertTrue(wording_problems("request.html", '<button aria-label="Ai guide">Guide</button>'))
        self.assertFalse(wording_problems("request.html", "Project guide"))

    def test_authored_pages_have_no_forbidden_wording(self):
        problems = []
        for page in authored_pages():
            problems += wording_problems(str(page.relative_to(ROOT)), page.read_text(errors="replace"))
        self.assertEqual(problems, [], "\n".join(problems))

    def test_sources_and_templates_have_no_forbidden_wording(self):
        sources = list((ROOT / "src").glob("*.json")) + list((ROOT / "src").glob("*.html"))
        sources += [ROOT / name for name in (
            "build.py", "readiness.py", "scripts/build_work.py", "scripts/selected_work.json",
            "brief-guide.js", "studio-entry.js", "request.js", "catalog.js",
        )]
        problems = []
        for path in sources:
            text = path.read_text(errors="replace")
            if path.name in ("build.py", "readiness.py"):
                # Imports name the report helper module; they are code, not copy.
                text = "\n".join(l for l in text.splitlines()
                                 if not l.lstrip().startswith(("import ", "from "))
                                 and "verapdf_reports" not in l)
            problems += wording_problems(str(path.relative_to(ROOT)), text)
        self.assertEqual(problems, [], "\n".join(problems))

    def test_campaign_quote_does_not_exempt_any_offer(self):
        page = "work/on-mic/index.html"
        self.assertFalse(refund_problems(page, PODCAST_CAMPAIGN))
        self.assertTrue(refund_problems("request.html", PODCAST_CAMPAIGN))
        self.assertTrue(refund_problems(page, PODCAST_CAMPAIGN + " I offer a full refund."))
        self.assertTrue(refund_problems(page, "Refund for Freedom includes a full refund."))

    def test_every_refund_promise_names_the_fee(self):
        problems = []
        for page in list(authored_pages()) + list((ROOT / "d").rglob("*.html")):
            problems += refund_problems(str(page.relative_to(ROOT)), page.read_text(errors="replace"))
        for path in (ROOT / "src").glob("*.json"):
            problems += refund_problems(str(path.relative_to(ROOT)), path.read_text(errors="replace"))
        self.assertEqual(problems, [], "\n".join(problems))


if __name__ == "__main__":
    unittest.main()
