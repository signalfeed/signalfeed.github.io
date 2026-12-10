#!/usr/bin/env python3
"""Fail on broken internal links. /jobs/ and /d/ are separate deployments; skip them."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKIP_PREFIX = ("http:", "https:", "mailto:", "tel:", "javascript:", "data:", "#")
SKIP_PATH = ("/jobs", "jobs/", "/d/", "/data/portal", "/data/sample.json")


def links(page):
    text = page.read_text(errors="replace")
    for href in re.findall(r'href="([^"]+)"', text):
        yield href


def main():
    problems = []
    pages = sorted(ROOT.glob("*.html")) + sorted(ROOT.glob("*/*.html"))
    for page in pages:
        if ".git" in page.parts:
            continue
        for href in links(page):
            if href.startswith(SKIP_PREFIX):
                continue
            path = href.split("#", 1)[0].split("?", 1)[0]
            if not path or any(path.startswith(p) or path == p.rstrip("/") for p in SKIP_PATH):
                continue
            target = (ROOT / path.lstrip("/")) if path.startswith("/") else (page.parent / path)
            if path.endswith("/"):
                target = target / "index.html"
            if not target.exists() and not (target.parent / "index.html").exists():
                problems.append(f"{page.relative_to(ROOT)} -> {href}")
    print(f"{len(pages)} pages checked, {len(problems)} broken internal links")
    for p in problems[:40]:
        print("  " + p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
