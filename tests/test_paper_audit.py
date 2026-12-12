"""The five paper pages must stay safe at phone width.

scripts/paper_audit.py resolves the served CSS for those pages and checks
contrast, dark-theme leftovers, fixed widths and the What-we-do collapse. This
test fails the suite when any of those regress.
"""
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PaperAuditTest(unittest.TestCase):
    def test_five_paper_pages_pass_the_computed_audit(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "paper_audit.py")],
            capture_output=True, text=True, cwd=ROOT,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("PASS", result.stdout)


if __name__ == "__main__":
    unittest.main()
