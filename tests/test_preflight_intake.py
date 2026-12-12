import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PreflightIntakeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "preflight-intake.html").read_text()

    def test_page_count_is_capped_at_200(self):
        self.assertIn('min="1" max="200"', self.html)
        self.assertIn("pages < 1 || pages > 200", self.html)
        self.assertIn("Enter a whole number from 1 to 200", self.html)

    def test_confirmation_only_after_formsubmit_accepts(self):
        self.assertIn("payload.success !== true", self.html)
        self.assertIn("payload.success !== 'true'", self.html)
        self.assertIn("if (!response.ok", self.html)
        self.assertIn("accepted = true", self.html)
        self.assertIn("if (accepted)", self.html)
        self.assertIn("var nextPage = 'preflight-received.html'", self.html)
        self.assertLess(
            self.html.index("if (accepted)"),
            self.html.index("window.location.assign(nextPage)"),
        )
        self.assertNotIn("mode: 'no-cors'", self.html)
        self.assertNotIn("form.submit()", self.html)

    def test_failure_keeps_details_and_offers_retry_and_fallback(self):
        self.assertIn('id="intake-error"', self.html)
        self.assertIn('id="intake-retry"', self.html)
        self.assertIn("Your details are still on this page", self.html)
        self.assertIn("docs.google.com/forms", self.html)
        self.assertIn("TIMEOUT_MS = 15000", self.html)
        self.assertIn("AbortController", self.html)

    def test_refund_path_wording_is_kept(self):
        self.assertIn(
            "If we cannot open it, it has personal information, or it is over 200 pages, we refund the $49, minus processing fees.",
            self.html,
        )


if __name__ == "__main__":
    unittest.main()
