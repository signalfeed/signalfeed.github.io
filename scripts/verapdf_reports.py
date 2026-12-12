"""Regenerate the veraPDF report pages with complete document metadata.

The six report pages are summaries of automated validation results.  They must
carry a document language, a description and alt text for every image.  This
module adds those fields and can be run again after a report is replaced.

    python3 scripts/verapdf_reports.py --write
    python3 scripts/verapdf_reports.py --check

The build calls ``check_reports`` so a page cannot ship without the fields.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
from pathlib import Path
from typing import Dict, Iterable, List, Optional

ROOT = Path(__file__).resolve().parents[1]

# Every linked veraPDF report page.  Descriptions say which file the report
# validates and whether the sample is the before or after version.
REPORTS: Dict[str, Dict[str, str]] = {
    "downloads/samples/sample-1-final.pdf-ua1.html": {
        "title": "PDF/UA-1 report: West St. Paul council agenda sample | SignalFeed.dev",
        "description": (
            "PDF/UA-1 validation report for the rebuilt 4-page West "
            "St. Paul City Council meeting agenda sample (sample 1)."
        ),
    },
    "downloads/samples/sample-2-final.pdf-ua1.html": {
        "title": "PDF/UA-1 report: Brooklyn Park council agenda sample | SignalFeed.dev",
        "description": (
            "PDF/UA-1 validation report for the rebuilt 1-page Brooklyn "
            "Park special City Council meeting agenda sample (sample 2)."
        ),
    },
    "downloads/samples/sample-3-final.pdf-ua1.html": {
        "title": "PDF/UA-1 report: St. Augusta fee schedule sample | SignalFeed.dev",
        "description": (
            "PDF/UA-1 validation report for the rebuilt 6-page City of "
            "St. Augusta 2026 fee schedule sample (sample 3)."
        ),
    },
    "downloads/autotag-demo/after-pdf-ua-report.html": {
        "title": "PDF/UA-1 report: Sampleton agenda after rebuild | SignalFeed.dev",
        "description": (
            "PDF/UA-1 validation report for the Sampleton city agenda "
            "after the accessibility rebuild. The rebuilt file passes PDF/UA-1."
        ),
    },
    "downloads/autotag-demo/before-pdf-ua-report.html": {
        "title": "PDF/UA-1 report: Sampleton agenda before rebuild | SignalFeed.dev",
        "description": (
            "PDF/UA-1 validation report for the untagged Sampleton city "
            "agenda before the accessibility rebuild. The source file fails PDF/UA-1."
        ),
    },
    "downloads/meeting-agenda.pdf-ua1.html": {
        "title": "PDF/UA-1 report: rebuilt meeting agenda | SignalFeed.dev",
        "description": (
            "PDF/UA-1 validation report for the rebuilt public meeting "
            "agenda sample."
        ),
    },
}

DEFAULT_TITLE = "PDF/UA-1 validation report | SignalFeed.dev"
DEFAULT_DESCRIPTION = "PDF/UA-1 validation report for a rebuilt PDF sample."
LOGO_ALT = "Report logo"
IMAGE_ALT = "Image in the validation report"


def report_paths(root: Path = ROOT) -> List[Path]:
    """Return every generated veraPDF report page in the site tree."""
    root = Path(root)
    patterns = (
        "downloads/samples/*.pdf-ua1.html",
        "downloads/autotag-demo/*pdf-ua-report.html",
        "downloads/meeting-agenda.pdf-ua1.html",
    )
    found: List[Path] = []
    for pattern in patterns:
        found.extend(root.glob(pattern))
    return sorted({path for path in found if path.is_file()})


def _meta_description(tag: str) -> bool:
    return bool(re.search(r"\bname\s*=\s*([\"'])description\1", tag, re.I))


def _fix_image(tag: str) -> str:
    """Add alt text only when the image has no non-empty alt attribute."""
    alt = re.search(r"\balt\s*=\s*([\"'])(.*?)\1", tag, re.I | re.S)
    if alt and alt.group(2).strip():
        return tag
    if alt:
        replacement = f'alt="{LOGO_ALT if "data:image" in tag.lower() else IMAGE_ALT}"'
        return tag[: alt.start()] + replacement + tag[alt.end() :]
    if re.search(r"\balt\s*=", tag, re.I):
        return tag  # an unquoted value; the checker will report it if it is empty
    value = LOGO_ALT if "data:image" in tag.lower() else IMAGE_ALT
    return tag[:-1] + f' alt="{value}">'


def normalize(
    text: str,
    *,
    title: Optional[str] = None,
    description: Optional[str] = None,
) -> str:
    """Return one report page with complete language, description and alt text."""
    if not re.search(r"<html\b", text, re.I):
        raise ValueError("report page has no <html> element")

    text = re.sub(r"<html\b[^>]*>", '<html lang="en">', text, count=1, flags=re.I)

    # Remove old description tags, then add exactly one after <head>.
    text = re.sub(
        r"<meta\b[^>]*>",
        lambda match: "" if _meta_description(match.group(0)) else match.group(0),
        text,
        flags=re.I,
    )
    chosen_description = description or DEFAULT_DESCRIPTION
    meta = (
        '<meta name="description" content="'
        + html.escape(chosen_description, quote=True)
        + '">'
    )
    if re.search(r"<head\b[^>]*>", text, re.I):
        text = re.sub(
            r"(<head\b[^>]*>)",
            lambda match: match.group(1) + "\n" + meta,
            text,
            count=1,
            flags=re.I,
        )
    else:
        text = re.sub(
            r"(<html\b[^>]*>)",
            lambda match: match.group(1) + "\n<head>\n" + meta + "\n</head>",
            text,
            count=1,
            flags=re.I,
        )

    if title:
        escaped = html.escape(title, quote=True)
        if re.search(r"<title\b[^>]*>.*?</title>", text, re.I | re.S):
            text = re.sub(
                r"<title\b[^>]*>.*?</title>",
                "<title>" + escaped + "</title>",
                text,
                count=1,
                flags=re.I | re.S,
            )
        else:
            text = re.sub(
                r"(</head>)",
                "<title>" + escaped + "</title>\n" + r"\1",
                text,
                count=1,
                flags=re.I,
            )

    text = re.sub(r"<img\b[^>]*>", lambda match: _fix_image(match.group(0)), text, flags=re.I)
    return text


def check_text(text: str) -> List[str]:
    """Return the language, description, title and image-alt problems."""
    problems: List[str] = []
    html_tag = re.search(r"<html\b([^>]*)>", text, re.I)
    if not html_tag or not re.search(r"\blang\s*=\s*([\"'])[^\"']+\1", html_tag.group(1), re.I):
        problems.append("missing or empty <html lang>")

    metas = re.findall(r"<meta\b[^>]*>", text, re.I)
    descriptions = [
        re.search(r"\bcontent\s*=\s*([\"'])(.*?)\1", tag, re.I | re.S)
        for tag in metas
        if _meta_description(tag)
    ]
    if not descriptions:
        problems.append("missing <meta name=description>")
    elif not any(match and match.group(2).strip() for match in descriptions):
        problems.append("empty <meta name=description>")

    title = re.search(r"<title\b[^>]*>(.*?)</title>", text, re.I | re.S)
    if not title or not re.sub(r"<[^>]+>", "", title.group(1)).strip():
        problems.append("missing or empty <title>")

    for index, tag in enumerate(re.findall(r"<img\b[^>]*>", text, re.I), start=1):
        alt = re.search(r"\balt\s*=\s*([\"'])(.*?)\1", tag, re.I | re.S)
        if not alt or not alt.group(2).strip():
            problems.append(f"image {index} has no alt text")
    return problems


def report_pdf(path: Path) -> Path:
    name = path.name.replace(".pdf-ua1.html", ".pdf").replace(
        "-pdf-ua-report.html", "-sampleton-agenda.pdf")
    return path.with_name(name)


def check_reports(root: Path = ROOT) -> List[str]:
    """Return every metadata problem in every generated report page."""
    root = Path(root)
    problems: List[str] = []
    for relative in REPORTS:
        path = root / relative
        if not path.exists():
            problems.append(f"{relative}: file is missing")
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        if re.search(r"vera\s*pdf|/Users/|/private/tmp/|data:image/", text, re.I):
            problems.append(f"{relative}: private report data")
        pdf = report_pdf(path)
        if not pdf.is_file() or hashlib.sha256(pdf.read_bytes()).hexdigest() not in text or pdf.name not in text:
            problems.append(f"{relative}: missing or stale PDF reference")
        for problem in check_text(text):
            problems.append(f"{relative}: {problem}")
    # Catch a new report page that is not in the manifest.  It still has to
    # pass the same metadata check; a fallback description is added on write.
    known = {str((root / relative).resolve()) for relative in REPORTS}
    for path in report_paths(root):
        if str(path.resolve()) in known:
            continue
        for problem in check_text(path.read_text(encoding="utf-8", errors="replace")):
            problems.append(f"{path.relative_to(root)}: {problem}")
    return problems


ARTIFACT_AUDIT = "downloads/generated-artifact-audit.json"


def check_artifacts(root: Path = ROOT) -> List[str]:
    """Check the pipeline's audit of every generated PDF artifact."""
    path = Path(root) / ARTIFACT_AUDIT
    if not path.exists():
        return [f"{ARTIFACT_AUDIT}: audit file is missing"]
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as exc:
        return [f"{ARTIFACT_AUDIT}: invalid JSON: {exc}"]
    if not isinstance(data, list):
        return [f"{ARTIFACT_AUDIT}: audit must be a list"]
    if len(data) != 50:
        return [f"{ARTIFACT_AUDIT}: expected 50 artifacts, found {len(data)}"]
    problems: List[str] = []
    for index, item in enumerate(data, start=1):
        if not isinstance(item, dict):
            problems.append(f"artifact {index}: not an object")
            continue
        name = item.get("file") or f"artifact {index}"
        if not item.get("ok"):
            problems.append(f"{name}: audit did not pass")
        if not str(item.get("language") or "").strip():
            problems.append(f"{name}: missing language")
        if not str(item.get("description") or "").strip():
            problems.append(f"{name}: missing description")
        if int(item.get("bad_alt") or 0) != 0:
            problems.append(f"{name}: {item.get('bad_alt')} figure(s) have bad alt text")
    return problems


def write_reports(root: Path = ROOT) -> List[str]:
    """Rewrite each report page with complete metadata. Return changed paths."""
    root = Path(root)
    changed: List[str] = []
    known = {str((root / relative).resolve()) for relative in REPORTS}
    paths = [root / relative for relative in REPORTS] + [
        path for path in report_paths(root) if str(path.resolve()) not in known
    ]
    for path in paths:
        relative = str(path.relative_to(root))
        spec = REPORTS.get(relative, {})
        original = path.read_text(encoding="utf-8", errors="replace")
        title = spec.get("title") or DEFAULT_TITLE
        description = spec.get("description") or DEFAULT_DESCRIPTION
        updated = normalize(original, title=title, description=description)
        if updated != original:
            path.write_text(updated, encoding="utf-8")
            changed.append(relative)
    return changed


def main(argv: Optional[Iterable[str]] = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="rewrite the report pages")
    parser.add_argument("--check", action="store_true", help="check the report pages")
    args = parser.parse_args(list(argv) if argv is not None else None)
    if args.write:
        changed = write_reports(ROOT)
        for relative in changed:
            print(f"wrote {relative}")
        if not changed:
            print("report pages already have complete metadata")
    problems = check_reports(ROOT)
    if problems:
        print("REPORT PAGE PROBLEMS:")
        for problem in problems:
            print("  " + problem)
        return 1
    print(f"OK: {len(report_paths(ROOT))} report pages have language, description and image alt text")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
