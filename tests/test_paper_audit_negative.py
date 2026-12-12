"""The paper audit must fail for each defect it claims to detect.

Each fixture under tests/fixtures/paper_audit holds one defect and must be
reported; the clean fixture must pass. If a detector goes blind, this test
fails and the build stops.
"""
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests" / "fixtures" / "paper_audit"


class PaperAuditNegativeTest(unittest.TestCase):
    def test_every_single_defect_fixture_is_caught(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "paper_audit.py"), "--fixtures", str(FIXTURES)],
            capture_output=True, text=True, cwd=ROOT,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("FIXTURES PASS", result.stdout)
        import json
        expect = json.loads((FIXTURES / "expect.json").read_text(encoding="utf-8"))
        for name, entry in expect.items():
            line = next((l for l in result.stdout.splitlines() if name in l), "")
            self.assertTrue(line, f"{name} missing from the fixture run")
            self.assertIn("clean" if entry["expect"] is None else "caught", line)

    def test_every_fixture_expects_a_defect_except_the_clean_one(self):
        import json
        expect = json.loads((FIXTURES / "expect.json").read_text(encoding="utf-8"))
        files = {p.name for p in FIXTURES.glob("*.htm")}
        self.assertEqual(files, set(expect), "every fixture needs one expectation")
        for name, entry in expect.items():
            self.assertTrue(entry["defect"], f"{name} needs a defect description")
        self.assertEqual(sum(1 for v in expect.values() if v["expect"] is None), 1)


if __name__ == "__main__":
    unittest.main()
