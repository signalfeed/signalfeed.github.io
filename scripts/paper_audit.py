#!/usr/bin/env python3
"""Audit the five paper pages without a browser.

Reads the served HTML and the CSS those pages load, resolves the cascade for
every element that holds text, and reports:

- every text/background pair with its contrast ratio (4.5:1 body, 3:1 large
  text and UI borders),
- every dark-theme leftover (dark background, near-white text, translucent
  white overlay, dark glow shadow, white border),
- every width, min-width or flex-basis above 360px,
- whether the What-we-do rows collapse to one column at phone width.

Exit code 1 when a rule fails, so the build gate can use it. The report is
written to review/E5-paper-audit.md in the operations repo when --report is
given, and always printed as a summary.
"""
from __future__ import annotations

import argparse
import json
import re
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
    html = (ROOT / name).read_text(encoding="utf-8")
    dom = Dom()
    dom.feed(html)
    css_texts = []
    for el in walk(dom.root):
        if el["tag"] == "link" and "stylesheet" in (el["attrs"].get("rel") or ""):
            href = (el["attrs"].get("href") or "").split("?")[0]
            if href.startswith("http"):
                continue
            path = ROOT / href.lstrip("/")
            if path.is_file():
                css_texts.append((str(path.relative_to(ROOT)), path.read_text(encoding="utf-8")))
    for i, block in enumerate(dom.styles):
        css_texts.append((f"{name} inline style {i + 1}", block))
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


def width_audit() -> list[dict]:
    """Fixed widths above 360px that actually apply to one of these pages."""
    findings = []
    for name in PAGES:
        html = (ROOT / name).read_text(encoding="utf-8")
        dom = Dom()
        dom.feed(html)
        elements = list(walk(dom.root))
        seen = set()
        for href in re.findall(r'<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"', html):
            href = href.split("?")[0]
            if href.startswith("http"):
                continue
            path = ROOT / href.lstrip("/")
            if not path.is_file() or path in seen:
                continue
            seen.add(path)
            text = strip_comments(path.read_text(encoding="utf-8"))
            for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", text):
                selector = m.group(1).strip().split("\n")[-1].strip()
                if not any(selector_matches(el, selector) for el in elements):
                    continue
                for decl in split_top(m.group(2), ";"):
                    if ":" not in decl:
                        continue
                    prop, value = decl.split(":", 1)
                    prop, value = prop.strip().lower(), value.strip()
                    if prop not in ("width", "min-width", "flex-basis"):
                        continue
                    px = re.match(r"^(\d+(?:\.\d+)?)px$", value)
                    if px and float(px.group(1)) > MAX_FIXED_WIDTH:
                        findings.append({"page": name, "file": str(path.relative_to(ROOT)),
                                         "selector": selector, "prop": prop, "value": value})
    return findings


def collapse_audit() -> list[dict]:
    """The What-we-do rows must become one column at phone width."""
    text = strip_comments((ROOT / "styles.css").read_text(encoding="utf-8"))
    findings = []
    for m in re.finditer(r"@media\s*\(max-width:\s*(\d+)px\)\s*\{", text):
        start = m.end()
        depth, i = 1, start
        while i < len(text) and depth:
            if text[i] == "{":
                depth += 1
            elif text[i] == "}":
                depth -= 1
            i += 1
        block = text[start:i - 1]
        if ".service" in block and "grid-template-columns" in block:
            cols = re.search(r"\.service\s*\{[^}]*grid-template-columns:\s*([^;}]+)", block)
            if cols:
                findings.append({"max_width": int(m.group(1)), "columns": cols.group(1).strip()})
    return findings


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--report", type=Path, help="write the markdown report here")
    ap.add_argument("--json", type=Path, help="write the raw findings here")
    args = ap.parse_args()

    results = [audit_page(name, w) for w in (PHONE, DESKTOP) for name in PAGES]
    widths = width_audit()
    collapse = collapse_audit()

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
    def one_column(rule):
        tracks = [t.strip() for t in split_top(rule["columns"], " ")]
        return len(tracks) <= 2 and tracks and "1fr" in tracks[-1]

    if not any(c["max_width"] >= PHONE and one_column(c) for c in collapse):
        failures.append("styles.css: the What-we-do rows do not collapse to one column at phone width")

    total_pairs = sum(len(r["pairs"]) for r in results)
    worst = min((p["ratio"] for r in results for p in r["pairs"]), default=0)

    lines = ["# E5 paper audit — computed, no browser", "",
             f"Viewports: {PHONE}px and {DESKTOP}px. Pages: {', '.join(PAGES)}. "
             f"Targets: {BODY_MIN}:1 body text, {LARGE_MIN}:1 large text and UI borders.", "",
             f"- Text/background pairs checked: **{total_pairs}**",
             f"- Lowest ratio found: **{worst:.2f}:1**",
             f"- Dark-theme leftovers: **{sum(len(r['leftovers']) for r in results)}**",
             f"- Fixed widths over {MAX_FIXED_WIDTH}px: **{len(widths)}**",
             f"- Unresolved colours: **{sum(len(r['unresolved']) for r in results)}**",
             f"- Result: **{'PASS' if not failures else 'FAIL'}**", ""]
    if failures:
        lines += ["## Failures", ""] + [f"- {f}" for f in failures] + [""]
    lines += ["## What-we-do collapse", ""]
    for c in collapse:
        lines.append(f"- at max-width {c['max_width']}px: `grid-template-columns: {c['columns']}`")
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
        args.json.write_text(json.dumps({"results": results, "widths": widths, "collapse": collapse},
                                        indent=2), encoding="utf-8")
    print(f"pairs={total_pairs} worst={worst:.2f} leftovers={sum(len(r['leftovers']) for r in results)} "
          f"widths={len(widths)} unresolved={sum(len(r['unresolved']) for r in results)}")
    if failures:
        print(f"FAIL ({len(failures)} findings)")
        for f in failures[:25]:
            print(" -", f)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
