"""Spanish and German editions of the timer film and their matching enquiry forms."""
import json
from pathlib import Path

from .cabina import contact


ROOT = '/work/quarter-turn/'
LANGS = {'en': ROOT, 'es': ROOT + 'es/', 'de': ROOT + 'de/'}
NAMES = {'en': 'English', 'es': 'Español', 'de': 'Deutsch'}
POSTER = 'quarter-turn-poster.webp'
FINISHES = 'quarter-turn-finishes.webp'


def switcher(lang):
    return ' <span aria-hidden="true">/</span> '.join(
        f'<a lang="{code}" hreflang="{code}" href="{path}">{NAMES[code]}</a>'
        for code, path in LANGS.items() if lang != code
    )


def german():
    d = {
        'brief': ROOT + 'de/projekt/', 'home': 'SignalFeed.dev (Englisch)',
        'skip': 'Zum Inhalt', 'start': 'Projekt anfragen', 'idea': 'Eine andere Idee?',
        'more': 'Schreiben Sie uns, was Sie vorhaben. Wir schicken Ihnen ein Angebot mit Preis und Liefertermin.',
        'describe': 'Idee beschreiben',
        'share_alt': 'Ein elfenbeinfarbener Kurzzeitwecker mit einem orangefarbenen Drehknopf.',
        'form': {
            'headline': 'Was haben Sie vor?', 'title': 'Projekt anfragen',
            'intro': 'Ein paar Sätze genügen. Sie erhalten eine Antwort auf Deutsch per E-Mail.',
            'return': 'Zurück zu „Eine Vierteldrehung“', 'label': 'Was soll die Animation zeigen?',
            'hint': 'Zum Beispiel, wie sich die Höhe unserer Schreibtischlampe verstellen lässt.',
            'notice': 'Bitte nutzen Sie nur öffentliche Links. Lassen Sie vertrauliche Informationen, personenbezogene Daten und Gesundheitsdaten im Text weg.',
            'email': 'E-Mail-Adresse', 'web': 'Website',
            'consent': 'Ich bin damit einverstanden, dass SignalFeed meine Nachricht und meine E-Mail-Adresse speichert, um meine Anfrage zu beantworten.',
            'send': 'Anfrage senden',
            'fallback': 'Aktivieren Sie JavaScript und laden Sie die Seite erneut. Sie können auch direkt auf eine E-Mail von uns antworten.',
            'privacy': 'Datenschutz (Englisch)', 'missing': 'Beschreiben Sie kurz Ihr Vorhaben.',
            'invalid': 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
            'required': 'Bitte bestätigen Sie Ihre Einwilligung.', 'sending': 'Wird gesendet …',
            'complete': 'Ihre Anfrage ist eingegangen. Sie erhalten eine Antwort auf Deutsch per E-Mail.',
            'error': 'Der Versand ließ sich nicht bestätigen. Speichern Sie bitte Ihre Nachricht. Sie können auch direkt auf eine E-Mail von uns antworten.',
            'subject': 'Projektanfrage auf Deutsch', 'saved': 'Einwilligung zur Speicherung und Beantwortung erteilt.',
            'message': 'Nachricht'
        }
    }

    d['quote'] = 'Ähnliches Projekt anfragen'
    return d


def spanish():
    d = json.loads(Path(__file__).with_name('cabina.json').read_text(encoding='utf-8'))['es']
    d.update(brief=LANGS['es']+'proyecto/',
             share_alt='Un temporizador de color marfil con un mando naranja sobre una esfera azul oscuro.')
    d['form'].update({'return': 'Volver a Un cuarto de vuelta',
                      'label': '¿Qué te gustaría mostrar en la animación?',
                      'hint': 'Por ejemplo, cómo se ajusta la altura de nuestra lámpara de escritorio.'})
    return d


def build(shell, out, save, version):
    for lang, d in [('es', spanish()), ('de', german())]:
        if lang == 'es':
            crumb, collection = 'Idiomas y portafolio', 'Portafolio (EN)'
            project = 'Un cuarto de vuelta'
            kind = 'Producto en 3D'
            label, length = 'Ejemplo ficticio', '9 segundos · Sin sonido'
            line = '¿Cuánto tiempo marca un giro de 90 grados?'
            story = 'El primer plano muestra las estrías del mando. La cámara pasa a una vista cenital antes de que el mando gire del 00 al 15.'
            detail = 'Desde un lado, la marca parece quedar entre dos minutos. Desde arriba se ve que coincide con el 15. Para comparar los tres acabados de la imagen, dejé los tres mandos en cero y mantuve la misma iluminación.'
            alt = 'El mismo temporizador con el mando en naranja, turquesa y plateado.'
            desc = 'Un giro de 90 grados para programar 15 minutos. Animación de un temporizador ficticio en 3D y comparación de tres acabados.'
            compare = 'Ver los tres acabados'
        else:
            crumb, collection = 'Sprache und Portfolio', 'Alle Arbeiten (EN)'
            project = 'Eine Vierteldrehung'
            kind = '3D-Produktanimation'
            label, length = 'Fiktives Beispiel', '9 Sekunden · Ohne Ton'
            line = 'Wie viele Minuten entsprechen einer Drehung um 90 Grad?'
            story = 'Die Nahaufnahme zeigt die Rillen am Drehknopf. Bevor sich der Knopf von 00 auf 15 dreht, wechselt die Kamera in die Draufsicht.'
            detail = 'Von der Seite scheint die Markierung zwischen zwei Strichen zu stehen. Von oben sieht man, dass sie genau auf die 15 zeigt. Für den Vergleich der drei Oberflächen habe ich die Beleuchtung beibehalten und alle drei Knöpfe auf null gestellt.'
            alt = 'Derselbe Kurzzeitwecker mit einem Drehknopf in Orange, Türkis und Silber.'
            desc = 'Eine Drehung um 90 Grad für 15 Minuten. Neun Sekunden 3D-Animation und drei Oberflächen für einen fiktiven Kurzzeitwecker.'
            compare = 'Drei Oberflächen vergleichen'
        path = LANGS[lang]
        title = f'{project} · {kind}'
        page = f'''<nav class="crumb" aria-label="{crumb}"><a href="/work/" hreflang="en"><span aria-hidden="true">←</span> {collection}</a> <span aria-hidden="true">/</span> {switcher(lang)}</nav>
<article class="study">
<div class="summary"><p class="tag">{kind} · {label}</p>
<h1>{project}</h1><p class="line">{line}</p></div>
<div class="stage"><div class="player">
<video controls playsinline preload="none" width="1920" height="1080" src="/work/media/quarter-turn-{lang}.mp4" poster="/work/media/{POSTER}" aria-label="{project}. {length}" aria-describedby="story detail"></video>
</div><p class="duration">{length}</p></div>
<div class="response">
<p id="story">{story}</p><p id="detail">{detail}</p>
<div class="actions"><a class="proof" href="/work/media/{FINISHES}">{compare} <span aria-hidden="true">↗</span></a></div>
<a class="project" href="{d['brief']}">{d['quote']} <span aria-hidden="true">→</span></a>
</div><img class="detail-view" loading="lazy" src="/work/media/{FINISHES}" alt="{alt}">
</article>'''
        save(out/path.removeprefix('/work/')/'index.html',
             shell(path, title, desc, page, POSTER, d['share_alt'], lang=lang, labels=d, languages=LANGS))
        save(out/d['brief'].removeprefix('/work/')/'index.html',
             contact(lang, path, d, version, sample=project, work='quarter-turn', topic='motion', image=POSTER))
