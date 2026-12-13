import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PreflightIntakeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / 'preflight-intake.html').read_text()
        cls.script = (ROOT / 'preflight-intake.js').read_text()

    def test_all_paid_intake_journeys(self):
        subprocess.run(['node', str(ROOT / 'tests/test_preflight_intake.mjs')], cwd=ROOT, check=True, timeout=30)

    def test_page_count_is_capped_at_200(self):
        self.assertIn('min="1" max="200"', self.html)
        self.assertIn('Number.isInteger(pages)', self.script)
        self.assertIn('pages>=1&&pages<=200', self.script)
        self.assertIn('Enter a whole number from 1 to 200', self.script)

    def test_receipt_and_download_are_branded(self):
        for field in ('intake-received', 'intake-reference', 'intake-receipt-brief', 'intake-download'):
            self.assertIn(f'id="{field}"', self.html)
        self.assertIn('receipt.brief', self.script)
        self.assertNotIn('form.reset', self.script)

    def test_failure_preserves_answers_and_reference(self):
        self.assertIn('id="intake-error"', self.html)
        self.assertIn('id="intake-retry"', self.html)
        self.assertIn('Your details are still on this page', self.script)
        self.assertIn('sf_preflight_recovery_v1', self.script)
        self.assertIn('30*60*1000', self.script)
        self.assertIn('createAttempt(data,attempt)', self.script)
        self.assertIn('AbortController', self.script)
        self.assertIn('If you need help with a paid order, reply to your Stripe receipt', self.html)

    def test_refund_path_wording_is_kept(self):
        self.assertIn('If we cannot open it, it has personal information, or it is over 200 pages, we refund the $49, minus processing fees.', self.html)


if __name__ == '__main__':
    unittest.main()
