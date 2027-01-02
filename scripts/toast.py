"""Localized film, accessible text and a written project request for the recipe reel."""
from .cabina import contact
from .quarter_turn import german


KEY = 'drei-etagen'
NAME = 'Ein Toast. Drei Etagen.'
ROOT = '/work/' + KEY + '/'
LANGS = {'en': ROOT, 'de': ROOT + 'de/'}
CARD = 'drei-etagen-card.webp'
SHOTS = (
    ('woman-preparing-a-salad-with-avocado-43907', 'Avocado', 'Avocado'),
    ('preparing-a-slice-of-bread-with-avocado-and-vegetables-43922', 'Belegen', 'Assembly'),
    ('slice-of-bread-with-salad-on-a-plate-43927', 'Auf dem Teller', 'Plated toast'),
)


def credits(de=False):
    caption = 'Bild und Ton' if de else 'Footage and sound credits'
    source = 'Drei lizenzierte Aufnahmen von' if de else 'Three licensed clips from'
    credit = ('Schnitt, Illustration, Animation, Geräusche und Musik von SignalFeed.'
              if de else 'Editing, illustration, animation, sound effects and original music by SignalFeed.')
    clips = ' · '.join(
        f'<a href="https://mixkit.co/free-stock-video/{slug}/" hreflang="en" target="_blank" rel="noopener noreferrer">{local if de else english}</a>'
        for slug, local, english in SHOTS
    )
    return f'''<details class="figures"><summary>{caption}</summary>
<p>{source} <a href="https://mixkit.co/license/" hreflang="en" target="_blank" rel="noopener noreferrer">Mixkit</a>.</p>
<p>{clips}</p><p>{credit}</p></details>'''


def build(shell, out, save, version):
    dest = out / KEY / 'de'
    path = LANGS['de']
    labels = german()
    labels.update(brief=path + 'projekt/', share_alt='Neben einer kleinen Toastzeichnung liegt ein Toast mit Avocado, Rucola und Tomaten auf einem dunklen Teller.',
                  more='Schreiben Sie mir, was Sie vorhaben. Ich antworte auf Deutsch mit einem Preis und einem Liefertermin.')
    labels['form'].update(
        title='Videoschnitt anfragen', headline='Was möchten Sie aus Ihren Aufnahmen machen?',
        label='Ihr Videoprojekt', hint='Zum Beispiel vier kurze Rezeptvideos im Monat mit Texteinblendungen und Musik.',
        **{'return': 'Zurück zu „Ein Toast. Drei Etagen.“'})
    desc = 'In 16 Sekunden wächst ein Avocadotoast Schicht für Schicht. Bei jeder neuen Zutat bekommt auch die kleine Zeichnung oben rechts eine Etage dazu.'
    body = f'''<nav class="crumb" aria-label="Portfolio und Sprachen">
<a href="/work/" hreflang="en">Alle Arbeiten (EN)</a> <span aria-hidden="true">/</span>
<a lang="en" hreflang="en" href="{LANGS['en']}">English</a></nav>
<article class="study"><div class="summary">
<p class="tag">Videoschnitt für Rezept-Reels · Freie Arbeit</p>
<h1>{NAME}</h1><p class="line">Was wäre deine vierte Etage?</p></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="1080" height="1920" src="/work/media/drei-etagen.mp4" poster="/work/media/drei-etagen.webp" aria-label="Ein Toast. Drei Etagen. 16 Sekunden" aria-describedby="story detail" loop><track kind="captions" srclang="de" label="Deutsch" src="/work/media/drei-etagen-de.vtt"></video>
</div><p class="duration">16 Sekunden · Musik und Geräusche · 9:16</p></div>
<div class="response">
<p id="story">Erst liegt der fertige Toast auf dem Teller. Ein Schnitt, und die Scheibe brutzelt noch in der Pfanne. Dann kommen Avocado, Rucola und Tomaten dazu.</p>
<p id="detail">Mit jeder Zutat wächst auch der kleine Toast oben rechts. Für den Übergang zurück zum Anfang habe ich die Aufnahme vom fertigen Toast geteilt. Die erste Hälfte läuft am Schluss, die zweite gleich zu Beginn.</p>
<div class="actions">{credits(True)}</div>
<a class="project" href="{labels['brief']}">Videoschnitt anfragen <span aria-hidden="true">→</span></a>
</div></article>'''
    save(dest / 'index.html', shell(path, NAME + ' · Rezept-Reel', desc, body,
                                   CARD, labels['share_alt'], lang='de', labels=labels, languages=LANGS))
    save(dest / 'projekt' / 'index.html', contact(
        'de', path, labels, version, sample=NAME, work=KEY, image=CARD))
