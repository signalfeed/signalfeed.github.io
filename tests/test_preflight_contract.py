"""Pin the migrated paid-intake fields to the first-party native/API contract.

The former optional external FormSubmit schema used different names. This
explicit contract keeps every paid-order detail while requiring names the
shared durable receiver actually accepts; no external fixture is needed.
"""
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / 'preflight-intake.html').read_text()
SCRIPT = (ROOT / 'preflight-intake.js').read_text()
SERVICE = 'Paid PDF pre-flight details ($49)'
ENTRY = 'Paid pre-flight intake; materials = PDF page count; payment claimed, verify Stripe receipt'
CONSENT = 'I confirm this is one public PDF of 1–200 pages with no personal, student, medical or confidential information. I understand this sends a link, not the file, and payment is verified separately.'
EXPECTED = {
    'service': ('input', {'type':'hidden', 'value':SERVICE}, False),
    'entry': ('input', {'type':'hidden', 'value':ENTRY}, False),
    'website': ('input', {'type':'text', 'hidden':None, 'autocomplete':'off'}, False),
    'organization': ('input', {'type':'text', 'maxlength':'120'}, False),
    'email': ('input', {'type':'email', 'maxlength':'254'}, True),
    'reference': ('input', {'type':'text', 'maxlength':'500'}, False),
    'materials': ('input', {'type':'number', 'min':'1', 'max':'200', 'step':'1'}, True),
    'source': ('input', {'type':'url', 'maxlength':'1000'}, True),
    'message': ('textarea', {'maxlength':'4000'}, False),
    'requirements': ('input', {'type':'checkbox', 'value':CONSENT}, True),
}


class IntakeParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = {}
        self.form = None
        self.active = False
        self.submit = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'form' and values.get('id') == 'preflight-intake':
            self.active = True
            self.form = values
        if self.active and tag in ('input', 'textarea') and 'name' in values:
            self.fields.setdefault(values['name'], []).append((tag, values))
        if self.active and tag == 'button' and values.get('type') == 'submit':
            self.submit = values

    def handle_endtag(self, tag):
        if tag == 'form':
            self.active = False


class PreflightFieldContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parsed = IntakeParser()
        cls.parsed.feed(HTML)

    def test_native_endpoint_and_enabled_submit(self):
        self.assertEqual(self.parsed.form['action'], 'https://signalfeed-data-portal.aaron-signalfeed.workers.dev/api/project-request-form')
        self.assertEqual(self.parsed.form['method'].lower(), 'post')
        self.assertNotIn('disabled', self.parsed.submit)

    def test_every_field_and_no_unsupported_control(self):
        self.assertEqual(set(self.parsed.fields), set(EXPECTED))
        for name, (tag, attrs, required) in EXPECTED.items():
            with self.subTest(field=name):
                matches = self.parsed.fields[name]
                self.assertEqual(len(matches), 1)
                actual_tag, actual = matches[0]
                self.assertEqual(actual_tag, tag)
                self.assertEqual('required' in actual, required)
                for key, value in attrs.items():
                    self.assertIn(key, actual)
                    self.assertEqual(actual[key], value)

    def test_payment_consent_and_scope_remain_explicit(self):
        self.assertIn(SERVICE, SCRIPT)
        self.assertIn(ENTRY, SCRIPT)
        self.assertIn(CONSENT, HTML)
        self.assertIn('this form does not verify payment', HTML)
        self.assertIn('still need to verify the Stripe payment', HTML)
        self.assertIn('up to 200 pages', HTML)
        self.assertIn('not a conformance certificate or a screen-reader test', HTML)
        self.assertIn('full refund minus processing fees even after delivery', HTML)

    def test_enhancement_is_verified_and_never_navigates_to_a_provider(self):
        self.assertIn('intake-client.js?v=2', HTML)
        self.assertIn('await window.sfIntake.send(data,attempt.request_id', SCRIPT)
        self.assertLess(SCRIPT.index('await window.sfIntake.send('), SCRIPT.index("form.dataset.sent='true'"))
        for forbidden in ('formsubmit.co', 'docs.google.com/forms', 'window.open', 'window.location', 'mode: \'no-cors\''):
            self.assertNotIn(forbidden, HTML + SCRIPT)
        self.assertIn('data-private-request', HTML)


if __name__ == '__main__':
    unittest.main()
