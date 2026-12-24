"""Exercise the public form and gallery offline during site QA."""
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ProjectJourneys(unittest.TestCase):
    def test_project_journeys(self):
        for test in ('project_request.mjs', 'showcase.mjs', 'route-demo.mjs', 'sales-demo.mjs', 'basket.mjs', 'checkout-options.mjs', 'checkout_matrix.mjs', 'interactive.mjs', 'inventory-demo.mjs', 'shop-sheet.mjs', 'shop-story.mjs'):
            with self.subTest(test=test):
                subprocess.run(['node', str(ROOT/'tests'/test)], cwd=ROOT, check=True, timeout=20)
