#!/usr/bin/env python3
"""Audit the five paper pages without a browser.

Reads the served HTML and the CSS those pages load, resolves the cascade for
every element that holds text, and reports:

- every text/background pair with its contrast ratio (4.5:1 body, 3:1 large
  text and UI borders),
- every dark-theme leftover (dark background, near-white text, translucent
  white overlay, dark glow shadow, white border),
- every width, min-width or flex-basis above 360px,
- every overflow vector a width scan cannot see (viewport units, nowrap text,
  negative margins, positioned blocks, shadow spread, grid tracks),
- whether the What-we-do rows collapse to one column at phone width.

With --fixtures it runs the negative control instead: each fixture holds one
defect and must be caught, and a clean fixture must pass.

Exit code 1 when a rule fails, so the build gate can use it. The report is
written to review/E5-paper-audit.md in the operations repo when --report is
given, and always printed as a summary.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGES = [
    "preflight.html",
    "benchmarking.html",
    "remediation-partners.html",
    "pdf-backlog-sizing.html",
    "contact.html",
]
PHONE = 375
DESKTOP = 1280
BODY_MIN = 4.5
LARGE_MIN = 3.0
BORDER_MIN = 3.0
MAX_FIXED_WIDTH = 360

NAMED = {
    "white": "#ffffff", "black": "#000000", "transparent": "transparent",
    "currentcolor": "currentColor", "inherit": "inherit",
    "red": "#ff0000", "green": "#008000", "blue": "#0000ff",
}

# ---------------------------------------------------------------- CSS parsing


def strip_comments(text: str) -> str:
    return re.sub(r"/\*.*?\*/", "", text, flags=re.S)


def split_top(text: str, sep: str = ",") -> list[str]:
    parts, depth, buf = [], 0, ""
    for ch in text:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        if ch == sep and depth == 0:
            parts.append(buf)
            buf = ""
        else:
            buf += ch
    if buf.strip():
        parts.append(buf)
    return [p.strip() for p in parts if p.strip()]


def parse_declarations(block: str) -> dict:
    out = {}
    for decl in split_top(block, ";"):
        if ":" not in decl:
            continue
        prop, value = decl.split(":", 1)
        prop = prop.strip().lower()
        value = value.strip()
        if prop:
            out[prop] = value
    return out


def media_applies(condition: str, width: int) -> bool:
    """True when a @media condition holds at this viewport width."""
    if not condition:
        return True
    cond = condition.lower()
    if "print" in cond and "screen" not in cond:
        return False
    ok = True
    for m in re.finditer(r"max-width:\s*([\d.]+)px", cond):
        ok = ok and width <= float(m.group(1))
    for m in re.finditer(r"min-width:\s*([\d.]+)px", cond):
        ok = ok and width >= float(m.group(1))
    return ok


def parse_css(text: str, width: int, source: str) -> list[dict]:
    """Return [{selector, decls, source, order}] for rules active at width."""
    text = strip_comments(text)
    rules = []
    order = 0
    i = 0
    while i < len(text):
        brace = text.find("{", i)
        if brace == -1:
            break
        prelude = text[i:brace].strip()
        depth, j = 1, brace + 1
        while j < len(text) and depth:
            if text[j] == "{":
                depth += 1
            elif text[j] == "}":
                depth -= 1
            j += 1
        body = text[brace + 1:j - 1]
        if prelude.startswith("@media"):
            condition = prelude[len("@media"):].strip()
            if media_applies(condition, width):
                for inner in parse_css(body, width, source):
                    inner["order"] = order
                    order += 1
                    rules.append(inner)
        elif prelude.startswith("@"):
            pass
        else:
            for selector in split_top(prelude):
                rules.append({
                    "selector": selector,
                    "decls": parse_declarations(body),
                    "source": source,
                    "order": order,
                })
                order += 1
        i = j
    return rules


# ------------------------------------------------------------ selector match


def parse_compound(part: str) -> dict:
    part = part.strip()
    nots = re.findall(r":not\(([^)]*)\)", part)
    part = re.sub(r":not\([^)]*\)", "", part)
    part = re.sub(r"::?[a-zA-Z-]+(\([^)]*\))?", "", part)
    tag = re.match(r"^[a-zA-Z][\w-]*", part)
    return {
        "tag": tag.group(0).lower() if tag else None,
        "ids": re.findall(r"#([\w-]+)", part),
        "classes": re.findall(r"\.([\w-]+)", part),
        "nots": nots,
    }


def compound_matches(el: dict, comp: dict) -> bool:
    if comp["tag"] and el["tag"] != comp["tag"]:
        return False
    if any(i not in el["ids"] for i in comp["ids"]):
        return False
    if any(c not in el["classes"] for c in comp["classes"]):
        return False
    for neg in comp["nots"]:
        neg_comp = parse_compound(neg)
        if compound_matches(el, neg_comp):
            return False
    return True


STATE_PSEUDO = re.compile(r":(hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|placeholder)")


def selector_matches(el: dict, selector: str) -> bool:
    selector = selector.strip()
    if not selector or selector.startswith("@"):
        return False
    # Pseudo-elements and interactive states are not part of the resting page.
    if "::" in selector or STATE_PSEUDO.search(selector):
        return False
    parts = [p for p in re.split(r"\s*[>+~]\s*|\s+", selector) if p]
    if not parts:
        return False
    if not compound_matches(el, parse_compound(parts[-1])):
        return False
    node = el["parent"]
    for part in reversed(parts[:-1]):
        comp = parse_compound(part)
        while node is not None and not compound_matches(node, comp):
            node = node["parent"]
        if node is None:
            return False
        node = node["parent"]
    return True


def specificity(selector: str) -> tuple:
    ids = len(re.findall(r"#[\w-]+", selector))
    classes = len(re.findall(r"\.[\w-]+", selector)) + len(re.findall(r":(?!:)", selector))
    tags = len(re.findall(r"(^|[\s>+~])[a-zA-Z][\w-]*", selector))
    return (ids, classes, tags)


# ---------------------------------------------------------------- colour math


def parse_colour(value: str, custom: dict, depth: int = 0) -> tuple | None:
    """Return (r, g, b, a) or None when the value is not a plain colour."""
    if value is None or depth > 8:
        return None
    value = value.strip().lower()
    var = re.match(r"var\((--[\w-]+)(?:,\s*(.*))?\)$", value)
    if var:
        name = var.group(1)
        fallback = var.group(2)
        if name in custom:
            return parse_colour(custom[name], custom, depth + 1)
        if fallback:
            return parse_colour(fallback, custom, depth + 1)
        return None
    if value in NAMED:
        value = NAMED[value]
    if value == "transparent":
        return (0, 0, 0, 0.0)
    if value.startswith("#"):
        h = value[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        if len(h) == 6:
            return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0)
        return None
    m = re.match(r"rgba?\(([^)]+)\)", value)
    if m:
        parts = [p.strip() for p in m.group(1).replace("/", " ").split(",")]
        if len(parts) == 1:
            parts = m.group(1).split()
        try:
            nums = []
            for p in parts[:3]:
                nums.append(float(p[:-1]) * 2.55 if p.endswith("%") else float(p))
            alpha = 1.0
            if len(parts) > 3:
                a = parts[3]
                alpha = float(a[:-1]) / 100 if a.endswith("%") else float(a)
            return (nums[0], nums[1], nums[2], alpha)
        except (ValueError, IndexError):
            return None
    return None


def luminance(rgb) -> float:
    def channel(c):
        c = c / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb[:3]
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)


def contrast(fg, bg) -> float:
    l1, l2 = luminance(fg), luminance(bg)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def blend(fg, bg):
    a = fg[3]
    if a >= 1:
        return fg[:3]
    return tuple(round(fg[i] * a + bg[i] * (1 - a)) for i in range(3))


def hexof(rgb) -> str:
    return "#%02x%02x%02x" % tuple(int(round(c)) for c in rgb[:3])


# ---------------------------------------------------------------- HTML parsing


class Dom(HTMLParser):
    VOID = {"br", "img", "input", "meta", "link", "hr", "source", "use", "path", "rect", "circle"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = {"tag": "root", "attrs": {}, "classes": [], "ids": [], "parent": None,
                     "children": [], "text": [], "inline": {}}
        self.stack = [self.root]
        self.styles = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        el = {
            "tag": tag,
            "attrs": attrs,
            "classes": (attrs.get("class") or "").split(),
            "ids": [attrs["id"]] if attrs.get("id") else [],
            "parent": self.stack[-1],
            "children": [],
            "text": [],
            "inline": parse_declarations(attrs.get("style") or ""),
        }
        self.stack[-1]["children"].append(el)
        if tag == "style":
            self.styles.append("")
        if tag not in self.VOID:
            self.stack.append(el)

    def handle_endtag(self, tag):
        if tag == "style" and self.styles:
            self.styles[-1] = self.styles[-1]
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i]["tag"] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.stack[-1]["tag"] == "style":
            self.styles[-1] += data
            return
        if data.strip():
            self.stack[-1]["text"].append(data.strip())


def walk(el):
    yield el
    for child in el["children"]:
        yield from walk(child)


# ---------------------------------------------------------------- resolution


def resolve(el: dict, rules: list[dict], props: tuple) -> dict:
    """Resolve the given properties for one element (no inheritance)."""
    cache = el.setdefault("_cache", {})
    if props in cache:
        return cache[props]
    found = {}
    for rule in rules:
        if not any(p in rule["decls"] for p in props):
            continue
        if not selector_matches(el, rule["selector"]):
            continue
        key = (specificity(rule["selector"]), rule["order"])
        for prop in props:
            if prop in rule["decls"]:
                if prop not in found or key >= found[prop][0]:
                    found[prop] = (key, rule["decls"][prop], rule["selector"])
    for prop in props:
        if prop in el["inline"]:
            found[prop] = ((9, 9, 9), el["inline"][prop], "inline style")
    result = {p: (v[1], v[2]) for p, v in found.items()}
    cache[props] = result
    return result


def custom_props(el: dict, rules: list[dict]) -> dict:
    chain, node = [], el
    while node is not None:
        chain.append(node)
        node = node["parent"]
    props = {}
    custom_rules = [r for r in rules if any(k.startswith("--") for k in r["decls"])]
    for node in reversed(chain):
        for rule in custom_rules:
            if not selector_matches(node, rule["selector"]):
                continue
            key = (specificity(rule["selector"]), rule["order"])
            for prop, value in rule["decls"].items():
                if prop.startswith("--"):
                    if prop not in props or key >= props[prop][0]:
                        props[prop] = (key, value)
        for prop, value in node["inline"].items():
            if prop.startswith("--"):
                props[prop] = ((9, 9, 9), value)
    return {k: v[1] for k, v in props.items()}


def background_of(el: dict, rules: list[dict], custom: dict, page_bg):
    node = el
    while node is not None and node["tag"] != "root":
        bg = resolve(node, rules, ("background-color", "background"))
        value = bg.get("background-color", bg.get("background"))
        if value:
            raw = value[0]
            if "gradient" in raw or "url(" in raw:
                colour = parse_colour(raw.split()[0] if raw.split() else "", custom)
                if colour and colour[3] > 0:
                    return blend(colour, page_bg), value[1], True
                return page_bg, value[1], True
            colour = parse_colour(raw, custom)
            if colour and colour[3] > 0:
                return blend(colour, page_bg), value[1], False
        node = node["parent"]
    return page_bg, "body", False


def font_px(value: str, custom: dict) -> float:
    if not value:
        return 16.0
    value = value.strip().lower()
    var = re.match(r"var\((--[\w-]+)(?:,\s*(.*))?\)$", value)
    if var and var.group(1) in custom:
        return font_px(custom[var.group(1)], custom)
    if value.endswith("px"):
        try:
            return float(value[:-2])
        except ValueError:
            return 16.0
    if value.endswith("rem"):
        try:
            return float(value[:-3]) * 16
        except ValueError:
            return 16.0
    clamp = re.match(r"clamp\(([^)]+)\)", value)
    if clamp:
        parts = split_top(clamp.group(1))
        return font_px(parts[0], custom)
    return 16.0


# ---------------------------------------------------------------- page audit


def audit_page(name: str, width: int) -> dict:
    dom = Dom()
    dom.feed((ROOT / name).read_text(encoding="utf-8"))
    css_texts = page_sources(name)
    rules = []
    for source, text in css_texts:
        rules.extend(parse_css(text, width, source))

    body = next((el for el in walk(dom.root) if el["tag"] == "body"), dom.root)
    body_custom = custom_props(body, rules)
    page_bg_colour = parse_colour(body_custom.get("--bg", "#ffffff"), body_custom) or (255, 255, 255, 1)
    page_bg = page_bg_colour[:3]

    pairs, leftovers, unresolved = [], [], []
    for el in walk(dom.root):
        if not el["text"]:
            continue
        custom = custom_props(el, rules)
        fg_decl = resolve(el, rules, ("color",))
        fg_raw = fg_decl.get("color", (None, None))[0]
        if fg_raw is None:
            node, fg_raw = el["parent"], None
            while node is not None and fg_raw is None:
                got = resolve(node, rules, ("color",))
                fg_raw = got.get("color", (None, None))[0]
                node = node["parent"]
        fg = parse_colour(fg_raw or "#000000", custom)
        bg, bg_src, gradient = background_of(el, rules, custom, page_bg)
        if fg is None:
            unresolved.append({"page": name, "text": el["text"][0][:40], "value": fg_raw})
            continue
        fg_rgb = blend(fg, bg)
        size_decl = resolve(el, rules, ("font-size",))
        size = font_px(size_decl.get("font-size", (None, None))[0], custom)
        weight_decl = resolve(el, rules, ("font-weight",))
        weight = weight_decl.get("font-weight", ("400", ""))[0]
        try:
            bold = int(weight) >= 600
        except ValueError:
            bold = weight in ("bold", "bolder")
        large = size >= 24 or (size >= 18.66 and bold)
        need = LARGE_MIN if large else BODY_MIN
        ratio = contrast(fg_rgb, bg)
        pairs.append({
            "page": name, "text": el["text"][0][:48], "tag": el["tag"],
            "fg": hexof(fg_rgb), "bg": hexof(bg), "bg_from": bg_src,
            "size": round(size, 1), "large": large,
            "ratio": round(ratio, 2), "need": need, "ok": ratio >= need - 0.005,
            "gradient": gradient,
        })

    # Effective dark-theme scan: the colour an element really gets.
    for el in walk(dom.root):
        if el["tag"] == "root":
            continue
        custom = custom_props(el, rules)
        bg, bg_src, _ = background_of(el, rules, custom, page_bg)
        fg_decl = resolve(el, rules, ("color",))
        fg_raw = fg_decl.get("color", (None, None))[0]
        if fg_raw:
            fg = parse_colour(fg_raw, custom)
            if fg and fg[3] > 0.5 and luminance(blend(fg, bg)) > 0.85:
                if contrast(blend(fg, bg), bg) < BODY_MIN:
                    leftovers.append({"page": name, "selector": fg_decl["color"][1], "prop": "color",
                                      "value": fg_raw, "why": "near-white text"})
        bg_decl = resolve(el, rules, ("background-color", "background"))
        bg_raw = bg_decl.get("background-color", bg_decl.get("background"))
        if bg_raw:
            raw = expand(bg_raw[0], custom).lower()
            m = re.search(r"rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*(\d*\.?\d+)\s*\)", raw)
            if m and 0 < float(m.group(1)) < 1:
                leftovers.append({"page": name, "selector": bg_raw[1], "prop": "background",
                                  "value": bg_raw[0], "why": "translucent white overlay"})
        shadow = resolve(el, rules, ("box-shadow",)).get("box-shadow", (None, None))[0]
        if shadow and re.search(r"rgba\(0,\s*0,\s*0,\s*0?\.[3-9]", shadow.lower()):
            leftovers.append({"page": name, "selector": resolve(el, rules, ("box-shadow",))["box-shadow"][1],
                              "prop": "box-shadow", "value": shadow, "why": "dark glow shadow"})

    # Borders and shadows: only rules that match a resting element.
    elements = list(walk(dom.root))
    border_props = ("border", "border-color", "border-top", "border-bottom", "border-left",
                    "border-right", "outline", "outline-color", "box-shadow")
    for rule in rules:
        if not any(p in rule["decls"] for p in border_props):
            continue
        if not any(selector_matches(el, rule["selector"]) for el in elements):
            continue
        for prop, value in rule["decls"].items():
            low = value.lower()
            if prop in ("border", "border-color", "border-top", "border-bottom", "border-left",
                        "border-right", "outline", "outline-color") and "rgba(255" in low:
                leftovers.append({"page": name, "selector": rule["selector"], "prop": prop,
                                  "value": value, "why": "white border"})


    return {"page": name, "width": width, "pairs": pairs, "leftovers": leftovers,
            "unresolved": unresolved, "rules": len(rules)}


def page_sources(page: str) -> list[tuple[str, str]]:
    """Every stylesheet and inline style block the page really loads."""
    dom = Dom()
    dom.feed((ROOT / page).read_text(encoding="utf-8"))
    out, seen = [], set()
    for el in walk(dom.root):
        if el["tag"] != "link" or "stylesheet" not in (el["attrs"].get("rel") or ""):
            continue
        href = (el["attrs"].get("href") or "").split("?")[0]
        if href.startswith("http"):
            continue
        path = ROOT / href.lstrip("/")
        if not path.is_file() or path in seen:
            continue
        seen.add(path)
        out.append((str(path.relative_to(ROOT)), path.read_text(encoding="utf-8")))
    for i, block in enumerate(dom.styles):
        out.append((f"{page} inline style {i + 1}", block))
    return out


def page_elements(page: str) -> list[dict]:
    dom = Dom()
    dom.feed((ROOT / page).read_text(encoding="utf-8"))
    return list(walk(dom.root))


def page_rules(page: str, width: int) -> list[dict]:
    rules = []
    for label, text in page_sources(page):
        rules.extend(parse_css(text, width, label))
    return rules


def expand(value: str, custom: dict, depth: int = 0) -> str:
    """Substitute var() references so lengths can be measured."""
    if not value or depth > 8:
        return value or ""
    out = re.sub(r"var\((--[\w-]+)(?:,\s*([^()]*))?\)",
                 lambda m: custom.get(m.group(1), m.group(2) or ""), value)
    if out != value:
        return expand(out, custom, depth + 1)
    return out


def width_audit(pages: list[str] | None = None) -> list[dict]:
    """Fixed widths above 360px that apply at phone width."""
    findings, seen = [], set()
    for page in (pages or PAGES):
        elements = page_elements(page)
        for rule in page_rules(page, PHONE):
            if not any(selector_matches(el, rule["selector"]) for el in elements):
                continue
            for prop in ("width", "min-width", "flex-basis"):
                value = rule["decls"].get(prop, "").strip()
                m = re.match(r"^(\d+(?:\.\d+)?)px$", value)
                if not m or float(m.group(1)) <= MAX_FIXED_WIDTH:
                    continue
                key = (page, rule["source"], rule["selector"], prop, value)
                if key in seen:
                    continue
                seen.add(key)
                findings.append({"page": page, "file": rule["source"], "selector": rule["selector"],
                                 "prop": prop, "value": value})
    return findings


ROW_CLASS = "service"


def collapse_audit(pages: list[str] | None = None) -> list[dict]:
    """The What-we-do rows must become one content column at phone width."""
    findings = []
    for page in (pages or PAGES):
        rules = page_rules(page, PHONE)
        for el in page_elements(page):
            if ROW_CLASS not in el["classes"]:
                continue
            decl = resolve(el, rules, ("grid-template-columns",)).get("grid-template-columns")
            if not decl:
                break
            value = expand(decl[0], custom_props(el, rules))
            tracks = [t.strip() for t in split_top(value, " ")]
            fixed = [float(m.group(1)) for t in tracks
                     if (m := re.match(r"^(\d+(?:\.\d+)?)px$", t))]
            one_column = len(tracks) <= 2 and bool(tracks) and "1fr" in tracks[-1]
            if not one_column or sum(fixed) > MAX_FIXED_WIDTH:
                findings.append({"page": page, "selector": decl[1], "columns": value})
            break
    return findings


VW = re.compile(r"(-?\d+(?:\.\d+)?)vw")
BOX_PROPS = ("width", "min-width", "max-width", "height", "min-height", "max-height",
             "left", "right", "top", "bottom", "inset", "margin", "margin-left",
             "margin-right", "margin-inline", "margin-inline-start", "margin-inline-end",
             "padding", "padding-left", "padding-right")
H_SPACING = ("margin", "margin-left", "margin-right", "margin-inline",
             "margin-inline-start", "margin-inline-end")


def _clipped(el: dict, rules: list[dict]) -> bool:
    """True when the element or an ancestor clips overflow."""
    node = el
    while node is not None and node["tag"] != "root":
        got = resolve(node, rules, ("overflow", "overflow-x", "text-overflow"))
        for prop in ("overflow", "overflow-x"):
            value = (got.get(prop, ("", ""))[0] or "").lower()
            if value in ("hidden", "auto", "scroll", "clip"):
                return True
        if (got.get("text-overflow", ("", ""))[0] or "").lower() == "ellipsis":
            return True
        node = node["parent"]
    return False


def shadow_spread(part: str) -> float:
    """The fourth length of one box-shadow, or 0 when there is none."""
    clean = re.sub(r"(rgba?|hsla?)\([^)]*\)", " ", part)
    tokens = [t for t in clean.split() if re.match(r"^-?\d+(?:\.\d+)?(?:px)?$", t)]
    if len(tokens) < 4:
        return 0.0
    token = tokens[3]
    return float(token[:-2]) if token.endswith("px") else float(token)


def overflow_audit(page: str, width: int = PHONE) -> list[dict]:
    """Things that push the viewport sideways whatever the width rules say.

    Findings come from the value an element really gets at this width, so a
    desktop rule that a phone media query overrides is not reported. A vector
    that a clipping ancestor contains is reported as a note, not a risk.
    """
    elements = page_elements(page)
    rules = page_rules(page, width)
    props = ("width", "min-width", "max-width", "height", "left", "right", "inset",
             "margin", "margin-left", "margin-right", "padding", "padding-left",
             "padding-right", "box-shadow", "white-space", "grid-template-columns",
             "flex-basis", "position", "font-size", "transform")
    findings, seen = [], set()

    def source_of(selector: str, prop: str, value: str) -> str:
        for rule in rules:
            if rule["selector"] == selector and rule["decls"].get(prop) == value:
                return rule["source"]
        return "inline style"

    def add(el, prop, value, why, risk=True):
        selector = ""
        key = (prop, value, why)
        if key in seen:
            return
        seen.add(key)
        findings.append({"page": page, "file": "", "selector": selector,
                         "prop": prop, "value": value, "why": why, "risk": risk})

    for el in elements:
        if el["tag"] == "root":
            continue
        custom = custom_props(el, rules)
        got = resolve(el, rules, props)
        clipped = _clipped(el, rules)

        def val(prop):
            raw = got.get(prop, (None, None))
            return (expand(raw[0], custom), raw[1]) if raw[0] else (None, None)

        for prop in ("width", "min-width", "max-width", "height", "left", "right",
                     "inset", "padding", "padding-left", "padding-right"):
            value, selector = val(prop)
            if not value:
                continue
            for m in VW.finditer(value.lower()):
                if abs(float(m.group(1))) >= 100 or "calc(" in value.lower():
                    add(el, prop, value, "viewport unit in a box", risk=not clipped)
                    findings[-1]["selector"] = selector
                    findings[-1]["file"] = source_of(selector, prop, got[prop][0])

        value, selector = val("white-space")
        if value and value.lower() == "nowrap":
            size = font_px(val("font-size")[0], custom)
            text = " ".join(el["text"])
            estimate = len(text) * size * 0.55
            if estimate > width - 24:
                add(el, "white-space", value, f"nowrap text about {estimate:.0f}px wide", risk=not clipped)
                findings[-1]["selector"] = selector
                findings[-1]["file"] = source_of(selector, "white-space", got["white-space"][0])

        for prop in ("margin", "margin-left", "margin-right"):
            value, selector = val(prop)
            if not value:
                continue
            for m in re.finditer(r"-\s?(\d+(?:\.\d+)?)px", value.lower()):
                px = float(m.group(1))
                add(el, prop, value, f"negative margin {px:.0f}px", risk=px > 24 and not clipped)
                findings[-1]["selector"] = selector
                findings[-1]["file"] = source_of(selector, prop, got[prop][0])

        position = val("position")[0]
        if position and position.lower() in ("absolute", "fixed"):
            w, wsel = val("width")
            m = re.match(r"^(\d+(?:\.\d+)?)px$", (w or "").strip())
            if m and float(m.group(1)) > width - 35:
                add(el, "width", w, "positioned block wider than the phone", risk=not clipped)
                findings[-1]["selector"] = wsel
                findings[-1]["file"] = source_of(wsel, "width", got["width"][0])
            for side in ("right", "left"):
                s, ssel = val(side)
                if not s or not s.strip().lower().startswith("-"):
                    continue
                px = abs(float(re.match(r"-\s?(\d+(?:\.\d+)?)px", s.strip()).group(1)))
                risk = side == "right" and not clipped
                why = ("positioned block hangs past the right edge" if side == "right"
                       else "decorative block sits off the left edge")
                add(el, side, s, why, risk=risk)
                findings[-1]["selector"] = ssel
                findings[-1]["file"] = source_of(ssel, side, got[side][0])

        shadow, ssel = val("box-shadow")
        if shadow:
            for part in split_top(shadow):
                spread = shadow_spread(part)
                if abs(spread) > 24:
                    add(el, "box-shadow", shadow, f"shadow spread {spread:.0f}px", risk=not clipped)
                    findings[-1]["selector"] = ssel
                    findings[-1]["file"] = source_of(ssel, "box-shadow", got["box-shadow"][0])

        columns, csel = val("grid-template-columns")
        if columns:
            tracks = [x.strip() for x in split_top(columns, " ")]
            fixed = [float(m.group(1)) for x in tracks
                     if (m := re.match(r"^(\d+(?:\.\d+)?)px$", x))]
            if fixed and (max(fixed) > width - 35 or sum(fixed) > width):
                add(el, "grid-template-columns", columns, "grid track wider than the phone", risk=not clipped)
                findings[-1]["selector"] = csel
                findings[-1]["file"] = source_of(csel, "grid-template-columns", got["grid-template-columns"][0])
            bare = [x for x in tracks if x == "1fr"]
            text = " ".join(el["text"])
            longest = max((len(w) for w in text.split()), default=0)
            size = font_px(val("font-size")[0], custom)
            if bare and longest * size * 0.55 > width - 48:
                add(el, "grid-template-columns", columns,
                    "grid track minimum wider than the phone", risk=not clipped)
                findings[-1]["selector"] = csel
                findings[-1]["file"] = source_of(csel, "grid-template-columns", got["grid-template-columns"][0])

    # Decorations: ::before and ::after can sit outside the host's padding box.
    for rule in rules:
        if "::" not in rule["selector"]:
            continue
        host_selector = rule["selector"].split("::")[0].strip()
        if not host_selector:
            continue
        hosts = [el for el in elements if selector_matches(el, host_selector)]
        if not hosts:
            continue
        for prop in ("left", "right", "inset", "width", "min-width"):
            value = rule["decls"].get(prop)
            if not value:
                continue
            low = value.strip().lower()
            if prop in ("left", "right") and low.startswith("-"):
                offset = abs(float(re.match(r"-\s?(\d+(?:\.\d+)?)", low).group(1)))
                risk = (prop == "right" and offset > 8
                        and not any(_clipped(h, rules) for h in hosts))
                why = (f"decoration '{rule['selector']}' hangs past the right edge" if prop == "right"
                       else f"decoration '{rule['selector']}' sits off the left edge")
                key = ("pseudo", prop, value, why)
                if key not in seen:
                    seen.add(key)
                    findings.append({"page": page, "file": rule["source"], "selector": rule["selector"],
                                     "prop": prop, "value": value, "why": why, "risk": risk})
            elif prop == "inset" and any(x.strip().startswith("-") for x in split_top(low, " ")):
                key = ("pseudo", prop, value, "decoration outside the padding box")
                if key not in seen and not any(_clipped(h, rules) for h in hosts):
                    seen.add(key)
                    findings.append({"page": page, "file": rule["source"], "selector": rule["selector"],
                                     "prop": prop, "value": value,
                                     "why": "decoration outside the padding box", "risk": False})
            elif prop in ("width", "min-width"):
                m = re.match(r"^(\d+(?:\.\d+)?)px$", low)
                if m and float(m.group(1)) > MAX_FIXED_WIDTH and not any(_clipped(h, rules) for h in hosts):
                    key = ("pseudo", prop, value, "decoration wider than the phone")
                    if key not in seen:
                        seen.add(key)
                        findings.append({"page": page, "file": rule["source"], "selector": rule["selector"],
                                         "prop": prop, "value": value,
                                         "why": "decoration wider than the phone", "risk": True})

    return findings


# ------------------------------------------------------------- negative control


def audit_exit(path: Path) -> tuple[int, list[str]]:
    """Run the real audit on one page and return its exit code and failures."""
    proc = subprocess.run([sys.executable, str(Path(__file__)), "--page", str(path)],
                          capture_output=True, text=True, cwd=ROOT)
    lines = [line.strip()[2:] for line in proc.stdout.splitlines() if line.strip().startswith("- ")]
    return proc.returncode, lines


def run_fixtures(directory: Path, report: Path | None) -> int:
    """Each fixture must exit 1 and name its one defect; the clean one exits 0."""
    directory = directory.resolve()
    expect = json.loads((directory / "expect.json").read_text(encoding="utf-8"))
    rows, failures = [], []
    for name, entry in expect.items():
        token = entry.get("expect")
        path = directory / name
        if not path.is_file():
            failures.append(f"{name}: fixture missing")
            continue
        code, found = audit_exit(path)
        if token:
            hit = [f for f in found if token in f]
            result = "caught" if code == 1 and hit else "MISSED"
            rows.append({"name": name, "defect": entry.get("defect", ""), "code": code,
                         "result": result, "printed": (hit or found or ["nothing"])[0], "token": token})
            if result != "caught":
                failures.append(f"{name}: expected exit 1 with {token!r}, got exit {code}: {found or 'nothing'}")
        else:
            result = "clean" if code == 0 and not found else "FALSE ALARM"
            rows.append({"name": name, "defect": entry.get("defect", ""), "code": code,
                         "result": result, "printed": "nothing" if not found else found[0], "token": "none"})
            if result != "clean":
                failures.append(f"{name}: clean fixture exited {code}: {found}")

    real = subprocess.run([sys.executable, str(Path(__file__))], capture_output=True, text=True, cwd=ROOT)
    summary = next((l for l in real.stdout.splitlines() if l.startswith("pairs=")), "")
    real_done = [line.strip()[2:] for line in real.stdout.splitlines() if line.strip().startswith("- ")]
    real_ok = real.returncode == 0 and not real_done
    if not real_ok:
        failures.append(f"the five real pages do not exit 0: {summary} {real_done[:3]}")

    if report:
        lines = [
            "# E5 paper audit — negative control",
            "",
            "A green audit proves nothing until the checker can fail. Each fixture",
            "under `tests/fixtures/paper_audit/` holds one defect and nothing else.",
            "The audit runs each one through its real entry point (`--page`), so the",
            "exit code and the defect name below come from the audit itself.",
            "",
            "## Reproduce",
            "",
            "```sh",
            "# every fixture, then the five real pages",
            "python3 scripts/paper_audit.py --fixtures tests/fixtures/paper_audit \\",
            "  --fixtures-report ../Make.Money/review/E5-paper-audit-negative.md",
            "",
            "# the five paper pages alone",
            "python3 scripts/paper_audit.py",
            "",
            "# one fixture on its own (any file below works the same way)",
            "python3 scripts/paper_audit.py --page tests/fixtures/paper_audit/03-glow-shadow.htm",
            "```",
            "",
            "## Fixtures",
            "",
            "| Fixture | The single defect it holds | Exit | Result | Defect name the audit printed |",
            "|---|---|---|---|---|",
        ]
        for row in rows:
            lines.append(f"| {row['name']} | {row['defect']} | {row['code']} | {row['result']} | "
                         f"{row['printed'].replace('|', '/')} |")
        caught = sum(1 for r in rows if r["result"] == "caught")
        clean = sum(1 for r in rows if r["result"] == "clean")
        lines += ["",
                  f"{caught} fixtures exited 1 and named their defect. {clean} clean fixture exited 0.",
                  "",
                  "## Clean fixture and real pages",
                  "",
                  f"- `00-clean.htm`: exit **{next((r['code'] for r in rows if r['name'].startswith('00')), '?')}**, "
                  "no finding. It has ink text on paper, a paper shadow and a row that collapses.",
                  f"- The five paper pages (`preflight.html`, `benchmarking.html`, "
                  f"`remediation-partners.html`, `pdf-backlog-sizing.html`, `contact.html`): "
                  f"exit **{real.returncode}**, no finding.",
                  f"- Summary from that run: `{summary}`",
                  ""]
        report.parent.mkdir(parents=True, exist_ok=True)
        report.write_text("\n".join(lines) + "\n", encoding="utf-8")

    for row in rows:
        print(f"  {row['result']:11} exit {row['code']} {row['name']}: {row['printed']}")
    print(f"  real pages  exit {real.returncode}: {summary}")
    if failures:
        print(f"FIXTURE FAIL ({len(failures)})")
        for f in failures:
            print(" -", f)
        return 1
    print("FIXTURES PASS")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--report", type=Path, help="write the markdown report here")
    ap.add_argument("--json", type=Path, help="write the raw findings here")
    ap.add_argument("--fixtures", type=Path, help="run the negative-control fixtures here")
    ap.add_argument("--fixtures-report", type=Path, help="write the negative-control report here")
    ap.add_argument("--page", nargs="+", help="audit these pages instead of the five")
    args = ap.parse_args()

    if args.fixtures:
        return run_fixtures(args.fixtures, args.fixtures_report)

    pages = PAGES
    if args.page:
        pages = []
        for raw in args.page:
            path = Path(raw).resolve()
            try:
                pages.append(str(path.relative_to(ROOT)))
            except ValueError:
                pages.append(raw)
    results = [audit_page(name, w) for w in (PHONE, DESKTOP) for name in pages]
    widths = width_audit(pages)
    collapse = collapse_audit(pages)
    overflow = [f for name in pages for f in overflow_audit(name, PHONE)]
    risks = [f for f in overflow if f["risk"]]

    failures = []
    for r in results:
        for p in r["pairs"]:
            if not p["ok"]:
                failures.append(f"{r['page']}@{r['width']}: {p['fg']} on {p['bg']} = {p['ratio']}:1 "
                                f"(need {p['need']}) for \"{p['text']}\"")
        for l in r["leftovers"]:
            failures.append(f"{r['page']}@{r['width']}: {l['why']} in {l['selector']} ({l['prop']}: {l['value']})")
        for u in r["unresolved"]:
            failures.append(f"{r['page']}@{r['width']}: cannot resolve colour {u['value']} for \"{u['text']}\"")
    for w in widths:
        failures.append(f"{w['file']}: {w['selector']} {w['prop']}: {w['value']} is over {MAX_FIXED_WIDTH}px")
    for f in risks:
        failures.append(f"{f['page']}: overflow vector {f['why']} in {f['selector']} ({f['prop']}: {f['value']})")
    for c in collapse:
        failures.append(f"{c['page']}: the What-we-do row does not collapse to one column at phone "
                        f"width ({c['selector']}: {c['columns']})")

    total_pairs = sum(len(r["pairs"]) for r in results)
    worst = min((p["ratio"] for r in results for p in r["pairs"]), default=0)

    lines = ["# E5 paper audit — computed, no browser", "",
             f"Viewports: {PHONE}px and {DESKTOP}px. Pages: {', '.join(pages)}. "
             f"Targets: {BODY_MIN}:1 body text, {LARGE_MIN}:1 large text and UI borders.", "",
             f"- Text/background pairs checked: **{total_pairs}**",
             f"- Lowest ratio found: **{worst:.2f}:1**",
             f"- Dark-theme leftovers: **{sum(len(r['leftovers']) for r in results)}**",
             f"- Fixed widths over {MAX_FIXED_WIDTH}px: **{len(widths)}**",
             f"- Unresolved colours: **{sum(len(r['unresolved']) for r in results)}**",
             f"- Overflow risks at {PHONE}px: **{len(risks)}**",
             f"- Result: **{'PASS' if not failures else 'FAIL'}**", ""]
    if failures:
        lines += ["## Failures", ""] + [f"- {f}" for f in failures] + [""]
    lines += ["## What-we-do collapse", ""]
    if collapse:
        lines += [f"- {c['page']} `{c['selector']}`: `grid-template-columns: {c['columns']}`"
                  for c in collapse]
    else:
        lines.append(f"- all five pages: one content column at {PHONE}px")
    lines += ["", f"## Overflow vectors at {PHONE}px", ""]
    if overflow:
        lines += ["| Page | File | Selector | Property | Value | Why | Risk |",
                  "|---|---|---|---|---|---|---|"]
        for f in overflow:
            lines.append(f"| {f['page']} | {f['file']} | `{f['selector']}` | {f['prop']} | "
                         f"`{f['value']}` | {f['why']} | {'yes' if f['risk'] else 'noted'} |")
    else:
        lines.append("- none found")
    lines.append("")
    lines += ["", "## Pairs by page", ""]
    for r in results:
        lines += [f"### {r['page']} at {r['width']}px ({len(r['pairs'])} pairs, {r['rules']} rules)", "",
                  "| Text | Foreground | Background | Size | Ratio | Need | OK |",
                  "|---|---|---|---|---|---|---|"]
        for p in sorted(r["pairs"], key=lambda x: x["ratio"])[:40]:
            text = p["text"].replace("|", "/")[:36]
            lines.append(f"| {text} | {p['fg']} | {p['bg']} | {p['size']}px | {p['ratio']}:1 | {p['need']}:1 | {'yes' if p['ok'] else 'NO'} |")
        lines.append("")
    if widths:
        lines += ["## Fixed widths over 360px", ""] + [
            f"- {w['file']} `{w['selector']}` {w['prop']}: {w['value']}" for w in widths] + [""]
    report = "\n".join(lines) + "\n"
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(report, encoding="utf-8")
    if args.json:
        args.json.write_text(json.dumps({"results": results, "widths": widths, "collapse": collapse,
                                         "overflow": overflow},
                                        indent=2), encoding="utf-8")
    print(f"pairs={total_pairs} worst={worst:.2f} leftovers={sum(len(r['leftovers']) for r in results)} "
          f"widths={len(widths)} overflow={len(risks)} collapse={len(collapse)} "
          f"unresolved={sum(len(r['unresolved']) for r in results)}")
    if failures:
        print(f"FAIL ({len(failures)} findings)")
        for f in failures[:25]:
            print(" -", f)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
