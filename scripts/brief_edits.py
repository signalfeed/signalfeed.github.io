"""Independent short cuts and matching written inquiries in the reader's language."""
from scripts.cabina import contact

ARROW = '<span aria-hidden="true">→</span>'
ES = '/work/on-mic/es/'
PAGES = (ES,)
STYLES = """<style>
.summary h1 {font-size:clamp(2.25rem,7vw,3.9rem);line-height:1.08;text-wrap:balance}
.crumb {flex-wrap:wrap;gap:.4rem .6rem;font-size:.95rem}
.actions summary {cursor:pointer}
.response details a {overflow-wrap:anywhere}
</style>"""

FORM_ES = {
    'title': 'Pide un presupuesto para tu vídeo',
    'headline': '¿Qué quieres hacer con tu grabación?',
    'intro': 'Dime cuánto dura el material, dónde se verá el vídeo y para cuándo lo necesitas. Te responderé en español por correo con un precio y una fecha de entrega.',
    'label': 'Cuéntame tu idea',
    'notice': 'Si incluyes un enlace, usa solo material público. No envíes datos personales, información médica ni contenido confidencial.',
    'email': 'Correo para la respuesta',
    'web': 'Sitio web',
    'consent': 'Acepto que SignalFeed guarde mi mensaje y mi correo electrónico para responder a esta consulta.',
    'send': 'Enviar consulta',
    'fallback': 'Activa JavaScript y vuelve a cargar esta página. Si ya hemos hablado por correo, puedes responder al último mensaje.',
    'privacy': 'Política de privacidad (en inglés)',
    'missing': 'Escribe un mensaje antes de enviarlo.',
    'invalid': 'Introduce una dirección de correo válida.',
    'required': 'Acepta que se guarden tu mensaje y tu correo para poder enviar la consulta.',
    'sending': 'Enviando…',
    'complete': 'He recibido tu mensaje. Te responderé por correo en español.',
    'error': 'No he podido confirmar el envío. Guarda una copia de tu mensaje. Si ya hemos hablado por correo, responde al último mensaje.',
    'subject': 'Presupuesto para un vídeo en español',
    'saved': 'Permiso para guardar el mensaje y el correo electrónico.',
    'message': 'Mensaje',
    'return': 'Volver al vídeo',
    'hint': 'Por ejemplo, tengo ocho minutos de conversación y quiero un vídeo vertical de treinta segundos con subtítulos.',
}


def build_spanish(shell, out, save, version):
    title = '¿Quién se comió mi cena?'
    desc = 'Un vecino abre la nevera. Ana tiene otra teoría. Un corte de humor de 15 segundos con subtítulos en español, sonido y una ilustración original.'
    alt = 'Lucas habla con los auriculares puestos. Una etiqueta amarilla lo señala como primer sospechoso.'
    poster = 'sospechoso.webp'
    labels = dict(brief=ES + 'request/', start='Pedir presupuesto', skip='Ver el vídeo',
                  home='Inicio de SignalFeed.dev (en inglés)', idea='¿Tienes una grabación?',
                  more='Cuéntame qué te gustaría sacar de ella. Te enviaré un presupuesto y una fecha de entrega por correo.',
                  describe='Contar mi idea', share_alt=alt, form=FORM_ES)
    dest = out / 'on-mic' / 'es'
    save(dest / 'request' / 'index.html', contact('es', ES, labels, version, sample=title, work='on-mic', image=poster))
    body = f'''<nav class="crumb" aria-label="Otros montajes">
<a href="/work/on-mic/" hreflang="en"><span aria-hidden="true">←</span> Más cortes del pódcast (en inglés)</a></nav>
<article class="study">
<div class="summary">
<p class="tag">Humor · Muestra independiente</p>
<h1>{title}</h1><p class="line">Lucas acusa al vecino. Ana tiene otra teoría.</p></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="900" height="1600" src="/work/media/sospechoso.mp4" poster="/work/media/{poster}" aria-label="Vídeo de humor de 15 segundos con subtítulos en español" aria-describedby="scene">
<track kind="captions" srclang="es" label="Español" src="/work/media/sospechoso.vtt"></video>
</div><p class="duration">15 s · Audio en inglés · Subtítulos en español</p></div>
<div class="response">
<p id="scene">Fíjate en Ana a los nueve segundos. Lucas sigue hablando, pero ya se ve que ella va a decir algo.</p>
<p>Corté a su reacción justo antes de que lo interrumpiera. Dejé que se oyera la risa de los dos antes de enseñar la foto del sospechoso.</p>
<div class="actions"><details class="figures"><summary>Leer el diálogo en español</summary>
<p><strong>Lucas</strong> — Imagínate que tienes un vecino. Te abre la nevera y se come tu comida. Pues eso, el ejemplo del vecino pesado…</p>
<p><strong>Ana</strong> — ¿O tu gato? Podría ser tu gato.</p>
<p><strong>Lucas</strong> — O tu gato, también.</p>
<p>Se ríen. Aparece un gato con una espina de pescado en la boca. Un sello rojo dice «Caso cerrado».</p></details>
<details class="figures"><summary>Créditos y licencia</summary>
<p><a href="https://media.ccc.de/v/40c3-sendezentrum-110843-my-device-my-choice-a-live-podcast-about-device-neutrality" lang="en" hreflang="en" target="_blank" rel="noopener noreferrer">My Device, My Choice. A live podcast about Device Neutrality</a>. Software Freedom Podcast, con Dario Presutti, Ana Galan y Lucas Lasota. Sendezentrum, 40C3. <a href="https://creativecommons.org/licenses/by/4.0/deed.es" hreflang="es" target="_blank" rel="noopener noreferrer">Licencia CC BY 4.0</a>.</p>
<p>Para este ejercicio recorté y reencuadré la conversación, ajusté el color, adapté los subtítulos y añadí efectos de sonido y una ilustración. Es una muestra independiente de SignalFeed, sin vinculación con el programa.</p></details></div>
<a class="project" href="{labels['brief']}">Pedir presupuesto {ARROW}</a>
</div></article>'''
    save(dest / 'index.html', shell(ES, title + ' · Vídeo de humor', desc, body, poster, alt, lang='es', labels=labels))


def build(shell, out, save, version):
    build_spanish(shell, out, save, version)
