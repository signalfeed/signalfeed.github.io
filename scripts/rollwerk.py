"""Wire stock, consumption and an adjustable delivery time. No live inputs."""
from .cabina import contact

LINES = (('A', 540, 12), ('B', 300, 10), ('C', 900, 15))
TIMES = (20, 30, 35, 45, 50)
ROOT = '/work/rollwerk/'
LANGS = {'en': ROOT, 'de': ROOT + 'de/'}
IMAGE = 'rollwerk.webp'


def panel(de=False):
    def tr(en, german):
        return german if de else en

    label = tr('Delivery time', 'Lieferzeit')
    times = ''.join(f'<button type="button" data-min="{m}" aria-pressed="{str(m == 35).lower()}">08:{m}</button>'
                    for m in TIMES)
    line = tr('Line', 'Linie')
    desc = tr('Stock at 08:00', 'Bestand um 08:00 Uhr')
    rows = []
    for code, stock, rate in LINES:
        minutes = stock // rate
        end = '09:00' if minutes == 60 else f'08:{minutes}'
        gap = 35 * rate - stock
        status = tr(f'{gap} m short', f'{gap} m fehlen') if gap > 0 else tr(f'{-gap} m left', f'{-gap} m übrig')
        color = 'short' if gap > 0 else 'ok'
        rows.append(f"""<div class="rw-row" data-code="{code}" data-stock="{stock}" data-rate="{rate}" data-state="{color}">
<div class="rw-key"><strong>{line} {code}</strong><span>{stock} m · {rate} m/min</span></div>
<div class="rw-rail" style="--until:{minutes / 60 * 100:g}%" aria-hidden="true"><i></i><b></b></div>
<div class="rw-key"><span>{tr('Runs to', 'Reicht bis')} {end}</span><strong class="rw-left">{status}</strong></div>
</div>""")
    return f"""<section class="rw" aria-label="{tr('Wire stock by line', 'Drahtvorrat je Linie')}">
<div class="rw-tape" aria-hidden="true"></div>
<div class="rw-body">
<div class="rw-head"><div><span>{desc}</span>
<h2>{tr('Wire supply', 'Drahtvorrat')}</h2></div>
<svg width="82" height="58" viewBox="0 0 90 64" fill="none" aria-hidden="true">
<g transform="rotate(-12 45 32)" stroke="#082f3b" stroke-width="2"><ellipse cx="21" cy="32" rx="13" ry="25" fill="#81d8c6"/>
<path d="M20 11h46v42H20c-14 0-14-42 0-42Z" fill="#ff8250"/>
<path d="M25 12c-13 0-13 40 0 40m8-40c-13 0-13 40 0 40m8-40c-13 0-13 40 0 40m8-40c-13 0-13 40 0 40m8-40c-13 0-13 40 0 40" stroke="#9a361c"/>
<ellipse cx="65" cy="32" rx="15" ry="25" fill="#81d8c6"/><ellipse cx="65" cy="32" rx="7" ry="12" fill="#ffcd60"/>
<ellipse cx="65" cy="32" rx="3" ry="6" fill="#082f3b"/></g></svg></div>
<div id="rw-picker" hidden><span id="rw-time">{label}</span>
<div class="rw-buttons" role="group" aria-labelledby="rw-time">{times}</div></div>
<p id="rw-result" role="status" aria-atomic="true">{tr('By 08:35, line B will be 50 m short.', 'Bis 08:35 Uhr fehlen an Linie B 50 m.')}</p>
<div class="rw-clock" aria-hidden="true"><span>08:00</span><span>08:15</span><span>08:30</span><span>08:45</span><span>09:00</span></div>
{''.join(rows)}
<div class="rw-note"><i aria-hidden="true"></i>{tr('Delivery', 'Lieferung')} <span id="rw-eta">08:35</span>
<span class="rw-pattern" aria-hidden="true"></span>{tr('Shortfall', 'Fehlmenge')}</div>
</div></section>"""


def german(shell, out, save, version):
    d = {
        'brief': ROOT + 'de/projekt/', 'home': 'SignalFeed.dev (Englisch)',
        'skip': 'Zum Inhalt', 'start': 'Projekt anfragen', 'idea': 'Eine andere Idee?',
        'more': 'Schreiben Sie uns, was Sie vorhaben. Wir schicken Ihnen ein Angebot mit Preis und Liefertermin.',
        'describe': 'Idee beschreiben',
        'share_alt': 'Eine Drahtspule neben den Laufzeiten von drei Linien. Linie B hat nur bis 08:30 Uhr genug Draht.',
        'form': {
            'headline': 'Was haben Sie vor?', 'title': 'Projekt anfragen',
            'intro': 'Ein paar Sätze genügen. Sie erhalten eine Antwort auf Deutsch per E-Mail.',
            'return': 'Zurück zu Rollwerk', 'label': 'Was soll Ihre Übersicht zeigen?',
            'hint': 'Zum Beispiel, an welcher Maschine das Material zuerst knapp wird.',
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
    content = f"""<nav class="crumb" aria-label="Sprachwahl"><a lang="en" hreflang="en" href="{ROOT}">English</a> / Deutsch</nav>
<article class="study">
<div class="summary">
<p class="tag">Produktionsplanung · Fiktives Beispiel</p>
<h1>Rollwerk</h1>
<p class="line">Reicht der Draht bis zur nächsten Lieferung?</p></div>
<div class="stage">{panel(True)}</div>
<div class="response">
<p id="story">Um acht Uhr laufen drei Linien mit unterschiedlichen Drahtstärken. An Linie B reichen 300 Meter bei zehn Metern pro Minute genau bis 08:30 Uhr. Kommt die Lieferung erst um 08:35 Uhr, fehlen für diese fünf Minuten 50 Meter Draht.</p>
<p id="detail">Wählen Sie 08:50 Uhr. Jetzt fehlen auch an Linie A 60 Meter. Der Vorrat an Linie C hilft hier nicht weiter, denn der Draht hat die falsche Stärke.</p>
<p>Die Rechnung geht von konstantem Verbrauch aus. Der neue Draht steht bei Ankunft sofort bereit. Bei null Metern Rest bleibt kein Puffer.</p>
<div class="actions"><a class="proof" href="/work/media/rollwerk-de-sql.txt">Beispieldaten und SQL ansehen <span aria-hidden="true">↗</span></a></div>
<a class="project" href="{d['brief']}">Ähnliches Projekt anfragen <span aria-hidden="true">→</span></a></div></article>"""
    save(out/'rollwerk/de/index.html', shell(LANGS['de'], 'Rollwerk · Drahtvorrat je Linie',
         'Welche Linie braucht zuerst Nachschub? Verschieben Sie die Lieferung und sehen Sie, wie viele Meter Draht je Linie fehlen.',
         content, IMAGE, d['share_alt'], lang='de', labels=d, languages=LANGS))
    form = contact('de', LANGS['de'], d, version, sample='Rollwerk', work='rollwerk', topic='dashboard', image=IMAGE)
    save(out/'rollwerk/de/projekt/index.html', form.replace('service=other&amp;topic=dashboard', 'service=dashboard'))
