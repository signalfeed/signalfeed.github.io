"""Build the portfolio from the curated catalogue. Keep past URLs if a piece leaves the grid."""
from pathlib import Path
from html import escape as esc
from urllib.parse import urlencode, urlsplit
from scripts import brief_edits, editing_examples, film_id, films_ja, front_de, quarter_turn, rollwerk, side_note, toast, travel_tw
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'work'
SLUG = re.compile(r'[a-z][a-z0-9-]*')
TAGS = {'all':'All work','editing':'Video editing','design':'Design & motion','analysis':'Analysis','planning':'Strategy & planning','web':'Web & tools'}
# Keep the narrower collections available to people following earlier proposals.
FORMATS = {'brand':'Brand design','print':'Print','motion':'Motion'}
ARROW = '<span aria-hidden="true">↗</span>'
MARK = '<img class="sf-wordmark" src="/assets/brand/signalfeed.svg?v=sf2" width="176" height="27" alt="SignalFeed.dev">'
DOMAIN = 'https://signalfeed.dev'
BRIEF = '/request.html?service=other'
items = json.loads((ROOT/'scripts/selected_work.json').read_text(encoding='utf-8'))
cases = {x['id']:x for x in items}
# The published URLs of these French-language films also appear in proposals.
# Serve French HTML at the source URL, even without JavaScript or a locale header.
french = json.loads((ROOT/'scripts/work_fr.json').read_text(encoding='utf-8'))
localised = {k for k, t in french.items() if 'story' in t}

french_default = {'demi-jour', 'entracte'}

def suffix_for(key, lang):
    if key not in localised:
        return ''
    default = 'fr' if key in french_default else 'en'
    return '' if default == lang else lang+'/'

def french_brief(k):
    return '/work/projet/?work='+k

def save(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    if not path.exists() or path.read_text(encoding='utf-8') != data:
        path.write_text(data, encoding='utf-8')

def asset(name):
    return name if name.startswith('/') else '/work/media/'+name

def version(path):
    return path+'?v='+hashlib.sha256((ROOT/path.lstrip('/')).read_bytes()).hexdigest()[:10]

def validate():
    assert len(cases)==len(items)
    for k in localised:
        for field in ('target','image','second'):
            if field in french[k]:
                path = ROOT/asset(french[k][field]).lstrip('/')
                assert path.is_file() or (path/'index.html').is_file(), (k, field, path)
    for k,c in cases.items():
        tags=set(c['tags'].split())
        formats=set(c.get('formats','').split())
        assert SLUG.fullmatch(k) and tags and tags <= set(TAGS)-{'all'}
        assert formats <= set(FORMATS) and bool(formats)==('design' in tags)
        if 'flight_record' in c:
            assert k == 'time-in-space' and c['flight_record'] == 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4208/app.c.htm'
            assert not c.get('source') and not c.get('target')
        if 'source' in c:
            assert not c.get('target') and c.get('action')
            assert re.fullmatch(r'https://eta-publications\.lbl\.gov/publications/[a-z0-9-]+',c['source'])
        for field in ('image','alt','story','detail','kind','teaser','name'):
            assert c[field].strip()
        assert c.get('action') or c.get('film')
        related=c['related'].split()
        assert len(set(related))==len(related)==2 and k not in related
        assert all(r in cases and not cases[r].get('archive') for r in related)
        assert bool(c.get('share_image')) == bool(c.get('share_alt','').strip())
        for key in ('image','display_image','share_image','second','poster','captions','subtitles','target','other','emails','film','alternate','alternate_poster'):
            if key not in c: continue
            u=urlsplit(asset(c[key]))
            assert not u.scheme and not u.netloc and '..' not in u.path
            if key=='other' and re.fullmatch(r'/work/[a-z][a-z0-9-]*/',u.path):
                assert u.path.split('/')[2] in cases
                continue
            p=ROOT/u.path.lstrip('/')
            assert p.is_file() or (p/'index.html').is_file(), (k,p)
        assert (not c.get('film')) or (c.get('poster') and c.get('length'))
        if c.get('film'):
            assert len(c['frame'])==2 and all(type(n) is int and n>0 for n in c['frame'])
        assert (not c.get('second')) or c['caption']

def start(c):
    params={'service':'other'}
    if c.get('topic') in ('dashboard','pricing'):params['service']=c['topic']
    elif c.get('topic'):params['topic']=c['topic']
    params['work']=c['id']
    return '/request.html?'+esc(urlencode(params))

def shell(path, title, desc, content, image, alt, filtering=False, lang="en", bilingual="", labels=None, languages=None):
    url=DOMAIN+path
    styles_version=hashlib.sha1((ROOT/'styles.css').read_bytes()).hexdigest()[:8]
    # Only the After Dark artwork uses the italic face.
    display_font='Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600'
    if 'class="night-title"' in content:
        display_font='Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400;1,6..72,500'
    og=DOMAIN+asset(image)
    assert len(esc(desc)) <= 160
    schema = {'@context':'https://schema.org', '@type':'CollectionPage' if filtering else 'CreativeWork',
              'name':title, 'url':url, 'description':desc, 'image':og,
              'creator':{'@type':'Organization','name':'SignalFeed','url':DOMAIN+'/'}}
    fr = lang == 'fr'
    brief = french_brief(bilingual) if fr else BRIEF
    alternates = ''
    if labels:
        brief = labels['brief']
    if labels or languages:
        schema['inLanguage'] = lang
    if languages:
        alternates = ''.join(f'<link rel="alternate" hreflang="{code}" href="{DOMAIN}{link}">\n'
                             for code, link in {**languages, 'x-default': languages['en']}.items())
    if bilingual:
        schema['inLanguage'] = lang
        default = DOMAIN+'/work/'+bilingual+'/'
        alternates = ''.join(f'<link rel="alternate" hreflang="{code}" href="{link}">\n'
            for code, link in [('fr', default+suffix_for(bilingual,'fr')),
                               ('en', default+suffix_for(bilingual,'en')), ('x-default', default)])
    structured = json.dumps(schema, ensure_ascii=False).replace('<',r'<')
    script='<script src="'+version('/work/browse.js')+'" defer></script>' if filtering else ''
    locale_script = ''
    if bilingual and not fr and bilingual not in french_default:
        locale_script = f'<script src="{version("/work/language.js")}"></script>\n'
    if 'class="art art-woodway"' in content:
        script+=f'<link rel="stylesheet" href="{version("/work/woodway/poster.css")}">'
    if path in ('/work/cart-margin/', '/work/cash-timing/', '/work/day-rates/', '/work/open-night/', '/work/window-7/', '/work/ten-minute-gap/', '/work/side-b/', '/work/sixth-editor/'):
        script+=f'<link rel="stylesheet" href="{version(path+"model.css")}">\n<script defer src="{version(path+"model.js")}"></script>'
    if path in side_note.LANGS.values():
        script+=f'<link rel="stylesheet" href="{version("/work/side-note/sizes.css")}">'
    if bilingual == 'ecume':
        script+=f'<link rel="stylesheet" href="{version("/work/ecume/kit.css")}">\n<script src="{version("/work/ecume/kit.js")}" defer></script>'
    if path=='/work/midnight-shift/':
        script+=f'<link rel="stylesheet" href="{version(path+"cards.css")}">'
    if path=='/work/row-b/':
        script+=f'<link rel="stylesheet" href="{version(path+"seats.css")}">'
    if path in rollwerk.LANGS.values():
        script+=f'<link rel="stylesheet" href="{version(rollwerk.ROOT+"model.css")}">\n<script defer src="{version(rollwerk.ROOT+"model.js")}"></script>'
    if path == '/work/a-roll-of-color/':
        script+=f'<link rel="stylesheet" href="{version(path+"scenes.css")}">\n<script defer src="{version(path+"scenes.js")}"></script>\n'
    if path == '/work/on-mic/':
        script+=f'<link rel="stylesheet" href="{version("/work/on-mic/episode.css")}">\n<script defer src="{version("/work/on-mic/episode.js")}"></script>\n'
    if path == '/work/kite-brook/':
        script+=f'<link rel="stylesheet" href="{version("/work/kite-brook/check.css")}">\n'
    if path == '/work/giltleaf/':
        script+=f'<link rel="stylesheet" href="{version("/work/giltleaf/reader.css")}">\n'
    if path in ('/work/stillmere/', '/work/fold/', '/work/pocket-check/', '/work/giltleaf/'):
        controls = '/work/stillmere/' if path in ('/work/pocket-check/', '/work/giltleaf/') else path
        script+=f'<link rel="stylesheet" href="{version(controls+"cuts.css")}">\n<script defer src="{version(controls+"cuts.js")}"></script>'
    if bilingual=='lantern-quay' or path=='/work/lantern-quay/':
        pier='/work/lantern-quay/'
        script+=f'<link rel="stylesheet" href="{version(pier+"pier.css")}">\n<script defer src="{version(pier+"pier.js")}"></script>'
    actions = f'''<a class="project" href="{brief}">{esc(labels["start"]) if labels else "Votre projet" if fr else "Start a project"} <span aria-hidden="true">→</span></a>'''
    if path == '/work/alibi/':
        script += """<style>
.stage img { width: auto; margin-inline: auto; max-height: 88svh; }
@media (min-width: 901px) {
  .study { grid-template-columns: repeat(2, minmax(0, 1fr)); max-width: 67rem; margin-inline: auto; }
  .stage img { max-height: max(27rem, 100svh - 13rem); }
}
</style>"""
    if path in brief_edits.PAGES:
        script += brief_edits.STYLES
    if path == editing_examples.JA:
        script += editing_examples.AUDIO_STYLE
    if lang == film_id.LANG:
        script += film_id.STYLES
    if lang == films_ja.LANG:
        script += films_ja.STYLES
    if lang == travel_tw.LANG:
        script += """<style>
.summary h1,.sendoff h2{font-family:"Songti TC","Noto Serif CJK TC",serif;font-weight:700;line-height:1.2;letter-spacing:0;word-break:keep-all;font-size:clamp(1.65rem,8.65vw,3.3rem)}
.summary .line,.response p,.sendoff p,.tag,.duration{font-family:"PingFang TC",system-ui,sans-serif;letter-spacing:normal;line-height:1.76}
.summary .line{font-size:clamp(1.12rem,2.15vw,1.42rem);line-height:1.5}
.crumb{font-size:.91rem;gap:.35rem .72rem}
.sendoff h2{font-size:clamp(1.5rem,5.8vw,2.5rem)}
@media(min-width:761px) and (max-width:1040px){.summary h1{font-size:3.7vw}}
</style>"""
    if path == '/work/':
        actions = """<div class="booking">
<a class="project" href="/request.html">Start a project <span aria-hidden="true">→</span></a>
<a class="project btn-light" href="/request.html?mode=services">Choose services <span aria-hidden="true">↗</span></a>
</div>"""
        script += """<style>
.booking { display: flex; gap: 9px; }
.peek .tag { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .2rem .75rem; }
.runtime { white-space: nowrap; color: #116257; letter-spacing: .03em; }
.runtime span { font-family: var(--sans); font-size: .83em; }
@media (max-width: 680px) {
  .lead { padding-block: 1.75rem 1.1rem; gap: .55rem; }
  .lead p a:first-of-type { display: inline-block; }
  .filters { margin-bottom: 1.15rem; }
}
@media (max-width: 370px) {
  .filters { column-gap: .65rem; }
  .filters a { font-size: .85rem; }
}
.booking .project.btn-light { background: var(--signal); color: var(--ink); border: 1px solid var(--ink); }
@media (max-width: 680px) {
  .booking { width: 100%; }
  .booking .project { flex: 1 1 0; padding-inline: 5px; text-align: center; }
  .booking .project span { display: none; }
}
</style>"""
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{locale_script}<title>{esc(title)} | SignalFeed.dev</title>
<meta name="description" content="{esc(desc)}">
<meta name="theme-color" content="#f8f6f0">
<link rel="canonical" href="{url}">
{alternates}<script type="application/ld+json">{structured}</script>
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{esc(title)} | SignalFeed.dev">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:image" content="{esc(og)}">
<meta property="og:image:alt" content="{esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="/assets/signalfeed-mark.svg?v=sf2">
<link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png?v=sf2">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=JetBrains+Mono:wght@400;500&amp;family={display_font}&amp;display=swap">
<link rel="stylesheet" href="/styles.css?v={styles_version}">
<link rel="stylesheet" href="/assets/brand/identity.css?v=fef18434">
<link rel="stylesheet" href="{version('/work/work.css')}">
<script src="/analytics.js?v=84c305d7" defer></script>
{script}
</head>
<body class="showcase">
<a class="skip" href="#main">{esc(labels["skip"]) if labels else "Aller au contenu" if fr else "Skip to work"}</a>
<header class="topline"><div class="wrap">
<a class="sf-identity" href="/" aria-label="{esc(labels["home"]) if labels else "Accueil de SignalFeed.dev (en anglais)" if fr else "SignalFeed.dev home"}">{MARK}</a>
{actions}
</div></header>
<main class="wrap" tabindex="-1" id="main">
{content}
</main>
<footer class="sendoff"><div class="wrap">
<div><h2>{esc(labels["idea"]) if labels else "Une autre idée en tête ?" if fr else "Have something else in mind?"}</h2>
<p>{esc(labels["more"]) if labels else "Décrivez votre projet en français. Vous recevrez par écrit le détail de la prestation, son prix et la date de livraison." if fr else "Tell us what you need. We’ll confirm the scope, price and delivery date in writing."}</p></div>
<a class="project" href="{brief}">{esc(labels["describe"]) if labels else "Décrire mon projet" if fr else "Describe your project"} <span aria-hidden="true">→</span></a>
</div></footer>
</body>
</html>
'''

def shot(c, eager=False, detail=False):
    k=c['id']
    mode='eager' if eager else 'lazy'
    alt=esc(c['alt']) if detail else ''
    main=f'<img src="{asset(c["image"])}" alt="{alt}" loading="{mode}" decoding="async">'
    if detail and c.get('display_size'):
        width,height=c['display_size']
        src=asset(c.get('display_image',c['image']))
        return f'<img src="{src}" width="{width}" height="{height}" alt="{alt}" loading="{mode}" decoding="async">'
    if detail and k=='woodway':
        main=f'<img src="{esc(c["target"])}" alt="{esc(c["caption"])}" loading="eager" decoding="async">'
    if k in ('narrows','kitewake'):
        main+=f'<img src="{asset(c["second"])}" alt="{esc(c["caption"]) if detail else ""}" loading="{mode}" decoding="async">'
    if k=='after-dark':
        main+='<span class="night-title" aria-hidden="true">After <i>Dark</i></span>'
    if k=='packing':
        main+='<span class="lesson-title" aria-hidden="true">Ready to ship?</span>'
    return f'<div class="art art-{k}">{main}</div>'

def card(c, first=False, suffix='', gallery=False):
    runtime = ''
    if gallery and c.get('film'):
        seconds = c['length'].split(' · ')[0]
        runtime = f'<span class="runtime"><span aria-hidden="true">▶</span> {esc(seconds)}</span>'
    formats=f' data-formats="{c["formats"]}"' if c.get('formats') else ''
    return f'''<article class="piece" data-groups="{c['tags']}"{formats}>
<a class="peek" href="/work/{c['id']}/{suffix}">
{shot(c,first)}
<div class="tag">{esc(c['kind'])}{runtime}</div>
<h2>{esc(c['name'])} {ARROW}</h2>
<p>{esc(c['teaser'])}</p>
</a></article>'''

def index():
    bar=''.join(f'<a href="#{k}" data-group="{k}">{esc(name)}</a>' for k,name in TAGS.items())
    legacy=''.join(f'<span data-format="{k}" hidden>{esc(name)}</span>' for k,name in FORMATS.items())
    active=[c for c in items if not c.get('archive')]
    previews='\n'.join(card(c,n<2,gallery=True) for n,c in enumerate(active))
    intro=f'''<div class="lead">
<h1>Selected work.</h1>
<p>Independent projects with licensed footage, fictional briefs and public data. <br><a href="{BRIEF}">Bring your own idea</a> or <a data-ga-event="contra_portfolio_click" href="https://contra.com/signal_feed_tgrw4pbs/work" target="_blank" rel="noopener noreferrer">hire us on Contra for creative work</a>.</p>
</div>
<nav class="filters" aria-label="Filter portfolio" hidden>{bar}</nav>
<p class="format-note" id="format-note" hidden>{legacy}<a href="#design">Show all design &amp; motion <span aria-hidden="true">→</span></a></p>
<p class="sr-only" id="status" role="status" aria-atomic="true"></p>
<section class="work-grid" aria-label="Selected projects">
{previews}
</section>'''
    first=active[0]
    return shell('/work/','Selected work','Watch interview and event edits, compare two product ads or try a pricing tool. Explore SignalFeed’s video, design, analysis and web projects.',intro,first['image'],first['alt'],True)

INTERN_CREDITS = '''<p>Starring Alex Newman and Peter John Ross<br>Directed by Peter John Ross<br>Written by Alex Newman &amp; Peter John Ross<br>Produced by John Fromes<br>Cinematography by Scott Spears<br>Visual Effects by Joanne Fromes<br>Edited by SignalFeed</p>
<p>Special Thanks to SMALLRIG<br><a href="https://www.facebook.com/groups/SmallRigStudentSupportSociety">Join their student society</a></p>
<p>Shot on Location at Production Partners Media</p>
<p>#cinestudy #framelinestv<br><a href="https://cinestudy.org/">www.cinestudy.org</a></p>
<p>CINESTUDY is brought to you in part by STUDENT FILMMAKER MAGAZINE (www.studentfilmmakers.com), SmallRig (www.smallrig.com) and Sonnyboo.com</p>
<p>© Copyright Sonnyboo™ All Rights Reserved ®</p>'''


def case(c, lang='en'):
    k=c['id']
    fr=lang=='fr'
    if fr:
        c={**c, **french[k]}
    def related_card(key):
        if fr:
            return card({**cases[key], **french[key]}, suffix=suffix_for(key, 'fr'))
        return card(cases[key], suffix=suffix_for(key, 'en'))
    n=c['name']
    related='\n'.join(related_card(key) for key in c['related'].split())
    preview=shot(c,True,True)
    if c.get('film'):
        width,height=c['frame']
        tall=height>width
        loop=' loop' if c.get('loop') else ''
        track = ''
        if k == 'elevation':
            track = f'<track kind="captions" srclang="fr" label="Français" src="{esc(asset(c["captions"]))}">'
            if not fr:
                track += f'<track kind="subtitles" srclang="en" label="English" src="{esc(asset(c["subtitles"]))}" default>'
        elif k in ('a-ton-tour', 'et-derriere'):
            caption_label = 'Français' if fr else 'English'
            track = f'<track kind="captions" srclang="{lang}" label="{caption_label}" src="{esc(asset(c["captions"]))}">'
        elif c.get('captions'):
            track = f'<track kind="captions" srclang="en" label="English" src="{esc(asset(c["captions"]))}">'
        spoken_title = n if n.endswith(('?', '!', '.')) else n + '.'
        preview=f'''<div class="player{' tall' if tall else ''}">
<video controls playsinline preload="none" width="{width}" height="{height}" src="{asset(c['film'])}" poster="{asset(c['poster'])}" aria-label="{esc(spoken_title)} {esc(c['length'])}" aria-describedby="story detail"{loop}>{track}</video>
</div>'''
    if c.get('alternate'):
        buttons=[]
        first, second = c.get('openings', ('Question first', 'Answer first'))
        cut_label = c.get('opening_label', '10 seconds, silent.')
        for title,source,poster,current in (
            (first,c['film'],c['poster'],' aria-current="true"'),
            (second,c['alternate'],c['alternate_poster'],'')):
            buttons.append(f'<a href="{asset(source)}" data-poster="{asset(poster)}" data-label="{esc(n)}. {esc(title)}. {esc(cut_label)}"{current}>{esc(title)}</a>')
        preview='<div class="openings" role="group" aria-label="Play an opening">'+''.join(buttons)+'</div>'+preview
    proof=''
    label='Public rates, fictional purchase' if k=='day-rates' else 'Fictional example'
    if fr:
        label='Exemple fictif'
    if k in ('duck-pier', 'getting-there'):
        label = 'Independent study of public data'
    if k == 'milwaukee-sunset':
        label = 'Independent study of public data'
        proof = '''<details class="figures"><summary>Sunrise and sunset times</summary>
<table><caption>Downtown Milwaukee · January 2027 · CST</caption>
<thead><tr><th scope="col">Date</th><th scope="col">Sunrise</th><th scope="col">Sunset</th></tr></thead>
<tbody><tr><th scope="row">Jan 2</th><td>7:23 AM</td><td>4:28 PM</td></tr>
<tr><th scope="row">Jan 8</th><td>7:23 AM</td><td>4:34 PM</td></tr>
<tr><th scope="row">Jan 15</th><td>7:20 AM</td><td>4:42 PM</td></tr>
<tr><th scope="row">Jan 22</th><td>7:16 AM</td><td>4:51 PM</td></tr>
<tr><th scope="row">Jan 27</th><td>7:12 AM</td><td>4:57 PM</td></tr>
<tr><th scope="row">Jan 28</th><td>7:11 AM</td><td>4:59 PM</td></tr>
<tr><th scope="row">Jan 29</th><td>7:10 AM</td><td>5:00 PM</td></tr>
<tr><th scope="row">Jan 30</th><td>7:09 AM</td><td>5:01 PM</td></tr>
<tr><th scope="row">Jan 31</th><td>7:08 AM</td><td>5:03 PM</td></tr></tbody></table>
<p>Times shown to the nearest minute for 43.04° N, 87.91° W in Central Standard Time. The skyline is an illustration. Buildings and weather can change what you see.</p>
<p><a href="https://aa.usno.navy.mil/calculated/rstt/year?ID=AA&amp;year=2027&amp;task=0&amp;lat=43.04&amp;lon=-87.91&amp;label=Milwaukee&amp;tz=6.00&amp;tz_sign=-1&amp;submit=Get+Data" target="_blank" rel="noopener noreferrer">U.S. Naval Observatory annual table</a> · <a href="/work/media/milwaukee-january.csv" download>Download the nine dates with sources (CSV)</a></p></details>'''
    if k == 'flow-test':
        label = 'Independent edit'
        proof = '''<details class="figures"><summary>Check the two flow rates</summary>
<table><caption>Fictional test · Average flow per minute</caption>
<thead><tr><th scope="col">Tap</th><th scope="col">Pour</th><th scope="col">Time</th><th scope="col">Flow</th></tr></thead>
<tbody><tr><th scope="row">A</th><td>500 mL</td><td>40 s</td><td>750 mL/min</td></tr>
<tr><th scope="row">B</th><td>750 mL</td><td>50 s</td><td>900 mL/min</td></tr></tbody></table>
<p>Divide the volume by the number of seconds, then multiply by 60. Tap B delivers an extra 150 mL per minute. That’s 20% of tap A’s 750 mL.</p>
<p>Licensed footage from Mixkit, <a href="https://mixkit.co/free-stock-video/tap-turns-on-to-pour-water-seen-from-below-10334/" target="_blank" rel="noopener noreferrer">opening tap</a> and <a href="https://mixkit.co/free-stock-video/water-coming-out-of-a-tap-in-a-sink-3891/" target="_blank" rel="noopener noreferrer">closing tap</a>. Editing, illustration and sound design by SignalFeed.</p></details>'''
    if k == 'table-eleven':
        proof = f'''<details class="figures"><summary>Compare the two quotes</summary>
<table><caption>Eight seats per table · Fictional prices in US dollars</caption>
<thead><tr><th scope="col">Cost</th><th scope="col">80 guests</th><th scope="col">81 guests</th></tr></thead>
<tbody><tr><th scope="row">Dinner at $85 each</th><td>$6,800</td><td>$6,885</td></tr>
<tr><th scope="row">Tables at $240 each</th><td>$2,400</td><td>$2,640</td></tr>
<tr><th scope="row">Total</th><td>$9,200</td><td>$9,525</td></tr></tbody></table>
<p>Ten tables seat 80. The 81st guest adds one dinner and one table, including flowers and linen. Moving a few place cards gives Ben company without changing the bill.</p></details>
<a class="proof" href="/work/media/table-eleven-poster.webp">View the thumbnail {ARROW}</a>'''
    if k == films_ja.STAGE:
        proof = f'<a class="proof" href="{films_ja.path_for(k)}" lang="ja" hreflang="ja">日本語で見る {ARROW}</a>'
    if k == 'et-derriere':
        label = 'Montage indépendant' if fr else 'Independent edit'
        credits = 'Images et son' if fr else 'Footage and sound'
        material = 'Huit plans sous licence de Mixkit (liens en anglais)' if fr else 'Eight licensed shots from Mixkit'
        views = (('La cape', 'Les outils', 'Le regard', 'Les ciseaux', 'La nuque', 'La barbe', 'Les contours', 'Le miroir') if fr
                 else ('Cape', 'Tools', 'Expression', 'Scissors', 'Neckline', 'Beard', 'Edges', 'Mirror'))
        shots = (
            'barber-preparing-his-client-43220',
            'hairdressing-equipment-43231',
            'bearded-man-getting-a-haircut-43228',
            'barber-cutting-hair-with-scissors-and-comb-43232',
            'close-up-of-a-barber-working-43242',
            'barber-cutting-a-mans-beard-43227',
            'man-getting-a-beard-trim-43224',
            'barber-showing-the-haircut-to-his-client-43233',
        )
        links = ' · '.join(f'<a href="https://mixkit.co/free-stock-video/{slug}/" hreflang="en" target="_blank" rel="noopener noreferrer">{view}</a>' for slug, view in zip(shots, views))
        credit = ('Montage, étalonnage, titrage, bruitages et musique originale de SignalFeed.' if fr
                  else 'Editing, color, titles, sound effects and original music by SignalFeed.')
        proof = f'''<details class="figures"><summary>{credits}</summary>
<p>{material}</p><p>{links}</p>
<p>{credit}</p></details>'''
    if k == 'a-ton-tour':
        label = 'Montage indépendant' if fr else 'Independent edit'
        credits = 'Images et musique' if fr else 'Footage and music'
        material = 'Plans sous licence de Mixkit (liens en anglais)' if fr else 'Licensed footage from Mixkit'
        views = ('Premier danseur', 'Second danseur') if fr else ('First dancer', 'Second dancer')
        credit = ('Montage, étalonnage, titrage et musique originale de SignalFeed.' if fr
                  else 'Editing, color, titles and original music by SignalFeed.')
        proof = f'''<details class="figures"><summary>{credits}</summary>
<p>{material}</p>
<p><a href="https://mixkit.co/free-stock-video/feet-and-face-of-a-man-dancing-at-night-on-51311/" hreflang="en" target="_blank" rel="noopener noreferrer">{views[0]}</a> · <a href="https://mixkit.co/free-stock-video/talented-man-dancing-a-choreography-at-night-51317/" hreflang="en" target="_blank" rel="noopener noreferrer">{views[1]}</a></p>
<p>{credit}</p></details>'''
    if k == 'elevation':
        label = 'Montage indépendant' if fr else 'Independent edit'
        credits = 'Voix, images et musique' if fr else 'Reading, footage and music'
        reading = 'Lecture de Linda Olsen Fitak pour LibriVox' if fr else 'Read by Linda Olsen Fitak for LibriVox'
        source = 'Extrait du poème « Élévation » de Charles Baudelaire.' if fr else 'An excerpt from “Élévation” by Charles Baudelaire.'
        footage = 'Plans sous licence de Mixkit' if fr else 'Licensed footage from Mixkit'
        credit = ('Montage, animation, illustrations et musique originale de SignalFeed.' if fr
                  else 'Editing, animation, illustration, English subtitles and original music by SignalFeed.')
        shots = [
            ('hot-air-balloon-flying-over-the-fields-4051', 'Vue aérienne', 'Above the fields'),
            ('multicolored-hot-air-balloon-is-seen-from-below-4055', 'Ballon multicolore', 'Rainbow balloon'),
            ('orange-hot-air-balloon-flying-4056', 'Ballon orange', 'Orange balloon'),
            ('bottom-view-of-a-hot-air-balloon-4050', 'Intérieur de l’enveloppe', 'Inside the canopy'),
        ]
        links = ' · '.join(f'<a href="https://mixkit.co/free-stock-video/{slug}/" target="_blank" rel="noopener noreferrer">{title_fr if fr else title_en}</a>' for slug,title_fr,title_en in shots)
        proof = f'''<details class="figures"><summary>{credits}</summary>
<p>{source} <a href="https://librivox.org/les-fleurs-du-mal-by-charles-baudelaire/" target="_blank" rel="noopener noreferrer">{reading}</a> {'(piste 03, site en anglais)' if fr else '(track 03)'}.</p>
<p>{footage}{' (site en anglais)' if fr else ''}.</p>
<p>{links}</p><p>{credit}</p></details>'''
    if k == toast.KEY:
        label = 'Independent edit'
        proof = toast.credits()
    if k == 'before-we-go':
        label = 'Independent edit'
        proof = '''<details class="figures"><summary>Footage and music credits</summary>
<p>Six clips from <a href="https://mixkit.co/license/" target="_blank" rel="noopener noreferrer">Mixkit</a>, licensed for this demonstration.</p>
<p><a href="https://mixkit.co/free-stock-video/groom-adjusting-the-bow-tie-of-his-tuxedo-5185/" target="_blank" rel="noopener noreferrer">Bow tie</a> · <a href="https://mixkit.co/free-stock-video/case-with-engagement-or-promise-rings-5225/" target="_blank" rel="noopener noreferrer">Rings</a> · <a href="https://mixkit.co/free-stock-video/bouquets-of-flowers-carried-by-a-bride-at-her-wedding-5205/" target="_blank" rel="noopener noreferrer">Bouquet</a> · <a href="https://mixkit.co/free-stock-video/elegant-outdoor-wedding-table-5216/" target="_blank" rel="noopener noreferrer">Reception</a> · <a href="https://mixkit.co/free-stock-video/wedding-couple-hugging-in-a-garden-5187/" target="_blank" rel="noopener noreferrer">Embrace</a> · <a href="https://mixkit.co/free-stock-video/newlyweds-entering-their-wedding-car-5219/" target="_blank" rel="noopener noreferrer">Wedding car</a></p>
<p>Editing, title illustration, animation and original music by SignalFeed.</p></details>'''
    if k == 'first-light':
        label = 'Independent edit'
        proof = '''<details class="figures"><summary>Footage and music credits</summary>
<p>Licensed stock footage from Mixkit. The event is fictional.</p>
<p><a href="https://mixkit.co/free-stock-video/people-inflating-a-hot-air-balloon-4057/" target="_blank" rel="noopener noreferrer">Ground crew</a> · <a href="https://mixkit.co/free-stock-video/hot-air-balloon-and-fire-flames-4052/" target="_blank" rel="noopener noreferrer">Burner</a> · <a href="https://mixkit.co/free-stock-video/bottom-view-of-a-hot-air-balloon-4050/" target="_blank" rel="noopener noreferrer">Inside the canopy</a> · <a href="https://mixkit.co/free-stock-video/hot-air-balloon-rising-4054/" target="_blank" rel="noopener noreferrer">Liftoff</a> · <a href="https://mixkit.co/free-stock-video/orange-hot-air-balloon-flying-4056/" target="_blank" rel="noopener noreferrer">Orange balloon</a> · <a href="https://mixkit.co/free-stock-video/multicolored-hot-air-balloon-is-seen-from-below-4055/" target="_blank" rel="noopener noreferrer">Rainbow balloon</a> · <a href="https://mixkit.co/free-stock-video/hot-air-balloon-flying-over-the-fields-4051/" target="_blank" rel="noopener noreferrer">Above the fields</a></p>
<p>Editing, illustrations, sound design and original music by SignalFeed.</p></details>'''
    if k == 'out-for-coffee':
        label = 'Independent edit'
        proof = '''<details class="figures"><summary>Footage and music credits</summary>
<p>Licensed stock footage from Mixkit. The times are part of the story.</p>
<p><a href="https://mixkit.co/free-stock-video/latte-art-810/" target="_blank" rel="noopener noreferrer">Latte art</a> · <a href="https://mixkit.co/free-stock-video/ride-through-the-streets-of-london-4263/" target="_blank" rel="noopener noreferrer">London bus</a> · <a href="https://mixkit.co/free-stock-video/london-millennium-bridge-view-4299/" target="_blank" rel="noopener noreferrer">Millennium Bridge</a> · <a href="https://mixkit.co/free-stock-video/london-from-a-boat-on-the-river-thames-4499/" target="_blank" rel="noopener noreferrer">View from the Thames</a> · <a href="https://mixkit.co/free-stock-video/arriving-at-the-thames-river-port-4493/" target="_blank" rel="noopener noreferrer">At the pier</a> · <a href="https://mixkit.co/free-stock-video/large-ferris-wheel-in-london-4150/" target="_blank" rel="noopener noreferrer">London Eye</a> · <a href="https://mixkit.co/free-stock-video/tower-bridge-in-london-during-sunset-4457/" target="_blank" rel="noopener noreferrer">Tower Bridge</a></p>
<p>Editing, clock graphics and original music by SignalFeed.</p></details>'''
    if k == 'the-intern':
        label = 'Independent edit'
        proof = '''<details class="figures"><summary>Read the transcript</summary>
<p><strong>Interviewer</strong><br>Tell me about the Sonnyboo internship.</p>
<p><strong>Alex</strong><br>Well, I was, uh… I was at college and, you know… Things were going well, but it didn’t look like I was gonna get into grad school, so… Decided, you know, go for an internship and, uh… landed one up here in Ohio. Uh, very far away.</p>
<p><strong>Interviewer, interrupting</strong><br>Let’s… See, you’re dragging way too much.</p>
<p><strong>Alex</strong><br>Okay.</p>
<p><strong>Interviewer</strong><br>It’s… We’ve got to get quicker, shorter, solid sound bites.</p>
<p><strong>Alex</strong><br>Okay.</p>
<p><strong>On screen</strong><br>Same take. Shorter cut.</p>
<p><strong>Alex</strong><br>I was at college and things were going well, but it didn’t look like I was gonna get into grad school, so… decided, you know, go for an internship and landed one up here in Ohio.</p>
<p><a href="/work/media/the-intern.vtt" download>Download English captions (VTT)</a></p></details>
<details class="figures" id="film-credits"><summary>Film credits and footage</summary>
<p>This independent edit uses an improvised scene from <a href="https://cinestudy.org/2020/06/05/edit-challenge-mockumentary/">Cinestudy’s mockumentary challenge</a>. I edited the interview, mixed the dialogue and made the titles, illustrations and captions.</p>
''' + INTERN_CREDITS + '''</details>'''
    if k == 'front-row':
        label = 'Independent edit'
        proof = f'''<details class="figures"><summary>Footage and sound credits</summary>
<p><a href="https://www.nps.gov/grca/learn/photosmultimedia/b-roll_hd22.htm" target="_blank" rel="noopener noreferrer">Original footage {ARROW}</a> from Grand Canyon National Park, filmed by Blum, Wells and Wang for the National Park Service.</p>
<p><a href="https://freesound.org/people/Breviceps/sounds/573585/" target="_blank" rel="noopener noreferrer">River Rapids {ARROW}</a> recorded by Breviceps. Editing, color, titles and sound design by SignalFeed.</p></details>'''
    if c.get('flight_record'):
        label='Independent study of public records'
        proof=f'<a class="proof" href="{esc(c["flight_record"])}" target="_blank" rel="noopener noreferrer">{esc(c["action"])} {ARROW}</a>'
    if c.get('source'):
        label='Independent study of published estimates'
        rows=''.join(f'<tr><th scope="row">{esc(title)}</th><td>{value}</td></tr>' for title,value in c['values'])
        preview+=f'''<details class="figures">
<summary>Compare all five estimates</summary>
<table><caption>U.S. data center electricity use in 2030</caption>
<thead><tr><th scope="col">Scenario</th><th scope="col">TWh</th></tr></thead>
<tbody>{rows}</tbody></table>
</details>'''
        proof=f'<a class="proof" href="{esc(c["source"])}" target="_blank" rel="noopener noreferrer">{esc(c["action"])} {ARROW}</a>'
    if c.get('target'):
        preview = preview if c.get('film') else f'<a href="{esc(c["target"])}" aria-label="{esc(c["action"])}">{preview}</a>'
        proof=f'<a class="proof" href="{esc(c["target"])}">{esc(c["action"])} {ARROW}</a>'
    if k == 'fanfold':
        proof = '''<details class="figures" lang="pl">
<summary>Plakaty i animacje po polsku</summary>
<p><a class="proof" href="/work/media/signalfeed-festiwale-pl.pdf">Fanfold i Heron Song (PDF)</a></p>
<p>Dwa ostatnie występy na fikcyjnym festiwalu Wpół zaczynają się po północy. Jak pokazać na plakacie, o którą noc chodzi?</p>
<p><a class="proof" href="/work/media/wpol-pl.pdf">Wpół · plakat i program (PDF)</a></p>
<p><a class="proof" href="/work/media/wpol-pl.mp4">Wpół · animacja (8 s, MP4)</a></p>
</details>'''
    if k == 'lost-hours':
        proof += '''<details class="figures"><summary>Read the poem</summary>
<p><strong>The return fare</strong></p>
<p>I paid the man with an hour of sleep.<br>He tore it in two at the fold.<br>One half went into his coat.<br>The other I keep in a book.</p></details>'''
    if k == side_note.KEY:
        preview = side_note.preview('en', esc(c['alt']))
    if k == 'ecume':
        prompt = 'Essayez un pseudo' if fr else 'Try a player name'
        hint = '12 caractères maximum. Le pseudo reste sur cette page.' if fr else 'Up to 12 characters. The name stays on this page.'
        error = ('Utilisez des lettres, des chiffres, un espace, un point, un tiret ou un tiret bas. BRISELAME reste affiché.'
                 if fr else 'Use letters, numbers, a space, dot, hyphen or underscore. The preview shows BRISELAME.')
        back = 'Agrandir le dos' if fr else 'Zoom in on the back'
        front = 'Revoir le maillot' if fr else 'Show both sides'
        preview = f'''<div id="kit">
<div class="kit-photo" role="img" aria-label="{esc(c['alt'])}">
<img src="/work/media/ecume-fit.webp" width="2160" height="1230" alt="" decoding="async" fetchpriority="high">
<svg aria-hidden="true" viewBox="0 0 2160 1230" xmlns="http://www.w3.org/2000/svg">
<g transform="translate(1587.6 602.7) rotate(3.5) scale(1.168605 1.168649) translate(0 -288.5)" fill="#fff8dd" fill-rule="evenodd">
<g class="kit-name" transform="scale(.504909 .52)"><path transform="translate(-356.5)" d="M0 0H51L68 17V40L58 49L70 61V83L53 100H0ZM22 19V40H42L47 35V24L42 19ZM22 59V81H43L48 76V64L43 59Z"/><path transform="translate(-271.5)" d="M0 0H54L70 16V49L56 63L74 100H49L33 66H22V100H0ZM22 20V47H42L48 41V26L42 20Z"/><path transform="translate(-182.5)" d="M0 0H22V100H0Z"/><path transform="translate(-145.5)" d="M16 0H69L64 20H27L22 25V36L55 42L70 56V83L53 100H0L5 80H43L48 75V63L15 57L0 43V16Z"/><path transform="translate(-60.5)" d="M0 0H70L65 20H22V40H60V58H22V80H70L65 100H0Z"/><path transform="translate(24.5)" d="M0 0H22V80H62L57 100H0Z"/><path transform="translate(101.5)" d="M0 100L21 0H52L73 100H51L48 82H25L22 100ZM29 64H44L36 23Z"/><path transform="translate(189.5)" d="M0 0H23L41 47L59 0H82V100H61V43L46 81H36L21 43V100H0Z"/><path transform="translate(286.5)" d="M0 0H70L65 20H22V40H60V58H22V80H70L65 100H0Z"/></g></g></svg>
</div>
<div class="kit-controls" hidden>
<label for="kit-player">{prompt}</label>
<input id="kit-player" type="text" value="BRISELAME" maxlength="12" autocapitalize="characters" spellcheck="false" autocomplete="off" aria-describedby="kit-note kit-warning">
<p id="kit-note">{hint}</p>
<p hidden id="kit-warning" class="kit-error" role="alert">{error}</p>
<div class="kit-buttons">
<button type="button" data-tag="NAO">NAO</button>
<button type="button" data-tag="BRISELAME">BRISELAME</button>
<button type="button" class="kit-close" data-all="{front}" data-back="{back}" aria-pressed="false">{back}</button>
</div>
</div></div>'''
    if k == 'midnight-shift':
        label = 'Fictional publication, true story'
        slides = (
            ('Ball', 'December 31, 1907. A golden ball over Times Square. The first ball drop had a second light show.'),
            ('Bulb', 'A glowing bulb beside the figures. The ball was five feet across and weighed 700 pounds. Each of the 100 bulbs drew 25 watts.'),
            ('Hat', 'A top hat with 1908 in lights. At midnight waiters in nearby hotels lit up the new year on their hats with battery-powered bulbs.'),
        )
        preview = '<div class="night-cards" tabindex="0" role="region" aria-label="Three illustrated cards. Scroll across or use the links below.">'
        controls = '<nav class="night-controls" aria-label="Show a card">'
        for i, (name, alt) in enumerate(slides, 1):
            art = f'/work/media/midnight-{i}.webp'
            preview += f'<a id="card-{i}" href="{art}"><img width="1080" height="1350" src="{art}" alt="Card {i} of 3. {esc(alt)}"></a>'
            controls += f'<a href="#card-{i}">{i} · {name}</a>'
        preview += '</div>' + controls + '</nav>'
        proof = f'<a class="proof" href="https://www.timessquarenyc.org/nye/nye-history-times-square-ball" rel="noopener noreferrer" target="_blank">Read the Times Square Alliance history {ARROW}</a>'
    if k == 'extra-time':
        label = 'Independent study of public data'
        proof += '''<details class="figures"><summary>Check the numbers and the source</summary>
<table><caption>US daily averages in 2025, ages 15 and over</caption>
<thead><tr><th scope="col">Measure</th><th scope="col">Weekdays</th><th scope="col">Weekends and holidays</th></tr></thead>
<tbody><tr><th scope="row">Took part</th><td>25.1%</td><td>19.3%</td></tr>
<tr><th scope="row">Minutes per participant</th><td>81</td><td>111</td></tr>
<tr><th scope="row">Minutes per person</th><td>20.4</td><td>21.6</td></tr></tbody></table>
<p>The published averages for everyone differ by 0.02 hours. Multiply by 3,600 to get 72 seconds. The survey rounds hours to two decimal places, so the gap is approximate.</p>
<p>Only the main activity counts. These are estimates from different people. The figures cannot tell us why fewer people took part.</p>
<p><a href="https://www.bls.gov/news.release/archives/atus_06252026.pdf#page=11">US Bureau of Labor Statistics · 2025 American Time Use Survey · Table 2 (PDF)</a></p></details>'''
    if k == 'night-porter':
        proof += '''<details class="figures"><summary>Read a description of the panels</summary>
<p><strong>1.</strong> A light burns above an empty bench at a forest station. The rails vanish into fog.</p>
<p><strong>2.</strong> Close up, a pale tip lifts the wire handle clear of the iron hook.</p>
<p><strong>3.</strong> A white stag walks along the tracks. The lantern swings from an antler. The station behind it is dark.</p></details>'''
    if k == 'four-or-all':
        label = 'Independent study of public data'
        proof += '''<details class="figures"><summary>Check the figure and its source</summary>
<p>HubSpot reported average subscription revenue per customer of $11,578 in the third quarter of 2025 and $12,038 in the same quarter of 2026. The difference is $460, up 3.97%.</p>
<p>The company attributed the rise mainly to greater adoption of Professional and Enterprise subscriptions. Growth in lower-priced Starter subscriptions offset some of the increase.</p>
<p>Both groups of 100 are fictional. Only the $460 difference comes from the filing. The examples cannot tell us how many customers actually upgraded.</p>
<p><a href="https://www.sec.gov/Archives/edgar/data/1404655/000119312526447363/hubs-20260930.htm">HubSpot quarterly filing · September 30, 2026 · Search for “Average Subscription Revenue per Customer”</a></p></details>'''
    if k == 'quarter-light':
        label = 'Independent reel'
        proof += '''<details class="figures"><summary>How both examples get to 25%</summary>
<p><strong>Lens.</strong> The opening seen from the front of the fictional Bellwing 48 mm lens measures 24 mm at f/2 and 12 mm at f/4. A circle half as wide has a quarter of the area. With the same scene and exposure time, a quarter as much light passes through this ideal lens.</p>
<p><strong>Lamp.</strong> Double the distance from a point source and the beam spreads over four times the area. A sensor facing the lamp at the center of the beam reads 100 lux at one meter and 25 lux at two meters. The model assumes no other light.</p>
<p>The displays round the intermediate values. The two demonstrations use separate light sources.</p>
<p><a href="https://www.edmundoptics.com/knowledge-center/application-notes/imaging/lens-iris-aperture-setting/">Edmund Optics on aperture and light</a> · <a href="https://cie.co.at/eilv/912">International Commission on Illumination on distance and light</a></p></details>'''
    if k == 'follow-the-light':
        label = 'Independent reel'
    if k in ('four-crossings', 'light-bench'):
        label = 'Independent demonstration'
    if k == 'light-bench':
        proof += f'<a class="proof" href="https://cie.co.at/eilv/912" target="_blank" rel="noopener noreferrer">Check the inverse square law at the CIE {ARROW}</a>'
    if k in ('cart-margin', 'cash-timing', 'day-rates', 'open-night', 'window-7', 'ten-minute-gap', 'side-b'):
        preview=(ROOT/'scripts'/f'{k}.inc').read_text(encoding='utf-8').strip()
    if c.get('emails'):
        proof+=f'<a class="proof" href="{esc(c["emails"])}">Compare the two emails · PDF {ARROW}</a>'
    if k in ('pocket-post', 'bellwing-48'):
        proof += f'<a class="proof" lang="zh-Hans" hreflang="zh-Hans" type="video/mp4" href="/work/media/{k}-zh-cn.mp4">观看简体中文版 · MP4 {ARROW}</a>'
    if c.get('extra'):
        proof+=f'<a class="proof" href="{esc(c["other"])}">{esc(c["extra"])} {ARROW}</a>'
    if k == 'window-7':
        proof = f'<a class="proof" href="/work/media/window-7-lesson.pdf" type="application/pdf">Student sheet and teacher’s guide · PDF {ARROW}</a>' + proof
        proof += '''<details class="figures" id="lesson">
<summary>Read the 12-minute lesson here</summary>
<p><strong>Before you play.</strong> The diner has 16 buns, already paid for. It can buy one tray of six for $9 or skip the tray. Each extra burger uses one bun and brings in $3 after all other costs. Leftovers go to waste. With 20 orders, what would you do and why?</p>
<p><strong>Try four forecasts.</strong> Assume each forecast comes true. For 18, 19, 20 and 24 orders, count the extra sales and the unused buns from the tray. Multiply the extra sales by $3, then subtract $9. Decide whether to buy. Check each answer with the slider or use six counters. At 24 orders, how many customers still go without a burger if you buy the tray?</p>
<p><strong>Try a new price.</strong> Suppose the tray now costs $12. The slider still uses $9, so solve this one on paper. What’s the gain or loss at 20 orders? How many orders do you need to come out ahead?</p>
<details class="figures"><summary>Teacher’s guide and answers</summary>
<p><strong>Goal for ages 12 and up.</strong> Students identify the first order that makes buying worthwhile, explain why three extra sales just cover a $9 tray and test a change in price.</p>
<p><strong>First 2 minutes.</strong> Hide the slider. Ask students to predict on their own and then compare reasons in pairs.</p>
<p><strong>Next 5 minutes.</strong> One partner counts extra sales. The other tracks dollars. Swap after two forecasts.</p>
<p><strong>Next 3 minutes.</strong> Compare 19 orders with 20. What costs the same? If students count all 20 sales, ask how many burgers the diner could sell without the tray.</p>
<p><strong>Last 2 minutes.</strong> Have each student solve the new price question with a drawing, calculation or explanation.</p>
<table><caption>Buying one $9 tray compared with skipping it</caption>
<thead><tr><th scope="col">Orders</th><th scope="col">Extra sales</th><th scope="col">Buns left</th><th scope="col">Change</th></tr></thead>
<tbody>
<tr><th scope="row">18</th><td>2</td><td>4</td><td>−$3</td></tr>
<tr><th scope="row">19</th><td>3</td><td>3</td><td>$0</td></tr>
<tr><th scope="row">20</th><td>4</td><td>2</td><td>+$3</td></tr>
<tr><th scope="row">24</th><td>6</td><td>0</td><td>+$9</td></tr>
</tbody></table>
<p>Skip at 18. Either choice works at 19. Buy at 20 and 24. With 24 orders you can serve only 22, so two customers miss out.</p>
<p><strong>New price.</strong> Give one point for the tie at 20 orders (4 × $3 − $12 = $0) and one for the first gain at 21 orders (5 × $3 − $12 = +$3).</p>
</details></details>'''
    if c.get('length'):
        preview+=f'<p class="duration">{esc(c["length"])}</p>'
    companion=''
    if k=='sixth-editor':
        label='Public prices, fictional production'
        proof='<a class="proof" href="#calculator">Try the calculator ↓</a>'+proof
        companion=(ROOT/'scripts'/'sixth-editor.inc').read_text(encoding='utf-8').strip()
    elif k=='row-b':
        proof='<a class="proof" href="#articles">Read both articles ↓</a>'+proof
        companion='''<div class="detail-view row-b" id="articles">
<section aria-labelledby="reader-1">
<p class="tag">01 · Audience guide</p>
<h2 id="reader-1">Is someone sitting between us?</h2>
<p>You buy two tickets. You text your friend a screenshot. Three little dots appear, disappear, then come back.</p>
<p><strong>“Who’s in B6?”</strong></p>
<p>Somebody across the aisle, as it turns out. Your tickets say B5 and B7, and at this theater those seats share an armrest.</p>
<p>Stand at the back and face the stage. The odd numbers are on your left. The even numbers are on your right. Both sides count up as you move away from the center aisle. That puts B6 as far from the aisle as B5, on the opposite side.</p>
<p>If you’re on ticket duty, you can settle this before anyone texts you. Open the seating chart and tap the first seat. Then check the dot right beside it, in the same row. Look for an aisle, too.</p>
<p>Say one of you wants the aisle. B1 and B2 look like a perfect pair on paper. Pick those and you’ll be waving across the carpet. Try B1 and B3 instead.</p>
<p>Text your friend back. “We’re good. You bring the popcorn.”</p>
</section>
<section aria-labelledby="reader-2">
<p class="tag">02 · Box office notes</p>
<h2 id="reader-2">What’s the best seat for one?</h2>
<p>“Just one, please. Anywhere.”</p>
<p>The curtain goes up in two minutes. You’ve got three seats left at $18 apiece. B3, B5 and B7 sit side by side. Any one of them will do. The last two people in line want to sit together.</p>
<p>Give the first customer B5. Two seats are still for sale, but there’s no longer a pair. The couple leaves. You take in $18.</p>
<p>Rewind a minute. “How about B3? It’s one seat in from the aisle.” If the first customer says yes, the couple can take B5 and B7. Those three seats bring in $54. That’s an extra $36.</p>
<p>The difference depends on who turns up. Three people arriving alone could fill the row either way. And if the first person prefers B5, sell them B5.</p>
<p>Want to know how often it matters? Keep a tally of the pairs you turn away because the last seats are scattered. You won’t find those people in the sales report.</p>
</section>
<section class="row-b-try" aria-labelledby="row-b-question">
<h2 id="row-b-question">Which seat would you offer first?</h2>
<p>B7, B5 and B3 are the last seats available. Each costs $18. One person will take any seat. The last two will only buy seats together.</p>
<details name="offer"><summary>Offer B7</summary><p><strong>$54 for three tickets.</strong> B5 and B3 share an armrest. The pair takes them.</p></details>
<details name="offer"><summary>Offer B5</summary><p><strong>$18 for one ticket.</strong> B7 and B3 are now separated. The pair leaves.</p></details>
<details name="offer"><summary>Offer B3</summary><p><strong>$54 for three tickets.</strong> B7 and B5 share an armrest. The pair takes them.</p></details>
</section>
</div>
'''
    elif k=='woodway':
        companion=f'<img class="detail-view" loading="lazy" src="{asset(c["image"])}" alt="{esc(c["alt"])}">'
        label='Fictional brief'
    elif c.get('second') and k not in ('kitewake','narrows'):
        size = ' width="1600" height="910"' if k == 'kite-brook' else ''
        companion=f'<img class="detail-view"{size} loading="lazy" src="{asset(c["second"])}" alt="{esc(c["caption"])}">'
    elif k=='pricefold':
        companion=f'<img class="detail-view" loading="lazy" src="{asset(c["image"])}" alt="{esc(c["alt"])}">'
    play=''
    if k == 'giltleaf':
        preview = preview.replace('class="openings"', 'class="openings" id="both-cuts"', 1)
        proof = '''<a class="proof" href="#reader">Try the reader <span aria-hidden="true">↓</span></a>
<details class="figures"><summary>Read the two cuts</summary>
<p>One asks “Glitters or glisters?” The other asks “Is ‘glisters’ a typo?”</p>
<p>Both show the same reader. A tap on “Compare editions” reveals two versions of a line from Act 2, scene 7. MIT has “glitters” and the Folger Shakespeare Library has “glisters.” The films end with “Same play. Two editions. Compare the lines.”</p>
</details>'''
        play = '''<section class="study related" id="reader" aria-labelledby="read-title">
<div class="summary">
<p class="tag">Interactive example</p>
<h2 id="read-title">Try the reader</h2>
</div>
<div class="stage">
<div class="gilt" id="gilt-reader" aria-label="Giltleaf. An interactive comparison of two editions." role="group">
<div class="gilt-top"><span aria-hidden="true">✦</span> Giltleaf <span aria-hidden="true">✦</span></div>
<img src="/work/media/giltleaf-venice.svg" width="720" height="424" alt="An illustrated gondola glides under the arch of a bridge at sunset.">
<div class="gilt-page">
<div class="gilt-spot" aria-hidden="true"><svg width="36" height="36" viewBox="0 0 36 36" fill="none"><path d="M18 27C14 23 10 23 4 23V9C10 9 14 10 18 14C22 10 26 9 32 9V23C26 23 22 23 18 27ZM18 14V27M8 13C10 13 12 14 14 15M22 15L28 13M8 17C10 17 12 18 14 19M22 19L28 17" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
<details class="gilt-flip">
<summary><span class="gilt-go">Compare editions <b aria-hidden="true">→</b></span><span class="gilt-close"><b aria-hidden="true">←</b> Back to the line</span></summary>
<div class="gilt-both">
<div class="gilt-tag">MIT</div>
<div class="gilt-pair">“All that gli<mark>t</mark>ters is not gold”</div>
<div class="gilt-rule" aria-hidden="true">✦</div>
<div class="gilt-tag">Folger Shakespeare Library</div>
<div class="gilt-pair">“All that gli<mark>s</mark>ters is not gold”</div>
</div>
</details>
<div class="gilt-first">
<div class="gilt-tag">The Merchant of Venice</div>
<div class="gilt-saying">“All that <i>glitters</i><br> is not gold”</div>
<div class="gilt-meta">William Shakespeare</div>
<div class="gilt-place">MIT edition · Act 2, scene 7</div>
</div>
</div>
<div class="gilt-footer">Giltleaf <span aria-hidden="true">✦</span> A fictional reading app</div>
</div>
</div>
<div class="response">
<p>Choose “Compare editions” under the quote. The yellow marks pick out the two letters to look at.</p>
<p>Both lines come from the scroll inside the gold casket in Act 2, scene 7. Read the scene in each edition.</p>
<div class="actions">
<a class="proof" href="https://shakespeare.mit.edu/merchant/merchant.2.7.html" target="_blank" rel="noopener noreferrer">MIT · glitters <span aria-hidden="true">↗</span></a>
<a class="proof" href="https://www.folger.edu/explore/shakespeares-works/the-merchant-of-venice/read/2/7/" target="_blank" rel="noopener noreferrer">Folger · glisters <span aria-hidden="true">↗</span></a>
<a class="proof" href="#both-cuts">Back to the edits <span aria-hidden="true">↑</span></a>
</div>
</div>
</section>'''
    if k == 'foldmark':
        preview = preview.replace('class="player"', 'class="player" id="program"', 1)
        proof = '''<a class="proof" href="#beat">Watch the first vertical edit <span aria-hidden="true">↓</span></a>
<a class="proof" href="#investigative">Watch the second vertical edit <span aria-hidden="true">↓</span></a>
<details class="figures"><summary>Read the film</summary>
<p>Instrumental music accompanies two illustrated stories. There is no dialogue.</p>
<p><strong>Beat Reporting.</strong> The last train leaves at 11:40 PM. The shift ends at midnight, twenty minutes too late. How do you get home? Lucía Reyes wins for <em>The Last Train Home</em> in The Lantern Ledger.</p>
<p><strong>Investigative, small newsroom.</strong> On a street map, 27 trees line Bay Street and three line Clay Street, one block apart. Anita Okafor and Eli Moreno win for <em>Where the Shade Stops</em> in The Almanac Desk.</p>
<p>The Foldmark Prizes congratulate the winners.</p></details>'''
        play = f'''<section class="study related" id="beat" aria-labelledby="headline-beat">
<div class="summary">
<p class="tag">Beat Reporting · Vertical cut</p>
<div class="next"><h2 id="headline-beat">The Last Train Home</h2></div>
</div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="1080" height="1920" src="/work/media/foldmark-beat-vertical.mp4" poster="/work/media/foldmark-beat-vertical.webp" aria-label="Beat Reporting. A train leaves twenty minutes before a shift ends. Lucía Reyes of The Lantern Ledger wins for The Last Train Home." aria-describedby="beat-detail"><track kind="captions" srclang="en" label="English" src="/work/media/foldmark-beat.vtt"></video>
</div><p class="duration">24 seconds · Original music · 1080 × 1920</p></div>
<div class="response">
<p id="beat-detail">The train rolls out of the frame. I held on the empty tracks so you can picture what the workers see when they clock out.</p>
<p>In the vertical edit, the train runs between the two times. The final frame leaves time to read the headline, the byline and the paper’s name.</p>
<div class="actions">
<a class="proof" href="/work/media/foldmark-beat.mp4">Watch this award in widescreen <span aria-hidden="true">↗</span></a>
<a class="proof" href="#investigative">See the second award <span aria-hidden="true">↓</span></a>
</div>
</div>
</section>
<section class="study related" id="investigative" aria-labelledby="headline-investigative">
<div class="summary">
<p class="tag">Investigative · Vertical cut</p>
<div class="next"><h2 id="headline-investigative">Where the Shade Stops</h2></div>
</div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="1080" height="1920" src="/work/media/foldmark-investigative-vertical.mp4" poster="/work/media/foldmark-investigative-vertical.webp" aria-label="Investigative. A map compares 27 trees on Bay Street with three on Clay Street. Anita Okafor and Eli Moreno of The Almanac Desk win for Where the Shade Stops." aria-describedby="investigative-detail"><track kind="captions" srclang="en" label="English" src="/work/media/foldmark-investigative.vtt"></video>
</div><p class="duration">24 seconds · Original music · 1080 × 1920</p></div>
<div class="response">
<p id="investigative-detail">Bay Street has 27 trees. Clay Street, one block away, has three. You can count them on the map.</p>
<p>A center crop would cut off both ends of the block. I kept the whole map, moved the labels above and below it, and gave each reporter a line in the credits.</p>
<div class="actions">
<a class="proof" href="/work/media/foldmark-investigative.mp4">Watch this award in widescreen <span aria-hidden="true">↗</span></a>
<a class="proof" href="#program">Back to the full film <span aria-hidden="true">↑</span></a>
</div>
</div>
</section>'''
    if k == 'fold':
        proof = '<a class="proof" href="#films">Compare two 14-second ads <span aria-hidden="true">↓</span></a>' + proof
        play = (ROOT/'scripts'/'fold.inc').read_text(encoding='utf-8')
    if k == 'on-mic':
        label = 'Independent edit'
        preview = preview.replace('class="player tall"', 'class="player tall" id="phone"', 1)
        proof = '''<a class="proof" href="#episode">Listen to the podcast edit · 31 minutes ↓</a>
<a class="proof" href="#trailer">Watch The houseguest · 40-second trailer ↓</a>
<a class="proof" href="#router">Watch the router cut · 13 seconds ↓</a>
<a class="proof" href="/work/media/on-mic-phone-square.mp4" type="video/mp4">Watch the iPhone cut in square format ↗</a>
<details class="figures"><summary>Read the iPhone transcript</summary>
<p><strong>Lucas</strong> When Apple launched the iPhone in 2007, the iPhone came without an App Store. But then they realized that opening up their system for the contribution of third-party developers, well, they could benefit from network effects.</p>
<a href="/work/media/on-mic-phone.vtt" download>Download English captions (VTT)</a></details>
<a class="proof" href="#film-credits">Source and credits ↓</a>'''
        play = '''<section class="study related" id="router" aria-labelledby="router-title">
<div class="summary">
<p class="tag">On mic · The second cut</p>
<div class="next"><h2 id="router-title">Where’s my router?</h2></div></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="1080" height="1920" src="/work/media/on-mic-router.mp4" poster="/work/media/on-mic-router.webp" aria-label="Where’s my router? 13-second vertical podcast cut with English captions." aria-describedby="router-copy"><track kind="captions" srclang="en" label="English" src="/work/media/on-mic-router.vtt"></video>
</div><p class="duration">13 seconds · English dialogue and captions · 9:16</p></div>
<div class="response">
<p id="router-copy">Lucas jumps in from off camera. I kept the shot on Dario, changed the speaker label and let the router lights go out just before Dario asks where it is.</p>
<p>I set the type and framed each shot twice so the square versions keep both the speaker’s expression and the captions in view.</p>
<div class="actions">
<a class="proof" href="/work/media/on-mic-router-square.mp4" type="video/mp4">Watch the router cut in square format ↗</a>
<a class="proof" href="#phone">Back to the iPhone cut ↑</a>
<details class="figures"><summary>Read the router transcript</summary>
<p><strong>Dario</strong> We do forget about routers, you know, because they just sit in this cupboard and we forget, and they become super dusty.</p>
<p><strong>Lucas, off camera</strong> We just remember them when they are not working.</p>
<p><strong>Dario</strong> Exactly. “Where’s my router?”</p>
<p><strong>Off camera</strong> [Laughter] Yeah.</p>
<a href="/work/media/on-mic-router.vtt" download>Download English captions (VTT)</a></details>
<a class="proof" href="#trailer">Watch the podcast trailer ↓</a>
</div></div></section>
<section class="study related" id="trailer" aria-labelledby="trailer-title">
<div class="summary">
<p class="tag">On mic · Podcast trailer</p>
<div class="next"><h2 id="trailer-title">The houseguest</h2></div></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="900" height="1600" src="/work/media/houseguest.mp4" poster="/work/media/houseguest.webp" aria-label="The houseguest, a 40-second podcast trailer with English captions." aria-describedby="trailer-copy"><track kind="captions" srclang="en" label="English" src="/work/media/houseguest.vtt"></video>
</div><p class="duration">40 seconds · English dialogue and captions · 9:16</p></div>
<div class="response">
<p id="trailer-copy">The episode is about smartphones. I opened with a neighbor raiding the fridge.</p>
<p>When Ana interrupts, I let the music drop out. I kept the laugh, then cut to the apps Lucas is talking about. The front door becomes the phone screen.</p>
<div class="actions">
<details class="figures"><summary>Read the trailer transcript</summary>
<p><strong>Lucas</strong> Imagine that you have a neighbor. And this neighbor is a little bit weird, right? You invited him to your home, but then this person doesn’t want to leave. They open your refrigerator and they start eating your, your food. So this analogy of the, the boring neighbor…</p>
<p><strong>Ana</strong> Or your cat? It could be your cat.</p>
<p><strong>Lucas</strong> Or your cat as well. [Laughter]</p>
<p><strong>Lucas</strong> Think about the App Store. Think about the browser. Think about the search engine. We buy the devices, but then it’s very difficult to get rid of this strange behavior, right?</p>
<p><strong>On screen</strong> You bought the phone. Who has the keys?</p>
<a href="/work/media/houseguest.vtt" download>Download English captions (VTT)</a></details>
<a class="proof" href="#phone">Back to the first short ↑</a>
<details class="figures" id="film-credits"><summary>Source and credits</summary>
<p>Audio and video from the Software Freedom Podcast, <a href="https://media.ccc.de/v/40c3-sendezentrum-110843-my-device-my-choice-a-live-podcast-about-device-neutrality" target="_blank" rel="noopener noreferrer">My Device, My Choice. A live podcast about Device Neutrality</a>, with Dario Presutti, Ana Galan and Lucas Lasota. Recorded on the Sendezentrum stage at 40C3, December 2026. Source licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.</p>
<p>SignalFeed selected and shortened these excerpts, reframed and color corrected the shots, mixed the dialogue and added illustrations and captions. For the trailer, I rearranged parts of the conversation and added an original score and sound effects. This independent study has no affiliation with the speakers or producers.</p></details>
</div>
<a class="project" href="/request.html?service=other&amp;topic=editing&amp;work=on-mic">Get a trailer quote <span aria-hidden="true">→</span></a>
</div></section>
<script src="/work/the-intern/players.js" defer></script>
'''
        play += (ROOT / 'scripts' / 'on-mic-episode.inc').read_text(encoding='utf-8')
    if k == 'a-roll-of-color':
        label = 'Independent edit'
        proof = '''<details class="figures" id="film-credits"><summary>Photographs, reconstruction and sound</summary>
<p><a href="https://science.nasa.gov/resource/apollo-8s-iconic-earthrise/">Bill Anders, NASA</a> photographed Earth on December 24, 1968. The three exposures, in order, are <a href="https://eol.jsc.nasa.gov/DatabaseImages/ISD/highres/AS08/AS08-13-2329.JPG">AS08-13-2329</a>, <a href="https://eol.jsc.nasa.gov/DatabaseImages/ISD/highres/AS08/AS08-14-2383.JPG">AS08-14-2383</a> and <a href="https://eol.jsc.nasa.gov/DatabaseImages/ISD/highres/AS08/AS08-14-2384.JPG">AS08-14-2384</a>. The film uses cropped, aligned views.</p>
<p>Spacecraft and window views come from <a href="https://science.nasa.gov/svs/earthrise-the-45th-anniversary/">Ernie Wright (STC), NASA Scientific Visualization Studio</a>. The reconstruction uses imagery from NASA’s Lunar Reconnaissance Orbiter. Earth imagery by Reto Stöckli, NASA Goddard Space Flight Center.</p>
<p>The counter follows three minutes of the fourth orbit. After the three prints appear together, the view of the ground runs at five times normal speed. Read the <a href="https://apollojournals.org/afj/ap08fj/16day4_orbit4.html">Apollo 8 Flight Journal</a> for the crew’s own words.</p>
<p>SignalFeed created this independent educational edit, including the narration, illustrations, score and recreated shutter sounds. NASA did not commission or endorse it.</p>
<p><a href="/work/media/a-roll-of-color.vtt" download>Download English captions (VTT)</a></p></details>'''
        preview += '''<nav class="chapter-scenes" aria-label="Play a scene">
<p class="chapter-note">Hollow circles mark reconstructions and illustrations. An orange square marks each photograph.</p>
<div class="chapter-list">
<a href="/work/media/a-roll-of-color.mp4#t=80" data-seconds="80"><time datetime="PT80S">1:20</time>The roll begins</a>
<a href="/work/media/a-roll-of-color.mp4#t=163" data-seconds="163"><time datetime="PT163S">2:43</time>Black and white</a>
<a href="/work/media/a-roll-of-color.mp4#t=220" data-seconds="220"><time datetime="PT220S">3:40</time>First color frame</a>
<a href="/work/media/a-roll-of-color.mp4#t=270" data-seconds="270"><time datetime="PT270S">4:30</time>The crater clue</a>
</div>
<div role="status"></div></nav>'''
    if k == 'three-finishes':
        label = 'Independent edit'
        proof = '''<details class="figures"><summary>Footage and edit notes</summary>
<p>Pavel Danilyuk filmed all three plays. See the original clips on Pexels for the <a href="https://www.pexels.com/video/a-man-dunking-a-basketball-with-two-hands-5192148/">two-hand dunk</a>, the <a href="https://www.pexels.com/video/a-man-playing-basketball-in-a-court-5192155/">right-hand layup</a> and the <a href="https://www.pexels.com/video/a-man-shooting-a-basketball-by-a-reverse-layup-5192147/">reverse layup</a>.</p>
<p>The yellow triangle marks the player before each drive. The arrows sketch his route. At 0:30, three stills put the finishes side by side.</p>
<p>SignalFeed edited this practice footage independently. The player and filmmaker have no affiliation with SignalFeed.</p></details>'''
    if k == 'curva-do-farol':
        proof = '<a class="proof" href="/work/one-frame-ahead/">Watch the animated finish · 17 seconds <span aria-hidden="true">→</span></a>' + proof
    if k == 'print-run':
        proof = '''<a class="proof" href="#portrait">Try the 15-second quiz <span aria-hidden="true">↓</span></a>
<details class="figures"><summary>Check the lesson’s numbers</summary>
<table><caption>Total cost in US dollars</caption>
<thead><tr><th scope="col">Posters</th><th scope="col">Shop A</th><th scope="col">Shop B</th></tr></thead>
<tbody><tr><th scope="row">25</th><td>$100</td><td>$150</td></tr>
<tr><th scope="row">50</th><td>$200</td><td>$200</td></tr>
<tr><th scope="row">51</th><td>$204</td><td>$202</td></tr>
<tr><th scope="row">80</th><td>$320</td><td>$260</td></tr></tbody></table>
<p>Shop B saves $2 a copy on printing. It takes 50 copies to cover the $100 fee. At 51, B saves $2 overall. At 80, B saves $60.</p></details>'''
        play = '''<section class="study related" id="portrait" aria-labelledby="quiz-title">
<div class="summary">
<p class="tag">Print Run · Vertical quiz</p>
<div class="next"><h2 id="quiz-title">What if you only need 40?</h2></div></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="720" height="1280" src="/work/media/print-run-quiz.mp4" poster="/work/media/print-run-quiz.webp" aria-label="Print Run. A 15-second silent quiz on the cost of 40 posters." aria-describedby="quiz-story"></video>
</div><p class="duration">15 seconds · Silent · 9:16</p></div>
<div class="response">
<p id="quiz-story">Shop A still charges $4 a copy. Shop B still charges $2 a copy plus $100. Pick the cheaper shop before the four posters fill in.</p>
<p>I changed the order size for the vertical edit. Anyone who watched the lesson has to make a fresh choice.</p>
<div class="actions">
<details class="figures"><summary>Check your answer</summary><p>Shop A wins by $20. A charges $160. At B, the $80 print bill plus $100 for setup comes to $180.</p></details>
<a class="proof" href="#main">Back to the lesson <span aria-hidden="true">↑</span></a></div>
</div></section>
<script src="/work/the-intern/players.js" defer></script>
'''

    if k == 'the-intern':
        proof = '<a class="proof" href="#portrait">Watch the 11-second vertical cut <span aria-hidden="true">↓</span></a>' + proof
        play = '''<section class="study related" id="portrait" aria-labelledby="reel-title">
<div class="summary">
<p class="tag">The Intern · Vertical cut</p>
<div class="next"><h2 id="reel-title">What’s Plan B?</h2></div></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="720" height="1280" src="/work/media/intern-reel.mp4" poster="/work/media/intern-reel.webp" aria-label="What’s Plan B? The Intern, 11-second vertical cut with English captions."></video>
</div><p class="duration">11 seconds · English dialogue and captions · 9:16</p></div>
<div class="response">
<p>In the longer film, the interviewer gets the first word. Here, Alex does. I cut straight to his answer and put the question on screen.</p>
<p>I tightened the frame just as he looks down. The caption stays below his face so you can catch the glance even with the sound off.</p>
<p><a class="proof" href="#main">Watch the full interview edit <span aria-hidden="true">↑</span></a></p>
<p><a class="proof" href="/work/media/intern-reel.vtt" download>Download English captions (VTT)</a></p>
<p><a class="proof" href="#film-credits">Credits for both cuts <span aria-hidden="true">↑</span></a></p>
</div></section>
<script src="/work/the-intern/players.js" defer></script>
'''
    if k == 'window-seat':
        proof += '''<details class="figures"><summary>Footage and sound credits</summary>
<p>Both views are licensed from Mixkit. I matched the <a href="https://mixkit.co/free-stock-video/modern-living-room-with-wooden-furniture-3090/" target="_blank" rel="noopener noreferrer">shot through the glass</a> to a <a href="https://mixkit.co/free-stock-video/minimalist-room-with-wooden-furniture-3091/" target="_blank" rel="noopener noreferrer">closer view of the table</a>.</p>
<p>The street gets quieter as the door slides shut. Listen for a pencil as the seating plan appears. The three Mixkit effects are <a href="https://mixkit.co/free-sound-effects/city/" target="_blank" rel="noopener noreferrer">Urban park and traffic</a>, <a href="https://mixkit.co/free-sound-effects/slide/" target="_blank" rel="noopener noreferrer">Cupboard soft sliding door</a> and <a href="https://mixkit.co/free-sound-effects/write/" target="_blank" rel="noopener noreferrer">Short pencil writing</a>.</p></details>'''
    if k == 'ligne-d-or':
        jump = 'Voir le montage carré' if fr else 'Watch the square cut'
        heading = 'Plus de place pour le sillage' if fr else 'More room for the wake'
        title = 'Version carrée' if fr else 'Square cut'
        copy = ('Le carré laisse voir davantage de quai. J’amorce donc la transition plus tôt. À six secondes, je laisse plus de place au sillage blanc sur la droite.' if fr else
                'The square frame shows more of the pier, so I start the transition earlier. At six seconds, there’s more room on the right for the boat’s white wake.')
        length = '14 s · Sans son · 1:1' if fr else '14 seconds · Silent · 1:1'
        back = 'Revoir le montage vertical' if fr else 'Back to the vertical cut'
        source = 'Images sous licence de Mixkit (liens en anglais)' if fr else 'Licensed footage from Mixkit'
        views = ('Le port', 'La côte', 'Le sillage', 'Le coucher de soleil') if fr else ('Marina', 'Coast', 'Wake', 'Sunset')
        shots = (
            'panorama-of-a-tourist-port-full-of-boats-and-sailboats-40096',
            'ships-sailing-through-the-sea-around-an-archipelago-40078',
            'ship-leaving-a-coast-sailing-fast-through-the-sea-40071',
            'boats-and-motorboats-sailing-along-a-coastline-during-sunset-40074',
        )
        links = ' · '.join(f'<a href="https://mixkit.co/free-stock-video/{slug}/" hreflang="en" target="_blank" rel="noopener noreferrer">{view}</a>' for slug, view in zip(shots, views))
        proof = f'''<a class="proof" href="#square">{jump} <span aria-hidden="true">↓</span></a>
<details class="figures"><summary>{source}</summary><p>{links}</p></details>'''
        play = f'''<section class="study related" id="square" aria-labelledby="square-title">
<div class="summary"><p class="tag">{title}</p>
<div class="next"><h2 id="square-title">{heading}</h2></div></div>
<div class="stage"><div class="player">
<video controls playsinline preload="none" width="1080" height="1080" src="/work/media/ligne-or-square.mp4" poster="/work/media/ligne-or-square.webp" aria-label="Ligne d’or. {title}. {length}" aria-describedby="square-copy"></video>
</div><p class="duration">{length}</p></div>
<div class="response"><p id="square-copy">{copy}</p>
<p><a class="proof" href="#main">{back} <span aria-hidden="true">↑</span></a></p></div>
</section>
'''
    if k == 'entracte':
        jump = 'Voir la version verticale' if fr else 'Watch the vertical cut'
        label2 = 'Version suisse · Exemple fictif' if fr else 'Swiss edition · Fictional example'
        title2 = 'De la salle au téléphone' if fr else 'From cinema screen to phone'
        alt2 = 'Duo ciné. Format vertical, en francs suisses.' if fr else 'Duo ciné. Vertical menu in French with a price in Swiss francs.'
        length2 = '6 s · Boucle sans son · 1080 × 1920' if fr else '6 seconds · Silent loop · 1080 × 1920'
        body2 = ('Sur le téléphone, le gobelet et le pot de pop-corn passent au-dessus du prix. Même au sommet de leur course, les grains laissent le titre dégagé.' if fr else
                 'On a phone, the cup and popcorn tub sit above the price. Even at the top of each bounce, the kernels stay clear of the headline.')
        price2 = ('La même formule réunit 50 g de pop-corn salé et 33 cl de limonade. Le prix fictif de cette édition suisse est de 8,50 francs.' if fr else
                  'The same combo pairs 50 g of salted popcorn with 33 cl of lemonade. The fictional Swiss offer is CHF 8.50.')
        back = 'Revoir le menu horizontal' if fr else 'Back to the widescreen menu'
        proof = f'<a class="proof" href="#portrait">{jump} <span aria-hidden="true">↓</span></a>' + proof
        play = f'''<section class="study related" id="portrait" aria-labelledby="reel-title">
<div class="summary"><p class="tag">{label2}</p>
<div class="next"><h2 id="reel-title">{title2}</h2></div></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="1080" height="1920" src="/work/media/entracte-ch.mp4" poster="/work/media/entracte-ch.webp" aria-label="{alt2}" aria-describedby="portrait-copy portrait-price" loop></video>
</div><p class="duration">{length2}</p></div>
<div class="response">
<p id="portrait-copy">{body2}</p>
<p id="portrait-price">{price2}</p>
<p><a class="proof" href="#main">{back} <span aria-hidden="true">↑</span></a></p>
</div></section>
'''
    if k == 'kite-brook':
        proof = '<a class="proof" href="#check">Try the field exercise <span aria-hidden="true">↓</span></a>' + proof
        play = (ROOT / 'scripts' / 'kite-brook-check.inc').read_text(encoding='utf-8')
    if k=='lantern-quay':
        if not fr:
            proof=f'<a class="proof" href="/work/media/lantern-quay-map.pdf">Compare tide maps (PDF) {ARROW}</a>'+proof
        fragment='lantern-quay-fr.inc' if fr else 'lantern-quay.inc'
        play=(ROOT/'scripts'/fragment).read_text(encoding='utf-8').strip()+'\n'
        jump='Tenter le saut' if fr else 'Play the jump'
        proof=f'<a class="proof" href="#play" id="jump-link" hidden>{jump} <span aria-hidden="true">↓</span></a>'+proof
    path='/work/'+k+'/'
    topic=c['tags'].split()[0]
    crumb=f'<a href="/work/"><span aria-hidden="true">←</span> All work</a> <span aria-hidden="true">/</span> <a href="/work/#{topic}">{esc(TAGS[topic])}</a>'
    if fr:
        english=path+suffix_for(k,'en')+('' if k in french_default else '?lang=en')
        crumb=f'<a href="/work/" hreflang="en"><span aria-hidden="true">←</span> Réalisations (EN)</a> <span aria-hidden="true">/</span> <a lang="en" hreflang="en" href="{english}">English</a>'
    elif k in localised:
        crumb+=f' <span aria-hidden="true">/</span> <a lang="fr" hreflang="fr" href="{path}{suffix_for(k,"fr")}">Français</a>'
    languages = None
    if k == 'quarter-turn':
        languages = quarter_turn.LANGS
        crumb = '<a href="/work/"><span aria-hidden="true">←</span> All work</a> <span aria-hidden="true">/</span> ' + quarter_turn.switcher(lang)
    if k == toast.KEY:
        languages = toast.LANGS
        crumb += f' <span aria-hidden="true">/</span> <a lang="de" hreflang="de" href="{languages["de"]}">Deutsch</a>'
    if k == 'rollwerk':
        languages = rollwerk.LANGS
        preview = rollwerk.panel()
        crumb += f' <span aria-hidden="true">/</span> <a lang="de" hreflang="de" href="{languages["de"]}">Deutsch</a>'
    if k in travel_tw.FILMS:
        languages = travel_tw.languages(k)
        crumb += f' <span aria-hidden="true">/</span> <a lang="{travel_tw.LANG}" hreflang="{travel_tw.LANG}" href="{languages[travel_tw.LANG]}">繁體中文</a>'
        if 'de' in languages:
            crumb += f' <span aria-hidden="true">/</span> <a lang="de" hreflang="de" href="{languages["de"]}">Deutsch</a>'
    if k == side_note.KEY:
        languages = side_note.LANGS
        crumb += f' <span aria-hidden="true">/</span> <a lang="ja" hreflang="ja" href="{languages["ja"]}">日本語</a>'
    if k in films_ja.FILMS:
        languages = {**(languages or {'en': path}), films_ja.LANG: films_ja.path_for(k)}
        crumb += f' <span aria-hidden="true">/</span> <a lang="ja" hreflang="ja" href="{languages["ja"]}">日本語</a>'
    if k == 'the-intern':
        languages = {'en': '/work/the-intern/', 'fr': editing_examples.FR}
        crumb += f' <span aria-hidden="true">/</span> <a lang="fr" hreflang="fr" href="{editing_examples.FR}">Français</a>'
    if k == 'on-mic':
        crumb += f' <span aria-hidden="true">/</span> <a lang="ja" hreflang="ja" href="{editing_examples.JA}">音声編集（日本語）</a>'
        crumb += f' <span aria-hidden="true">/</span> <a lang="es" hreflang="es" href="{brief_edits.ES}">Humor en español</a>'
    if k == 'first-light':
        crumb += f' <span aria-hidden="true">/</span> <a lang="vi" hreflang="vi" href="{brief_edits.VI}">Phim tổng kết năm</a>'
    if k == film_id.WORK:
        crumb += f' <span aria-hidden="true">/</span> <a lang="id" hreflang="id" href="{languages["id"]}">Bahasa Indonesia</a>'
    if k == 'follow-the-light':
        languages = {'en': path, 'es': path+'es/'}
        crumb += f' <span aria-hidden="true">/</span> <a lang="es" hreflang="es" href="{languages["es"]}">Español</a>'
    path+=suffix_for(k,lang)
    intro=f'''<nav class="crumb" aria-label="Portfolio">{crumb}</nav>
<article class="study">
<div class="summary">
<p class="tag">{esc(c['kind'])} · {label}</p>
<h1>{esc(n)}</h1>
<p class="line">{esc(c['teaser'])}</p></div>
<div class="stage">{preview}</div>
<div class="response">
<p id="story">{esc(c['story'])}</p>
<p id="detail">{esc(c['detail'])}</p>
<div class="actions">{proof}</div>
<a class="project" href="{french_brief(k) if fr else start(c)}">{"Demander un devis" if fr else "Start with this example"} <span aria-hidden="true">→</span></a>
</div>
{companion}
</article>
{play}<section class="related" aria-labelledby="related-work"><div class="next"><h2 id="related-work">{"À découvrir aussi" if fr else "Related work"}</h2><a href="/work/">{"Toutes les réalisations (EN)" if fr else "View all work"} <span aria-hidden="true">→</span></a></div>
<div class="work-grid">{related}</div></section>'''
    img,alt=c.get('share_image',c['image']),c.get('share_alt',c['alt'])
    if img.endswith('.svg'):
        img,alt=('/assets/og/after-dark.jpg','After Dark podcast website') if k=='after-dark' else ('/assets/og/packing-example.jpg','Ready to ship? Interactive lesson')
    return shell(path,n+' · '+c['kind'],c['description'],intro,img,alt,lang=lang,bilingual=k if k in localised else '',languages=languages)

def spanish_reel(shell, out, save, version):
    # The end card is part of the film, so the Spanish edition uses its own master.
    from scripts.cabina import contact
    d = json.loads((ROOT/'scripts/cabina.json').read_text(encoding='utf-8'))['es']
    paths = {'en': '/work/follow-the-light/', 'es': '/work/follow-the-light/es/'}
    path = paths['es']
    d.update(brief=path+'proyecto/', share_alt='Una mariquita, un faro y un cangrejo con un farol.')
    d['form'].update({'return': 'Volver a Sigue la luz',
                      'hint': 'Por ejemplo, una animación de 15 segundos con la mascota de nuestra marca.'})
    thumb = 'follow-the-light.webp'
    form = contact('es', path, d, version, sample='Sigue la luz', work='follow-the-light',
                   topic='motion', image=thumb)
    dest = out/'follow-the-light'/'es'
    save(dest/'proyecto'/'index.html', form)
    body = f'''<nav class="crumb" aria-label="Idiomas y portafolio"><a href="/work/" hreflang="en"><span aria-hidden="true">←</span> Portafolio (EN)</a> <span aria-hidden="true">/</span> <a lang="en" hreflang="en" href="{paths['en']}">English</a></nav>
<article class="study">
<div class="summary">
<p class="tag">Animación de personajes en 2D · Proyecto personal</p>
<h1>Sigue la luz</h1>
<p class="line">No pierdas de vista el faro.</p></div>
<div class="stage"><div class="player">
<video controls playsinline preload="none" width="1280" height="720" src="/work/media/follow-the-light-es.mp4" poster="/work/media/{thumb}" aria-label="Sigue la luz. 18 segundos, sin sonido" aria-describedby="story detail"></video>
</div><p class="duration">18 segundos · Sin sonido</p></div>
<div class="response">
<p id="story">Una mariquita salta para atrapar un botón. Cae la noche. El farero enciende la luz y un cangrejo le responde con un destello.</p>
<p id="detail">Uní tres escenas que animé por separado. En el primer corte, la luna ocupa el lugar del sol. En el segundo, el faro se vuelve diminuto, pero sigue en el mismo punto de la pantalla.</p>
<div class="actions"><a class="proof" href="/work/cabina-33/es/">Ver otro montaje en español · Cabina 33 {ARROW}</a></div>
<a class="project" href="{d['brief']}">{esc(d['quote'])} <span aria-hidden="true">→</span></a>
</div>
</article>'''
    desc = 'Un botón, un faro y un pequeño cangrejo. Tres escenas se enlazan en una animación de 18 segundos sin diálogo.'
    page = shell(path, 'Sigue la luz · Animación de personajes en 2D', desc, body, thumb,
                 d['share_alt'], lang='es', labels=d, languages=paths)
    save(dest/'index.html', page)


def build():
    from scripts.cabina import build_captions, build_film
    build_captions(OUT, save)
    spanish_reel(shell, OUT, save, version)
    quarter_turn.build(shell, OUT, save, version)
    rollwerk.german(shell, OUT, save, version)
    travel_tw.build(shell, OUT, save, version)
    front_de.build(shell, OUT, save, version)
    toast.build(shell, OUT, save, version)
    films_ja.build(shell, OUT, save, version, travel_tw.languages)
    side_note.build(shell, OUT, save, version)
    film_id.build(shell, OUT, save, version, travel_tw.languages)
    brief_edits.build(shell, OUT, save, version)
    editing_examples.build(shell, OUT, save, version, INTERN_CREDITS)
    validate()
    save(OUT/'index.html',index())
    for k,c in cases.items():
        if k == 'cabina-33':
            related = '\n'.join(card(cases[key]) for key in c['related'].split())
            build_film(c, shell, OUT, save, start(c), version, related)
        elif k in localised:
            for lang in ('en','fr'):
                save(OUT/k/suffix_for(k,lang)/'index.html',case(c,lang))
        else:
            save(OUT/k/'index.html',case(c))
    # A few proposals link to a retired film. Keep the address useful without
    # publishing the old footage or silently attributing its credits to a new film.
    replacement = 'a-roll-of-color'
    updated = (OUT/replacement/'index.html').read_text(encoding='utf-8')
    updated = updated.replace('<head>', '<head>\n<meta name="robots" content="noindex">', 1)
    notice = ('<p class="duration">Watch the Edges has been retired. '
              f'<a href="/work/{replacement}/">Watch {esc(cases[replacement]["name"])}</a> below.</p>')
    updated = updated.replace('<nav class="crumb"', notice+'\n<nav class="crumb"', 1)
    save(OUT/'watch-the-edges'/'index.html', updated)
    refs={k:c['name']+' · '+c['kind'] for k,c in cases.items()}
    save(OUT/'references.js','// Generated by scripts/build_work.py\nwindow.sfWork = Object.freeze('+json.dumps(refs,indent=2,ensure_ascii=False)+');\n')
    # Curate in one place. Keep existing dates and older shared links intact.
    sitemap = ROOT/'sitemap.xml'
    xml = sitemap.read_text()
    assert xml.count('</urlset>') == 1
    for suffix in [url.removeprefix('/work/') for url in brief_edits.PAGES + editing_examples.PAGES] + [film_id.WORK+'/id/', side_note.KEY+'/ja/'] + [k+'/ja/' for k in films_ja.FILMS] + [k+'/'+travel_tw.SLUG+'/' for k in travel_tw.FILMS] + ['', 'cabina-33/es/', 'cabina-33/it/', 'follow-the-light/es/', 'quarter-turn/es/', 'quarter-turn/de/', 'rollwerk/de/', 'front-row/de/', toast.KEY+'/de/'] + [k+'/' for k in cases] + [k+('/en/' if k in french_default else '/fr/') for k in sorted(localised)]:
        loc = '<loc>'+DOMAIN+'/work/'+suffix+'</loc>'
        if loc not in xml:
            xml = xml.replace('</urlset>', '<url>'+loc+'</url>\n</urlset>')
    save(sitemap, xml)
    path=ROOT/'request.html'
    tag='<script defer src="'+version('/work/references.js')+'"></script>'
    original=path.read_text()
    original=re.sub(r'<script defer src="/work/references\.js[^"]*"></script>\n?', '',original)
    assert original.count('<script defer src="studio-entry.js')==1
    save(path,original.replace('<script defer src="studio-entry.js',tag+'\n<script defer src="studio-entry.js'))
    print('Portfolio:',len(cases),'stable case pages,',len(TAGS)-1,'collections.')
if __name__=='__main__':build()
