"""Build SignalFeed research articles from src/*.json. Run: python3 build.py"""
import json, html, re
import os
import urllib.request, urllib.error
from urllib.parse import quote, unquote, urlencode
from pathlib import Path

ROOT = Path(__file__).parent
import hashlib
import datetime, subprocess
def ver(f): return hashlib.sha1((ROOT / f).read_bytes()).hexdigest()[:8]

# Git history for review dates and sitemap lastmod. One pass over the log gives every path's
# commit dates (newest first, the same order and %cs format as `git log -1 --format=%cs -- <file>`).
# A shallow clone would give wrong dates, so the build refuses to guess.
TODAY = datetime.date.today().isoformat()
def _git(*args):
    return subprocess.run(["git", "-c", "core.quotePath=false", *args], cwd=ROOT.resolve(),
                          capture_output=True, text=True, check=True).stdout
try:
    _shallow = _git("rev-parse", "--is-shallow-repository").strip()
except (OSError, subprocess.CalledProcessError):
    raise SystemExit("QA guard: build.py needs the git history (review dates and sitemap lastmod come from it)")
if _shallow == "true":
    raise SystemExit("QA guard: shallow clone; review dates and sitemap lastmod need the full git history")
GIT_DATES = {}
_cur = None
for _line in _git("log", "--format=@%cs", "--name-only").splitlines():
    if _line.startswith("@"):
        _cur = _line[1:]
    elif _line.strip():
        GIT_DATES.setdefault(_line.strip(), []).append(_cur)
def git_dirty():
    """Paths with uncommitted changes (modified, added or untracked), relative to the repo root."""
    out, entries = set(), _git("status", "--porcelain", "-z", "--untracked-files=all").split("\0")
    i = 0
    while i < len(entries):
        e = entries[i]
        if len(e) > 3:
            out.add(e[3:])
            if e[0] in "RC":
                i += 1  # a rename or copy is followed by its old path
        i += 1
    return out
GIT_DIRTY = git_dirty()
GA4 = f'<script src="/analytics.js?v={ver("analytics.js")}" defer></script>'
BASE = "https://signalfeed.dev/"
UPWORK = "https://www.upwork.com/freelancers/~019a97d6c06c1b0e74"
PROJECT = "https://docs.google.com/forms/d/e/1FAIpQLSeW9i_A6U1wCdDEtv9paZdCrC5SlrTCVPSvzuYtyeowbaynSw/viewform"  # SignalFeed inquiry form (Google Form on the brand account; no account needed)
CONTACT = "contact.html"  # public contact page; no street address is published
ORDER_SRC = (ROOT / "order.html").read_text()
_inv_src = re.search(r'<script type="application/json" id="checkout-inventory">(.*?)</script>', ORDER_SRC, re.S)
if not _inv_src:
    raise SystemExit("QA guard: order page has no checkout inventory")
CHECKOUT = json.loads(_inv_src.group(1))
# The pages that are already in the tree must agree with the inventory before the build
# rewrites anything, so a price tamper is compared with the committed offer pages.
for _offer in ("pto-tracker-excel", "income-expense-tracker-excel", "qfybb"):
    _meta = CHECKOUT.get(_offer)
    if not _meta:
        continue
    _prices = set()
    for _page in ROOT.glob("*.html"):
        _txt = _page.read_text()
        for _m in re.finditer(r"(?:/order\.html\?[^\"'<>]*offer=" + re.escape(_offer) + r"|/order/" + re.escape(_offer) + r"\.html)[^\"'<>]*", _txt):
            _pm = re.search(r"[&?]price=(\d+)", _m.group(0))
            if _pm:
                _prices.add(int(_pm.group(1)))
    if not _prices:
        raise SystemExit(f"QA guard: order.html no page links offer {_offer} with a price")
    if _prices != {_meta["price"]}:
        raise SystemExit(f"QA guard: order.html checkout price {_meta['price']} for {_offer} does not match page links {sorted(_prices)}")
print("QA guard: paid offers have links and unpriced offers have a request path")

GUIDES = [  # slug, short title, kind
    ("title-ii-pdf-guide.html", "ADA Title II and your PDFs", "Regulation"),
    ("public-universities-title-ii-pdfs.html", "Public universities and the 2027 Title II deadline", "Regulation"),
    ("state-agencies-title-ii-pdfs.html", "State agencies and the 2027 Title II deadline", "Regulation"),
    ("special-districts-title-ii-pdfs.html", "Special districts and the 2028 Title II deadline", "Regulation"),
    ("section-504-patient-pdfs.html", "HHS Section 504 and patient PDFs", "Regulation"),
    ("pdf-inventory-title-ii.html", "How to inventory your PDFs before Title II", "How-to"),
    ("accessible-word-to-pdf.html", "Word to accessible PDF, step by step", "How-to"),
    ("accessible-meeting-agendas.html", "Accessible meeting agendas and minutes", "How-to"),
    ("accessible-budget-tables.html", "Accessible budget tables", "How-to"),
    ("scanned-minutes-accessible.html", "Making scanned minutes accessible", "How-to"),
    ("pdf-ua-errors-explained.html", "PDF/UA errors, explained", "How-to"),
    ("title-ii-accessibility-training.html", "ADA Title II training for staff", "Training"),
    ("pdf-remediation-before-after.html", "PDF remediation before and after", "Samples"),
    ("remediation-partners.html", "White-label remediation for agencies", "Partners"),
    ("online-store-accessibility-checklist.html", "Online store accessibility checklist", "Checklist"),
    ("title-ii-pdf-findings.html", "Title II PDF findings across five kinds of public entities", "Data"),
    ("title-ii-pdf-backlog-index.html", "Title II PDF Backlog Index: 657 US cities", "Data"),
    ("accessibility-bid-price-comparison.html", "Reading a public PDF-remediation bid", "Data"),
    ("pdf-remediation-cost.html", "How much PDF remediation costs", "Data"),
    ("pdf-remediation-cost-estimator.html", "PDF remediation cost estimator", "Tool"),
    ("pdf-remediation-quote-check.html", "Checking a PDF remediation quote", "How-to"),
    ("tutoring-invoice-tracker-excel.html", "Tutoring sessions and invoices in Excel", "How-to"),
    ("rental-property-tracker-excel.html", "Rent and expenses for a rental property in Excel", "How-to"),
    ("pto-tracker-excel.html", "Employee PTO and leave in Excel", "How-to"),
    ("job-application-tracker-excel.html", "Job applications in Excel", "How-to"),
    ("income-expense-tracker-excel.html", "Business income and expenses in Excel", "How-to"),
    ("automatic-pdf-accessibility-rebuild.html", "Automatic PDF accessibility rebuild", "Data"),
    ("building-permit-fees-by-city.html", "Building permit fees by city", "Data"),
    ("public-sector-pay-ranges-by-job-title.html", "Public-sector pay ranges by job title (2026)", "Data"),
    ("water-sewer-bills-by-city.html", "Water and sewer bills by city (2026)", "Data"),
    ("data-center-agenda-watch.html", "Data center proposals on local agendas, weekly", "Data"),
    ("local-government-website-platforms.html", "Website platforms of US cities and counties", "Data"),
    ("k12-district-platforms.html", "K-12 district website and board platforms", "Data"),
    ("pdf-backlog-sizing.html", "PDF backlog sizing for remediation bids", "Data"),
    ("mn-title-ii-pdf-readiness.html", "Minnesota Title II PDF readiness", "Data"),
    ("book-formatting-sample.html", "Ebook and paperback formatting sample", "Samples"),
]
for _s, _t in (("title-ii-pdf-backlog-counties.html", "Title II PDF Backlog Index: US counties"),
               ("title-ii-pdf-backlog-universities.html", "Title II PDF Backlog Index: public universities"),
               ("title-ii-pdf-backlog-state-government.html", "Title II PDF Backlog Index: state government websites"),
               ("title-ii-pdf-backlog-special-districts.html", "Title II PDF Backlog Index: special district websites")):
    if (ROOT / "src" / _s.replace(".html", ".json")).exists():  # appear only once the edition is published
        GUIDES.insert(next(i for i, g in enumerate(GUIDES) if g[0] == "title-ii-pdf-backlog-index.html") + 1, (_s, _t, "Data"))
LOGO = '''<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fb0ff"/><stop offset="1" stop-color="#6ff0d2"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="9" fill="none" stroke="url(#lg)" stroke-width="2"/><path d="M7 20c3-6 5-6 8 0s5 6 10-8" fill="none" stroke="url(#lg)" stroke-width="2.4" stroke-linecap="round"/></svg>'''

SITE_HEADER = (ROOT / "src/site-header.html").read_text().strip()
PDF_PROOF = (ROOT / "src/pdf-remediation-proof.html").read_text().strip()



def og_image(og):
    """Use the named card only if the file exists; otherwise the site brand card."""
    return og if (ROOT / f"assets/og/{og}.jpg").exists() else "signalfeed-20261211"


def fit_title(t):
    """Keep the query words, drop the brand suffix and the counted tail, so the title fits a SERP."""
    t = t.replace(" | SignalFeed.dev", "")
    t = t.replace(" (WCAG 2.1 AA)", "")
    t = re.sub(r", \d+ Measured$", "", t)
    t = re.sub(r": \d+ Cities Measured$", "", t)
    t = t.replace("State Government Websites", "State Government")
    t = t.replace("Public Universities", "Universities")
    t = t.replace("Special District Websites", "Special Districts")
    t = t.replace("District of Columbia State Government:", "District of Columbia:")
    t = t.replace("U.S. Virgin Islands State Government:", "U.S. Virgin Islands:")
    return t

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December"]

def review_date(a, srcs):
    """The visible review month and the YYYY-MM-DD it stands for.

    A page with no "reviewed" field shows the month its source was first committed (the
    month it was written; today's month while it is still uncommitted). The day is the
    page's own dateModified in its JSON-LD when that falls in the review month, otherwise
    the last commit of its source in that month, or today when the source has uncommitted
    changes in the current month. A month with no such date fails the build instead of
    printing a review date nothing supports."""
    reviewed = a.get("reviewed")
    if not reviewed:
        firsts = [GIT_DATES[s][-1] for s in srcs if GIT_DATES.get(s)]
        first = min(firsts) if firsts else TODAY
        reviewed = f"{MONTHS[int(first[5:7]) - 1]} {first[:4]}"
    m = re.fullmatch(r"([A-Z][a-z]+) (\d{4})", reviewed)
    if not m or m.group(1) not in MONTHS:
        raise SystemExit(f"QA guard: {a['slug']}: review date {reviewed!r} is not 'Month YYYY'")
    month = f"{m.group(2)}-{MONTHS.index(m.group(1)) + 1:02d}"
    own = [d for d in re.findall(r'"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})', a.get("head_extra", ""))
           if d.startswith(month)]
    if own:
        return reviewed, max(own)
    days = [d for s in srcs for d in GIT_DATES.get(s, []) if d.startswith(month)]
    if TODAY.startswith(month) and any(s in GIT_DIRTY or s not in GIT_DATES for s in srcs):
        days.append(TODAY)
    if not days:
        raise SystemExit(f"QA guard: {a['slug']} says 'Last reviewed {reviewed}', but its source "
                         f"({', '.join(srcs)}) has no change in that month; set \"reviewed\" to the month it was checked")
    return reviewed, max(days)

def plain(s):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", s)).split())

def article_ld(a, iso, og):
    """Article structured data for a guide: headline from the H1, dateModified from the
    visible review date, SignalFeed.dev as author and publisher, and any cited sources."""
    url = BASE + a["slug"]
    org = {
        "@type": "Organization",
        "@id": BASE + "#organization",
        "name": "SignalFeed",
        "alternateName": "SignalFeed.dev",
        "url": BASE,
        "sameAs": ["https://www.linkedin.com/company/signalfeed-dev/"],
    }
    data = {"@context": "https://schema.org", "@type": "Article", "headline": plain(a["h1"]),
            "description": a["description"], "url": url, "mainEntityOfPage": url,
            "image": f"{BASE}assets/og/{og}.jpg", "dateModified": iso, "author": org, "publisher": org,
            "isPartOf": {"@type": "WebSite", "name": "SignalFeed.dev", "url": BASE}}
    if a.get("citations"):
        data["citation"] = [{"@type": c.get("type", "CreativeWork"), "name": c["name"], "url": c["url"]}
                            for c in a["citations"]]
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>\n"

def web_ld(title, desc, slug):
    url = BASE + ("" if slug == "index.html" else slug)
    data = {"@context": "https://schema.org", "@type": "WebPage", "name": title, "description": desc,
            "url": url, "isPartOf": {"@type": "WebSite", "name": "SignalFeed.dev", "url": BASE}}
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>\n"

def head(title, desc, slug, extra="", og=None, og_alt=None, paper=False):
    title = fit_title(title)
    if "application/ld+json" not in extra:
        extra = web_ld(title, desc, slug) + extra
    og = og_image(og or slug.replace(".html", ""))
    img_alt = og_alt or f"{title}: SignalFeed.dev card over a printing press"
    paper_link = f'<link rel="stylesheet" href="/assets/paper.css?v={ver("assets/paper.css")}">\n' if paper else ""
    theme = "#f4f1e6" if paper else "#071e23"
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" href="/favicon.ico" sizes="any">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{BASE}{'' if slug == 'index.html' else slug}">
<meta property="og:site_name" content="SignalFeed.dev">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="{'website' if slug == 'index.html' else 'article'}">
<meta property="og:url" content="{BASE}{'' if slug == 'index.html' else slug}">
<meta property="og:image" content="{BASE}assets/og/{og}.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{html.escape(img_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{html.escape(title)}">
<meta name="twitter:description" content="{html.escape(desc)}">
<meta name="twitter:image" content="{BASE}assets/og/{og}.jpg">
<meta name="theme-color" content="{theme}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap">
<link rel="stylesheet" href="/assets/site.css?v={ver('assets/site.css')}">
{paper_link}{extra}{GA4}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{SITE_HEADER}
'''

FOOT = f'''<footer class="site-footer"><div class="wrap">
<div><a class="brand" href="/">{LOGO}<span>SignalFeed.dev</span></a><p>Document accessibility and clean data. Automated checks, limits stated plainly.</p></div>
<nav aria-label="Footer">
<a href="./#services">Services</a><a href="checker.html">Free PDF checker</a><a href="./#guides">Guides</a><a href="jobs/">Job data</a>
<a href="{PROJECT}">Start a project</a><a href="https://signalfeeddev.substack.com/subscribe">Free weekly newsletter</a><a href="accessibility.html">Accessibility</a><a href="{CONTACT}">Contact</a><a data-ga-event="linkedin_company" rel="me" href="https://www.linkedin.com/company/signalfeed-dev/">LinkedIn</a><a href="privacy.html">Privacy</a><span>Hero footage: Everett Bumstead via Pexels</span>
</nav>
<p style="flex-basis:100%;margin:0">General information, not legal advice. We don&#39;t issue compliance certificates; we report exactly what was checked.</p>
<p class="footer-note">Site analytics: Cloudflare Web Analytics (no cookies) and Google Analytics 4 (cookies). <a href="privacy.html">Privacy and opt-out</a>.</p></div></footer>

</body>
</html>
'''


# State cross-links: each per-state data page links to the same state's pages in the other editions.
EDITIONS = [("counties-", "Counties of 50,000+"), ("state-government-", "State government websites"),
            ("special-districts-", "Special districts"), ("universities-", "Public universities"), ("", "Cities of 50,000+")]
HUBS = {"index", "counties", "universities", "state-government", "special-districts"}
SLUGS = set()
def state_key(slug):
    m = re.match(r"title-ii-pdf-backlog-(.+)\.html$", slug or "")
    if not m: return None, None
    rest = m.group(1)
    for pre, _ in EDITIONS:
        if pre and rest.startswith(pre): return pre, rest[len(pre):]
    return ("", rest) if rest not in HUBS else (None, None)
def state_card(a):
    pre, key = state_key(a["slug"])
    if key is None: return ""
    name = a["h1"].split(":")[0]
    links = [(f"title-ii-pdf-backlog-{p}{key}.html", label) for p, label in EDITIONS if p != pre]
    links = [(sl, label) for sl, label in links if sl in SLUGS]
    if key == "wisconsin" and not pre:
        links.append(("wi-readiness-cities.html", "PDF readiness in nine cities"))
    if not links: return ""
    items = "".join(f'<li><a href="{sl}">{html.escape(name)}: {label}</a></li>' for sl, label in links)
    return f'<div class="card"><h2>More on {html.escape(name)}</h2><ul>{items}</ul></div>'

def state_cite_block(a):
    pre, key = state_key(a["slug"])
    if key is None:
        return ""
    name = a["h1"].split(":")[0]
    return f'''\n<p><strong>Cite this page.</strong> SignalFeed, “{html.escape(name)}: Title II PDF backlog in cities of 50,000+”, data snapshot: "Snapshot: November 26, 2026. No automatic updates." Method: Public city websites only. Up to 150 pages and the sitemap are read. Up to 60 PDFs per city are sampled at random. Up to 3 PDFs per city get a PDF/UA-1 check. Page totals are extrapolations from the sample. Document types are inferred. Agenda platforms and portals can be undercounted. A low sample can miss documents. Read the Data Terms and the coverage and method. Download visible rows · CSV: <a href="https://signalfeed.dev/data/">signalfeed.dev/data</a>. Pack options: <a href="https://signalfeed.dev/data/#packs">signalfeed.dev/data/#packs</a>.</p>'''

def first_party_offer_links(body):
    # Keep future generated articles off third-party storefronts until each offer
    # has matching first-party Stripe checkout and automated delivery.
    access = re.compile(
        r'<a\b(?:(?!</a>).)*?href=["\'](?:https://signalfeed\.dev/)?(?:\.\./)?(?:data/)?access\.html\?offer=([^"\'&]+)(?:&(?:amp;)?name=([^"\']*))?["\'](?:(?!</a>).)*?</a>',
        re.I | re.S)
    known_price = {k: str(v["price"]) for k, v in CHECKOUT.items()}
    def replace_access(match):
        block = match.group(0)
        offer = unquote(match.group(1))
        item = unquote(match.group(2) or "").strip()
        if offer in known_price:
            target = f"/order/{quote(offer, safe='')}.html?price={known_price[offer]}"
            return re.sub(r'href=["\'][^"\']*["\']', f'href="{target}"', block, count=1)
        target = f"/order.html?offer={quote(offer, safe='')}"
        if item:
            target += f"&item={quote(item, safe='')}"
        return re.sub(r'href=["\'][^"\']*["\']', f'href="{target}"', block, count=1)
    body = access.sub(replace_access, body)
    def replace_order(match):
        offer = unquote(match.group(1))
        return f'href="/order/{offer}.html?price={known_price[offer]}"'
    body = re.sub(r'href="/order\.html\?[^"]*?offer=(' + "|".join(re.escape(k) for k in known_price) + r')[^"]*"', replace_order, body)
    pattern = re.compile(r'<a\b(?:(?!</a>).)*?href=["\']https://signalfeed\.gumroad\.com/l/([^"\']+)["\'](?:(?!</a>).)*?</a>', re.I | re.S)
    def replace(match):
        block = match.group(0)
        slug = match.group(1).split("?")[0]
        inner = block.split(">", 1)[1].rsplit("</a>", 1)[0]
        label = " ".join(html.unescape(re.sub(r"<[^>]*>", " ", inner)).split())[:140]
        # Send a rewritten storefront link to the order step, not to the access page
        # that says the item has no checkout. The order step takes the request and
        # names the item the buyer came from.
        target = f"/order.html?item={quote(label, safe='')}&offer={quote(slug, safe='')}"
        return re.sub(r"https://signalfeed\.gumroad\.com/l/[^\"']+", target, block, count=1, flags=re.I)
    return pattern.sub(replace, body)

# Product structured data only where the page is the product's own landing page: the two
# Excel how-tos whose free steps build the workbook they sell. Same names, prices and order
# steps as the buy boxes on those pages; nothing here is invented. Guides that carry a
# template-pack box (the Title II guide, budget tables, scanned minutes) are articles, not
# product pages; the pack's Product markup is on its own order page, order/qfybb.html.
PRODUCT_LD = {
    "pto-tracker-excel": {
        "name": "PTO & Leave Tracker for Excel",
        "description": "A finished Excel workbook for vacation, sick and personal days, pending requests, a who's-out view, dropdowns and a how-to sheet.",
        "offer": "pto-tracker-excel",
    },
    "income-expense-tracker-excel": {
        "name": "Income & Expense Tracker for Excel",
        "description": "A finished Excel workbook with a dashboard: yearly totals and margin, monthly running net, income and expenses by category, and an incomplete-row check.",
        "offer": "income-expense-tracker-excel",
    },
}

def product_ld(body, slug):
    key = slug[:-5] if slug.endswith(".html") else slug
    p = PRODUCT_LD.get(key)
    if not p:
        return ""
    link = re.search(r'href="(/order\.html\?[^"]*?offer=' + re.escape(p["offer"]) + r'(?:&amp;|&)[^"]*?price=(\d+)[^"]*)"', body)
    if not link:
        link = re.search(r'href="(/order/' + re.escape(p["offer"]) + r'\.html\?price=(\d+))"', body)
    if not link:
        raise SystemExit(f"QA guard: {slug} has no order link for offer {p['offer']}, so its structured data would be wrong")
    href, price = link.group(1), link.group(2)
    data = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": p["name"],
        "description": p["description"],
        "image": f"{BASE}assets/og/{og_image(p.get('image', key))}.jpg",
        "brand": {"@type": "Brand", "name": "SignalFeed.dev"},
        "offers": {
            "@type": "Offer",
            "url": BASE + href.lstrip("/").replace("&amp;", "&"),
            "price": price,
            "priceCurrency": "USD",
            "availability": "https://schema.org/InStock",
        },
    }
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>\n"

# Versioned share cards. Keep generated metadata and article schema in sync.
SHARE_CARDS = {
    "data-center-agenda-watch": ("agenda-watch-20261212", "SignalFeed Agenda Watch. Data centers on local agendas. Weekly list with links to public meeting records."),
    "remediation-partners": ("agency-pdf-20261212", "SignalFeed white-label PDF production for agencies. Five-page pilot for $15 for public, text-based PDFs."),
    "pdf-remediation-before-after": ("pdf-example-20261212", "SignalFeed before and after. Compare two versions of a fictional meeting notice."),
    "title-ii-pdf-backlog-index": ("pdf-backlog-20261212", "SignalFeed Title II PDF backlog. Explore the public data, scope and limits."),
}


def article(a):
    card = SHARE_CARDS.get(a.get("og") or a["slug"].removesuffix(".html"))
    if card:
        a = dict(a, og=card[0], og_alt=card[1])
    body = first_party_offer_links(a["body"])
    srcs = a.get("_src") or (f"src/{a['slug'][:-5]}.json",)
    reviewed, reviewed_iso = review_date(a, srcs)
    reviewed_html = f'<time datetime="{reviewed_iso}">{reviewed}</time>'
    # A review date repeated in the body (the accessibility statement has one) gets the same tag.
    body = body.replace(f"Last reviewed {reviewed}", f"Last reviewed {reviewed_html}")
    kind = a.get("kind") or next((k for s, _, k in GUIDES if s == a["slug"]), "Guide")
    others = "".join(f'<li><a href="{s}">{html.escape(t)}</a></li>' for s, t, _ in GUIDES if s != a["slug"])
    is_pdf_sample = a["slug"] == "pdf-remediation-before-after.html"
    proof = PDF_PROOF if is_pdf_sample else ""
    proof_class = " proof-intro" if is_pdf_sample else ""
    proof_pitch = (
        '<p class="proof-lede">Open the original files, inspect the tagged PDFs, and see what the automated checks covered.</p>\n'
        '<a class="proof-next" href="/#services">Explore PDF rebuild services <span aria-hidden="true">&nbsp;↗</span></a>'
        if is_pdf_sample else ""
    )
    # The published pages carry two article-head shapes: the sample page keeps the inner
    # wrapper and a root-relative home link, every other article uses the shorter form.
    if is_pdf_sample:
        head_block = f'''<div class="article-head brand-intro{proof_class}">
<div class="wrap">
<div>
<p class="crumbs"><a href="/">SignalFeed.dev</a> / <a href="/guides.html">Guides</a> / {kind}</p>
<h1>{a["h1"]}</h1>
{proof_pitch}
<p class="article-meta">{kind} · Last reviewed {reviewed_html} · Sources linked inline</p>
</div>
{proof}
</div></div>'''
    else:
        head_block = f'''<div class="article-head brand-intro{proof_class}">

{proof_pitch}

<div class="wrap">
<p class="crumbs"><a href="./">SignalFeed.dev</a> / <a href="/guides.html">Guides</a> / {kind}</p>
<h1>{a["h1"]}</h1>
<p class="article-meta">{kind} · Last reviewed {reviewed_html} · Sources linked inline</p>
</div></div>'''
    # Structured data: the page's own (a Dataset, say) when the source carries one, Product on
    # the two Excel product pages, and Article on every other guide.
    ld = product_ld(body, a["slug"])
    if not ld and "application/ld+json" not in a.get("head_extra", ""):
        ld = article_ld(a, reviewed_iso, og_image(a.get("og") or a["slug"].replace(".html", "")))
    return head(a["title"], a["description"], a["slug"], extra=a.get("head_extra", "") + ld, og=a.get("og"),
                og_alt=a.get("og_alt"), paper=bool(a.get("paper"))) + f'''<main id="main" tabindex="-1">
{head_block}
<div class="wrap article">
<article class="prose">
{body}{state_cite_block(a)}
</article>
<aside class="aside" aria-label="Related">
<div class="card"><h2>Free tool</h2><p>Check any PDF for basic structural warning signs. It runs in your browser; nothing is uploaded.</p><a class="btn btn-ghost" href="checker.html">Open the checker</a></div>
{state_card(a)}
<div class="card"><h2>More guides</h2><ul>{others}</ul></div>
</aside>
</div>
</main>
''' + FOOT

import readiness
for f in (ROOT / "src").glob("*.json"):
    try:
        _a = json.loads(f.read_text())
        if isinstance(_a, dict) and _a.get("slug"): SLUGS.add(_a["slug"])
    except Exception: pass
_built_urls = set()
for f in sorted((ROOT / "src").glob("*.json")):
    if f.name == "mn-readiness.json":
        continue
    a = json.loads(f.read_text())
    a["_src"] = (f"src/{f.name}",)
    (ROOT / a["slug"]).write_text(article(a))
    _built_urls.add(a["slug"])
for a in readiness.pages(ROOT / "src/mn-readiness.json", CONTACT):
    a["_src"] = ("src/mn-readiness.json", "readiness.py")
    (ROOT / a["slug"]).write_text(article(a))
    _built_urls.add(a["slug"])
print("built", len(list((ROOT / "src").glob("*.json"))), "article sources")

# QA guard: every page in the repo root must have a <loc> in sitemap.xml, under this host. The
# sitemap is a plain file that this build never writes, so a page can render, pass every other
# guard and stay invisible to crawlers. That is how inventory-sample.html and contact.html were
# missed. Checkout steps in order/ and noindex intake pages are not content pages and stay out
# of the sitemap.
def _is_noindex(path):
    return bool(re.search(r'<meta[^>]+name=["\']robots["\'][^>]+content=["\'][^"\']*noindex',
                          path.read_text(errors="replace"), re.I))

_sitemap_file = ROOT / "sitemap.xml"
if not _sitemap_file.exists():
    raise SystemExit("QA guard: sitemap.xml is missing")
_sitemap_urls = set(re.findall(r"<loc>https://signalfeed\.dev/([^<\s]*)</loc>", _sitemap_file.read_text()))
_required_urls = set(_built_urls)
for _p in ROOT.glob("*.html"):
    if _p.name.startswith("google") or _p.name == "404.html" or _is_noindex(_p):
        continue
    _required_urls.add("" if _p.name == "index.html" else _p.name)
_missing_from_sitemap = sorted(_required_urls - _sitemap_urls)
if _missing_from_sitemap:
    raise SystemExit("QA guard: page built but missing from sitemap.xml:\n  "
                     + "\n  ".join(_missing_from_sitemap))
print("QA guard: every page in the repo root is in sitemap.xml")
# QA guard: refuse to finish if any page has an empty or placeholder link (caught a live bug on 2026-11-27).
import re as _re
_bad = []
for _p in ROOT.glob("*.html"):
    _t = _p.read_text()
    for _m in _re.finditer(r'href="(|#|None|\{[^}]*\})"', _t):
        _bad.append(f"{_p.name}: href={_m.group(1)!r}")
    for _u in _re.findall(r'href="([a-z0-9][a-z0-9\-/\.]*\.(?:html|csv|docx|pdf|xlsx))"', _t):
        if not (ROOT / _u).exists():
            _bad.append(f"{_p.name}: missing target {_u}")
if _bad:
    raise SystemExit("QA guard: empty/placeholder links found:\n  " + "\n  ".join(_bad[:20]))
print("QA guard: no empty links")
# QA guard: every generated PDF/UA-1 report page must carry a language tag, a
# document description and alt text for every image. The generator is
# scripts/verapdf_reports.py; this guard stops a stale report page from shipping.
from scripts.verapdf_reports import check_reports as _check_report_pages
_report_page_problems = _check_report_pages(ROOT)
if _report_page_problems:
    raise SystemExit("QA guard: PDF/UA-1 report page metadata problems:\n  "
                     + "\n  ".join(_report_page_problems[:20]))
print("QA guard: PDF/UA-1 report pages have lang, description and image alt text")
from scripts.verapdf_reports import check_artifacts as _check_artifacts
_artifact_problems = _check_artifacts(ROOT)
if _artifact_problems:
    raise SystemExit("QA guard: generated PDF artifact problems:\n  "
                     + "\n  ".join(_artifact_problems[:20]))
print("QA guard: all generated report artifacts have language, description and meaningful alt text")
# QA guard: no page ships the owner's address in plain text, inside a mailto: href,
# or as a hex string that decodes to one. The order page and the contact page carry no
# address at all: payment runs on Stripe, and contact runs through Upwork or a reply to
# an email SignalFeed sent.
def _decodes_to_address(_t):
    for _m in _re.finditer(r'\b(?:[0-9a-fA-F]{2}){12,}\b', _t):
        try:
            _d = bytes.fromhex(_m.group(0)).decode("utf-8", "ignore").lower()
        except ValueError:
            continue
        if _re.search(r'[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}', _d):
            return True
    return False


_priv = []
for _p in list(ROOT.glob("*.html")) + list((ROOT / "data").glob("*.html")) + list((ROOT / "downloads").glob("*.html")):
    _t = _p.read_text(errors="replace")
    for _m in _re.finditer(r'mailto:([^"<> ]*)', _t):
        if "@" in _m.group(1):
            _priv.append(f"{_p.name}: mailto carries a literal address")
    if _decodes_to_address(_t):
        _priv.append(f"{_p.name}: contains a hex string that decodes to an address")
if _priv:
    raise SystemExit("QA guard: literal email address found in page text:\n  " + "\n  ".join(_priv[:20]))
print("QA guard: no literal email address in page text")
# QA guard: no generated page may send the buyer to the access page, which says the item
# has no checkout. The order step, or a free download, takes the request instead. This runs
# on what the build just wrote, so a source file that drifts back to the access link fails
# the build instead of shipping.
_stuck = []
for _p in (list(ROOT.glob("*.html")) + list((ROOT / "data").glob("*.html"))
           + list((ROOT / "downloads").glob("*.html"))):
    _t = _p.read_text(errors="replace")
    if "access.html?offer=" in _t:
        _stuck.append(str(_p.relative_to(ROOT)))
if _stuck:
    raise SystemExit("QA guard: page links to the access page instead of the order step:\n  "
                      + "\n  ".join(_stuck[:20]))
print("QA guard: no generated page sends a buyer to the access page")

# QA guard: the delivery pages and their payloads. Each /d/ page must link a real file in its
# own folder, and no delivered workbook or zip may carry a dead storefront link.
import zipfile as _zip
_dl = []
for _page in (ROOT / "d").glob("*/index.html"):
    _t = _page.read_text()
    if 'data-delivery-kind="service"' in _t:
        # Service orders deliver by email after intake; they are not file downloads.
        if "docs.google.com/forms" not in _t or "entry.1343052519" not in _t:
            _dl.append(f"{_page.parent.name}: service delivery has no intake form")
        continue
    _hrefs = [h for h in re.findall(r'href="([^"#]+)"', _t) if not h.startswith(("http", "/", "mailto"))]
    _file = _page.parent / _hrefs[0] if _hrefs else None
    if not _file or not _file.exists() or _file.stat().st_size < 1024:
        _dl.append(f"{_page.parent.name}: no usable download file")
for _f in list((ROOT / "d").glob("*/*")) + list((ROOT / "downloads").glob("*")):
    if _f.suffix.lower() not in (".xlsx", ".zip"):
        continue
    try:
        with _zip.ZipFile(_f) as _z:
            for _n in _z.namelist():
                if _n.endswith((".xml", ".rels", ".html")) and b"gumroad" in _z.read(_n).lower():
                    _dl.append(f"{_f.name}: dead storefront link inside {_n}")
    except _zip.BadZipFile:
        _dl.append(f"{_f.name}: not a readable zip or workbook")
if _dl:
    raise SystemExit("QA guard: delivery payload problem:\n  " + "\n  ".join(_dl[:20]))
print("QA guard: every download page has its file and no payload names the old store; service delivery pages are marked")

# QA guard: an order link must name its item, and a price in the link must match the price
# printed next to it on the page. This caught 105 national-workbook links priced $49 under a
# $199 label.
_bad_price = []
for _p in ROOT.glob("*.html"):
    _t = _p.read_text()
    for _m in re.finditer(r'<li>\s*<a[^>]*href="(/order\.html\?[^"]*)"[^>]*>(.*?)</a>:?\s*\$(\d{2,3})', _t, re.S):
        _q, _shown = _m.group(1), _m.group(3)
        if "item=" not in _q:
            _bad_price.append(f"{_p.name}: order link without item")
        _priced = re.search(r"price=(\d+)", _q)
        if _priced and _priced.group(1) != _shown:
            _bad_price.append(f"{_p.name}: link says ${_priced.group(1)}, page says ${_shown}")
if _bad_price:
    raise SystemExit("QA guard: order link price mismatch:\n  " + "\n  ".join(_bad_price[:20]))
print("QA guard: order link prices match the page")

# QA guard: the order page must keep a path for items without a card checkout, and every
# offer that claims a card checkout must carry its Stripe link.
_order_path = ROOT / "order.html"
_order_txt = _order_path.read_text()
_order = _order_txt
if 'id="request-block"' not in _order:
    raise SystemExit("QA guard: order page lost its no-checkout request path")
_inv = CHECKOUT
_labels = {
    "pto-tracker-excel": "PTO & Leave Tracker for Excel",
    "income-expense-tracker-excel": "Income & Expense Tracker for Excel",
    "qfybb": "Full template pack",
}
_items = "\n".join(
    f'          <li><a href="{_inv[k]["card"]}">{_labels[k]} &mdash; pay ${_inv[k]["price"]} by card</a></li>'
    for k in ("pto-tracker-excel", "income-expense-tracker-excel", "qfybb")
)
_new_block = "<ul>\n" + _items + "\n        </ul>"
if "<!-- checkout:noscript:start -->" not in _order_txt:
    raise SystemExit("QA guard: order page has no no-JavaScript markers")
_regenerated = re.sub(
    r"<!-- checkout:noscript:start -->.*?<!-- checkout:noscript:end -->",
    "<!-- checkout:noscript:start -->\n        " + _new_block + "\n        <!-- checkout:noscript:end -->",
    _order_txt, count=1, flags=re.S)
if _regenerated != _order_txt:
    _order_path.write_text(_regenerated)
    _order_txt = _regenerated
_order = _order_txt
if "signalfeed.gumroad.com" in _order_txt.split("<!-- checkout:noscript:start -->", 1)[1].split("<!-- checkout:noscript:end -->", 1)[0]:
    raise SystemExit("QA guard: the no-JavaScript list names an alternate checkout")
_expected = {"pto-tracker-excel", "income-expense-tracker-excel", "qfybb"}
if set(_inv) != _expected:
    raise SystemExit(f"QA guard: order.html checkout inventory offers {sorted(_inv)} do not match {sorted(_expected)}")
def _norm_name(value):
    text = re.sub(r"[^a-z0-9]+", " ", str(value).lower().replace("signalfeed", " "))
    return " ".join(text.split())

_live_check = os.environ.get("SIGNALFEED_SKIP_STRIPE_CHECK") != "1"
if not _live_check:
    print("QA guard: live Stripe/Gumroad check skipped by SIGNALFEED_SKIP_STRIPE_CHECK")
_cards = {}
for _offer, _meta in _inv.items():
    if not isinstance(_meta.get("price"), int) or _meta["price"] <= 0:
        raise SystemExit(f"QA guard: order.html checkout inventory has no price for {_offer}")
    if not str(_meta.get("name") or "").strip():
        raise SystemExit(f"QA guard: order.html checkout inventory has no item name for {_offer}")
    _card = str(_meta.get("card") or "")
    if not _card.startswith("https://buy.stripe.com/"):
        raise SystemExit(f"QA guard: order.html checkout inventory card link for {_offer} is not a Stripe link")
    if _card in _cards:
        raise SystemExit(f"QA guard: order.html checkout card link for {_offer} duplicates {_cards[_card]}")
    _cards[_card] = _offer
    if not _live_check:
        continue
    _link_id = _card.rstrip("/").rsplit("/", 1)[-1]
    try:
        _post = urlencode({"eid": "NA", "browser_locale": "en-US", "browser_timezone": "America/Chicago"}).encode()
        _sreq = urllib.request.Request(
            f"https://merchant-ui-api.stripe.com/payment-links/{_link_id}", data=_post,
            headers={"Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "SignalFeedBuild/1.0"}, method="POST")
        with urllib.request.urlopen(_sreq, timeout=15) as _sresp:
            _session = json.loads(_sresp.read())
    except Exception as _err:
        raise SystemExit(f"QA guard: order.html could not read the Stripe checkout for {_offer} ({_err}); a network failure fails the build")
    _summary = _session.get("total_summary") or {}
    _total = _summary.get("total")
    _currency = str(_session.get("currency") or "").lower()
    if not isinstance(_total, int) or not _currency:
        raise SystemExit(f"QA guard: order.html could not read the Stripe total for {_offer}; refusing to pass")
    if _currency != "usd" or _total != _meta["price"] * 100:
        raise SystemExit(f"QA guard: order.html Stripe checkout for {_offer} charges {_total // 100} {_currency.upper()}, not ${_meta['price']} USD")
    _lines = (_session.get("line_item_group") or {}).get("line_items") or []
    _actual = str((_lines[0] if _lines else {}).get("name") or "")
    if not _actual:
        raise SystemExit(f"QA guard: order.html could not read the Stripe line item for {_offer}; refusing to pass")
    if _norm_name(_actual) != _norm_name(_meta["name"]):
        raise SystemExit(f'QA guard: order.html Stripe line item for {_offer} is "{_actual}", not "{_meta["name"]}"')
    if "alt" in _meta:
        _alt = str(_meta["alt"])
        if not _alt.startswith("https://signalfeed.gumroad.com/l/"):
            raise SystemExit(f"QA guard: order.html alternate checkout for {_offer} is not an expected host")
        try:
            _req = urllib.request.Request(_alt, method="HEAD", headers={"User-Agent": "SignalFeedBuild/1.0"})
            with urllib.request.urlopen(_req, timeout=10) as _resp:
                if _resp.status != 200:
                    raise SystemExit(f"QA guard: order.html alternate checkout for {_offer} answered {_resp.status}")
            _wreq = urllib.request.Request(_alt + "?wanted=true", headers={"User-Agent": "SignalFeedBuild/1.0"})
            with urllib.request.urlopen(_wreq, timeout=15) as _wresp:
                _final = _wresp.geturl()
            _ppm = re.search(r"[?&]price=(\d+)", _final)
            if not _ppm:
                raise SystemExit(f"QA guard: order.html alternate checkout for {_offer} did not show a price")
            if int(_ppm.group(1)) != _meta["price"] * 100:
                raise SystemExit(f"QA guard: order.html alternate checkout for {_offer} charges {int(_ppm.group(1))//100}, not ${_meta['price']}")
        except urllib.error.HTTPError as _err:
            raise SystemExit(f"QA guard: order.html alternate checkout for {_offer} answered {_err.code}")
        except Exception as _err:
            raise SystemExit(f"QA guard: order.html could not reach alternate checkout for {_offer} ({_err}); a network failure fails the build")
if "alt" in _inv.get("qfybb", {}):
    raise SystemExit("QA guard: the $24 pack has no alternate checkout product")

# Static order pages: one file per offer, built from the same inventory. Each page works with
# JavaScript off and shows only its own item, price, card link and (where one exists) backup.
_STATIC = ROOT / "order"
_STATIC.mkdir(exist_ok=True)
_PAGE = {"pto-tracker-excel": "pto-tracker-excel.html", "income-expense-tracker-excel": "income-expense-tracker-excel.html", "qfybb": "title-ii-pdf-guide.html"}
_LABEL = {k: v["name"] for k, v in _inv.items()}
_OG = {"pto-tracker-excel": "pto-tracker-excel.jpg", "income-expense-tracker-excel": "income-expense-tracker-excel.jpg", "qfybb": "full-template-pack.jpg"}
_INCLUDES = {"pto-tracker-excel": "yearly balances, pending requests, a who-is-out view, dropdowns and a how-to sheet.",
             "income-expense-tracker-excel": "the dashboard: yearly totals and margin, monthly running net, category totals and the incomplete-row check.",
             "qfybb": "eight files in one ZIP. You get an agenda, minutes and a public meeting notice in Word, a budget table in Excel and HTML versions of all four templates."}
for _offer, _meta in _inv.items():
    _price = _meta["price"]
    _backup = ""
    if "alt" in _meta:
        _backup = f'''<h2>Another way to pay</h2>
<p>If the card page does not work, this item also sells at the same price. That copy is an earlier version of the same workbook.</p>
<p><a href="{_meta["alt"]}" target="_blank" rel="noopener">Pay ${_price} at the alternate checkout</a></p>
<p class="note">The alternate checkout takes the card on its own page and emails the receipt.</p>
'''
    _offer_ld = json.dumps({"@context": "https://schema.org", "@type": "Product", "name": _LABEL[_offer],
        "description": f"Pay ${_price} for {_LABEL[_offer]}. Payment runs on Stripe's own page.",
        "image": f"https://signalfeed.dev/assets/og/{_OG[_offer]}", "brand": {"@type": "Brand", "name": "SignalFeed.dev"},
        "offers": {"@type": "Offer", "url": f"https://signalfeed.dev/order/{_offer}.html", "price": str(_price),
                   "priceCurrency": "USD", "availability": "https://schema.org/InStock"}}, ensure_ascii=False)
    _page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/favicon.ico" sizes="any">
<meta name="theme-color" content="#071e23">
<title>{_LABEL[_offer]} — ${_price} — SignalFeed.dev</title>
<meta name="description" content="Pay ${_price} for {_LABEL[_offer]}. Payment runs on Stripe's own page.">
<link rel="canonical" href="https://signalfeed.dev/order/{_offer}.html">
<meta property="og:site_name" content="SignalFeed.dev">
<meta property="og:title" content="{_LABEL[_offer]} — ${_price}">
<meta property="og:description" content="Pay ${_price} for {_LABEL[_offer]}. Payment runs on Stripe's own page.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://signalfeed.dev/order/{_offer}.html">
<meta property="og:image" content="https://signalfeed.dev/assets/og/{_OG[_offer]}">
<meta property="og:image:alt" content="{_LABEL[_offer]}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{_LABEL[_offer]} — ${_price}">
<meta name="twitter:description" content="Pay ${_price} for {_LABEL[_offer]}. Payment runs on Stripe's own page.">
<meta name="twitter:image" content="https://signalfeed.dev/assets/og/{_OG[_offer]}">
<style>body{{font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;max-width:640px;margin:40px auto;padding:0 20px;color:#1a1a1a}}.buy{{display:inline-block;background:#12643a;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600}}.note{{color:#444}}.skip{{position:absolute;left:-9999px}}.skip:focus{{position:static;display:inline-block;margin:8px 0;padding:6px 10px;background:#fff;color:#12643a;outline:2px solid #0b6b52;outline-offset:2px}}</style>
<script type="application/ld+json">{_offer_ld}</script>
{GA4}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<main id="main">
<p><a href="/{_PAGE[_offer]}">Back to the item page</a></p>
<h1>{_LABEL[_offer]}</h1>
<p><strong>${_price} one-time</strong></p>
<p>Includes {_INCLUDES[_offer]}</p>
<p><a class="buy" href="{_meta["card"]}">Pay ${_price} on Stripe</a></p>
<p class="note">Stripe takes the card on its own page and emails the receipt. The download page opens when payment clears.</p>
<h2>Paying by invoice or purchase order</h2>
<p>If your office cannot pay by card, request a Stripe invoice. It can be paid by card or bank transfer (ACH), and the download link is sent once it is paid.</p>
<p><a href="https://docs.google.com/forms/d/e/1FAIpQLSeW9i_A6U1wCdDEtv9paZdCrC5SlrTCVPSvzuYtyeowbaynSw/viewform?usp=pp_url&amp;entry.1343052519=Invoice%20request%3A%20{quote(_LABEL[_offer])}%20(%24{_price})">Request an invoice</a></p>
{_backup}<p><a href="/contact.html">Ask a question</a></p>
</main>
<footer><p class="footer-note" style="max-width:680px">Site analytics: Cloudflare Web Analytics (no cookies) and Google Analytics 4 (cookies). <a href="/privacy.html">Privacy and opt-out</a>.</p></footer>
</body>
</html>
'''
    _sp = _STATIC / f"{_offer}.html"
    if not _sp.exists() or _sp.read_text() != _page:
        _sp.write_text(_page)
    _check = _sp.read_text()
    if _meta["card"] not in _check:
        raise SystemExit(f"QA guard: static order page for {_offer} lost its card link")
    if "alt" in _meta and _meta["alt"] not in _check:
        raise SystemExit(f"QA guard: static order page for {_offer} lost its backup link")
    if _offer == "qfybb" and "gumroad.com" in _check:
        raise SystemExit("QA guard: the pack order page names an alternate checkout")
print("QA guard: static order pages match the inventory")
print("QA guard: order.html checkout inventory, prices and alternate links are valid")






# Sitemap lastmod: each page's last commit date (git log -1 --format=%cs -- <file>), or today for
# a file with uncommitted changes or none at all, such as a page this build just changed. The URL
# list stays hand-kept and checked by the guard above; only the dates are written here, after
# every page is built.
_dirty_now = git_dirty()
def _loc_file(loc):
    path = unquote(loc[len(BASE):])
    return path + "index.html" if path == "" or path.endswith("/") else path
def _lastmod(m):
    f = _loc_file(m.group(1))
    d = TODAY if (f in _dirty_now or not GIT_DATES.get(f)) else GIT_DATES[f][0]
    return f"<loc>{m.group(1)}</loc><lastmod>{d}</lastmod>"
_sitemap_old = _sitemap_file.read_text()
_sitemap_new = re.sub(r"<loc>(https://signalfeed\.dev/[^<\s]*)</loc>(?:\s*<lastmod>[^<]*</lastmod>)?",
                      _lastmod, _sitemap_old)
if _sitemap_new != _sitemap_old:
    _sitemap_file.write_text(_sitemap_new)
_sm_dates = re.findall(r"<lastmod>([^<]*)</lastmod>", _sitemap_new)
print(f"sitemap.xml: lastmod from git for {len(_sm_dates)} URLs, {len(set(_sm_dates))} distinct dates, "
      f"{_sm_dates.count(TODAY)} dated today")
