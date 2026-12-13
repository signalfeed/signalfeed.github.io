"""Exercise the public form and gallery offline during site QA."""
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ProjectJourneys(unittest.TestCase):
    def test_project_journeys(self):
        for test in ('project_request.mjs', 'request_integration.mjs', 'showcase.mjs', 'route-demo.mjs', 'sales-demo.mjs', 'basket.mjs', 'checkout-options.mjs', 'interactive.mjs', 'inventory-demo.mjs', 'shop-sheet.mjs'):
            with self.subTest(test=test):
                subprocess.run(['node', str(ROOT/'tests'/test)], cwd=ROOT, check=True, timeout=60)
