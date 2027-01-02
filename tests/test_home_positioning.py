"""Check the homepage introduction, pre-flight audience line and result standard.

The homepage leads with analysis, design, websites and custom tools. Public-link
restrictions still apply to intake and document work.
"""
import html
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = (ROOT / "index.html").read_text()
PRICING = (ROOT / "pricing.html").read_text()
PREFLIGHT = (ROOT / "preflight.html").read_text()

STAR = "Your information, made useful."
INTRO = [
    ("Research & analysis", "to guide decisions."),
    ("Websites & tools", "to simplify your work."),
    ("Design, video and audio editing", "for your story."),
]
STANDARD = ("Every file is checked against PDF/UA before it ships, and you get the report. "
            "We don't offer manual audits or screen-reader testing.")
AUDIENCE = ("For anyone with a PDF that needs to work for every reader, from public offices and schools "
            "to nonprofits and businesses.")
TITLE = "SignalFeed — Your information, made useful."
DESC = "Explore research, analysis and design services alongside video and audio editing. See examples and rates, then request a written quote."


def plain(fragment):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", fragment)).strip()


class HomePositioningTest(unittest.TestCase):
    def test_hero_headline_is_the_star(self):
        h1 = re.search(r'<h1 id="hero-title">(.*?)</h1>', HOME, re.S).group(1)
        self.assertEqual(plain(h1), STAR)

    def test_hero_highlight_is_useful(self):
        h1 = re.search(r'<h1 id="hero-title">(.*?)</h1>', HOME, re.S).group(1)
        self.assertIn('made <span class="mark">useful.</span>', h1)
        self.assertNotIn("<em>", h1)
        self.assertNotIn("messy", h1.lower())

    def test_short_intro_connects_each_field_to_a_benefit(self):
        lede = re.search(r'<p class="lede">(.*?)</p>', HOME, re.S).group(1)
        lines = re.findall(r"<span><b>(.*?)</b> (.*?)</span>", html.unescape(lede))
        self.assertEqual(lines, INTRO)
        self.assertEqual(plain(html.unescape(lede)), " ".join(f"{a} {b}" for a, b in INTRO))
        self.assertLessEqual(len(plain(lede).split()), 21)
        self.assertNotRegex(plain(lede), r"(?i)\bwe\b")
        self.assertNotIn('class="mark"', lede)
        self.assertNotIn("lede .mark", (ROOT / "styles.css").read_text())
        self.assertNotIn('barlow-condensed-bold.woff2', HOME)
        self.assertNotIn('white-space:nowrap', (ROOT / 'shop-story.css').read_text().split('#signal-demo', 1)[0])
        self.assertIn('reports, posters and graphics', PRICING.split('id="services"', 1)[1])

    def test_condensed_font_keeps_its_license(self):
        self.assertTrue((ROOT / 'assets/fonts/barlow-condensed-bold.woff2').read_bytes().startswith(b'wOF2'))
        self.assertIn('SIL OPEN FONT LICENSE', (ROOT / 'assets/fonts/barlow-condensed-OFL.txt').read_text())

    def test_living_pricing_page_has_pauses_and_real_static_fallbacks(self):
        # A poster and ordinary links keep both cases usable without JS.
        for slug in ['alder-row', 'driftleaf']:
            self.assertIn('href="/work/' + slug + '/"', PRICING)
            for attr, ext in [('poster', 'webp'), ('data-loop', 'mp4')]:
                relative = 'assets/studio/loops/' + slug + '.' + ext
                self.assertIn(attr + '="' + relative + '"', PRICING)
                self.assertGreater((ROOT / relative).stat().st_size, 1000)
        self.assertLess(PRICING.index('<section id="request"'), PRICING.index('<section id="work-in-motion"'))
        self.assertLess(PRICING.index('<div class="projection"'), PRICING.index('<h1 id="request-title">'))
        self.assertIn('Data doesn’t have to be boring.', PRICING)
        self.assertEqual(PRICING.count('class="film-switch"'), 3)
        self.assertEqual(PRICING.count('muted loop playsinline preload="none"'), 2)
        self.assertIn('Two fictional projects', PRICING)
        self.assertNotIn('heron-song', PRICING)
        self.assertNotIn('Heron Song', PRICING)
        self.assertIn('Describe it in your own words', PRICING)

    def test_invoice_workbook_and_reorder_tool_in_context(self):
        self.assertNotIn('id="how"', HOME)
        self.assertNotIn('<ol class="steps">', HOME)
        self.assertIn("if (location.hash === '#how') location.replace('invoice-comparison.html');", HOME)
        self.assertIn('03 — Project terms', PRICING)
        analysis = PRICING.split('<h3>Data analysis</h3>', 1)[1].split('</article>', 1)[0]
        self.assertIn('href="invoice-comparison.html"', analysis)
        invoice = (ROOT / 'invoice-comparison.html').read_text()
        self.assertIn('id="compare"', invoice)
        self.assertIn('id="insight"', invoice)
        self.assertIn('$350 short on OR-142 and $350 over on OR-143', invoice)
        workbook = 'assets/studio/invoice-comparison.xlsx'
        self.assertIn(f'download href="{workbook}"', invoice)
        self.assertGreater((ROOT / workbook).stat().st_size, 1000)
        process = PRICING.split('<h3>Business processes and automation</h3>', 1)[1].split('</article>', 1)[0]
        self.assertIn('href="request.html?service=other&amp;topic=inventory&amp;example=inventory">See when to reorder stock', process)

    def test_analysis_offer_and_two_focused_examples(self):
        row = PRICING.split('id="evidence"', 1)[1].split('<nav class="work-links"', 1)[0]
        self.assertIn('href="request.html?service=other&amp;topic=analysis"', row)
        self.assertEqual(re.findall(r'class="evidence-art" data-scene="([^"]+)"', row), ['sales', 'price'])
        self.assertIn('id="june-sales" href="/#signal-demo"', row)
        self.assertIn('Moon globe sales more than doubled.', row)
        self.assertIn('That’s $100 more on 10,000 units.', row)
        self.assertIn('href="assets/studio/price-changes.html"', row)
        self.assertNotIn('invoice', row.lower())

    def test_final_offer_and_examples(self):
        self.assertNotIn('data-film="invoice balance"', HOME)
        self.assertNotIn('class="book-scale"', HOME)
        self.assertNotIn('If a promised check fails', HOME)
        self.assertNotIn('class="promise"', HOME)
        self.assertIn('id="scope"', PRICING)
        contact = HOME.split('id="contact"', 1)[1].split('</section>', 1)[0]
        self.assertIn('Bring us the messy version.', plain(contact.split('</h2>', 1)[0]))
        self.assertIn('aria-labelledby="cta-title"', contact)
        self.assertIn('two business days.', contact)

    def test_guides_and_tools_open_separate_pages(self):
        self.assertNotIn('id="guides"', HOME)
        self.assertNotIn('id="tools"', HOME)
        self.assertNotIn('class="guide-sketch"', HOME)
        for label in ('Main', 'Mobile', 'Explore'):
            nav = HOME.split(f'aria-label="{label}"', 1)[1].split('</nav>', 1)[0]
            self.assertIn('href="guides.html">Guides</a>', nav)
        for label in ('Main', 'Mobile', 'Services'):
            nav = HOME.split(f'aria-label="{label}"', 1)[1].split('</nav>', 1)[0]
            self.assertIn('href="offerings.html#tools">Tools</a>', nav)
        guides = (ROOT / 'guides.html').read_text()
        links = guides.split('aria-label="Featured guides"', 1)[1].split('</nav>', 1)[0]
        self.assertEqual(re.findall(r'href="([^"]+)"', links), [
            'public-sector-pay-ranges-by-job-title.html',
            'building-permit-fees-by-city.html',
            'assets/studio/price-changes.html',
        ])
        self.assertIn('class="guide-directory"', guides)
        self.assertIn('id="tools"', (ROOT / 'offerings.html').read_text())

    def test_work_and_hiring_routes(self):
        contra = 'href="https://contra.com/signal_feed_tgrw4pbs/work" target="_blank" rel="noopener noreferrer"'
        films = PRICING.split('id="work-in-motion"', 1)[1].split('</header>', 1)[0]
        contact = HOME.split('id="contact"', 1)[1].split('</section>', 1)[0]
        pricing = PRICING.split('class="pricing-heading"', 1)[1].split('</div>', 1)[0]
        self.assertIn('id="request-title">Project pricing', pricing)
        self.assertIn('class="pricing-portfolio" href="/work/">Portfolio', pricing)
        portfolio = (ROOT / 'work/index.html').read_text()
        heron = (ROOT / 'work/heron-song/index.html').read_text()
        self.assertIn('href="/work/heron-song/"', portfolio)
        self.assertIn('href="/request.html">Start a project', portfolio)
        self.assertIn('href="/request.html?mode=services">Choose services', portfolio)
        self.assertIn('href="/request.html?service=other&amp;topic=design&amp;work=heron-song"', heron)
        self.assertIn('/assets/studio/loops/heron-song.mp4', heron)
        for page in (ROOT / 'work').rglob('index.html'):
            content = page.read_text()
            self.assertNotIn('before you pay', content, page)
            if page == ROOT / 'work/index.html':
                self.assertIn('href="/request.html?service=other">Bring your own idea', content)
            elif page.parent.name == 'projet':
                self.assertIn('id="projet" method="post"', content, page)
                self.assertIn('Envoyer ma demande', content, page)
            elif any(page.is_relative_to(ROOT / 'work/quarter-turn' / code) for code in ('es', 'de')):
                code = page.relative_to(ROOT / 'work/quarter-turn').parts[0]
                slug, sample, cta = {
                    'es': ('proyecto', 'Un cuarto de vuelta', 'Enviar consulta'),
                    'de': ('projekt', 'Eine Vierteldrehung', 'Anfrage senden'),
                }[code]
                self.assertIn(f'<html lang="{code}"', content)
                if page.parent.name == slug:
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="/work/quarter-turn/{code}/"', content)
                    self.assertIn(f'"sample": "{sample}"', content)
                    self.assertIn(cta, content)
                else:
                    self.assertIn(f'src="/work/media/quarter-turn-{code}.mp4"', content)
                    self.assertEqual(content.count(f'href="/work/quarter-turn/{code}/{slug}/"'), 3)
                    self.assertIn('href="/work/quarter-turn/"', content)
                    mp4 = ROOT / f'work/media/quarter-turn-{code}.mp4'
                    self.assertEqual(mp4.read_bytes()[4:8], b'ftyp')
            elif page.is_relative_to(ROOT / 'work/drei-etagen/de'):
                self.assertIn('<html lang="de"', content)
                if page.parent.name == 'projekt':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn('href="/work/drei-etagen/de/"', content)
                    self.assertIn('Anfrage senden', content)
                    self.assertIn('"sample": "Ein Toast. Drei Etagen."', content)
                else:
                    self.assertEqual(content.count('href="/work/drei-etagen/de/projekt/"'), 3)
                    self.assertIn('src="/work/media/drei-etagen.mp4"', content)
                    self.assertIn('src="/work/media/drei-etagen-de.vtt"', content)
            elif page.is_relative_to(ROOT / 'work/front-row/de'):
                self.assertIn('<html lang="de"', content)
                if page.parent.name == 'projekt':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn('href="/work/front-row/de/"', content)
                    self.assertIn('Anfrage senden', content)
                    self.assertIn('"sample": "Erste Reihe"', content)
                else:
                    self.assertIn('href="/work/front-row/de/projekt/">Projekt anfragen', content)
                    self.assertEqual(content.count('href="/work/front-row/de/projekt/"'), 3)
                    self.assertIn('src="/work/media/erste-reihe.mp4"', content)
                    self.assertIn('src="/work/media/erste-reihe.vtt"', content)
            elif page.is_relative_to(ROOT / 'work/rollwerk/de'):
                self.assertIn('<html lang="de"', content)
                if page.parent.name == 'projekt':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn('href="/work/rollwerk/de/"', content)
                    self.assertIn('Anfrage senden', content)
                    self.assertIn('"sample": "Rollwerk"', content)
                else:
                    self.assertIn('href="/work/rollwerk/de/projekt/">Projekt anfragen', content)
                    self.assertEqual(content.count('href="/work/rollwerk/de/projekt/"'), 3)
                    self.assertIn('href="/work/media/rollwerk-de-sql.txt"', content)
            elif page.is_relative_to(ROOT / 'work/follow-the-light/es'):
                self.assertIn('<html lang="es"', content)
                if page.parent.name == 'proyecto':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn('href="/work/follow-the-light/es/"', content)
                    self.assertIn('Enviar consulta', content)
                    self.assertIn('"sample": "Sigue la luz"', content)
                    self.assertNotIn('Cabina 33', content)
                else:
                    self.assertIn('src="/work/media/follow-the-light-es.mp4"', content)
                    self.assertEqual(content.count('href="/work/follow-the-light/es/proyecto/"'), 3)
                    self.assertIn('href="/work/cabina-33/es/"', content)
            elif page.is_relative_to(ROOT / 'work/cabina-33/es') or page.is_relative_to(ROOT / 'work/cabina-33/it'):
                lang = page.relative_to(ROOT / 'work/cabina-33').parts[0]
                destination, cta = {'es': ('proyecto', 'Enviar consulta'), 'it': ('progetto', 'Invia la richiesta')}[lang]
                self.assertIn(f'<html lang="{lang}"', content)
                if page.parent.name == destination:
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="/work/cabina-33/{lang}/"', content)
                    self.assertIn(cta, content)
                    self.assertIn('"sample": "Cabina 33"', content)
                else:
                    self.assertEqual(content.count(f'href="/work/cabina-33/{lang}/{destination}/"'), 3)
                    self.assertIn(f'src="/work/media/cabina-33-{lang}.mp4"', content)
                    self.assertIn(f'srclang="{lang}"', content)
            elif page.is_relative_to(ROOT / 'work/cong-truong/vi'):
                target = '/work/cong-truong/vi/'
                self.assertIn('<html lang="vi"', content, page)
                if page.parent.name == 'request':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="{target}"', content)
                    self.assertIn('Gửi yêu cầu', content)
                    self.assertIn('"sample": "Một năm trên công trường"', content)
                else:
                    self.assertEqual(content.count(f'href="{target}request/"'), 3)
                    self.assertIn('src="/work/media/cong-truong.mp4"', content)
                    self.assertIn('srclang="vi" label="Tiếng Việt" src="/work/media/cong-truong.vtt"', content)
                    self.assertEqual(content.count('https://mixkit.co/free-stock-video/'), 4)
                    self.assertNotIn('<link rel="alternate"', content)
                    self.assertIn(f'href="{target}"', (ROOT / 'work/first-light/index.html').read_text())
            elif page.is_relative_to(ROOT / 'work/on-mic/ja'):
                target = '/work/on-mic/ja/'
                self.assertIn('<html lang="ja"', content)
                if page.parent.name == 'request':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="{target}"', content)
                    self.assertIn('音声編集のご相談', content)
                    self.assertIn('"sample": "ルーターはどこ？"', content)
                else:
                    self.assertEqual(content.count(f'href="{target}request/"'), 3)
                    self.assertIn('src="/work/media/on-mic-edit.m4a"', content)
                    self.assertIn('href="/work/media/on-mic-teaser.m4a"', content)
                    self.assertIn('予告編の日本語訳', content)
                    self.assertIn('licenses/by/4.0/deed.ja', content)
                    self.assertIn('media.ccc.de/v/40c3-', content)
                    self.assertIn(f'href="{target}"', (ROOT / 'work/on-mic/index.html').read_text())
            elif page.is_relative_to(ROOT / 'work/on-mic/es'):
                target = '/work/on-mic/es/'
                self.assertIn('<html lang="es"', content, page)
                if page.parent.name == 'request':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="{target}"', content)
                    self.assertIn('Enviar consulta', content)
                    self.assertIn('"sample": "¿Quién se comió mi cena?"', content)
                else:
                    self.assertEqual(content.count(f'href="{target}request/"'), 3)
                    self.assertIn('src="/work/media/sospechoso.mp4"', content)
                    self.assertIn('srclang="es" label="Español" src="/work/media/sospechoso.vtt"', content)
                    self.assertIn('licenses/by/4.0/deed.es', content)
                    self.assertIn('media.ccc.de/v/40c3-', content)
                    self.assertNotIn('<link rel="alternate"', content)
                    self.assertIn(f'href="{target}"', (ROOT / 'work/on-mic/index.html').read_text())
            elif page.is_relative_to(ROOT / 'work/out-for-coffee/id'):
                target = '/work/out-for-coffee/id/'
                self.assertIn('<html lang="id"', content, page)
                if page.parent.name == 'request':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="{target}"', content)
                    self.assertIn('Kirim pesan', content)
                    self.assertIn('"sample": "Niatnya cuma ngopi"', content)
                else:
                    self.assertEqual(content.count(f'href="{target}request/"'), 3)
                    self.assertIn(f'href="{target}request/">Minta penawaran', content)
                    self.assertIn('src="/work/media/coffee-id.mp4"', content)
                    self.assertIn('srclang="id" label="Bahasa Indonesia" src="/work/media/coffee-id.vtt"', content)
                    for code in ('en', 'ja', 'zh-Hant-TW'):
                        self.assertIn(f'<a lang="{code}" hreflang="{code}"', content)
            elif page.is_relative_to(ROOT / 'work' / 'side-note' / 'ja'):
                self.assertIn('<html lang="ja"', content, page)
                self.assertNotIn('動画制作のお問い合わせ', content)
                if page.parent.name == 'request':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn('href="/work/side-note/ja/"', content)
                    self.assertIn('"sample": "Side Note"', content)
                    self.assertIn('"subject": "デザインのお問い合わせ（日本語）"', content)
                    self.assertIn('topic=design&amp;work=side-note', content)
                    self.assertIn('送信する', content)
                else:
                    self.assertEqual(content.count('href="/work/side-note/ja/request/"'), 3)
                    self.assertIn('src="/work/media/side-note.webp"', content)
                    self.assertIn('for="scale-small"', content)
                    self.assertIn('href="/work/side-note/ja/request/">制作のご相談', content)
            elif any(page.is_relative_to(ROOT / 'work' / slug / 'ja')
                     for slug in ('turn-to-shine', 'out-for-coffee')):
                slug = page.relative_to(ROOT / 'work').parts[0]
                target = f'/work/{slug}/ja/'
                name, media, alternate = {
                    'turn-to-shine': ('光る番', 'turn-to-shine', 'out-for-coffee'),
                    'out-for-coffee': ('コーヒーだけのはずが', 'coffee-ja', 'turn-to-shine'),
                }[slug]
                self.assertIn('<html lang="ja"', content, page)
                if page.parent.name == 'request':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="{target}"', content)
                    self.assertIn('送信する', content)
                    self.assertIn(f'"sample": "{name}"', content)
                else:
                    self.assertEqual(content.count(f'href="{target}request/"'), 3)
                    self.assertIn(f'href="/work/{alternate}/ja/"', content)
                    self.assertIn(f'src="/work/media/{media}.mp4"', content)
                    self.assertIn(f'srclang="ja" label="日本語" src="/work/media/{media}.vtt"', content)
                    self.assertIn(f'href="{target}request/">制作のご相談', content)
            elif any(page.is_relative_to(ROOT / 'work' / slug / 'zh-tw')
                     for slug in ('front-row', 'out-for-coffee')):
                slug = page.relative_to(ROOT / 'work').parts[0]
                target = f'/work/{slug}/zh-tw/'
                self.assertIn('<html lang="zh-Hant-TW"', content)
                if page.parent.name == 'request':
                    self.assertIn('id="projet" method="post"', content)
                    self.assertIn(f'href="{target}"', content)
                    self.assertIn('送出詢問', content)
                    name = {'front-row': '我要坐第一排', 'out-for-coffee': '說好只喝杯咖啡'}[slug]
                    self.assertIn(f'"sample": "{name}"', content)
                else:
                    self.assertEqual(content.count(f'href="{target}request/"'), 3)
                    self.assertIn(f'href="{target}request/">洽詢剪輯', content)
            elif '<html lang="fr">' in content:
                example = page.parent.parent.name if page.parent.name in ('menu','fr') else page.parent.name
                self.assertIn(f'href="/work/projet/?work={example}"', content, page)
            else:
                self.assertIn('href="/request.html?service=other">Start a project', content, page)
        for page in [HOME, PRICING, (ROOT / 'request.html').read_text()]:
            self.assertNotIn('before you pay', page)
        for ext in ('mp4', 'webp'):
            self.assertGreater((ROOT / ('assets/studio/loops/heron-song.' + ext)).stat().st_size, 1000)
        self.assertIn(contra + '>View creative work on Contra', films)
        self.assertIn('href="request.html">Start a project', contact)
        self.assertIn(contra + '>Hire us on Contra for creative work', contact)
        self.assertIn('https://www.upwork.com/freelancers/', contact)
        self.assertIn(contra + '>hire us on Contra for creative work', (ROOT / 'work/index.html').read_text())

    def test_positioning_and_specialist_routes(self):
        primary, footer = HOME.split('<footer class="foot">', 1)
        self.assertNotRegex(plain(primary.split('<body', 1)[1]), r'(?i)\b(?:pdf remediation|pdf accessibility|pdf workbench)\b')
        self.assertIn('See the work in motion', plain(PRICING))
        self.assertNotIn('$495', plain(primary))
        self.assertIn('Two silent MP4s, one wide and one vertical', plain(PRICING))
        self.assertIn('topic=motion', PRICING)
        self.assertIn('href="pricing.html">Project pricing', primary)
        self.assertIn('id="request"', PRICING)
        self.assertNotIn('id="home-planner"', primary)
        self.assertNotIn('inventory-demo.', HOME)
        self.assertNotIn('sfInventoryDemo', HOME)
        self.assertIn('href="request.html?service=other&amp;topic=inventory&amp;example=inventory"', PRICING)
        self.assertIn('example=slides', PRICING)
        self.assertIn('href="invoice-comparison.html"', PRICING)
        self.assertIn('href="request.html?service=infographic">One editable data slide for $65', PRICING)
        self.assertIn('href="request.html?service=other&amp;topic=deck">Request a slide deck', PRICING)
        self.assertIn('id="deadline"', footer)
        self.assertIn('id="partner"', footer)
        intro = footer.split('<details class="document-services">', 1)[1].split('</details>', 1)[0]
        self.assertIn('PDF accessibility services', intro)
        self.assertIn('missing heading tags, image descriptions and table headers', intro)
        self.assertIn('href="checker.html">Free PDF accessibility check', intro)
        self.assertIn('href="preflight.html" data-ga-event="preflight_home">Written report</a>', intro)
        self.assertIn('Written report · $49', PRICING)
        self.assertIn('PDF accessibility check', (ROOT/'checker.html').read_text())
        self.assertIn('PDF accessibility report', PREFLIGHT)
        self.assertIn('Rebuilds are sold separately.', PREFLIGHT)

    def test_public_sector_research_has_its_own_path(self):
        self.assertNotIn('id="countdown"', HOME)
        self.assertIn('href="find.html">Explore PDF findings by state', HOME)
        self.assertIn('href="pdf-backlog-sizing.html">Estimate your PDF workload', HOME)
        self.assertIn('href="request.html?service=pdf">Request PDF remediation', HOME)
        self.assertNotIn('one public entity', HOME.lower())

    def test_title_and_description(self):
        self.assertIn(f"<title>{TITLE}</title>", HOME)
        self.assertIn(f'<meta property="og:title" content="{TITLE}">', HOME)
        desc = re.search(r'<meta name="description" content="([^"]*)"', HOME).group(1)
        self.assertEqual(desc, DESC)
        self.assertLessEqual(len(desc), 160)
        self.assertIn(f'<meta name="twitter:title" content="{TITLE}">', HOME)
        self.assertIn(f'<meta property="og:description" content="{DESC}">', HOME)
        self.assertIn(f'<meta name="twitter:description" content="{DESC}">', HOME)

    def test_services_cover_business_and_document_work(self):
        self.assertIn('What we can do for you', PRICING)
        self.assertIn('A public link to a text-based PDF', PRICING)
        services = PRICING.split('id="services"',1)[1].split('</section>',1)[0]
        self.assertEqual(re.findall(r'<h3>(.*?)</h3>', services), [
            'Data analysis', 'Strategy, planning and pricing', 'Business processes and automation',
            'Websites and custom tools', 'Short animation', 'Presentations and design', 'Market research', 'Video and audio editing',
        ])
        self.assertEqual(re.findall(r'<span class="service-num">([0-9]+)</span>', services),
                         [f'{i:02d}' for i in range(1, 9)])
        self.assertIn('one table of up to 50 values in the same unit', services)
        self.assertIn('editable financial model', services)
        self.assertIn('sources, dates and definitions', services)
        for slug in ('analysis', 'strategy', 'process'):
            self.assertIn(f'href="request.html?service=other&amp;topic={slug}"', services)
        self.assertIn('href="request.html?service=research"', services)
        self.assertIn('href="request.html?service=dashboard"', services)
        self.assertIn('href="request.html?service=pricing"', services)
        self.assertIn('href="request.html?service=other&amp;topic=design">Reports and design', PRICING)
        self.assertIn('href="request.html?service=other&amp;topic=customweb">Describe your project', services)
        for href in ['request.html?service=other&amp;topic=deck&amp;example=slides','listen/after-dark/']:
            self.assertIn('href="'+href+'"',services)
        self.assertIn('We can build with sample rows so customer records stay with you.', PRICING)
        self.assertNotIn('Work involving personal, health or confidential data', PRICING)
        self.assertNotIn('Handling personal or medical records', PRICING)
        self.assertIn('Medical and student records, government IDs and banking credentials', PRICING)
        request = (ROOT / 'request.html').read_text()
        self.assertIn('Use public links only. Leave out personal, medical and confidential details.', request)
        self.assertIn('privacy.html#project-files', request)
        self.assertNotIn('type="file"', request)
        privacy = (ROOT / 'privacy.html').read_text()
        self.assertIn('id="project-files"', privacy)
        self.assertIn('wait for written confirmation before sending any records', privacy)
        self.assertIn('within 30 days of delivery', privacy)

    def test_film_editing_has_its_own_quote_and_example(self):
        link = 'href="request.html?service=other&amp;topic=editing"'
        self.assertIn('href="/film-editing/#long-form">Long-form video rates</a>', PRICING)
        self.assertNotIn('id="ask-video"', HOME)
        self.assertNotIn('calculator.js', HOME)
        editing = PRICING.split('id="film-editing"', 1)[1].split('</article>', 1)[0]
        self.assertIn('your footage', editing)
        self.assertIn('href="/film-editing/"', editing)
        self.assertIn('href="/work/on-mic/#episode"', editing)
        self.assertIn(link, editing)
        self.assertIn('From $25', editing)
        for anchor, label, limit, price in [('rates', 'Captioned video', '45 sec', 25),
                                             ('podcast', 'Podcast audio', '35 min', 75)]:
            row = PRICING.split(f'<li><a href="/film-editing/#{anchor}">', 1)[1].split('</li>', 1)[0]
            self.assertIn(f'<span>{label} <small>Up to {limit}</small></span><strong>${price}</strong>', row)
        catalog = (ROOT / 'offerings.html').read_text()
        self.assertIn('href="/film-editing/" aria-labelledby="offering-editing"', catalog)
        self.assertIn('id="offering-editing-status">FROM $25', catalog)

    def test_animation_package_and_fixed_price_list_agree(self):
        row = PRICING.split('<li><a href="#animation">', 1)[1].split('</li>', 1)[0]
        self.assertIn('Wide + vertical</small></span><strong>$75</strong>', row)
        details = PRICING.split('<article class="service" id="animation">', 1)[1].split('</article>', 1)[0]
        self.assertIn('The $75 package animates one idea in up to 15 seconds.', details)
        self.assertIn('Two silent MP4s, one wide and one vertical', details)
        self.assertIn('href="request.html?service=other&amp;topic=motion"', details)

    def test_service_prices_have_independent_labels_and_word_boundaries(self):
        labels = re.findall(r'<span class="service-price"><strong>([^<]+)</strong> +<span>([^<]+)</span></span>', PRICING)
        self.assertEqual(labels, [
            ('By quote', 'Custom analysis'), ('By quote', 'Business planning'),
            ('By quote', 'Process improvement'), ('By quote', 'Web project'),
            ('$75', 'Both formats'), ('By quote', 'Full deck'), ('$125', 'Research brief'),
            ('From $25', 'Short video')
        ])
        css = (ROOT / 'styles.css').read_text()
        rule = re.search(r'\.service-price\s*\{([^}]+)', css).group(1)
        self.assertIn('display: flex;', rule)
        self.assertIn('flex-wrap: wrap;', rule)
        self.assertIn('gap: 0.25rem 0.75rem;', rule)

    def test_mars_pitch_and_direct_service_selection(self):
        hero = HOME.split('<section class="hero"',1)[1].split('<section class="selected"',1)[0]
        for link in ('preflight.html', 'pdf-backlog-sizing.html', 'remediation-partners.html'):
            self.assertIn(f'href="{link}"', HOME)
            self.assertNotIn(f'href="{link}"', hero)
        for needle in ['data-chart', 'data-total', 'data-period', 'data-controls hidden', 'data-table', 'href="request.html?service=dashboard#shop-Jun"', 'role="status"', 'href="#services">Explore work', 'href="pricing.html">Services and pricing']:
            self.assertIn(needle,hero)
        self.assertNotRegex(hero.lower(), r'\blamps?\b|dispatch|<video|<iframe')
        self.assertEqual(re.findall(r'<a [^>]*href="([^"]+)"', hero.split('class="hero-stage"', 1)[0]),
                         ['#services', 'request.html', '/work/', 'pricing.html',
                          '#edits', '#creative', '#business'])
        picks = hero.split('class="service-picks"', 1)[1].split('</nav>', 1)[0]
        self.assertIn('aria-labelledby="picks-label"', picks)
        self.assertIn('id="picks-label">Featured services', picks)
        self.assertNotIn('Most requested', hero)
        self.assertEqual(picks.count('<img '), 3)
        self.assertIn('src="assets/studio/loops/driftleaf.webp"', picks)
        self.assertIn('href="work/driftleaf/"', PRICING.split('id="animation"', 1)[1].split('</article>', 1)[0])
        self.assertEqual(picks.count('alt=""'), 3)
        for label, action in [('Video and audio editing', 'See edits'), ('Short animation', 'See work'), ('Market research brief', 'See a brief')]:
            self.assertIn(f'<b>{label}</b><small>{action} ', picks)
        self.assertIn('id="animation"', PRICING)
        self.assertIn('id="research"', (ROOT / 'data-studio.html').read_text())
        self.assertIn('<section class="shop" id="signal-demo" aria-label="Interactive sales dashboard">', hero)
        self.assertNotIn('<details class="shop"', hero)
        self.assertIn('data-theatre', hero)
        self.assertIn('data-play', hero)
        self.assertIn('href="#work-in-motion"', PRICING)
        self.assertNotIn('Build a basket',HOME)
        self.assertNotIn('id="feature-story"',(ROOT/'request.html').read_text())

    def test_services_show_work_before_prices(self):
        self.assertEqual(HOME.count('href="pricing.html">Project pricing'), 3)
        self.assertNotIn('class="pricing-heading"', HOME)
        self.assertNotIn('See rates', HOME)
        # The fictional shop's revenue figures are evidence, not prices.
        no_shop = HOME.split('<div class="hero-stage">', 1)[0] + HOME.split('<section class="selected"', 1)[1]
        self.assertNotRegex(plain(no_shop), r'\$[0-9]')
        self.assertIn("location.replace('pricing.html' + location.hash)", HOME)
        self.assertIn('<link rel="canonical" href="https://signalfeed.dev/pricing.html">', PRICING)
        self.assertIn('https://signalfeed.dev/pricing.html</loc>', (ROOT/'sitemap.xml').read_text())
        for section in ('request', 'services', 'scope', 'work-in-motion', 'animation', 'film-editing', 'evidence'):
            self.assertIn(f'id="{section}"', PRICING)
        for name in ('scope', 'services'):
            self.assertIn(f'href="pricing.html#{name}"', HOME)

    def test_selected_work_pairs_each_example_with_its_brief(self):
        from urllib.parse import parse_qs, urlsplit
        gallery = HOME.split('id="selected-projects"', 1)[1].split('<div class="collection-tail"', 1)[0]
        pieces = re.findall(r'<article [^>]*data-kind="(.*?)".*?</article>', gallery, re.S)
        self.assertEqual(len(pieces), 12)
        for k in ('edits', 'business', 'creative'):
            self.assertEqual(pieces.count(k), 4)
            self.assertIn(f'data-filter="{k}" aria-pressed="false"', HOME)
            self.assertIn(f'id="{k}"', gallery)
        self.assertIn('data-filter="services" aria-pressed="true"', HOME)
        self.assertIn('role="status"', HOME)
        self.assertIn('data-filters hidden', HOME)
        found = set()
        for piece in re.findall(r'<article .*?</article>', gallery, re.S):
            view, intake = [urlsplit(html.unescape(x)) for x in re.findall(r'<a [^>]*href="([^"]+)"', piece)]
            slug = view.path.split('/')[2]
            self.assertEqual(view.path, '/work/' + slug + '/')
            self.assertTrue((ROOT / 'work' / slug / 'index.html').is_file())
            self.assertTrue((ROOT / re.search(r'<img src="/([^"]+)"', piece).group(1)).is_file())
            self.assertEqual(intake.path, 'request.html')
            query = parse_qs(intake.query)
            self.assertEqual(query['work'], [slug])
            self.assertEqual(len(query['service']), 1)
            if query['service'] == ['other']:
                self.assertIn(query['topic'][0], ('motion', 'design', 'editing', 'analysis'))
            if slug == 'on-mic':
                self.assertEqual(query['edit'], ['podcast'])
                self.assertEqual(view.fragment, 'episode')
            self.assertNotIn(slug, found)
            found.add(slug)
        self.assertIn('on-mic', found)
        self.assertIn('the-intern', found)
        self.assertEqual(len(found), 12)

    def test_share_card_matches_the_star(self):
        self.assertIn('content="https://signalfeed.dev/assets/og/orbit-studio.jpg"', HOME)
        alt = re.search(r'<meta property="og:image:alt" content="([^"]*)"', HOME).group(1)
        self.assertIn("Your information, made useful.", alt)
        self.assertIn("52.1% of revenue", alt)
        self.assertIn('<meta name="twitter:image" content="https://signalfeed.dev/assets/og/orbit-studio.jpg">', HOME)
        self.assertNotIn("messy", alt.lower())

    def test_no_share_card_carries_the_messy_headline(self):
        cards = sorted((ROOT / "assets/og").glob("*.svg"))
        self.assertTrue(cards, "no og card sources found")
        hits = [c.name for c in cards if "we handle the numbers. you discover important insights." in c.read_text(encoding="utf-8").lower()]
        self.assertEqual(hits, [], "og card source still headlines the messy line: " + ", ".join(hits))

    def test_result_standard_on_home_and_preflight(self):
        self.assertIn(STANDARD, HOME)
        self.assertIn(STANDARD, PREFLIGHT)

    def test_public_intake_and_rebuild_scope(self):
        pricing = PRICING.split('id="request"', 1)[1].split('</section>', 1)[0]
        self.assertIn('id="brief-privacy">Confidential project? Start with a description. Use public links only and leave out sensitive details.', pricing)
        self.assertIn('href="request.html" aria-describedby="brief-privacy">Get a project quote', pricing)
        self.assertIn("Automated checks for rebuilt PDFs</strong><br>" + STANDARD, HOME)
        self.assertIn("Rebuilds are sold separately.</strong> " + STANDARD, PREFLIGHT)

    def test_preflight_audience_line(self):
        self.assertIn(AUDIENCE, PREFLIGHT)

    def test_no_city_in_public_copy(self):
        for name, text in (("index.html", HOME), ("preflight.html", PREFLIGHT)):
            self.assertNotIn("Milwaukee", text, name)
            self.assertNotIn("addressLocality", text, name)


if __name__ == "__main__":
    unittest.main()

