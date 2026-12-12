"""B11: pin the live FormSubmit intake to the Delivery field contract.

delivery/49-intake-fields.json (Make.Money, Delivery) is the only definition of
the form's fields, controls, required flags, values and bounds. This test reads
that file and checks preflight-intake.html against it, so a renamed or dropped
field fails here instead of in a paid order.

The contract lives in the operations repo. Set SIGNALFEED_CONTRACT when it is
somewhere else. Without the file this class skips; the Make.Money suite always
enforces the same contract.
"""
import json
import os
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "preflight-intake.html").read_text()
BOUND_ATTRS = {"minimum": "min", "maximum": "max", "step": "step"}


def contract_candidates():
    env = os.environ.get("SIGNALFEED_CONTRACT")
    if env:
        yield Path(env)
    yield ROOT / "delivery" / "49-intake-fields.json"
    yield ROOT.parent / "Make.Money" / "delivery" / "49-intake-fields.json"
    yield Path.home() / "Documents" / "ChatGPT" / "Make.Money" / "delivery" / "49-intake-fields.json"


def load_live_form():
    for path in contract_candidates():
        if path.is_file():
            data = json.loads(path.read_text(encoding="utf-8"))
            if "live_form" in data:
                return data["live_form"]
    return None


LIVE = load_live_form()


def named_tags():
    found = {}
    for tag in re.findall(r"<(?:input|textarea)\b[^>]*>", HTML):
        match = re.search(r'name="([^"]+)"', tag)
        if match:
            found.setdefault(match.group(1), []).append(tag)
    return found


class FormBehaviourTest(unittest.TestCase):
    """Behavior the field names do not cover."""

    def test_form_posts_directly_to_formsubmit(self):
        self.assertIn('action="https://formsubmit.co/', HTML)
        self.assertIn('method="POST"', HTML)

    def test_confirmation_only_after_formsubmit_accepts(self):
        self.assertIn("payload.success !== true", HTML)
        self.assertIn("payload.success !== 'true'", HTML)
        self.assertIn("if (!response.ok", HTML)
        self.assertIn("accepted = true", HTML)
        self.assertIn("if (accepted)", HTML)
        self.assertIn("var nextPage = 'preflight-received.html'", HTML)
        self.assertLess(
            HTML.index("if (accepted)"),
            HTML.index("window.location.assign(nextPage)"),
        )
        self.assertNotIn("mode: 'no-cors'", HTML)
        self.assertNotIn("form.submit()", HTML)

    def test_failure_keeps_details_and_offers_retry_and_fallback(self):
        self.assertIn('id="intake-error"', HTML)
        self.assertIn('id="intake-retry"', HTML)
        self.assertIn("Your details are still on this page", HTML)
        self.assertIn("docs.google.com/forms", HTML)
        self.assertIn("TIMEOUT_MS = 15000", HTML)
        self.assertIn("AbortController", HTML)

    def test_refund_path_wording_is_kept(self):
        self.assertIn(
            "If we cannot open it, it has personal information, or it is over 200 pages, we refund the $49, minus processing fees.",
            HTML,
        )

    def test_page_count_script_matches_the_contract_bounds(self):
        if not LIVE:
            self.skipTest("delivery/49-intake-fields.json not found; set SIGNALFEED_CONTRACT")
        spec = LIVE["fields"]["page_count"]
        low, high = spec["minimum"], spec["maximum"]
        self.assertIn(f"pages < {low} || pages > {high}", HTML)
        self.assertIn(f"Enter a whole number from {low} to {high}", HTML)


@unittest.skipUnless(LIVE, "delivery/49-intake-fields.json not found; set SIGNALFEED_CONTRACT")
class LiveIntakeContractTest(unittest.TestCase):
    def test_form_posts_to_the_contract_action_and_endpoint(self):
        self.assertIn(f'action="{LIVE["form_action"]}"', HTML)
        self.assertIn(f"'{LIVE['endpoint']}'", HTML)

    def test_every_live_field_matches_the_contract(self):
        tags = named_tags()
        for name, spec in LIVE["fields"].items():
            with self.subTest(field=name):
                self.assertIn(name, tags, f"missing form field {name}")
                tag = tags[name][0]
                if spec["html_type"] == "textarea":
                    self.assertTrue(tag.startswith("<textarea"), tag)
                else:
                    self.assertIn(f'type="{spec["html_type"]}"', tag, tag)
                self.assertEqual("required" in tag, spec["required"], f"{name}: required flag changed")
                if spec.get("value") is not None:
                    self.assertIn(f'value="{spec["value"]}"', tag, tag)
                for attr, value in spec.get("attrs", {}).items():
                    self.assertIn(f'{attr}="{value}"', tag, tag)
                for key, attr in BOUND_ATTRS.items():
                    if key in spec:
                        self.assertIn(f'{attr}="{spec[key]}"', tag, tag)

    def test_every_named_field_is_in_the_contract(self):
        allowed = set(LIVE["fields"]) | set(LIVE["controls"])
        self.assertEqual(set(named_tags()) - allowed, set(), "a new form field needs a contract entry")

    def test_control_fields_match_the_contract(self):
        tags = named_tags()
        for name, spec in LIVE["controls"].items():
            with self.subTest(control=name):
                self.assertIn(name, tags, f"missing form control {name}")
                tag = tags[name][0]
                self.assertIn(f'type="{spec["html_type"]}"', tag, tag)
                if spec.get("value") is not None:
                    self.assertIn(f'value="{spec["value"]}"', tag, tag)
                for attr, value in spec.get("attrs", {}).items():
                    self.assertIn(f'{attr}="{value}"', tag, tag)


if __name__ == "__main__":
    unittest.main()
