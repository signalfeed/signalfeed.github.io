import posixpath
import re
import shutil
import subprocess
import unittest
import urllib.parse
import urllib.robotparser
import xml.etree.ElementTree as ET
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://signalfeed.dev/"
TARGETS = {
    "preflight.html",
    "preflight-intake.html",
    "preflight-received.html",
    "title-ii-pdf-guide.html",
    "pdf-remediation-cost.html",
    "pdf-ua-errors-explained.html",
}


class RevenueCrawlTest(unittest.TestCase):
    @staticmethod
    def normalise(href):
        parsed = urllib.parse.urlparse(urllib.parse.urljoin(SITE, href))
        if parsed.netloc != "signalfeed.dev":
            return ""
        path = parsed.path or "/"
        if path.endswith("/"):
            path += "index.html"
        return posixpath.normpath(path).lstrip("/")

    def links_from(self, page):
        text = (ROOT / page).read_text(errors="replace")
        for href in re.findall(r'<a\b[^>]*\bhref=["\']([^"\']+)', text, re.I | re.S):
            link = self.normalise(href)
            if link and (ROOT / link).is_file():
                yield link

    def reachable(self):
        seen = {"index.html"}
        queue = deque([("index.html", 0)])
        found = {}
        while queue:
            page, depth = queue.popleft()
            if page in TARGETS:
                found.setdefault(page, depth)
            if depth == 3:
                continue
            for link in self.links_from(page):
                if link not in seen:
                    seen.add(link)
                    queue.append((link, depth + 1))
        return found

    def sitemap_entries(self):
        root = ET.parse(ROOT / "sitemap.xml").getroot()
        entries = {}
        for node in root.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}url"):
            loc = node.find("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")
            lastmod = node.find("{http://www.sitemaps.org/schemas/sitemap/0.9}lastmod")
            if loc is not None and lastmod is not None:
                path = self.normalise(loc.text)
                if path:
                    entries[path] = lastmod.text
        return entries

    def test_each_target_is_reachable_in_three_clicks(self):
        found = self.reachable()
        for target in sorted(TARGETS):
            self.assertIn(target, found, target)
            self.assertLessEqual(found[target], 3, target)

    def test_each_target_is_indexable_and_has_a_self_canonical(self):
        for target in sorted(TARGETS):
            text = (ROOT / target).read_text(errors="replace")
            for tag in re.findall(r"<meta\b[^>]*>", text, re.I | re.S):
                if re.search(r'name=["\']robots["\']', tag, re.I) and re.search(
                    r'content=["\'][^"\']*noindex', tag, re.I
                ):
                    self.fail(f"{target} has a noindex meta tag")
            canon = [
                tag
                for tag in re.findall(r"<link\b[^>]*>", text, re.I | re.S)
                if re.search(r'rel=["\']canonical["\']', tag, re.I)
            ]
            self.assertEqual(len(canon), 1, target)
            href = re.search(r'href=["\']([^"\']+)', canon[0], re.I)
            self.assertIsNotNone(href, target)
            self.assertEqual(href.group(1), SITE + target, target)

    def test_each_target_is_allowed_by_robots_txt(self):
        parser = urllib.robotparser.RobotFileParser()
        parser.parse((ROOT / "robots.txt").read_text().splitlines())
        for target in sorted(TARGETS):
            self.assertTrue(parser.can_fetch("*", SITE + target), target)

    def test_each_target_is_in_the_sitemap_with_a_lastmod(self):
        entries = self.sitemap_entries()
        for target in sorted(TARGETS):
            self.assertIn(target, entries, target)
            self.assertRegex(entries[target] or "", r"^\d{4}-\d{2}-\d{2}$", target)

    @unittest.skipUnless((ROOT / ".git").exists() and shutil.which("git"), "git history is required")
    def test_each_target_sitemap_date_is_not_older_than_its_commit(self):
        shallow = subprocess.check_output(
            ["git", "rev-parse", "--is-shallow-repository"], cwd=ROOT, text=True
        ).strip()
        if shallow == "true":
            self.skipTest("shallow clone has no reliable page history")
        entries = self.sitemap_entries()
        for target in sorted(TARGETS):
            self.assertIn(target, entries, target)
            commit_date = subprocess.check_output(
                ["git", "log", "-1", "--format=%cs", "--", target],
                cwd=ROOT,
                text=True,
            ).strip()
            self.assertTrue(commit_date, target)
            self.assertGreaterEqual(entries[target], commit_date, f"{target}: {entries[target]} < {commit_date}")


if __name__ == "__main__":
    unittest.main()
