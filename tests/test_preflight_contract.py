"""B11: lock the live FormSubmit field contract for the $49 pre-flight intake.

The canonical record keys live in delivery/49-intake-fields.json (Make.Money, Delivery).
This test pins the names the browser actually sends, so a renamed or dropped form field
fails here instead of in a paid order. FormSubmit control fields (leading underscore)
are checked only where they carry behavior we rely on.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "preflight-intake.html").read_text()

# live form field name -> (input type, required, extra check)
FIELDS = {
    "name": ("text", False, None),
    "email": ("email", True, None),
    "stripe_receipt": ("text", False, None),
    "page_count": ("number", True, "max=\"200\""),
    "file_url": ("url", True, None),
    "notes": ("textarea", False, None),
    "confirm": ("checkbox", True, 'value="yes"'),
    "payment_status": ("hidden", False, 'value="payment claimed; verify Stripe receipt"'),
    "source": ("hidden", False, 'value="preflight-intake"'),
}


def field_tags(html: str):
    return re.findall(r"<(?:input|textarea)\b[^>]*>", html)


class LiveIntakeContractTest(unittest.TestCase):
    def test_form_action_is_formsubmit(self):
        self.assertIn('action="https://formsubmit.co/', HTML)
        self.assertIn('method="POST"', HTML)

    def test_every_live_field_is_present_with_its_type(self):
        tags = field_tags(HTML)
        by_name = {}
        for tag in tags:
            m = re.search(r'name="([^"]+)"', tag)
            if m:
                by_name.setdefault(m.group(1), []).append(tag)
        for name, (kind, required, extra) in FIELDS.items():
            self.assertIn(name, by_name, f"missing form field {name}")
            tag = by_name[name][0]
            if kind == "textarea":
                self.assertTrue(tag.startswith("<textarea"), tag)
            else:
                self.assertIn(f'type="{kind}"', tag, tag)
            self.assertEqual('required' in tag, required, f"{name}: required flag changed")
            if extra:
                self.assertIn(extra, tag, tag)

    def test_no_unexpected_buyer_field(self):
        tags = field_tags(HTML)
        names = {re.search(r'name="([^"]+)"', t).group(1) for t in tags if 'name="' in t}
        unexpected = {n for n in names if not n.startswith("_")} - set(FIELDS)
        self.assertEqual(unexpected, set(), f"new field needs a contract entry: {unexpected}")

    def test_control_fields(self):
        self.assertIn('<input type="hidden" name="_next" value="https://signalfeed.dev/preflight-received.html">', HTML)
        self.assertIn('<input type="hidden" name="_captcha" value="false">', HTML)
        self.assertIn('<input type="hidden" name="_template" value="table">', HTML)
        self.assertIn('name="_honey"', HTML)

    def test_page_count_boundaries(self):
        self.assertIn('min="1" max="200"', HTML)
        self.assertIn("pages < 1 || pages > 200", HTML)


if __name__ == "__main__":
    unittest.main()
