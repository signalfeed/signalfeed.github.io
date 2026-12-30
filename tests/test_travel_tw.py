"""A localized edit stays localized through playback and the inquiry."""
from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1] / "work"


class TravelEditTest(unittest.TestCase):
    def test_taiwan_editions(self):
        for slug, media, duration in (
            ("front-row", "first-row-tw", 16),
            ("out-for-coffee", "coffee-tw", 20),
        ):
            with self.subTest(slug=slug):
                url = f"/work/{slug}/zh-tw/"
                original = (ROOT / slug / "index.html").read_text()
                page = (ROOT / slug / "zh-tw/index.html").read_text()
                inquiry = (ROOT / slug / "zh-tw/request/index.html").read_text()
                self.assertIn(f'href="{url}">繁體中文', original)
                self.assertIn(f'href="{url}request/"', page)
                for html in (page, inquiry):
                    self.assertIn('<html lang="zh-Hant-TW"', html)
                self.assertIn(f'href="/work/{slug}/"', page)
                self.assertIn(f'href="{url}"', inquiry)
                self.assertIn('srclang="zh-Hant-TW"', page)
                for ext in ("mp4", "webp", "vtt"):
                    name = f"{media}.{ext}"
                    self.assertIn(f'"/work/media/{name}"', page)
                    self.assertGreater((ROOT / "media" / name).stat().st_size, 0)
                track = (ROOT / "media" / f"{media}.vtt").read_text()
                cues = re.findall(r"(?m)^00:00:(\d\d\.\d{3}) --> 00:00:(\d\d\.\d{3})", track)
                self.assertTrue(cues)
                self.assertEqual(len(cues), track.count("-->"))
                last = 0.0
                for start, end in cues:
                    self.assertLessEqual(last, float(start))
                    self.assertLess(float(start), float(end))
                    self.assertLessEqual(float(end), duration)
                    last = float(end)
