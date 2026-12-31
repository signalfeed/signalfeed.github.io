"""Indonesian edition of the London vlog and written inquiry."""
from scripts.cabina import contact
from scripts.travel_tw import LONDON_SOURCES

LANG = 'id'
WORK = 'out-for-coffee'
PATH = f'/work/{WORK}/{LANG}/'
TITLE = 'Niatnya cuma ngopi'
ARROW = '<span aria-hidden="true">→</span>'
POSTER = 'coffee-id.webp'
DESCRIPTION = 'Dari kopi pagi sampai lampu Tower Bridge menyala. Vlog vertikal 20 detik tentang perjalanan sehari di London, dengan teks bahasa Indonesia.'
ALT = 'Susu membentuk pola di secangkir kopi. Di layar, jam menunjukkan pukul 08.12.'
STYLES = """<style>
:lang(id) .summary h1 {font-size:clamp(2.3rem,8vw,4rem);line-height:1.1;text-wrap:balance}
:lang(id) .crumb {flex-wrap:wrap;font-size:.92rem;gap:.45rem .65rem}
:lang(id) .actions summary {cursor:pointer}
</style>"""

FORM = {
    'title': 'Ceritakan ide video Anda',
    'headline': 'Video seperti apa yang Anda inginkan?',
    'intro': 'Sebutkan platform, durasi video, dan tenggatnya. Saya akan mengirimkan perkiraan biaya dan tanggal pengiriman lewat email dalam bahasa Indonesia.',
    'label': 'Ceritakan ide Anda',
    'notice': 'Cukup bagikan tautan yang bisa diakses publik. Jangan sertakan data pribadi, informasi medis, atau materi rahasia.',
    'email': 'Alamat email untuk balasan',
    'web': 'Situs web',
    'consent': 'Saya setuju SignalFeed menyimpan pesan dan alamat email saya untuk membalas pertanyaan ini.',
    'send': 'Kirim pesan',
    'fallback': 'Jika formulir tidak muncul, aktifkan JavaScript lalu muat ulang halaman ini. Jika kita sudah berkomunikasi lewat email, silakan balas email tersebut.',
    'privacy': 'Kebijakan privasi (bahasa Inggris)',
    'missing': 'Tuliskan pesan Anda terlebih dahulu.',
    'invalid': 'Masukkan alamat email yang valid.',
    'required': 'Sebelum mengirim, setujui penyimpanan pesan dan alamat email Anda.',
    'sending': 'Mengirim…',
    'complete': 'Pesan Anda sudah diterima. Saya akan membalas lewat email dalam bahasa Indonesia.',
    'error': 'Pengiriman belum bisa dikonfirmasi. Salin dan simpan pesan Anda. Jika kita sudah berkirim email, silakan balas email terakhir.',
    'subject': 'Permintaan penawaran video (bahasa Indonesia)',
    'saved': 'Izin menyimpan pesan dan alamat email telah diberikan.',
    'message': 'Pesan',
    'return': 'Kembali ke video',
    'hint': 'Misalnya, saya ingin merangkum rekaman liburan di ponsel menjadi vlog 30 detik dengan teks bahasa Indonesia.',
}


def build(shell, out, save, version, languages):
    labels = dict(brief=PATH + 'request/', start='Minta penawaran', skip='Lihat video',
                  home='Beranda SignalFeed.dev (bahasa Inggris)', idea='Punya ide untuk video?',
                  more='Ceritakan apa yang ingin Anda buat. Saya akan mengirimkan harga dan perkiraan waktu pengerjaan lewat email.',
                  describe='Ceritakan ide Anda', share_alt=ALT, form=FORM)
    dest = out / WORK / LANG
    urls = languages(WORK)
    save(dest / 'request' / 'index.html', contact(LANG, PATH, labels, version, sample=TITLE, work=WORK, image=POSTER))
    subjects = ('Seni latte', 'Bus London', 'Millennium Bridge', 'Dari Sungai Thames', 'Dermaga', 'London Eye', 'Tower Bridge')
    refs = ' · '.join(
        f'<a href="https://mixkit.co/free-stock-video/{slug}/" hreflang="en" target="_blank" rel="noopener noreferrer">{text}</a>'
        for text, (_, slug) in zip(subjects, LONDON_SOURCES, strict=True))
    choices = {'en': 'English', 'zh-Hant-TW': '繁體中文', 'ja': '日本語'}
    nav = ' <span aria-hidden="true">/</span> '.join(
        f'<a lang="{code}" hreflang="{code}" href="{urls[code]}">{text}</a>' for code, text in choices.items())
    body = f'''<nav class="crumb" aria-label="Pilihan bahasa">{nav}</nav>
<article class="study">
<div class="summary">
<p class="tag">Vlog perjalanan · Karya pribadi</p>
<h1>{TITLE}</h1>
<p class="line">Pukul 08.12, kopi pertama. Kok tahu-tahu sudah malam?</p></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="720" height="1280" src="/work/media/coffee-id.mp4" poster="/work/media/{POSTER}" aria-label="{TITLE}, 20 detik" aria-describedby="story detail"><track kind="captions" srclang="id" label="Bahasa Indonesia" src="/work/media/coffee-id.vtt"></video>
</div><p class="duration">20 detik · Musik orisinal · Vertikal 9:16</p></div>
<div class="response">
<p id="story">Awalnya cuma mau ngopi. Lalu naik bus satu halte, jalan sebentar, dan sekalian naik kapal. Saat lampu Tower Bridge menyala, jam sudah menunjukkan pukul 20.12.</p>
<p id="detail">Perhatikan lengkung London Eye saat berganti menjadi bibir cangkir. Saya membiarkan jam tetap di tempatnya supaya perjalanan 12 jam ini mudah diikuti dalam 20 detik.</p>
<div class="actions"><details class="figures"><summary>Tentang video ini</summary>
<p>Ketujuh klip digunakan dengan lisensi Mixkit. Urutan perjalanan dan waktunya dibuat untuk cerita ini. Penyuntingan, animasi jam, dan musik oleh SignalFeed.</p>
<p>Sumber video (bahasa Inggris)<br>{refs}</p></details></div>
<a class="project" href="{labels['brief']}">Minta penawaran {ARROW}</a>
</div></article>'''
    save(dest / 'index.html', shell(PATH, TITLE + ' · Vlog perjalanan', DESCRIPTION, body, POSTER,
                                   ALT, lang=LANG, labels=labels, languages=urls))
