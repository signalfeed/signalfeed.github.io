"""Independent short cuts and matching written inquiries in the reader's language."""
from scripts.cabina import contact

ARROW = '<span aria-hidden="true">→</span>'
ES = '/work/on-mic/es/'
VI = '/work/cong-truong/vi/'
PAGES = (ES, VI)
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


FORM_VI = {
    'title': 'Yêu cầu báo giá dựng phim',
    'headline': 'Bạn muốn kể câu chuyện nào?',
    'intro': 'Bạn có những tư liệu nào, muốn phim dài bao lâu và dự kiến chiếu ngày nào? Tôi sẽ gửi báo giá và ngày giao phim qua email bằng tiếng Việt.',
    'label': 'Nội dung phim',
    'notice': 'Nếu có đường dẫn, hãy dùng đường dẫn công khai. Vui lòng không gửi dữ liệu cá nhân, thông tin sức khỏe hay tài liệu mật.',
    'email': 'Email nhận báo giá',
    'web': 'Trang web',
    'consent': 'Tôi đồng ý để SignalFeed lưu nội dung yêu cầu và địa chỉ email của tôi để trả lời yêu cầu này.',
    'send': 'Gửi yêu cầu',
    'fallback': 'Vui lòng bật JavaScript và tải lại trang. Nếu đã trao đổi qua email, bạn có thể trả lời email gần nhất.',
    'privacy': 'Chính sách quyền riêng tư (tiếng Anh)',
    'missing': 'Vui lòng nhập nội dung yêu cầu.',
    'invalid': 'Vui lòng nhập địa chỉ email hợp lệ.',
    'required': 'Vui lòng xác nhận đồng ý lưu nội dung và địa chỉ email trước khi gửi.',
    'sending': 'Đang gửi…',
    'complete': 'Tôi đã nhận được yêu cầu và sẽ trả lời qua email bằng tiếng Việt.',
    'error': 'Chưa thể xác nhận yêu cầu đã được gửi. Vui lòng lưu lại nội dung. Nếu đã trao đổi qua email, bạn có thể trả lời email gần nhất.',
    'subject': 'Báo giá dựng phim tổng kết năm',
    'saved': 'Đồng ý lưu nội dung và địa chỉ email.',
    'message': 'Nội dung',
    'return': 'Xem lại phim',
    'hint': 'Ví dụ, tôi có 30 ảnh và 5 phút video. Tôi muốn dựng một bộ phim dài 4 phút để chiếu trong tiệc tất niên.',
}


def build_vietnamese(shell, out, save, version):
    title = 'Một năm trên công trường'
    desc = 'Một nét mực trên bản vẽ nối liền với thanh thép trên cao. Đoạn phim mẫu dài 24 giây dành cho buổi tổng kết năm của một đơn vị giám sát thi công.'
    alt = 'Tòa nhà đang thi công nhìn từ trên cao, giữa những cần trục màu vàng.'
    poster = 'cong-truong.webp'
    labels = dict(brief=VI + 'request/', start='Nhận báo giá', skip='Xem phim',
                  home='Trang chủ SignalFeed.dev (tiếng Anh)', idea='Bạn đang chuẩn bị cho tiệc tất niên?',
                  more='Hãy cho tôi biết bạn có những hình ảnh nào và ngày dự kiến trình chiếu. Tôi sẽ gửi báo giá và hẹn ngày giao phim qua email.',
                  describe='Mô tả ý tưởng', share_alt=alt, form=FORM_VI)
    dest = out / 'cong-truong' / 'vi'
    save(dest / 'request' / 'index.html', contact('vi', VI, labels, version, sample=title, work='first-light', image=poster))
    body = f'''<nav class="crumb" aria-label="Phim khác">
<a href="/work/first-light/" hreflang="en"><span aria-hidden="true">←</span> Xem thêm một phim sự kiện (tiếng Anh)</a></nav>
<article class="study">
<div class="summary">
<p class="tag">Phim tổng kết năm · Dự án minh họa</p>
<h1>{title}</h1><p class="line">Từ nét mực trên giấy đến khung thép trên cao.</p></div>
<div class="stage"><div class="player">
<video controls playsinline preload="none" width="1920" height="1080" src="/work/media/cong-truong.mp4" poster="/work/media/{poster}" aria-label="Phim minh họa về giám sát thi công, dài 24 giây" aria-describedby="scene">
<track kind="captions" srclang="vi" label="Tiếng Việt" src="/work/media/cong-truong.vtt"></video>
</div><p class="duration">24 giây · Không âm thanh · 1920 × 1080</p></div>
<div class="response">
<p id="scene">Đến giây thứ 10, hãy nhìn vào đường kẻ màu vàng. Khi cảnh phim chuyển từ bản vẽ sang công trường, đường kẻ ấy nằm dọc theo một thanh thép.</p>
<p>Tôi dựng đoạn phim này để người ngồi ở cuối phòng tiệc vẫn theo được câu chuyện. Tôi giữ lời cảm ơn trên màn hình khi mặt trời lặn sau công trình.</p>
<div class="actions"><details class="figures"><summary>Nội dung phim</summary>
<p><strong>Giám sát thi công.</strong> Một năm trên công trường. Máy quay nhìn xuống những cần trục và các tầng nhà đang xây.</p>
<p><strong>Bản vẽ.</strong> Trên giấy, chỉ vài nét mực. Một bàn tay chỉ vào bản vẽ.</p>
<p><strong>Hiện trường.</strong> Ngẩng đầu lên, cả một khung thép. Đường kẻ vàng trùng với cạnh của thanh thép.</p>
<p><strong>Lời tri ân.</strong> Cảm ơn những người đã theo sát từng chi tiết.</p></details>
<details class="figures"><summary>Nguồn hình ảnh</summary>
<p>Đây là phim mẫu do SignalFeed tự thực hiện. Các cảnh quay được cấp phép từ Mixkit và minh họa nhiều công trường khác nhau.</p>
<p>Các trang nguồn bằng tiếng Anh</p>
<ul>
<li><a href="https://mixkit.co/free-stock-video/buildings-under-construction-aerial-view-4010/" hreflang="en" target="_blank" rel="noopener noreferrer">Công trường nhìn từ trên cao</a></li>
<li><a href="https://mixkit.co/free-stock-video/pointing-to-blueprints-1439/" hreflang="en" target="_blank" rel="noopener noreferrer">Đọc bản vẽ</a></li>
<li><a href="https://mixkit.co/free-stock-video/industrial-structure-built-with-metal-beams-40721/" hreflang="en" target="_blank" rel="noopener noreferrer">Kết cấu thép</a></li>
<li><a href="https://mixkit.co/free-stock-video/sunset-behind-a-building-under-construction-3971/" hreflang="en" target="_blank" rel="noopener noreferrer">Hoàng hôn sau công trình</a></li>
</ul></details></div>
<a class="project" href="{labels['brief']}">Nhận báo giá {ARROW}</a>
</div></article>'''
    save(dest / 'index.html', shell(VI, title + ' · Phim tổng kết năm', desc, body, poster, alt, lang='vi', labels=labels))


def build(shell, out, save, version):
    build_spanish(shell, out, save, version)
    build_vietnamese(shell, out, save, version)
