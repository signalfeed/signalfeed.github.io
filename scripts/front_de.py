"""German cut of Front Row, including the written inquiry route."""
from .cabina import contact
from .quarter_turn import german
from .travel_tw import languages, RIVER_SOURCES


def build(shell, out, save, version):
    urls = languages('front-row')
    path = urls['de']
    image = 'erste-reihe.webp'
    dest = out / 'front-row' / 'de'
    labels = german()
    labels.update(brief=path + 'projekt/', share_alt='Vor dem Bug eines Schlauchboots liegt ein rotes Seil. Dahinter beginnt die Stromschnelle.',
                  more='Schreiben Sie mir, was Sie vorhaben. Ich antworte auf Deutsch mit einem Preis und einem Liefertermin.')
    labels['form'].update(
        title='Videoschnitt anfragen', headline='Was soll aus Ihren Aufnahmen werden?',
        label='Ihr Videoprojekt', hint='Zum Beispiel ein 20-Sekunden-Clip aus zwei Kameraperspektiven mit deutschen Texteinblendungen.',
        **{'return': 'Zurück zu „Erste Reihe“'})
    desc = 'Sechzehn Sekunden Wildwasser im Grand Canyon. Eine kleine Geschichte über die Platzwahl im Schlauchboot.'
    body = f'''<nav class="crumb" aria-label="Portfolio und Sprachen">
<a href="/work/" hreflang="en">Alle Arbeiten (EN)</a> <span aria-hidden="true">/</span>
<a lang="en" hreflang="en" href="{urls['en']}">English</a> <span aria-hidden="true">/</span>
<a lang="zh-Hant-TW" hreflang="zh-Hant-TW" href="{urls['zh-Hant-TW']}">繁體中文</a></nav>
<article class="study"><div class="summary">
<p class="tag">Videoschnitt · Freie Arbeit</p>
<h1>Erste Reihe</h1><p class="line">Elf Sekunden lang der beste Platz im Boot.</p></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="720" height="1280" src="/work/media/erste-reihe.mp4" poster="/work/media/erste-reihe.webp" aria-label="Erste Reihe, 16 Sekunden" aria-describedby="story detail"><track kind="captions" srclang="de" label="Deutsch" src="/work/media/erste-reihe.vtt"></video>
</div><p class="duration">16 Sekunden · Wassergeräusche · 9:16</p></div>
<div class="response">
<p id="story">„Ganz vorne sieht man alles.“ Erst das rote Seil am Bug, dann die Felswände des Grand Canyon. Und plötzlich nur noch Wasser.</p>
<p id="detail">Für den Hochformatschnitt habe ich zwei Aufnahmen im Querformat kombiniert. Als die Welle die Kamera trifft, wird aus dem Tosen ein dumpfes Blubbern. Erst wenn die Sicht wieder frei ist, kommt die Pointe.</p>
<div class="actions">
<details class="figures"><summary>Aufnahmen und Ton</summary>
<p>Die Aufnahmen stammen von Blum, Wells und Wang aus dem Grand Canyon National Park. Die Wassergeräusche hat Breviceps aufgenommen. Schnitt, Farbkorrektur, Text und Tongestaltung sind von SignalFeed.</p>
<p>Quellen auf Englisch<br><a href="{RIVER_SOURCES[0][1]}" hreflang="en" target="_blank" rel="noopener noreferrer">Aufnahmen des National Park Service</a> · <a href="{RIVER_SOURCES[1][1]}" hreflang="en" target="_blank" rel="noopener noreferrer">Tonaufnahme von Breviceps</a></p></details></div>
<a class="project" href="{labels['brief']}">Videoschnitt anfragen <span aria-hidden="true">→</span></a>
</div></article>'''
    save(dest / 'index.html', shell(path, 'Erste Reihe · Videoschnitt', desc, body,
                                   image, labels['share_alt'], lang='de', labels=labels, languages=urls))
    save(dest / 'projekt' / 'index.html', contact(
        'de', path, labels, version, sample='Erste Reihe', work='front-row', image=image))
