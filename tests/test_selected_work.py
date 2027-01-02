"""Verify the public gallery, downloads and written request routes offline."""
from html import unescape
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json
import re
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "work"
CASES = json.loads((ROOT / "scripts/selected_work.json").read_text())
GALLERY = (WORK / "index.html").read_text()


class SelectedWork(unittest.TestCase):
    def test_sports_replay_and_french_interview(self):
        race = (WORK / 'one-frame-ahead/index.html').read_text()
        self.assertIn('href="/work/one-frame-ahead/"', (WORK / 'curva-do-farol/index.html').read_text())
        self.assertIn('0.04 seconds', race)
        for base in ('last-frame', 'por-um-fotograma'):
            for aspect in ('', '-vertical'):
                name = f'{base}{aspect}.mp4'
                self.assertIn('/work/media/' + name, race)
                self.assertGreater((WORK / 'media' / name).stat().st_size, 100000)
        self.assertIn('src="/work/media/last-frame.vtt"', race)
        en = (WORK / 'the-intern/index.html').read_text()
        fr = (WORK / 'the-intern/fr/index.html').read_text()
        self.assertIn('href="/work/the-intern/fr/"', en)
        self.assertIn('href="/work/the-intern/"', fr)
        self.assertIn('src="/work/media/le-stagiaire.vtt" default', fr)
        self.assertEqual(fr.count('href="/work/projet/?work=the-intern"'), 3)
        self.assertIn("['the-intern',['Le stagiaire','editing','fr/']]", (WORK / 'projet/projet.js').read_text())
        for mark in ('#cinestudy #framelinestv', 'Edited by SignalFeed', 'Special Thanks to SMALLRIG',
                     'Produced by John Fromes', '© Copyright Sonnyboo', 'Peter John Ross'):
            self.assertIn(mark, fr)
            self.assertIn(mark, en)
        ticks = lambda stem: [x.split(' line:')[0] for x in (WORK / ('media/' + stem + '.vtt')).read_text().splitlines() if '-->' in x]
        self.assertEqual(ticks('le-stagiaire'), ticks('the-intern'))


    def test_alibi_print_and_landscape_art(self):
        page = unescape((WORK / 'alibi/index.html').read_text())
        self.assertIn('topic=design&work=alibi', page)
        self.assertIn('src="/work/media/alibi-type.webp" width="1620" height="2400"', page)
        self.assertIn('You were with me. Remember?', page)
        self.assertIn('fictional crime film', page)
        self.assertIn('href="/work/media/alibi.pdf"', page)
        self.assertIn('src="/work/media/alibi-title.webp"', (WORK / 'index.html').read_text())
        pdf = (WORK / 'media/alibi.pdf').read_bytes()
        self.assertTrue(pdf.startswith(b'%PDF-'))
        self.assertIn(b'/MediaBox [ 0 0 1944 2880 ]', pdf)

    def test_print_run_prices_and_formats(self):
        page = unescape((WORK / 'print-run/index.html').read_text())
        self.assertIn('topic=editing&work=print-run', page)
        self.assertIn('href="#portrait"', page)
        self.assertIn('id="quiz-story"', page)
        self.assertIn('src="/work/media/print-run-quiz.mp4"', page)
        self.assertIn('poster="/work/media/print-run-quiz.webp"', page)
        self.assertIn('15 seconds · Silent · 9:16', page)
        for qty in (25, 50, 51, 80):
            self.assertIn(f'<th scope="row">{qty}</th><td>${4*qty}</td><td>${100 + 2*qty}</td>', page)
        self.assertIn('Shop A wins by $20.', page)
        self.assertIn('At 80, B saves $60.', page)


    def test_window_seat(self):
        page = unescape((WORK / 'window-seat/index.html').read_text())
        self.assertIn('topic=editing&work=window-seat', page)
        self.assertIn('width="720" height="1280" src="/work/media/window-seat.mp4"', page)
        self.assertIn('poster="/work/media/window-seat-poster.webp"', page)
        self.assertIn('src="/work/media/window-seat-en.vtt"', page)
        self.assertIn('fictional office rental', page)
        self.assertIn('wooden-furniture-3090/', page)
        self.assertIn('wooden-furniture-3091/', page)
        self.assertEqual(page.count("https://mixkit.co/free-sound-effects/"), 3)
        cues = (WORK / 'media/window-seat-en.vtt').read_text()
        self.assertEqual(cues.count('-->'), 5)
        self.assertIn('00:00:14.000', cues)
        self.assertIn('Private offices', cues)

    def test_kite_shop(self):
        page = unescape((WORK / 'kite-season/index.html').read_text())
        self.assertIn('topic=editing&work=kite-season', page)
        self.assertIn('width="1080" height="1920" src="/work/media/kite-season.mp4"', page)
        self.assertIn('poster="/work/media/kite-season-poster.webp"', page)
        self.assertIn('src="/work/media/kite-season-en.vtt"', page)
        self.assertIn('fictional app', page)
        cues = (WORK / 'media/kite-season-en.vtt').read_text()
        self.assertEqual(cues.count('-->'), 5)
        self.assertIn('00:00:12.000', cues)
        self.assertIn('Happy Makar Sankranti!', cues)

    def test_side_b_shop_totals(self):
        import sqlite3
        page = unescape((WORK / 'side-b/index.html').read_text())
        self.assertIn('/request.html?service=dashboard&work=side-b', page)
        for artifact in ('side-b.pdf', 'side-b-sql.txt'):
            self.assertIn(f'href="/work/media/{artifact}"', page)
        query = (WORK / 'media/side-b-sql.txt').read_text()
        with sqlite3.connect(':memory:') as conn:
            self.assertEqual(conn.execute(query).fetchall(), [
                ('OK', 'Search', 50, 3, 240, 120, 2.4),
                ('OK', 'Social', 50, 2, 150, 150, 3.0)])
            broken = query.replace("25 AS price", "24 AS price")
            self.assertEqual(conn.execute(broken).fetchone()[0], 'CHECK RECEIPTS')
        self.assertIn('id="sb-search">$2.40', page)
        self.assertIn('id="sb-social">$3.00', page)

    def test_index_and_permanent_links(self):
        names = [c["id"] for c in CASES]
        self.assertEqual(len(names), len(set(names)))
        visible = [c["id"] for c in CASES if not c.get("archive")]
        self.assertEqual(re.findall(r'class="peek" href="/work/([\w-]+)/"', GALLERY), visible)
        sitemap = (ROOT / "sitemap.xml").read_text()
        for key in [""] + [i + "/" for i in names]:
            url = "https://signalfeed.dev/work/" + key
            self.assertEqual(sitemap.count("<loc>" + url + "</loc>"), 1)
            page = (WORK / key / "index.html").read_text()
            self.assertIn('rel="canonical" href="' + url + '"', page)
            if key == "energy-scenarios/":
                self.assertIn("Independent study of published estimates", page)
                self.assertIn('href="/work/media/data-center-brief.pdf"', page)
                self.assertTrue((WORK / "media/data-center-brief.pdf").read_bytes().startswith(b"%PDF"))
                self.assertNotIn("Fictional example", page)
                self.assertIn("<summary>Compare all five estimates</summary>", page)
                self.assertEqual(re.findall(r"<td>([0-9]+)</td>", page), ["578","590","649","664","782"])
                self.assertIn('href="https://eta-publications.lbl.gov/publications/united-states-data-center-energy-2025"', page)
            elif key == "milwaukee-sunset/":
                self.assertIn("Independent study of public data", page)
                self.assertNotIn("Fictional example", page)
                self.assertIn('src="/work/media/milwaukee-sunset.mp4"', page)
                self.assertIn('topic=motion&work=milwaukee-sunset', unescape(page))
                self.assertIn('Jan 29</th><td>7:10 AM</td><td>5:00 PM',page)
                self.assertIn('Jan 28</th><td>7:11 AM</td><td>4:59 PM',page)
                self.assertIn('href="https://aa.usno.navy.mil/calculated/rstt/year?', page)
                self.assertIn('href="/work/media/milwaukee-january.csv"', page)
            elif key == "table-eleven/":
                self.assertIn('Fictional example', page)
                self.assertIn('src="/work/media/table-eleven.mp4"', page)
                self.assertIn('src="/work/media/table-eleven.vtt"', page)
                self.assertIn('topic=editing&work=table-eleven', unescape(page))
                totals = [n * 85 + ((n + 7) // 8) * 240 for n in (80, 81)]
                for total in totals:
                    self.assertIn(f'<td>${total:,}</td>', page)
                self.assertIn(f'${totals[1] - totals[0]}', page)
            elif key == "the-other-rush/":
                self.assertIn('Fictional example', page)
                self.assertIn('topic=deck&work=the-other-rush', unescape(page))
                self.assertIn('href="/work/media/the-other-rush.pdf"', page)
                self.assertIn('href="/work/media/the-other-rush-poster.webp"', page)
                self.assertTrue((WORK / 'media/the-other-rush.pdf').read_bytes().startswith(b'%PDF-'))
                for asset in ('the-other-rush.webp', 'the-other-rush-poster.webp'):
                    self.assertIn(f'src="/work/media/{asset}"', page)
                    self.assertEqual((WORK / 'media' / asset).read_bytes()[8:12], b'WEBP')
            elif key == "on-mic/":
                self.assertIn("Independent edit", page)
                self.assertIn("topic=editing&work=on-mic", unescape(page))
                self.assertEqual(page.count("<video "), 3)
                self.assertEqual(page.count('id="trailer"'), 1)
                self.assertIn('href="/request.html?service=other&topic=editing&work=on-mic">Get a trailer quote', unescape(page))
                self.assertIn('href="#trailer"', page)
                self.assertIn('poster="/work/media/houseguest.webp"', page)
                self.assertIn('src="/work/media/houseguest.vtt"', page)
                self.assertIn("40C3", (WORK / "media/houseguest.vtt").read_text())
                for cut in ("phone","router"):
                    self.assertEqual(page.count(f'id="{cut}"'), 1)
                    self.assertIn(f'href="#{cut}"', page)
                    self.assertIn(f'src="/work/media/on-mic-{cut}.mp4"', page)
                    self.assertIn(f'src="/work/media/on-mic-{cut}.vtt"', page)
                    self.assertIn(f'href="/work/media/on-mic-{cut}-square.mp4"', page)
                    track = (WORK/f"media/on-mic-{cut}.vtt").read_text()
                    self.assertTrue(track.startswith("WEBVTT"))
                    self.assertIn("40C3", track)
                self.assertIn('id="film-credits"', page)
                self.assertIn('href="https://creativecommons.org/licenses/by/4.0/"', page)
                self.assertIn("https://media.ccc.de/v/40c3-sendezentrum-110843-", page)
                self.assertIn("Dario Presutti, Ana Galan and Lucas Lasota", page)
                self.assertIn("SignalFeed selected and shortened", page)
                self.assertIn('src="/work/the-intern/players.js"', page)
            elif key == "the-intern/":
                self.assertIn("Independent edit", page)
                self.assertIn('src="/work/media/the-intern.mp4"', page)
                self.assertIn('poster="/work/media/the-intern.webp"', page)
                self.assertIn("topic=editing&work=the-intern", unescape(page))
                self.assertIn('<summary>Read the transcript</summary>', page)
                self.assertIn('href="/work/media/the-intern.vtt" download', page)
                self.assertEqual(page.count('<video '), 2)
                self.assertIn('href="#portrait"', page)
                self.assertIn('id="portrait"', page)
                self.assertIn('id="film-credits"', page)
                self.assertIn('src="/work/media/intern-reel.mp4"', page)
                self.assertIn('poster="/work/media/intern-reel.webp"', page)
                self.assertIn('href="/work/media/intern-reel.vtt" download', page)
                self.assertIn('src="/work/the-intern/players.js"', page)
                self.assertEqual((WORK / "media/intern-reel.webp").read_bytes()[8:12], b"WEBP")
                self.assertTrue((WORK / "media/intern-reel.vtt").read_text().startswith("WEBVTT"))
                self.assertEqual((WORK / "media/intern-reel.mp4").read_bytes()[4:8], b"ftyp")
                self.assertIn('#cinestudy #framelinestv', page)
                self.assertIn("© Copyright Sonnyboo™ All Rights Reserved ®", page)
                self.assertIn("https://cinestudy.org/2020/06/05/edit-challenge-mockumentary/", page)
                self.assertNotIn("Fictional example", page)
            elif key == "drei-etagen/":
                de = (WORK / key / "de/index.html").read_text()
                form = (WORK / key / "de/projekt/index.html").read_text()
                self.assertIn("topic=editing&work=drei-etagen", unescape(page))
                self.assertIn("topic=editing&work=drei-etagen", unescape(form))
                self.assertIn("Ein Toast. Drei Etagen.", form)
                self.assertIn("Independent edit", page)
                self.assertIn("Freie Arbeit", de)
                self.assertIn('href="/work/drei-etagen/de/projekt/"', de)
                self.assertIn('<loc>' + url + 'de/</loc>', sitemap)
                self.assertIn('hreflang="de" href="/work/drei-etagen/de/"', page)
                self.assertIn('hreflang="en" href="/work/drei-etagen/"', de)
                for code, view in (("de", de), ("en", page)):
                    self.assertIn(f'<html lang="{code}"', view)
                    self.assertIn('src="/work/media/drei-etagen.mp4"', view)
                    self.assertIn('poster="/work/media/drei-etagen.webp"', view)
                    self.assertIn(f'src="/work/media/drei-etagen-{code}.vtt"', view)
                    self.assertTrue((WORK / f'media/drei-etagen-{code}.vtt').read_text().startswith("WEBVTT"))
                    clips = re.findall(r'href="https://mixkit.co/free-stock-video/[^"]+-(\d+)/"', view)
                    self.assertCountEqual(clips, ["43907", "43922", "43927"])
                    self.assertNotIn('autoplay', view)
                with (WORK / 'media/drei-etagen.mp4').open('rb') as clip:
                    self.assertEqual(clip.read(8)[4:], b'ftyp')
            elif key == "before-we-go/":
                self.assertIn("Independent edit", page)
                self.assertIn("topic=editing&work=before-we-go", unescape(page))
                self.assertIn('src="/work/media/before-we-go.mp4"', page)
                self.assertIn('poster="/work/media/before-we-go.webp"', page)
                self.assertIn("original music by SignalFeed", page)
                clips = re.findall(r'href="https://mixkit.co/free-stock-video/[^"]+-(\d+)/"', page)
                self.assertCountEqual(clips, ["5185", "5225", "5205", "5216", "5187", "5219"])
                self.assertEqual((WORK / 'media/before-we-go.mp4').read_bytes()[4:8], b'ftyp')
            elif key == "ligne-d-or/":
                fr = (WORK / key / "fr/index.html").read_text()
                self.assertIn("topic=editing&work=ligne-d-or", unescape(page))
                self.assertIn('href="/work/projet/?work=ligne-d-or"', fr)
                self.assertIn("Voir le montage carré", fr)
                self.assertIn("Watch the square cut", page)
                for view in (page, fr):
                    self.assertEqual(view.count('<video controls playsinline'), 2)
                    self.assertEqual(view.count("https://mixkit.co/free-stock-video/"), 4)
                    self.assertIn('href="#square"', view)
                    self.assertIn('id="square"', view)
                    for cut in ("square", "portrait"):
                        self.assertIn(f'src="/work/media/ligne-or-{cut}.mp4"', view)
                        self.assertIn(f'poster="/work/media/ligne-or-{cut}.webp"', view)
                        self.assertEqual((WORK / f"media/ligne-or-{cut}.mp4").read_bytes()[4:8], b"ftyp")
            elif key == "et-derriere/":
                fr = (WORK / key / "fr/index.html").read_text()
                self.assertIn("Independent edit", page)
                self.assertIn("Montage indépendant", fr)
                self.assertIn("topic=editing&work=et-derriere", unescape(page))
                self.assertIn('href="/work/projet/?work=et-derriere"', fr)
                for lang, view in [("en", page), ("fr", fr)]:
                    self.assertIn('src="/work/media/et-derriere.mp4"', view)
                    self.assertIn('poster="/work/media/et-derriere-poster.webp"', view)
                    self.assertIn(f'src="/work/media/et-derriere-{lang}.vtt"', view)
                    self.assertIn(f'srclang="{lang}"', view)
                    self.assertEqual(view.count("https://mixkit.co/free-stock-video/"), 8)
                    self.assertEqual((WORK / f"media/et-derriere-{lang}.vtt").read_text().count("-->"), 4)
            elif key == "a-ton-tour/":
                fr = (WORK / key / 'fr/index.html').read_text()
                self.assertIn('topic=editing&work=a-ton-tour', unescape(page))
                self.assertIn('href="/work/projet/?work=a-ton-tour"', fr)
                self.assertIn('href="/work/elevation/fr/"', fr)
                self.assertIn('href="/work/heron-song/fr/"', fr)
                for lang, view in [('en', page), ('fr', fr)]:
                    self.assertIn('src="/work/media/a-ton-tour.mp4"', view)
                    self.assertIn(f'src="/work/media/a-ton-tour-{lang}.vtt"', view)
                    self.assertIn(f'srclang="{lang}"', view)
                    self.assertIn('51311/', view)
                    self.assertIn('51317/', view)
            elif key == "elevation/":
                fr = (WORK / key / "fr/index.html").read_text()
                self.assertIn("Independent edit", page)
                self.assertIn("Montage indépendant", fr)
                self.assertIn("topic=editing&work=elevation", unescape(page))
                self.assertIn('href="/work/projet/?work=elevation"', fr)
                self.assertIn('href="/work/heron-song/fr/"', fr)
                self.assertIn('href="/work/entracte/"', fr)
                self.assertIn('src="/work/media/elevation-en.vtt" default', page)
                self.assertNotIn('elevation-en.vtt', fr)
                self.assertNotRegex(fr, r'Fictional example|Independent edit|Start with|English subtitles|Related work|All work')
                for view in (page,fr):
                    self.assertEqual(view.count('href="https://mixkit.co/free-stock-video/'), 4)
                    self.assertIn("Linda Olsen Fitak", view)
                    self.assertIn('src="/work/media/elevation.mp4"', view)
                    self.assertIn('src="/work/media/elevation-fr.vtt"', view)
            elif key == "three-finishes/":
                self.assertIn('Independent edit', page)
                self.assertNotIn('Fictional example', page)
                self.assertIn('topic=editing&work=three-finishes', unescape(page))
                self.assertIn('src="/work/media/three-finishes.mp4"', page)
                self.assertIn('poster="/work/media/three-finishes.webp"', page)
                self.assertIn('Pavel Danilyuk', page)
                for clip in ('5192148', '5192155', '5192147'):
                    self.assertIn(f'-{clip}/"', page)
                self.assertIn('33 seconds · Silent · 16:9', page)
            elif key == "a-roll-of-color/":
                self.assertIn("Independent edit", page)
                self.assertIn("Bill Anders, NASA", page)
                self.assertIn("NASA Scientific Visualization Studio", page)
                self.assertIn("NASA did not commission or endorse it.", page)
                self.assertIn('src="/work/media/a-roll-of-color.mp4"', page)
                self.assertNotIn("Fictional example", page)
            elif key == "first-light/":
                self.assertIn("Independent edit", page)
                self.assertIn("fictional balloon festival", page)
                self.assertEqual(page.count('href="https://mixkit.co/free-stock-video/'), 7)
                self.assertIn('src="/work/media/first-light.mp4"', page)
                self.assertIn('src="/work/media/first-light.vtt"', page)
                self.assertIn('topic=editing&work=first-light', unescape(page))
            elif key == "out-for-coffee/":
                self.assertIn("Independent edit", page)
                self.assertIn("fictional day", page)
                self.assertEqual(page.count('href="https://mixkit.co/free-stock-video/'), 7)
                self.assertIn('src="/work/media/out-for-coffee.mp4"', page)
                self.assertIn('src="/work/media/out-for-coffee.vtt"', page)
                self.assertIn('topic=editing&work=out-for-coffee', unescape(page))
            elif key == "front-row/":
                self.assertIn('Independent edit', page)
                self.assertNotIn('Fictional example', page)
                self.assertIn('Footage and sound credits', page)
                self.assertIn('nps.gov/grca/', page)
                self.assertIn('Breviceps/sounds/573585/', page)
                self.assertIn('src="/work/media/front-row.mp4"', page)
                self.assertIn('<track kind="captions" srclang="en"', page)
                self.assertIn('src="/work/media/front-row.vtt"', page)
                self.assertIn('topic=editing&work=front-row', unescape(page))
            elif key == "two-days-club/":
                self.assertIn('Fictional example', page)
                self.assertIn('class="player tall"', page)
                self.assertIn('src="/work/media/two-days-club.mp4"', page)
                self.assertIn('poster="/work/media/two-days-club-poster.webp"', page)
                self.assertIn('href="/work/media/two-days-club-pass.png"', page)
                self.assertIn('topic=motion&work=two-days-club', unescape(page))
                self.assertEqual((WORK / 'media/two-days-club.mp4').read_bytes()[4:8], b'ftyp')
            elif key == "quarter-turn/":
                self.assertIn('Fictional example', page)
                self.assertIn('src="/work/media/quarter-turn.mp4"', page)
                self.assertIn('poster="/work/media/quarter-turn-poster.webp"', page)
                self.assertIn('topic=motion&work=quarter-turn', unescape(page))
                self.assertIn('href="/work/media/quarter-turn-finishes.webp"', page)
                for lang in ('es', 'de'):
                    self.assertIn(f'href="/work/quarter-turn/{lang}/"', page)
            elif key == "follow-the-light/":
                self.assertIn('Independent reel', page)
                self.assertIn('src="/work/media/follow-the-light.mp4"', page)
                self.assertIn('poster="/work/media/follow-the-light.webp"', page)
                self.assertIn('href="/work/media/harbour-spark-poses.png"', page)
                self.assertIn('href="/work/harbour-spark/"', page)
                self.assertIn('topic=motion&work=follow-the-light', unescape(page))
                self.assertEqual((WORK / 'media/follow-the-light.mp4').read_bytes()[4:8], b'ftyp')
            elif key == "four-crossings/":
                self.assertIn('Independent demonstration', page)
                self.assertIn('Two circles go right and two diamonds go left.', page)
                self.assertIn('Three circles go right and one diamond goes left.', page)
                self.assertIn('bringing it to eight', page)
                self.assertIn('src="/work/media/four-crossings.mp4"', page)
                self.assertIn('poster="/work/media/four-crossings-poster.webp"', page)
                self.assertIn('href="/work/media/four-crossings-board.pdf"', page)
                self.assertIn('topic=motion&work=four-crossings', unescape(page))
                self.assertIn('26 seconds · Silent', page)
                self.assertEqual((WORK / 'media/four-crossings.mp4').read_bytes()[4:8], b'ftyp')
                self.assertTrue((WORK / 'media/four-crossings-board.pdf').read_bytes().startswith(b'%PDF-'))
            elif key == "light-bench/":
                self.assertIn('Independent demonstration', page)
                self.assertIn('100 lux at one meter', page)
                self.assertIn('reading drops to 25', page)
                self.assertIn('src="/work/media/light-bench.mp4"', page)
                self.assertIn('poster="/work/media/light-bench-poster.webp"', page)
                self.assertIn('href="/work/media/light-bench-portrait.png"', page)
                self.assertIn('href="https://cie.co.at/eilv/912"', page)
                self.assertIn('topic=motion&work=light-bench', unescape(page))
                self.assertEqual((WORK / 'media/light-bench.mp4').read_bytes()[4:8], b'ftyp')
            elif key == "extra-time/":
                self.assertIn("Independent study of public data", page)
                self.assertNotIn("Fictional example", page)
                self.assertIn('href="https://www.bls.gov/news.release/archives/atus_06252026.pdf#page=11"', page)
                self.assertIn('href="/work/media/extra-time.xlsx"', page)
                self.assertIn('href="/work/media/extra-time.pdf"', page)
                self.assertIn('topic=analysis&work=extra-time', unescape(page))
                self.assertIn("25.1%", page)
                self.assertIn("19.3%", page)
                self.assertIn("72 seconds", page)
            elif key == "night-porter/":
                self.assertIn("Fictional example", page)
                self.assertIn('src="/work/media/night-porter-page.webp" width="1024" height="1536"', page)
                self.assertIn('href="/work/media/night-porter.pdf"', page)
                self.assertIn('topic=design&work=night-porter', unescape(page))
            elif key == "sun-print/":
                self.assertIn("Fictional example", page)
                self.assertIn("10,000 kWh", page)
                self.assertIn("$840 in avoided purchases", page)
                self.assertIn("40% on-site use", page)
                self.assertIn('href="/work/media/sun-print.pdf"', page)
                self.assertIn('href="/work/media/sun-print.xlsx"', page)
                self.assertIn("topic=analysis&work=sun-print", unescape(page))
            elif key == "first-refill/":
                self.assertIn("Fictional example", page)
                self.assertIn("85 ad events", page)
                self.assertIn("80 paid subscriptions", page)
                self.assertIn("Each square", page)
                self.assertIn('href="/work/media/first-refill.pdf"', page)
                self.assertIn('href="/work/media/first-refill.xlsx"', page)
                self.assertIn("topic=analysis&work=first-refill", unescape(page))
            elif key == "getting-there/":
                self.assertIn("Independent study of public data", page)
                self.assertIn("44% of households", page)
                self.assertIn("27 percentage points", page)
                self.assertIn("Could you get home", page)
                self.assertIn('href="/work/media/getting-there.pdf"', page)
                self.assertIn('href="/work/media/getting-there.xlsx"', page)
                self.assertIn("topic=analysis&work=getting-there", unescape(page))
            elif key == "row-b/":
                self.assertIn('href="#articles"', page)
                self.assertIn('id="articles"', page)
                self.assertIn('href="/work/media/row-b.pdf"', page)
                self.assertIn("service=other&work=row-b", unescape(page))
                self.assertIn("You bring the popcorn.", page)
                self.assertIn("That’s an extra $36.", page)
                self.assertEqual(page.count('<details name="offer">'), 3)
                self.assertEqual(page.count('$54 for three tickets.'), 2)
                self.assertEqual(page.count('$18 for one ticket.'), 1)
            elif key == "sixth-editor/":
                self.assertIn('href="#calculator"', page)
                self.assertIn('id="calculator"', page)
                self.assertIn('href="/work/media/sixth-editor.pdf"', page)
                self.assertIn("service=other&work=sixth-editor", unescape(page))
                self.assertIn("Public prices, fictional production", page)
                self.assertIn("Team · 6 × $25 = $150", page)
                self.assertIn('href="https://frame.io/pricing"', page)
                self.assertIn('/work/sixth-editor/model.js', page)
                self.assertIn('/work/sixth-editor/model.css', page)
                self.assertIn("Pro · 5 × $15 = $75", page)
                self.assertIn("Guest access", page)
                subprocess.run(["node", "tests/sixth-editor.mjs"], cwd=ROOT, check=True, timeout=10)
            elif key == "four-or-all/":
                self.assertIn("Independent study of public data", page)
                self.assertIn("Both groups of 100 are fictional", page)
                self.assertIn('href="https://www.sec.gov/Archives/edgar/data/1404655/000119312526447363/hubs-20260930.htm"', page)
                self.assertIn('href="/work/media/four-or-all.pdf"', page)
                self.assertIn('href="/work/media/four-or-all.xlsx"', page)
                self.assertIn('topic=analysis&work=four-or-all', unescape(page))
            elif key == "duck-pier/":
                self.assertIn("Independent study of public data", page)
                self.assertNotIn("Fictional example", page)
                self.assertIn("NOAA", page)
                self.assertIn("11:42 AM", page)
                self.assertIn("12:38 PM", page)
                self.assertIn("56-minute shift", page)
                self.assertIn('href="/work/media/duck-pier.pdf"', page)
                self.assertIn('href="/work/media/duck-pier-sources.pdf"', page)
                self.assertIn("topic=analysis&work=duck-pier", unescape(page))
            elif key == "two-grams-short/":
                self.assertIn("Fictional example", page)
                self.assertIn("Thirteen doses use 234 g", page)
                self.assertIn("leaving 16 g", page)
                self.assertIn('href="/work/media/two-grams-short.pdf"', page)
                self.assertIn("topic=design&work=two-grams-short", unescape(page))
            elif key == "lost-hours/":
                self.assertIn("Fictional example", page)
                self.assertIn("The return fare", page)
                self.assertIn('href="/work/media/lost-hours.pdf"', page)
                self.assertIn('topic=design&work=lost-hours', unescape(page))
            elif key == "time-in-space/":
                self.assertIn("Independent study of public records", page)
                self.assertNotIn("Fictional example", page)
                self.assertIn('href="https://www.nasa.gov/wp-content/uploads/static/history/SP-4208/app.c.htm"', page)
                self.assertIn('src="/work/media/time-in-space.mp4"', page)
                self.assertIn('topic=motion&work=time-in-space', unescape(page))
                self.assertIn('28 full days', page)
                self.assertIn('59 and 84 full days', page)
            elif key in ("entracte/", "demi-jour/"):
                self.assertIn("Exemple fictif", page)
                self.assertIn('lang="fr"', page)
                page = (WORK / key / "en/index.html").read_text()
                self.assertIn("Fictional example", page)
                self.assertIn('rel="canonical" href="' + url + 'en/"', page)
            else:
                self.assertIn("fictional", page.lower())
            self.assertNotRegex(page, r'(?i)\bautoplay\b|mailto:|tel:|/Users/')
            if key:
                self.assertIn('<h2 id="related-work">Related work</h2>', page)
            if key in ("pocket-post/", "bellwing-48/"):
                localised = f"/work/media/{key[:-1]}-zh-cn.mp4"
                self.assertIn(f'hreflang="zh-Hans" type="video/mp4" href="{localised}"', page)
                self.assertIn(f'src="/work/media/{key[:-1]}.mp4"', page)
                with (WORK.parent / localised.lstrip("/")).open("rb") as clip:
                    self.assertEqual(clip.read(8)[4:], b'ftyp')
            self.assertEqual(page.count("<h1>"), 1)
            for path in re.findall(r'(?:href|src|poster)="(/[^"]*)"', page):
                f = ROOT / urlsplit(unescape(path)).path.lstrip("/")
                self.assertTrue(f.is_file() or (f / "index.html").is_file(), path)
        groups = set(re.findall(r'data-group="(\w+)"', GALLERY))
        self.assertEqual(groups, {"all"} | {g for c in CASES if not c.get("archive") for g in c["tags"].split()})

    def test_front_row_german_edit(self):
        base = WORK / 'front-row'
        for version in ('', 'zh-tw', 'de'):
            html = (base / version / 'index.html').read_text()
            self.assertIn('hreflang="de"', html)
            self.assertIn('/work/front-row/de/', html)
        german = (base / 'de/index.html').read_text()
        self.assertIn('href="/work/front-row/de/projekt/"', german)
        self.assertIn('srclang="de"', german)
        for ext in ('mp4', 'vtt', 'webp'):
            filename = 'erste-reihe.' + ext
            self.assertIn('/work/media/' + filename, german)
            self.assertGreater((WORK / 'media' / filename).stat().st_size, 200)
        form = (base / 'de/projekt/index.html').read_text()
        self.assertIn('lang="de"', form)
        self.assertIn('Erste Reihe', form)
        self.assertNotIn('Vierteldrehung', form)

    def test_apollo_photographs_and_chapters(self):
        page = unescape((WORK / 'a-roll-of-color/index.html').read_text())
        self.assertIn('topic=editing&work=a-roll-of-color', page)
        self.assertIn('5:30 · English narration and captions', page)
        self.assertIn('src="/work/media/a-roll-of-color.vtt"', page)
        self.assertNotIn('autoplay', page)
        self.assertEqual(re.findall(r'data-seconds="([0-9]+)"', page), ['80','163','220','270'])
        for tick in (80,163,220,270):
            self.assertIn(f'/work/media/a-roll-of-color.mp4#t={tick}"', page)
        self.assertIn('NASA Scientific Visualization Studio', page)
        self.assertIn('Bill Anders', page)
        for frame in ('AS08-13-2329','AS08-14-2383','AS08-14-2384'):
            self.assertIn(frame+'.JPG', page)
        captions = (WORK / 'media/a-roll-of-color.vtt').read_text()
        self.assertTrue(captions.startswith('WEBVTT'))
        self.assertEqual(captions.count(' --> '), 62)

    def test_retired_film_leaves_a_working_link(self):
        old = 'watch-the-edges'
        for listing in [GALLERY, (ROOT / "sitemap.xml").read_text(), (WORK / "references.js").read_text()]:
            self.assertNotIn(old, listing)
        page = (WORK / old / 'index.html').read_text()
        self.assertIn('name="robots" content="noindex"', page)
        self.assertIn('Watch the Edges has been retired', page)
        self.assertIn('rel="canonical" href="https://signalfeed.dev/work/a-roll-of-color/"', page)
        self.assertIn('src="/work/media/a-roll-of-color.mp4"', page)
        self.assertNotIn(old, page)
        self.assertNotIn('autoplay', page)
        self.assertFalse(list((WORK / 'media').glob(old + '.*')))

    def test_filters_and_existing_buyer_links(self):
        subprocess.run(["node", "tests/work-filters.mjs"], cwd=ROOT, check=True, timeout=20)
        active = [c for c in CASES if not c.get("archive")]
        first = [c["id"] for c in active][:14]
        self.assertEqual(first[:2], ["the-intern", "missing-400"])
        self.assertTrue({"a-ton-tour", "before-we-go", "fanfold", "inventory-plan"} <= set(first[:6]))
        self.assertTrue({"volume", "sunnow", "energy-scenarios", "alder-row", "lantern-quay", "fold"} <= set(first))
        for c in active:
            if c.get("topic") == "editing":
                self.assertIn("editing", c["tags"].split())
                self.assertIn("film", c)
        self.assertEqual(GALLERY.count('class="runtime"'), sum("film" in c for c in active))
        self.assertIn('href="/request.html?service=other">Bring your own idea</a>', GALLERY)
        self.assertIn(">hire us on Contra for creative work</a>", GALLERY)
        planner = unescape((WORK / "inventory-plan/index.html").read_text())
        self.assertIn('href="/request.html?service=other&topic=inventory&example=inventory&work=inventory-plan"', planner)

    def test_night_count_lesson(self):
        page = unescape((WORK / 'night-count/index.html').read_text())
        self.assertIn('href="/work/media/night-count.pdf"', page)
        self.assertIn('src="/work/media/night-count.mp4"', page)
        self.assertIn('topic=motion&work=night-count', page)
        self.assertNotIn('autoplay', page)
        self.assertTrue((WORK / 'media/night-count.pdf').read_bytes().startswith(b'%PDF-'))
        fireflies = {7, 14}
        for alerts in (set(), {3, 7, 14, 19}):
            correct = 20 - len(fireflies ^ alerts)
            self.assertIn(f'{correct / 20:.0%}', page)
            self.assertEqual(len(fireflies & alerts) / len(fireflies), 1 if alerts else 0)
        self.assertIn('two fireflies it missed', page)

    def test_pearfold_launch_materials(self):
        page = unescape((WORK / 'pearfold/index.html').read_text())
        for name in ('pearfold.pdf', 'pearfold-emails.pdf', 'pearfold-card.webp'):
            self.assertIn(f'href="/work/media/{name}"', page)
            if name.endswith('.pdf'):
                self.assertTrue((WORK / 'media' / name).read_bytes().startswith(b'%PDF-'))
        self.assertIn('the $80 set for six', page)
        self.assertIn('the $28 pair', page)
        self.assertIn('href="/request.html?service=pricing&work=pearfold"', page)

    def test_wrenfold_directions(self):
        page = unescape((WORK / 'wrenfold/index.html').read_text())
        self.assertIn('href="/work/media/wrenfold.pdf"', page)
        self.assertIn('src="/work/media/wrenfold-cards.webp"', page)
        self.assertIn('href="/request.html?service=other&topic=design&work=wrenfold"', page)
        self.assertTrue((WORK / 'media/wrenfold.pdf').read_bytes().startswith(b'%PDF-'))

    def test_first_shift_guides(self):
        page = unescape((WORK / 'first-shift/index.html').read_text())
        for language in ('en', 'vi'):
            guide = f'media/first-shift-{language}.pdf'
            self.assertIn(f'href="/work/{guide}"', page)
            self.assertTrue((WORK / guide).read_bytes().startswith(b'%PDF-'))
        self.assertIn('/request.html?service=other&topic=design&work=first-shift', page)

    def test_window_7_restaurant(self):
        page = unescape((WORK / 'window-7/index.html').read_text())
        self.assertIn('href="/work/media/window-7.pdf"', page)
        self.assertEqual(page.count('href="/work/media/window-7-lesson.pdf"'), 1)
        self.assertTrue((WORK / "media/window-7-lesson.pdf").read_bytes().startswith(b"%PDF-"))
        self.assertIn('<details class="figures" id="lesson">', page)
        self.assertIn('Teacher’s guide and answers', page)
        for orders in (18, 19, 20, 24):
            used = min(6, orders - 16)
            gain = used * 3 - 9
            sign = '−' if gain < 0 else '+' if gain else ''
            self.assertIn(f'<th scope="row">{orders}</th><td>{used}</td><td>{6 - used}</td><td>{sign}${abs(gain)}</td>', page)
        self.assertIn('4 × $3 − $12 = $0', page)
        self.assertIn('5 × $3 − $12 = +$3', page)
        self.assertIn('href="/work/media/window-7-card.png"', page)
        self.assertIn('href="/request.html?service=other&work=window-7"', page)
        self.assertIn('href="/work/window-7/"', (WORK / 'inventory-plan/index.html').read_text())
        self.assertIn('href="/work/window-7/"', GALLERY)
        self.assertIn('id="order-controls" hidden', page)
        self.assertIn('role="status"', page)
        self.assertTrue((WORK / 'window-7/bun.webp').is_file())
        subprocess.run(["node", "tests/window-7.mjs"], cwd=ROOT, check=True, timeout=10)

    def test_cart_margin(self):
        subprocess.run(["node", "tests/cart-margin.mjs"], cwd=ROOT, check=True, timeout=20)
        cart = unescape((WORK / "cart-margin/index.html").read_text())
        self.assertIn('href="/request.html?service=pricing&work=cart-margin"', cart)
        station = unescape((WORK / "missing-hour/index.html").read_text())
        self.assertIn('href="/request.html?service=other&topic=excel&work=missing-hour"', station)
        self.assertIn('href="/work/media/station-07.xlsx"', station)

    def test_cash_timing(self):
        subprocess.run(["node", "tests/cash-timing.mjs"], cwd=ROOT, check=True, timeout=20)
        page = unescape((WORK / "cash-timing/index.html").read_text())
        self.assertIn('href="/request.html?service=other&topic=strategy&work=cash-timing"', page)
        for extension in ["xlsx", "pdf"]:
            self.assertIn(f'href="/work/media/cash-timing.{extension}"', page)

    def test_day_rates(self):
        subprocess.run(["node", "tests/day-rates.mjs"], cwd=ROOT, check=True, timeout=20)
        page = unescape((WORK / "day-rates/index.html").read_text())
        self.assertIn('href="/request.html?service=pricing&work=day-rates"', page)
        self.assertIn('href="/work/media/day-rates.pdf"', page)
        self.assertIn('href="/work/media/volume-threshold.pdf"', (WORK / "volume/index.html").read_text())

    def test_extra_shift(self):
        page = unescape((WORK / 'spule/index.html').read_text())
        for lang in ('en', 'de'):
            pdf = f'spule-{lang}.pdf'
            self.assertIn(f'href="/work/media/{pdf}"', page)
            self.assertTrue((WORK / 'media' / pdf).read_bytes().startswith(b'%PDF-'))
        self.assertIn('href="/request.html?service=pricing&work=spule"', page)
        self.assertIn(f'€{600 + 15}', page)
        self.assertIn(f'{600 // (23 - 15)} more reels', page)
        for cents, difference, side in [(2409, 1, 'below'), (2410, 10, 'above')]:
            balance = 1100 * (cents - 1500) - 1000 * (2500 - 1500)
            self.assertEqual(balance, difference * (-100 if side == 'below' else 100))
            self.assertIn(f'€{difference} {side}', page)

    def test_game_companion(self):
        quay = (WORK / 'lantern-quay/index.html').read_text()
        self.assertIn('href="/work/media/lantern-quay-map.pdf"', quay)
        self.assertTrue((WORK / 'media/lantern-quay-map.pdf').read_bytes().startswith(b'%PDF-'))
        self.assertIn('href="/work/harbour-spark/">Watch the lantern crab', quay)
        self.assertNotIn('href="/work/harbour-spark/"', GALLERY)
        crab = (WORK / 'harbour-spark/index.html').read_text()
        self.assertIn('href="/work/media/harbour-spark-poses.png"', crab)
        self.assertIn('href="/work/lantern-quay/"', crab)

    def test_ad_and_packaging_samples(self):
        loop = (WORK / 'loop-juniors/index.html').read_text()
        self.assertIn('href="/work/loop-juniors/"', GALLERY)
        self.assertIn('href="/work/media/loop-juniors.pdf"', loop)
        self.assertIn('src="/work/media/loop-juniors.mp4"', loop)
        self.assertIn('href="/work/stillmere/"', (WORK / 'driftleaf/index.html').read_text())
        self.assertIn('href="/work/media/stillmere.pdf"', (WORK / 'stillmere/index.html').read_text())
        self.assertNotIn('href="/work/stillmere/"', GALLERY)

    def test_giltleaf_edits_and_interactive_comparison(self):
        page = (WORK / 'giltleaf/index.html').read_text()
        self.assertEqual(page.count('<video '), 1)
        self.assertIn('src="/work/stillmere/cuts.js?v=',page)
        self.assertIn('/work/giltleaf/reader.css?v=',page)
        self.assertIn('class="gilt-flip"', page)
        for stem in ('giltleaf', 'giltleaf-typo'):
            self.assertIn(f'href="/work/media/{stem}.mp4"', page)
            self.assertIn(f'data-poster="/work/media/{stem}.webp"', page)
        self.assertIn('>MIT</div>', page)
        self.assertIn('gli<mark>t</mark>ters', page)
        self.assertIn('gli<mark>s</mark>ters', page)
        self.assertIn('merchant/merchant.2.7.html', page)
        self.assertIn('the-merchant-of-venice/read/2/7/', page)
        self.assertIn('topic=editing&work=giltleaf', unescape(page))

    def test_stillmere_openings(self):
        page = (WORK / 'stillmere/index.html').read_text()
        for cut in ('question','answer'):
            self.assertIn(f'href="/work/media/stillmere-{cut}.mp4"', page)
            self.assertIn(f'data-poster="/work/media/stillmere-{cut}.webp"', page)
        self.assertIn('aria-current="true">Question first', page)
        self.assertIn('>Answer first</a>', page)
        self.assertIn('/work/stillmere/cuts.js?v=', page)
        self.assertNotIn('autoplay', page)
        self.assertIn('topic=design&work=stillmere', unescape(page))

    def test_night_light_linked_from_motion_examples(self):
        path = '/work/night-light/'
        for src in ('loop-juniors','harbour-spark'):
            self.assertIn(f'href="{path}"', (WORK / src / 'index.html').read_text())
        self.assertNotIn(f'href="{path}"', GALLERY)
        page = (WORK / 'night-light/index.html').read_text()
        self.assertIn('href="/work/media/night-light-poses.webp"', page)
        self.assertIn('poster="/work/media/night-light.webp"', page)
        self.assertIn('topic=motion&work=night-light', unescape(page))
        self.assertNotIn('autoplay', page)

    def test_kitchen_tap_rates(self):
        page = (WORK / "flow-test/index.html").read_text()
        self.assertIn("topic=editing&work=flow-test", unescape(page))
        self.assertIn('src="/work/media/flow-test.vtt"', page)
        self.assertIn('aria-label="Which tap runs faster? 24 seconds', page)
        rates = []
        for ml, seconds in [(500, 40), (750, 50)]:
            flow = ml * 60 // seconds
            self.assertIn(f"{flow} mL/min", page)
            rates.append(flow)
        self.assertEqual((rates[1]-rates[0]) * 100, rates[0] * 20)
        self.assertIn("20%", page)

    def test_motion_dimensions(self):
        films = [case for case in CASES if case.get("film")]
        self.assertEqual(len(films), len({case["film"] for case in films}))
        for case in films:
            page = (WORK / case["id"] / "index.html").read_text()
            width, height = case["frame"]
            secondary_id = {'on-mic': 'router', 'foldmark': 'beat', 'ligne-d-or': 'square'}.get(case['id'], 'portrait')
            primary, _, extra = page.partition(f'id="{secondary_id}"')
            self.assertEqual(primary.count("<video "), 1)
            self.assertIn(f'width="{width}" height="{height}" src="{case["film"]}"', primary)
            self.assertEqual('class="player tall"' in primary, height > width)
            if case['id'] == 'on-mic':
                self.assertEqual(extra.count("<video "), 2)
                self.assertIn('width="900" height="1600" src="/work/media/houseguest.mp4"', extra)
                self.assertIn('width="1080" height="1920" src="/work/media/on-mic-router.mp4"', extra)
                self.assertIn('class="player tall"', extra)
                self.assertIn('controls playsinline preload="none"', extra)
            elif case['id'] == 'foldmark':
                self.assertEqual(extra.count("<video "), 2)
                self.assertEqual(extra.count('class="player tall"'), 2)
                self.assertEqual(extra.count('controls playsinline preload="none"'), 2)
                for chapter in ("beat", "investigative"):
                    stem = f'foldmark-{chapter}'
                    self.assertIn(f'href="#{chapter}"', primary)
                    self.assertIn(f'width="1080" height="1920" src="/work/media/{stem}-vertical.mp4"', extra)
                    self.assertIn(f'poster="/work/media/{stem}-vertical.webp"', extra)
                    self.assertIn(f'src="/work/media/{stem}.vtt"', extra)
                    self.assertIn(f'href="/work/media/{stem}.mp4"', extra)
                    for suffix in (".mp4", "-vertical.mp4"):
                        with (WORK / "media" / (stem + suffix)).open("rb") as media:
                            self.assertEqual(media.read(8)[4:], b"ftyp")
            elif case['id'] == 'ligne-d-or':
                self.assertIn('href="#square"', primary)
                self.assertEqual(extra.count("<video "), 1)
                self.assertIn('controls playsinline preload="none" width="1080" height="1080" src="/work/media/ligne-or-square.mp4"', extra)
                self.assertIn('poster="/work/media/ligne-or-square.webp"', extra)
            elif case['id'] == 'print-run':
                self.assertEqual(extra.count('<video '), 1)
                self.assertIn('width="720" height="1280" src="/work/media/print-run-quiz.mp4"', extra)
                self.assertIn('class="player tall"', extra)
            elif case['id'] == 'the-intern':
                self.assertEqual(extra.count("<video "), 1)
                self.assertIn('class="player tall"', extra)
                self.assertIn('width="720" height="1280" src="/work/media/intern-reel.mp4"', extra)
                self.assertIn('controls playsinline preload="none"', extra)
            elif case['id'] == 'entracte':
                for lang, path, price in [('fr','index.html','8,50 francs'), ('en','en/index.html','CHF 8.50')]:
                    local_page = (WORK/'entracte'/path).read_text()
                    self.assertEqual(local_page.count('href="#portrait"'), 1)
                    self.assertEqual(local_page.count('id="portrait"'), 1)
                    portrait = local_page.split('id="portrait"', 1)[1]
                    self.assertEqual(portrait.count("<video "), 1)
                    self.assertIn('class="player tall"', portrait)
                    self.assertIn('controls playsinline preload="none" width="1080" height="1920" src="/work/media/entracte-ch.mp4"', portrait)
                    self.assertIn('poster="/work/media/entracte-ch.webp"', portrait)
                    self.assertIn('aria-describedby="portrait-copy portrait-price" loop', portrait)
                    self.assertIn(price, portrait)
                    self.assertIn('href="#main"', portrait)
            else:
                self.assertNotIn("<video ", extra)
            self.assertIn('controls playsinline preload="none"', page)
            self.assertIn('aria-describedby="story detail"', page)
            if case['id'] in ('entracte','demi-jour'):
                self.assertIn("8 s · Boucle sans son · 1920 × 1080", page)
                en = (WORK / case['id'] / "en/index.html").read_text()
                self.assertIn(case["length"], en)
                self.assertIn(f'src="{case["film"]}"', en)
            else:
                self.assertIn(case["length"], page)
            self.assertEqual('aria-describedby="story detail" loop>' in page, case["id"] in {"pelagic", "buttonwood", "demi-jour", "entracte", "pocket-star", "drei-etagen"})

    def test_shared_french_portfolio(self):
        sitemap=(ROOT/'sitemap.xml').read_text()
        for slug in ('heron-song','sunnow','lantern-quay'):
            folder = WORK/slug
            en = (folder/'index.html').read_text()
            fr = (folder/'fr/index.html').read_text()
            url = f'https://signalfeed.dev/work/{slug}/'
            self.assertIn(f'<loc>{url}fr/</loc>',sitemap)
            self.assertIn('/work/language.js?',en)
            self.assertNotIn('/work/language.js?',fr)
            self.assertIn(f'href="/work/{slug}/?lang=en"',fr)
            self.assertIn(f'href="/work/{slug}/fr/">Français',en)
            for lang,page in [('en',en),('fr',fr)]:
                self.assertIn(f'<html lang="{lang}">', page)
                self.assertIn(f'hreflang="fr" href="{url}fr/"', page)
                self.assertIn(f'hreflang="en" href="{url}"', page)
            self.assertIn('Exemple fictif',fr)
            self.assertIn('Demander un devis',fr)
            self.assertEqual(fr.count(f'href="/work/projet/?work={slug}"'),3)
            self.assertNotRegex(fr, r'Fictional example|All work|Start with|Start a project|Watch a late|Silent|Related work|Compare tide')
            pdf = {'heron-song':'heron','sunnow':'sunnow','lantern-quay':'lantern-quay-map'}[slug]+'-fr.pdf'
            self.assertIn(f'href="/work/media/{pdf}"',fr)
            self.assertIn(b'/Lang(fr)', re.sub(rb'\s+', b'', (WORK/'media'/pdf).read_bytes()))
            self.assertNotIn('PDF en anglais',fr)
            for related in re.findall('class="peek" href="([^"]+)"',fr):
                self.assertIn('<html lang="fr">',(ROOT/related.lstrip('/')/'index.html').read_text())
        game=(WORK/'lantern-quay/fr/index.html').read_text()
        self.assertIn('Voir un saut tardif',game)
        self.assertIn('/work/lantern-quay/pier.js?',game)
        self.assertIn('Tenter le saut',game)
        subprocess.run(['node','tests/pier-languages.mjs'],cwd=ROOT,check=True,timeout=20)

    def test_french_menu_journey(self):
        for slug in ("entracte","demi-jour"):
            root = WORK / slug
            fr = (root / 'index.html').read_text()
            en = (root / 'en/index.html').read_text()
            for lang, page in [('en',en),('fr',fr)]:
                self.assertIn(f'<html lang="{lang}">', page)
                self.assertIn(f'"inLanguage": "{lang}"', page)
                self.assertIn(f'hreflang="fr" href="https://signalfeed.dev/work/{slug}/"', page)
                self.assertIn(f'hreflang="en" href="https://signalfeed.dev/work/{slug}/en/"', page)
                self.assertIn(f'href="/work/{slug}/' + ('en/' if lang=='fr' else '') + '"',page)
                self.assertNotRegex(page,r'(?i)\bautoplay\b|mailto:|tel:|/Users/')
                self.assertEqual(len(set(re.findall(r'class="peek" href="([^"]+)"',page))), 2)
                for path in re.findall(r'(?:href|src|poster)="(/[^"]*)"', page):
                    f = ROOT / urlsplit(unescape(path)).path.lstrip("/")
                    self.assertTrue(f.is_file() or (f / "index.html").is_file(), path)
            self.assertIn('À découvrir aussi',fr)
            self.assertNotRegex(fr, r'Fictional example|Related work|All work|Start a project|Silent loop|Start with this example')
            self.assertIn('Exemple fictif',fr)
            self.assertEqual(fr.count(f'href="/work/projet/?work={slug}"'),3)
            self.assertEqual(fr.count('<h1>'),1)
        cinema=(WORK/'entracte/index.html').read_text()
        for v in ('6,50 €','50 g','33 cl','Le pop-corn saute. Le prix reste en place.'):
            self.assertIn(v,cinema)
        menu=(WORK/'demi-jour/menu/index.html').read_text()
        self.assertNotRegex(menu,r'About this project|Start a project')
        self.assertIn('href="/work/entracte/"',menu)
        contact=(WORK/'projet/index.html').read_text()
        self.assertIn('<html lang="fr" data-private-request>',contact)
        self.assertIn('name="consent" required',contact)
        self.assertIn('method="post" hidden',contact)
        subprocess.run(["node","tests/french-request.mjs"], cwd=ROOT, check=True, timeout=20)

    def test_cafe_price_variants_and_fallback(self):
        case = (WORK / "demi-jour/index.html").read_text()
        self.assertIn('href="/work/demi-jour/menu/"', case)
        sample = WORK / "demi-jour/menu"
        page = (sample / "index.html").read_text()
        self.assertIn('lang="fr"', page)
        self.assertIn('href="/work/projet/?work=demi-jour"', page)
        self.assertIn('poster="/work/media/demi-jour-poster.webp"', page)
        for mode in ("comptoir", "vitrine", "carte"):
            self.assertIn(f'data-mode="{mode}"', page)
            for price in (750, 690):
                self.assertIn(f'data-rate="{price}"', page)
                clip = sample / f"{mode}-{price}.mp4"
                if mode == "comptoir" and price == 750:
                    clip = WORK / "media/demi-jour.mp4"
                self.assertEqual(clip.read_bytes()[4:8], b"ftyp")

    def test_brief_routing(self):
        refs = (WORK / "references.js").read_text()
        values = json.loads(refs.split("Object.freeze(", 1)[1].split(");", 1)[0])
        for case in CASES:
            k = case["id"]
            self.assertEqual(values[k], case["name"] + " · " + case["kind"])
            origin = WORK / k
            if k in ("entracte","demi-jour"):
                french = (origin / "index.html").read_text()
                self.assertIn(f'href="/work/projet/?work={k}">Demander un devis', french)
                origin /= 'en'
            page = (origin / "index.html").read_text()
            location = re.findall(r'href="([^"]+)">Start with this example', page)
            self.assertEqual(len(location), 1)
            q = urlsplit(unescape(location[0]))
            self.assertEqual((q.netloc, q.path), ("", "/request.html"))
            self.assertEqual(parse_qs(q.query)["work"], [k])
            if case.get("topic") in ("dashboard", "pricing"):
                self.assertEqual(parse_qs(q.query)["service"], [case["topic"]])
            elif case.get("topic"):
                self.assertEqual(parse_qs(q.query)["service"], ["other"])
                self.assertEqual(parse_qs(q.query)["topic"], [case["topic"]])
            self.assertEqual(len(set(re.findall(r'class="peek" href="(/work/[\w-]+/(?:en/)?)"', page))), 2)
        request = (ROOT / "request.html").read_text()
        self.assertLess(request.index("work/references.js"), request.index("studio-entry.js"))
        self.assertIn('id="remove-reference"', request)
        self.assertIn('href="https://contra.com/signal_feed_tgrw4pbs/work" target="_blank" rel="noopener noreferrer"', request)
        self.assertNotIn("contra.com", (ROOT / "request-send.js").read_text())

    def test_hospitality_examples(self):
        stay = unescape((WORK / "open-night/index.html").read_text())
        self.assertIn('/request.html?service=pricing&work=open-night', stay)
        self.assertIn('/work/media/open-night.xlsx', stay)
        self.assertIn('/work/media/open-night.pdf', stay)
        self.assertIn('/work/woodway/', stay)
        self.assertIn('€20 more', stay)
        subprocess.run(["node", "tests/open-night.mjs"], cwd=ROOT, check=True, timeout=10)
        poster = unescape((WORK / "woodway/index.html").read_text())
        self.assertIn('/request.html?service=other&topic=design&work=woodway', poster)
        self.assertIn('independent poster', poster)
        self.assertIn('/work/media/woodway-poster.webp', poster)
        self.assertIn('/work/media/woodway-frame.webp', poster)
        self.assertIn('/work/open-night/', poster)

    def test_on_mic_podcast(self):
        import re
        page = unescape((WORK / "on-mic/index.html").read_text())
        text = (WORK / "media/on-mic-transcript.txt").read_text()
        sheet = (WORK / "media/on-mic-cues.txt").read_text()
        self.assertEqual(page.count('id="episode"'), 1)
        self.assertIn('href="#episode"', page)
        self.assertIn('/work/on-mic/episode.css?v=', page)
        self.assertIn('/work/on-mic/episode.js?v=', page)
        self.assertIn('aria-label="Full podcast edit, including the teaser"', page)
        self.assertEqual(text.count('Where’s my router?'), 2)
        self.assertIn('When the internet connection is not working', text)
        for source in (text, sheet, page):
            self.assertIn('creativecommons.org/licenses/by/4.0/', source)
            self.assertIn('Dario Presutti', source)
            self.assertIn('31:01', source)
        cues = [float(t) for t in re.findall(r'data-in="([0-9.]+)"', page)]
        self.assertEqual(len(cues), 8)
        self.assertEqual(cues, sorted(set(cues)))
        self.assertEqual(cues[0], 0.0)
        self.assertLess(cues[-1], 1860.864)
        for time in cues:
            self.assertIn(f'{int(time // 60):02d}:{time % 60:06.3f}', sheet)
        self.assertEqual(sheet.count('Ad cue '), 2)
        for tag in ('edit.m4a', 'teaser.m4a', 'transcript.txt', 'cues.txt'):
            self.assertIn('/work/media/on-mic-' + tag, page)
            self.assertGreater((WORK / ('media/on-mic-' + tag)).stat().st_size, 250)
        self.assertNotIn('%%', page)

    def test_kite_brook_exercise_counts_only_measured_values(self):
        page = unescape((WORK / "kite-brook/index.html").read_text())
        self.assertIn('href="#check"', page)
        self.assertEqual(page.count('id="check"'), 1)
        self.assertIn('/work/kite-brook/check.css?v=', page)
        self.assertIn('src="/work/media/kite-brook-rack.svg"', page)
        readings = [18, 22, 48, None, 37]
        for i, reading in enumerate(readings, 1):
            self.assertIn(f'K{i:02d} <b>{reading if reading is not None else "No sample"}</b>', page)
        total = sum(n for n in readings if n is not None)
        for count in (4, 5):
            self.assertIn(f"{total} ÷ {count} = {total/count:g} mg/L", page)
        self.assertEqual(page.count('name="brook-choice"'), 2)
        self.assertIn('href="/work/media/kite-brook.pdf#page=2"', page)

    def test_kite_brook_readings_and_report(self):
        page = unescape((WORK / "kite-brook/index.html").read_text())
        readings = [18, 22, 48, None, 37]
        samples = [n for n in readings if n is not None]
        self.assertIn(f"from {sum(samples)/len(samples):g} to {sum(samples)/len(readings):g} mg/L", page)
        self.assertIn('href="/work/media/kite-brook.pdf"', page)
        self.assertIn('topic=analysis&work=kite-brook', page)
        self.assertIn('src="/work/media/kite-brook-data.webp"', page)
        self.assertIn('width="1600" height="910" loading="lazy" src="/work/media/kite-brook-data.webp"', page)

    def test_buttonwood_animation_and_sprite_sheet(self):
        page = (WORK / "buttonwood/index.html").read_text()
        self.assertIn('href="/work/media/buttonwood-turn.png"', page)
        self.assertIn('topic=motion&work=buttonwood', unescape(page))
        self.assertIn('src="/work/media/buttonwood.mp4"', page)
        self.assertIn('poster="/work/media/buttonwood-poster.webp"', page)
        self.assertNotIn('autoplay', page)

    def test_ten_minute_gap(self):
        page = unescape((WORK / 'ten-minute-gap/index.html').read_text())
        for ext in ('pdf', 'xlsx'):
            self.assertIn(f'href="/work/media/ten-minute-gap.{ext}"', page)
        self.assertIn('href="/request.html?service=other&topic=scenario&work=ten-minute-gap"', page)
        self.assertIn('S$240 short', page)
        self.assertIn('/work/media/ten-minute-gap-card.webp', page)
        subprocess.run(["node", "tests/ten-minute-gap.mjs"], cwd=ROOT, check=True, timeout=10)

    def test_every_gallery_asset_is_used(self):
        pages = "\n".join(p.read_text() for p in WORK.rglob("*.html"))
        for asset in (WORK / "media").iterdir():
            self.assertIn("/work/media/" + asset.name, pages, asset.name)
