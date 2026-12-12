import json
import pathlib
import re
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = "https://signalfeed.dev/"


class SeoTest(unittest.TestCase):
    def test_readiness_collections_are_linked(self):
        for source, hub, prefix in [
            ("title-ii-pdf-backlog-wisconsin.html", "wi-readiness-cities.html", "wi-readiness-"),
            ("title-ii-pdf-guide.html", "sd-readiness-districts.html", "sd-readiness-"),
        ]:
            self.assertIn(f'href="{hub}"', (ROOT / source).read_text())
            page = (ROOT / hub).read_text()
            children = set(re.findall(r'<a [^>]*href="(' + prefix + r'[^"]+\.html)"', page))
            self.assertIn(f'href="{hub}"', (ROOT / 'guides.html').read_text())
            children.discard(hub)
            self.assertEqual(len(children), 9)
            for name in children:
                self.assertTrue((ROOT / name).is_file(), name)

    def test_robots_points_to_sitemap(self):
        text = (ROOT / "robots.txt").read_text()
        self.assertIn("Sitemap: https://signalfeed.dev/sitemap.xml", text)

    def test_sitemap_has_the_buyer_paths(self):
        tree = ET.parse(ROOT / "sitemap.xml")
        locs = [node.text for node in tree.getroot().iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
        self.assertGreaterEqual(len(locs), 280)
        for path in ("preflight.html", "contact.html", "inventory-sample.html", "checker.html", "offerings.html"):
            self.assertIn(SITE + path, locs)
        for path in ("preflight-intake.html", "preflight-received.html"):
            self.assertIn(SITE + path, locs)
        self.assertTrue(all(loc.startswith(SITE) for loc in locs))

    def test_preflight_has_service_offer(self):
        text = (ROOT / "preflight.html").read_text()
        blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)
        services = [json.loads(block) for block in blocks]
        service = next(item for item in services if item.get("@type") == "Service")
        self.assertEqual(service["offers"]["price"], "49")
        self.assertEqual(service["offers"]["priceCurrency"], "USD")
        self.assertEqual(service["offers"]["url"], SITE + "preflight.html")

    def test_organization_same_as_and_location(self):
        def blocks(page):
            text = (ROOT / page).read_text()
            return [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)]

        org = next(x for x in blocks("index.html") if x.get("@type") == "Organization")
        self.assertIn("https://www.linkedin.com/company/signalfeed-dev/", org["sameAs"])
        # Owner anonymity rule: no city or street in the schema.
        self.assertNotIn("address", org)

        article = next(x for x in blocks("title-ii-pdf-guide.html") if x.get("@type") == "Article")
        self.assertIn("https://www.linkedin.com/company/signalfeed-dev/", article["publisher"]["sameAs"])

        service = next(x for x in blocks("index.html") if x.get("@type") == "Service")
        self.assertEqual(service["provider"]["@id"], "https://signalfeed.dev/#organization")

        data_pages = (
            "public-sector-pay-ranges-by-job-title.html",
            "building-permit-fees-by-city.html",
            "data-center-agenda-watch.html",
            "water-sewer-bills-by-city.html",
            "title-ii-pdf-backlog-index.html",
            "title-ii-pdf-backlog-counties.html",
            "title-ii-pdf-backlog-universities.html",
            "title-ii-pdf-backlog-state-government.html",
            "title-ii-pdf-backlog-special-districts.html",
        )
        for page in data_pages:
            creators = [x.get("creator") for x in blocks(page) if isinstance(x.get("creator"), dict)]
            self.assertTrue(
                any(
                    c.get("@id") == "https://signalfeed.dev/#organization"
                    and "https://www.linkedin.com/company/signalfeed-dev/" in c.get("sameAs", [])
                    for c in creators
                ),
                page,
            )

        for page in ("index.html", "contact.html", "preflight.html", "title-ii-pdf-guide.html"):
            text = (ROOT / page).read_text()
            self.assertNotIn("Milwaukee", text, page)
            self.assertNotIn("addressLocality", text, page)

    def test_indexnow_key_file(self):
        keys = sorted(ROOT.glob("[0-9a-f]" * 32 + ".txt"))
        self.assertEqual(len(keys), 1)
        key = keys[0].stem
        self.assertEqual(len(key), 32)
        self.assertEqual(keys[0].read_text().strip(), key)


if __name__ == "__main__":
    unittest.main()


# Width of ASCII 32-126 at 20px Arial, measured in headless Chrome. Used to
# check that a title fits the 600px result box, which a character count cannot.
ARIAL_20 = [5.59, 5.59, 7.13, 11.1, 11.1, 17.83, 13.37, 3.81, 6.65, 6.65, 7.78, 11.67, 5.59, 6.65, 5.59, 5.59, 11.1, 11.1, 11.1, 11.1, 11.1, 11.1, 11.1, 11.1, 11.1, 11.1, 5.59, 5.59, 11.67, 11.67, 11.67, 11.1, 20.34, 13.37, 13.37, 14.42, 14.42, 13.37, 12.24, 15.56, 14.42, 5.59, 9.97, 13.37, 11.1, 16.69, 14.42, 15.56, 13.37, 15.56, 14.42, 13.37, 12.24, 14.42, 13.37, 18.88, 13.37, 13.37, 12.24, 5.59, 5.59, 5.59, 9.4, 11.1, 6.65, 11.1, 11.1, 9.97, 11.1, 11.1, 5.59, 11.1, 11.1, 4.46, 4.46, 9.97, 4.46, 16.69, 11.1, 11.1, 11.1, 11.1, 6.65, 9.97, 5.59, 11.1, 9.97, 14.42, 9.97, 9.97, 9.97, 6.73, 5.19, 6.73, 11.67]

def title_px(title):
    total = 0.0
    for ch in title:
        code = ord(ch)
        total += ARIAL_20[code - 32] if 32 <= code <= 126 else 20.0
    return total


class TitleAndAssetTest(unittest.TestCase):
    def test_titles_fit_search_results(self):
        for page in ROOT.glob("*.html"):
            if page.name.startswith("google") or page.name == "404.html":
                continue
            match = re.search(r"<title>(.*?)</title>", page.read_text(errors="replace"), re.S)
            self.assertIsNotNone(match, page.name)
            self.assertLessEqual(len(match.group(1)), 65, f"{page.name}: {len(match.group(1))} chars")
            width = title_px(match.group(1))
            self.assertLessEqual(width, 600, f"{page.name}: title is {width:.0f}px at 20px Arial, over the 600px box")

    def test_site_css_version_matches_the_file(self):
        import hashlib
        digest = hashlib.sha1((ROOT / "assets/site.css").read_bytes()).hexdigest()[:8]
        for page in ROOT.rglob("*.html"):
            if "downloads" in page.parts:
                continue
            for version in re.findall(r'site\.css\?v=([a-f0-9]{8})', page.read_text(errors="replace")):
                self.assertEqual(version, digest, str(page))


    def test_analytics_js_version_matches_the_file(self):
        import hashlib
        digest = hashlib.sha1((ROOT / "analytics.js").read_bytes()).hexdigest()[:8]
        for page in ROOT.rglob("*.html"):
            if "downloads" in page.parts:
                continue
            text = page.read_text(errors="replace")
            self.assertNotIn('src="/analytics.js"', text, f"{page}: unversioned analytics tag")
            for version in re.findall(r'analytics\.js\?v=([a-f0-9]{8})', text):
                self.assertEqual(version, digest, str(page))


    def test_pages_that_can_be_shared_have_an_image(self):
        for page in list(ROOT.glob("*.html")) + list((ROOT / "order").glob("*.html")):
            if page.name in ("404.html",) or page.name.startswith("google"):
                continue
            self.assertIn('property="og:image"', page.read_text(errors="replace"), str(page))

    def test_every_page_requests_the_versioned_stylesheet(self):
        import hashlib
        digest = hashlib.sha1((ROOT / "assets/site.css").read_bytes()).hexdigest()[:8]
        for page in ROOT.rglob("*.html"):
            if "downloads" in page.parts:
                continue
            text = page.read_text(errors="replace")
            if "site.css" not in text:
                continue
            self.assertNotIn('/assets/site.css"', text, f"{page}: unversioned site.css")
            for version in re.findall(r'site\.css\?v=([a-f0-9]{8})', text):
                self.assertEqual(version, digest, str(page))

    def test_every_page_has_a_favicon(self):
        for page in ROOT.rglob("*.html"):
            if page.name.startswith("google") or "downloads" in page.parts or "src" in page.parts:
                continue
            self.assertIn('rel="icon"', page.read_text(errors="replace"), str(page))

    def test_descriptions_fit_search_results(self):
        for page in ROOT.rglob("*.html"):
            if "downloads" in page.parts:
                continue
            match = re.search(r'<meta name="description" content="([^"]*)"', page.read_text(errors="replace"))
            if match:
                self.assertLessEqual(len(match.group(1)), 160, f"{page}: {len(match.group(1))} chars")

    def test_pages_carry_valid_structured_data(self):
        import json
        for page in ROOT.rglob("*.html"):
            if "downloads" in page.parts or "src" in page.parts or "d" in page.parts or "node_modules" in page.parts:
                continue
            if page.name in ("404.html",) or page.name.startswith("google"):
                continue
            text = page.read_text(errors="replace")
            blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)
            self.assertTrue(blocks, f"{page}: no structured data")
            for block in blocks:
                json.loads(block)

    def test_brand_links_go_home(self):
        for page in ROOT.rglob("*.html"):
            if "downloads" in page.parts or "src" in page.parts:
                continue
            text = page.read_text(errors="replace")
            for tag in re.findall(r'<a\b[^>]*class="[^"]*brand[^"]*"[^>]*>', text):
                href = re.search(r'href="([^"]*)"', tag)
                self.assertIsNotNone(href, f"{page}: brand link without href")
                allowed = {"/", "#top"} if page.name == "index.html" else {"/"}
                self.assertIn(href.group(1), allowed, f"{page}: brand href {href.group(1)}")

    def test_app_script_version_is_consistent(self):
        versions = set()
        for page in ROOT.glob("*.html"):
            text = page.read_text(errors="replace")
            if "app.js" not in text:
                continue
            self.assertNotIn('app.js"', text, f"{page}: unversioned app.js")
            versions.update(re.findall(r'app\.js\?v=(\d+)', text))
        self.assertEqual(len(versions), 1, f"app.js versions differ: {versions}")

    def test_og_images_point_at_files(self):
        for page in ROOT.rglob("*.html"):
            if "downloads" in page.parts:
                continue
            for url in re.findall(r'og:image" content="https://signalfeed\.dev/([^"]+)"', page.read_text(errors="replace")):
                self.assertTrue((ROOT / url).exists(), f"{page}: {url}")

    def test_sitemap_locs_have_files(self):
        locs = re.findall(r"<loc>https://signalfeed\.dev/([^<]*)</loc>", (ROOT / "sitemap.xml").read_text())
        for loc in locs:
            if loc.startswith("jobs") or loc == "":
                continue
            target = ROOT / loc
            if loc.endswith("/"):
                target = target / "index.html"
            self.assertTrue(target.exists(), f"sitemap entry has no file: {loc}")


if __name__ == "__main__":
    unittest.main()
