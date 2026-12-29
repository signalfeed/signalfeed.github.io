"""Publish matching edits, text alternatives and written intake for Capsule 33."""
import hashlib
import json
from html import escape as h
from pathlib import Path

ROOT = '/work/cabina-33/'
LANGS = {'en': 'English', 'es': 'Español', 'it': 'Italiano'}
FILMS = ['large-ferris-wheel-in-london-4150', 'ride-through-the-streets-of-london-4263',
         'arriving-at-the-thames-river-port-4493', 'tower-bridge-in-london-during-sunset-4457']
SOURCE = 'https://support.londoneye.com/hc/en-us/articles/213233005-What-is-the-London-Eye'
HISTORY = 'https://www.londoneye.com/about-us/history/'


def contact(lang, path, labels, version, *, sample='Cabina 33', work='cabina-33', topic='editing', image=None):
    image = image or f'cabina-33-{lang}-card.webp'
    style = hashlib.sha1((Path(__file__).resolve().parents[1]/'styles.css').read_bytes()).hexdigest()[:8]
    schema = json.dumps({'@context': 'https://schema.org', '@type': 'ContactPage',
                         'name': labels['form']['title'], 'inLanguage': lang,
                         'url': 'https://signalfeed.dev'+labels['brief']},
                        ensure_ascii=False).replace('<', r'\u003c')
    f = labels['form']
    ui = {k: f[k] for k in ('subject', 'message', 'saved', 'missing', 'invalid',
                            'required', 'sending', 'error', 'complete')}
    ui['sample'] = sample
    messages = json.dumps(ui, ensure_ascii=False).replace('<', r'\u003c')
    return f'''<!doctype html>
<html lang="{lang}" data-private-request>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="origin">
<meta name="robots" content="noindex">
<title>{h(f['title'])} | SignalFeed.dev</title>
<link rel="canonical" href="https://signalfeed.dev{labels['brief']}">
<meta name="description" content="{h(f['intro'])}">
<link rel="icon" type="image/svg+xml" href="/assets/signalfeed-mark.svg?v=sf2">
<link rel="stylesheet" href="/styles.css?v={style}">
<link rel="stylesheet" href="{version('/assets/brand/identity.css')}">
<link rel="stylesheet" href="{version('/work/projet/projet.css')}">
<script src="/analytics.js?v=84c305d7" defer></script>
<link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png?v=sf2">
<meta property="og:title" content="{h(f['title'])} | SignalFeed.dev">
<meta property="og:description" content="{h(f['intro'])}">
<meta property="og:image" content="https://signalfeed.dev/work/media/{h(image)}">
<meta property="og:image:alt" content="{h(labels['share_alt'])}">
<script type="application/ld+json">{schema}</script>
<script id="messages" type="application/json">{messages}</script>
<script defer src="{version(ROOT+'request.js')}"></script>
</head>
<body>
<header><div class="frame">
<a href="/" aria-label="{h(labels['home'])}"><img class="sf-wordmark" src="/assets/brand/signalfeed.svg?v=sf2" width="160" height="27" alt="SignalFeed.dev"></a>
<a lang="en" hreflang="en" id="english" href="/request.html?service=other&amp;topic={h(topic)}&amp;work={h(work)}">English</a>
</div></header>
<main class="frame">
<a id="back" href="{path}"><span aria-hidden="true">←</span> {h(f['return'])}</a>
<h1>{h(f['headline'])}</h1>
<p id="intro">{h(f['intro'])}</p>
<form id="projet" method="post" hidden>
<label for="message">{h(f['label'])}</label>
<textarea rows="4" id="message" name="message" required maxlength="4000" aria-describedby="advice" placeholder="{h(f['hint'])}"></textarea>
<p id="advice">{h(f['notice'])}</p>
<label for="email">{h(f['email'])}</label>
<input id="email" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" required>
<label hidden>{h(f['web'])} <input name="website" type="text" autocomplete="off" tabindex="-1"></label>
<label class="consent"><input type="checkbox" name="consent" required><span>{h(f['consent'])}</span></label>
<button type="submit">{h(f['send'])} <span aria-hidden="true">→</span></button>
</form>
<p id="status" role="status" tabindex="-1">{h(f['fallback'])}</p>
<footer><a href="/privacy.html" hreflang="en" target="_blank" rel="noopener noreferrer">{h(f['privacy'])} <span aria-hidden="true">↗</span></a></footer>
</main>
</body>
</html>
'''


def film_content(d, lang, paths):
    media = '/work/media/'
    links = ' <span aria-hidden="true">/</span> '.join(
        f'<a lang="{code}" hreflang="{code}" href="{paths[code]}">{title}</a>'
        for code, title in LANGS.items() if code != lang)
    clips = ', '.join(f'<a href="https://mixkit.co/free-stock-video/{key}/" hreflang="en">{h(title)}</a>'
                      for key, title in zip(FILMS, d['clips']))
    text = ' '.join(h(cue.replace('\n', ' ')) for _, _, cue in d['cues'])
    return f'''<nav class="crumb" aria-label="{h(d['menu'])}"><a href="/work/" hreflang="en"><span aria-hidden="true">←</span> {h(d['back'])}</a> <span aria-hidden="true">/</span> {links}</nav>
<article class="study">
<div class="summary">
<p class="tag">{h(d['kind'])} · {h(d['note'])}</p>
<h1>{h(d['name'])}</h1>
<p class="line">{h(d['teaser'])}</p></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="720" height="1280" src="{media}cabina-33-{lang}.mp4" poster="{media}cabina-33-poster-{lang}.webp" aria-label="{h(d['name'])}. {h(d['length'])}" aria-describedby="story detail"><track kind="captions" srclang="{lang}" label="{LANGS[lang]}" src="{media}cabina-33-{lang}.vtt"></video>
</div><p class="duration">{h(d['length'])}</p></div>
<div class="response">
<p id="story">{h(d['story'])}</p>
<p id="detail">{h(d['detail'])}</p>
<div class="actions">
<details class="figures"><summary>{h(d['transcript'])}</summary><p>{text}</p></details>
<details class="figures"><summary>{h(d['credits'])}</summary>
<p>{h(d['credit'])}</p>
<p><a href="{SOURCE}" hreflang="en">{h(d['source'])}</a> · <a href="{HISTORY}" hreflang="en">{h(d['source2'])}</a></p>
<p>{h(d['footage'])} · {clips}</p></details></div>
<a class="project" href="{d['project']}">{h(d['quote'])} <span aria-hidden="true">→</span></a>
</div></article>'''


def build_captions(out, save):
    data = json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8'))
    for lang, d in data.items():
        base = f'cabina-33-{lang}'
        vtt = 'WEBVTT\n\n' + ''.join(
            f'00:00:{start} --> 00:00:{end}\n{caption}\n\n' for start, end, caption in d['cues'])
        save(out / 'media' / (base + '.vtt'), vtt.rstrip()+'\n')


def build_film(case, shell, out, save, english_brief, version, related):
    data = json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8'))
    paths = {k: ROOT + ('' if k == 'en' else k + '/') for k in LANGS}
    for lang, path in paths.items():
        d = {**case, **data[lang]}
        dest = out.parent / path.lstrip('/')
        d['brief'] = english_brief if lang == 'en' else path + d['slug'] + '/'
        if lang != 'en':
            save(dest / d['slug'] / 'index.html', contact(lang, path, d, version))
        d['project'] = d['brief']
        if lang == 'en':
            d['brief'] = '/request.html?service=other'
        base = f'cabina-33-{lang}'
        for asset in (base+'.mp4', base+'-card.webp', f'cabina-33-poster-{lang}.webp'):
            assert (out/'media'/asset).is_file(), asset
        html = film_content(d, lang, paths)
        if lang == 'en':
            html += f'''<section class="related" aria-labelledby="related-work">
<div class="next"><h2 id="related-work">Related work</h2><a href="/work/">View all work <span aria-hidden="true">→</span></a></div>
<div class="work-grid">{related}</div></section>'''
        page = shell(path, d['name']+' · '+d['kind'], d['description'], html,
                     base+'-card.webp', d['share_alt'], lang=lang, labels=d, languages=paths)
        save(dest / 'index.html', page)
