import unittest
from pathlib import Path

from scripts.verapdf_reports import (
    REPORTS,
    check_reports,
    check_text,
    normalize,
    report_paths,
)

ROOT = Path(__file__).resolve().parents[1]


class VerapdfReportPageTests(unittest.TestCase):
    def test_original_report_addresses_reach_the_matching_file(self):
        # These exact six addresses were shared before the report rename.
        # Preserve the case on Linux. A Mac can mask mistakes in path casing.
        pages = {p.relative_to(ROOT).as_posix() for p in (ROOT / "downloads").rglob("*.html")}
        sitemap = (ROOT / "sitemap.xml").read_text()
        for current in REPORTS:
            previous = (current.replace(".pdf-ua1.html", ".verapdf-ua1.html")
                               .replace("-pdf-ua-report.html", "-veraPDF-report.html"))
            with self.subTest(previous=previous):
                self.assertNotEqual(previous, current)
                self.assertIn(previous, pages)
                self.assertIn(current, pages)
                self.assertNotIn(previous, sitemap)
                bridge = (ROOT / previous).read_text()
                self.assertIn('name="robots" content="noindex"', bridge)
                self.assertIn('name="referrer" content="no-referrer"', bridge)
                self.assertIn('data-private-request', bridge)
                self.assertIn(f'rel="canonical" href="https://signalfeed.dev/{current}"', bridge)
                self.assertIn(f'http-equiv="refresh" content="0; url=/{current}"', bridge)
                self.assertIn(f'<a href="/{current}">', bridge)
                self.assertNotIn('verapdf', bridge.lower())
                self.assertEqual(bridge.count('<script'), 1)
                current_html = (ROOT / current).read_text()
                self.assertNotIn('http-equiv="refresh"', current_html)
                self.assertIn('href="/checker.html"', current_html)
                self.assertIn('missing tags', current_html)

    def test_archived_example_warns_before_the_technical_result(self):
        page = (ROOT / "downloads/samples/sample-3-final.pdf-ua1.html").read_text()
        self.assertIn('name="robots" content="noindex"', page)
        self.assertIn('<title>Withdrawn', page)
        notice, _ = page.split('<section aria-label="Automated result">')
        self.assertIn('Withdrawn example.', notice)
        self.assertIn('Do not use it as a fee schedule.', notice)
        self.assertIn('href="/pdf-remediation-before-after.html"', notice)
        self.assertNotRegex(page, r'href="[^"]*sample-3-[^"]*\.pdf"')

    def test_all_six_report_pages_are_found(self):
        pages = {path.relative_to(ROOT).as_posix() for path in report_paths(ROOT)}
        self.assertEqual(pages, set(REPORTS))
        self.assertEqual(len(pages), 6)

    def test_every_page_has_language_description_and_image_alt(self):
        self.assertEqual(check_reports(ROOT), [])

    def test_public_reports_reject_raw_output_and_stale_files(self):
        from tempfile import TemporaryDirectory
        from scripts.verapdf_reports import report_pdf
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for relative in REPORTS:
                path = root / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes((ROOT / relative).read_bytes())
                report_pdf(path).write_bytes(report_pdf(ROOT / relative).read_bytes())
            self.assertEqual(check_reports(root), [])
            path.write_text(path.read_text() + "<!-- /private/tmp/raw -->")
            report_pdf(path).write_bytes(b"changed")
            errors = check_reports(root)
            self.assertTrue(any("private report data" in e for e in errors))
            self.assertTrue(any("stale PDF" in e for e in errors))

    def test_normalizer_fills_missing_metadata(self):
        page = (
            '<!DOCTYPE HTML><html><head><title>Report</title></head>'
            '<body><img src="data:image/png;base64,abc"></body></html>'
        )
        result = normalize(page, title="Report title", description="A report description.")
        self.assertIn('<html lang="en">', result)
        self.assertIn('name="description" content="A report description."', result)
        self.assertRegex(result, r'<img[^>]*\balt="[^"]+"')
        self.assertEqual(check_text(result), [])

    def test_checker_rejects_missing_metadata(self):
        problems = check_text("<html><head><title></title></head><body><img src='x'></body></html>")
        self.assertTrue(any("lang" in problem for problem in problems))
        self.assertTrue(any("description" in problem for problem in problems))
        self.assertTrue(any("title" in problem for problem in problems))
        self.assertTrue(any("alt" in problem for problem in problems))


class GeneratedArtifactAuditTests(unittest.TestCase):
    def test_pipeline_audit_is_present_and_clean(self):
        from scripts.verapdf_reports import check_artifacts

        self.assertEqual(check_artifacts(ROOT), [])

    def test_audit_rejects_a_bad_figure(self):
        import json
        import tempfile
        from scripts.verapdf_reports import check_artifacts

        entries = [
            {"file": f"file-{i}.pdf", "language": "en-US",
             "description": "A report.", "figures": 1, "bad_alt": 0, "ok": True}
            for i in range(50)
        ]
        entries[7]["bad_alt"] = 1
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "downloads"
            path.mkdir()
            (path / "generated-artifact-audit.json").write_text(json.dumps(entries))
            problems = check_artifacts(temp)
        self.assertTrue(any("file-7.pdf" in problem and "bad alt" in problem
                            for problem in problems), problems)



if __name__ == "__main__":
    unittest.main()
