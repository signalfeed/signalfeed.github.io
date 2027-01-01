"""Traditional Chinese editions of two travel edits and their enquiry forms."""
from html import escape
from scripts.cabina import contact

LANG = 'zh-Hant-TW'
SLUG = 'zh-tw'
ARROW = '<span aria-hidden="true">→</span>'


def languages(key):
    base = f'/work/{key}/'
    urls = {'en': base, LANG: base + SLUG + '/'}
    if key == 'front-row':
        urls['de'] = base + 'de/'
    if key == 'out-for-coffee':
        urls['ja'] = base + 'ja/'
        urls['id'] = base + 'id/'
    return urls


FORM = {
    'title': '洽詢影片剪輯',
    'headline': '想剪一支什麼樣的影片？',
    'intro': '用幾句話介紹素材和想法就好。我會用繁體中文回信，和你確認剪輯內容、報價及交件日期。',
    'label': '影片需求',
    'hint': '例如，想把週末的越野跑剪成一支 30 秒的直式短片，保留腳步聲，加上繁體中文字幕。',
    'notice': '如需附上參考影片，請只提供公開連結。請勿填寫個人資料、醫療資訊或機密內容。',
    'email': '回信信箱',
    'web': '網站',
    'consent': '我同意 SignalFeed 儲存我的訊息和電子郵件地址，用於回覆這次詢問。',
    'send': '送出詢問',
    'fallback': '如果沒看到表單，請啟用 JavaScript 後重新整理網頁。若你已收到我的來信，也可以直接回信。',
    'privacy': '隱私權政策（英文）',
    'missing': '請簡單描述你的影片需求。',
    'invalid': '請填寫有效的電子郵件地址。',
    'required': '請先勾選同意儲存訊息和電子郵件地址，才能送出。',
    'sending': '傳送中…',
    'complete': '收到你的訊息了！我會用繁體中文回信。',
    'error': '目前無法確認是否送出，請先複製並保留訊息。如果已經收到我的來信，也可以直接回信。',
    'subject': '影片剪輯詢問（繁體中文）',
    'saved': '已同意儲存訊息和信箱以便回覆。',
    'message': '訊息',
}
RIVER_SOURCES = [
    ('大峽谷國家公園原始影像', 'https://www.nps.gov/grca/learn/photosmultimedia/b-roll_hd22.htm'),
    ('急流水聲', 'https://freesound.org/people/Breviceps/sounds/573585/'),
]
LONDON_SOURCES = [
    ('咖啡拉花', 'latte-art-810'),
    ('倫敦公車', 'ride-through-the-streets-of-london-4263'),
    ('千禧橋', 'london-millennium-bridge-view-4299'),
    ('泰晤士河', 'london-from-a-boat-on-the-river-thames-4499'),
    ('碼頭', 'arriving-at-the-thames-river-port-4493'),
    ('倫敦眼', 'large-ferris-wheel-in-london-4150'),
    ('倫敦塔橋', 'tower-bridge-in-london-during-sunset-4457'),
]
FILMS = {
    'front-row': {
        'name': '我要坐第一排', 'kind': '戶外', 'asset': 'first-row-tw',
        'description': '泛舟坐第一排，風景真的最好嗎？一支 16 秒的直式短片，用水聲和字幕說個小故事。',
        'tagline': '泛舟坐哪裡，風景最好？',
        'alt': '紅色纜繩搭在船頭，前方是科羅拉多河，片名寫著「我要坐第一排」。',
        'duration': '16 秒 · 水聲音效 · 直式 9:16',
        'story': '「坐這裡，看得最清楚。」接著，一陣水花打上來，整個峽谷都不見了。',
        'detail': '我把兩段橫式畫面剪成直式，留下船頭那條紅繩，讓人彷彿就坐在第一排。水聲最響的時候，我把它收成一陣悶響。等峽谷重新出現，才讓最後一句字幕上場。',
        'credit': '影像取自美國國家公園管理局，由 Blum、Wells 和 Wang 拍攝。急流水聲由 Breviceps 錄製。剪輯、調色、字卡與聲音設計由 SignalFeed 完成。第一人稱字幕是為短片創作的台詞。',
        'sources': RIVER_SOURCES,
        'other': 'out-for-coffee',
    },
    'out-for-coffee': {
        'name': '說好只喝杯咖啡', 'kind': '旅行', 'asset': 'coffee-tw',
        'description': '一杯咖啡、一趟公車，怎麼一轉眼就天黑了？一支 20 秒的倫敦直式短片，把半天的行程放進一只時鐘裡。',
        'tagline': '早上八點十二分。只喝一杯就回去。',
        'alt': '咖啡杯裡的牛奶正畫出弧線，畫面左下角的時鐘指向上午八點十二分。',
        'duration': '20 秒 · 原創配樂 · 直式 9:16',
        'story': '多坐一站，再走一小段，順便搭個船。等到倫敦塔橋亮起燈，怎麼又是八點十二分？',
        'detail': '我把時鐘留在同一個位置，讓觀眾自己發現時間過得有多快。畫面順著倫敦眼的圓弧，切到第二杯咖啡的杯緣。最後多留一拍，讓橋上的燈亮起來。',
        'credit': '七段影像均為 Mixkit 授權素材。片中行程與時間是為故事設計的。剪輯、時鐘動畫與原創配樂由 SignalFeed 完成。',
        'sources': [(name, f'https://mixkit.co/free-stock-video/{slug}/') for name, slug in LONDON_SOURCES],
        'other': 'front-row',
    },
}


def build(shell, out, save, version):
    for key, film in FILMS.items():
        urls = languages(key)
        ja_link = f' <span aria-hidden="true">/</span> <a lang="ja" hreflang="ja" href="{urls["ja"]}">日本語</a>' if 'ja' in urls else ''
        if 'de' in urls:
            ja_link += f' <span aria-hidden="true">/</span> <a lang="de" hreflang="de" href="{urls["de"]}">Deutsch</a>'
        if 'id' in urls:
            ja_link += f' <span aria-hidden="true">/</span> <a lang="id" hreflang="id" href="{urls["id"]}">Bahasa Indonesia</a>'
        path = urls[LANG]
        dest = out / key / SLUG
        name = film['name']
        image = film['asset'] + '.webp'
        media = '/work/media/' + film['asset']
        labels = dict(brief=path + 'request/', start='洽詢剪輯', skip='跳到作品',
                      home='SignalFeed.dev 首頁（英文）', idea='你想剪哪一段？',
                      more='告訴我素材有多長、想在哪裡播放。我會用繁體中文回信，確認內容、報價和交件日期。',
                      describe='寫下影片需求', share_alt=film['alt'],
                      form={**FORM, 'return': f'回到《{name}》'})
        save(dest / 'request' / 'index.html', contact(
            LANG, path, labels, version, sample=name, work=key, image=image))
        other = film['other']
        refs = ' · '.join(
            f'<a href="{escape(url)}" hreflang="en" target="_blank" rel="noopener noreferrer">{text}</a>'
            for text, url in film['sources'])
        body = f'''<nav class="crumb" aria-label="作品與語言"><a href="{languages(other)[LANG]}">看另一支短片《{FILMS[other]["name"]}》</a> <span aria-hidden="true">/</span> <a lang="en" hreflang="en" href="{urls['en']}">English</a>{ja_link}</nav>
<article class="study">
<div class="summary">
<p class="tag">{film['kind']}短片 · 獨立剪輯練習</p>
<h1>{name}</h1>
<p class="line">{film['tagline']}</p></div>
<div class="stage"><div class="player tall">
<video controls playsinline preload="none" width="720" height="1280" src="{media}.mp4" poster="{media}.webp" aria-label="《{name}》{film['duration']}" aria-describedby="story detail"><track kind="captions" srclang="{LANG}" label="繁體中文" src="{media}.vtt"></video>
</div><p class="duration">{film['duration']}</p></div>
<div class="response">
<p id="story">{film['story']}</p>
<p id="detail">{film['detail']}</p>
<div class="actions">
<a class="proof" href="{languages(other)[LANG]}">下一支短片《{FILMS[other]['name']}》 {ARROW}</a>
<details class="figures"><summary>素材來源與製作說明</summary>
<p>{film['credit']}</p><p>原始素材（英文）<br>{refs}</p></details></div>
<a class="project" href="{labels['brief']}">洽詢剪輯 {ARROW}</a>
</div>
</article>'''
        save(dest / 'index.html', shell(path, name + ' · 直式短片剪輯', film['description'], body,
                                        image, film['alt'], lang=LANG, labels=labels, languages=urls))
