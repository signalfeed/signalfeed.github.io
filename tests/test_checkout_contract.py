import ast
import json
import re
import subprocess
import unittest
from copy import deepcopy
from pathlib import Path

from scripts.checkout_contract import verify

ROOT = Path(__file__).resolve().parents[1]


class OfflineCheckoutTests(unittest.TestCase):
    def test_actual_basket_checkout_matrix(self):
        subprocess.run(['node', str(ROOT / 'tests/checkout_matrix.mjs')], cwd=ROOT, check=True, timeout=60)

    def test_reviewed_inventory_and_drift(self):
        source = (ROOT / 'order.html').read_text()
        inventory = json.loads(re.search(r'id="checkout-inventory">(.*?)</script>', source, re.S)[1])
        verify(inventory)
        for key in inventory:
            for field, value in [('price', 1), ('name', 'Other'), ('card', inventory[
                    'qfybb' if key != 'qfybb' else 'pto-tracker-excel']['card']),
                                 ('alt', 'https://example.invalid/')]:
                with self.subTest(key=key, field=field), self.assertRaises(ValueError):
                    edited = deepcopy(inventory)
                    edited[key][field] = value
                    verify(edited)

    def test_build_uses_offline_guard_and_no_checkout_client(self):
        source = (ROOT / 'build.py').read_text()
        self.assertIn('sys.addaudithook(offline_build)', source)
        self.assertIn('verify_checkout(CHECKOUT)', source)
        self.assertNotIn('merchant-ui-api', source)
        self.assertNotIn('wanted=true', source)
        tree = ast.parse(source)
        hook = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'offline_build')
        scope = {}
        exec(compile(ast.Module(body=[hook], type_ignores=[]), 'build.py', 'exec'), scope)
        for event in ('socket.connect', 'socket.getaddrinfo', 'urllib.Request'):
            with self.assertRaises(RuntimeError):
                scope['offline_build'](event, ())
