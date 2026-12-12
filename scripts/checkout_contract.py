"""Compare public offers with a reviewed snapshot, without starting checkout.

Refresh the card URL, product, quantity, currency and price from live read-only
payment-link records with expanded line items before changing an offer. Check
alternate destinations against the seller inventory separately. Do not follow
checkout redirects to refresh this file. This is not a live availability test.
"""
import json
import re
from pathlib import Path

CONTRACT = Path(__file__).with_suffix(".json")


def normalized(name):
    return " ".join(re.sub("[^a-z0-9]+", " ", name.lower().replace("signalfeed", " ")).split())


def verify(inventory, contract=CONTRACT):
    offers = json.loads(contract.read_text())["offers"]
    if set(inventory) != set(offers):
        raise ValueError("checkout offers differ from the reviewed contract")
    for slug, expected in offers.items():
        actual = inventory[slug]
        for key in ("name", "price", "card", "alt"):
            if (key in actual) != (key in expected) or actual.get(key) != expected.get(key):
                raise ValueError(f"{slug} {key} differs from the reviewed contract")
        if (expected["currency"] != "usd" or expected["quantity"] != 1
                or normalized(expected["product"]) != normalized(actual["name"])):
            raise ValueError(f"{slug} requires one matching USD product")
        if "alt" in actual and actual["alt"] != "https://signalfeed.gumroad.com/l/" + slug:
            raise ValueError(f"{slug} alternate checkout does not match the product")
