"""Japanese film pages and project enquiries. English and Chinese paths stay canonical."""
from html import escape

from scripts.cabina import contact
from scripts.travel_tw import LONDON_SOURCES

LANG = 'ja'
ARROW = '<span aria-hidden="true">→</span>'
STAGE = 'turn-to-shine'
COFFEE = 'out-for-coffee'
STYLES = """<style>
:lang(ja) .summary h1,:lang(ja) .sendoff h2 {
  font-family:"Hiragino Mincho ProN","Yu Mincho",serif;
  font-size:clamp(1.75rem,7.4vw,3.35rem);font-weight:600;
  line-height:1.36;letter-spacing:.01em;text-wrap:balance;line-break:strict
}
:lang(ja) .summary .line,:lang(ja) .response p,:lang(ja) .sendoff p,:lang(ja) .tag,
:lang(ja) .duration,:lang(ja) .crumb {font-family:"Hiragino Sans","Yu Gothic",sans-serif;letter-spacing:normal;line-height:1.85;line-break:strict}
:lang(ja) .summary .line{font-size:clamp(1.1rem,2.3vw,1.45rem);line-height:1.6}
:lang(ja) .sendoff h2{font-size:clamp(1.4rem,4vw,2rem)}
:lang(ja) .tag,:lang(ja) .duration{font-size:.88rem}
:lang(ja) .crumb{flex-wrap:wrap;font-size:.9rem;gap:.4rem .7rem}
</style>"""

FORM = {
    'title': '動画制作のご相談',
    'headline': 'どんな動画を作りたいですか？',
    'intro': '作りたい動画の長さや用途、ご希望の納期をお聞かせください。お見積もりと納期を日本語でメールにてお知らせします。',
    'label': 'ご相談内容',
    'notice': '参考資料は公開されているリンクのみお送りください。個人情報、医療情報、機密情報は記入しないでください。',
    'email': '返信先メールアドレス',
    'web': 'ウェブサイト',
    'consent': 'お問い合わせへの返信のため、SignalFeed がメッセージとメールアドレスを保存することに同意します。',
    'send': '送信する',
    'fallback': 'フォームが表示されない場合は、JavaScript を有効にして再読み込みしてください。すでにメールでやり取りされている場合は、そのままご返信いただけます。',
    'privacy': 'プライバシーポリシー（英語）',
    'missing': 'ご相談内容を入力してください。',
    'invalid': '正しいメールアドレスを入力してください。',
    'required': '送信するには、メッセージとメールアドレスの保存に同意してください。',
    'sending': '送信中…',
    'complete': 'お問い合わせを受け付けました。日本語でメールにてご連絡します。',
    'error': '送信を確認できませんでした。メッセージをコピーして保存してください。すでにメールでやり取りされている場合は、そのままご返信いただけます。',
    'subject': '動画制作のお問い合わせ（日本語）',
    'saved': 'メッセージとメールアドレスの保存に同意済みです。',
    'message': 'ご相談内容',
}

FILMS = {
    STAGE: dict(
        name='光る番', kind='リリックビデオ', asset=STAGE, poster='turn-to-shine-poster.webp', width=1600, height=900,
        tagline='街の灯りが消えたら、今度は私が光る番。',
        description='星形のイヤリングから、最後の一文字へ。架空の歌手を描いた一枚のイラストと、音に合わせて動く日本語の歌詞で構成した11秒の映像です。',
        alt='赤いスポットライトを背にマイクに向かう歌手。左には「光る番」の文字と白い星。',
        duration='11秒・オリジナル音楽・横型 16:9',
        story='街の明かりが一つずつ消え、音が途切れます。暗がりに残るのは、耳元で光る小さな星。',
        detail='「私が」の下に引いた線の先から、星がイヤリングへと飛びます。8秒のところで音が弾けると、星は歌詞の最後に移り、句点の代わりに輝きます。',
        credit='架空の歌手を題材にした自主制作の映像です。イラストは一枚。歌詞の動きと光の演出を、歌の入っていないオリジナルの音楽に合わせました。',
        hint='例：3分の曲に合わせて、一枚のイラストと歌詞で動画を作りたいです。',
        other=COFFEE,
    ),
    COFFEE: dict(
        name='コーヒーだけのはずが', kind='ミニVlog', asset='coffee-ja', poster='coffee-ja.webp', width=720, height=1280,
        tagline='朝の8時12分。ちょっと一杯のつもりで出かけたら？',
        description='朝のコーヒーから夜のタワーブリッジまで、ロンドンの一日を20秒に。時計と日本語のテロップでつなぐ縦型のミニVlogです。',
        alt='ロンドンの朝。コーヒーカップにミルクを注ぐ映像に、午前8時12分の時計が重なる。',
        duration='20秒・オリジナル音楽・縦型 9:16',
        story='バスでひと駅、そこから歩いて、船にも乗って。タワーブリッジに明かりがともる頃、時計の針はまた8時12分を指しています。',
        detail='観覧車が回るシーンから、同じ丸い形のカップへ。時計の位置は変えずに、朝から夜までの12時間を20秒にまとめました。',
        credit='Mixkitのライセンスに基づき、7本の映像素材を使用しました。旅程と時刻は演出上の設定です。編集、時計のアニメーション、音楽はSignalFeedが制作しました。',
        hint='例：休日にスマホで撮った動画を30秒にまとめて、日本語のテロップを入れたいです。',
        other=STAGE,
    ),
}


def path_for(key):
    return f'/work/{key}/ja/'


def build(shell, out, save, version, other_languages):
    subjects = ('ラテアート', 'ロンドンのバス', 'ミレニアムブリッジ', 'テムズ川の船上', '船着き場', 'ロンドン・アイ', 'タワーブリッジ')
    for key, d in FILMS.items():
        path = path_for(key)
        name, other = d['name'], d['other']
        other_name = FILMS[other]['name']
        dest = out / key / LANG
        media = '/work/media/'
        urls = {**other_languages(key), LANG: path}
        labels = dict(brief=path + 'request/', start='制作のご相談', skip='作品を見る',
                      home='SignalFeed.dev ホーム（英語）', idea='動画制作のご相談',
                      more='動画の用途とご希望の長さをお知らせください。料金と納期を日本語でメールにてご案内します。',
                      describe='相談内容を書く', share_alt=d['alt'],
                      form={**FORM, 'return': f'「{name}」に戻る', 'hint': d['hint']})
        save(dest / 'request' / 'index.html', contact(
            LANG, path, labels, version, sample=name, work=key, image=d['poster']))
        sources = ''
        if key == COFFEE:
            refs = ' · '.join(
                f'<a href="https://mixkit.co/free-stock-video/{slug}/" hreflang="en" target="_blank" rel="noopener noreferrer">{text}</a>'
                for text, (_, slug) in zip(subjects, LONDON_SOURCES, strict=True))
            sources = f'<p>映像素材（英語）<br>{refs}</p>'
        links = ' '.join(f'<span aria-hidden="true">/</span> <a lang="{code}" hreflang="{code}" href="{escape(u)}">{"English" if code == "en" else "Bahasa Indonesia" if code == "id" else "繁體中文"}</a>' for code, u in urls.items() if code != LANG)
        size = ' tall' if d['height'] > d['width'] else ''
        body = f'''<nav class="crumb" aria-label="作品と言語"><a href="{path_for(other)}">「{other_name}」を見る</a> {links}</nav>
<article class="study">
<div class="summary">
<p class="tag">{d['kind']}・自主制作</p>
<h1>{name}</h1>
<p class="line">{d['tagline']}</p></div>
<div class="stage"><div class="player{size}">
<video controls playsinline preload="none" width="{d['width']}" height="{d['height']}" src="{media}{d['asset']}.mp4" poster="{media}{d['poster']}" aria-label="「{name}」 {d['duration']}" aria-describedby="story detail"><track kind="captions" srclang="ja" label="日本語" src="{media}{d['asset']}.vtt"></video>
</div><p class="duration">{d['duration']}</p></div>
<div class="response">
<p id="story">{d['story']}</p>
<p id="detail">{d['detail']}</p>
<div class="actions">
<a class="proof" href="{path_for(other)}">「{other_name}」を見る {ARROW}</a>
<details class="figures"><summary>制作について</summary>
<p>{d['credit']}</p>{sources}</details></div>
<a class="project" href="{labels['brief']}">制作のご相談 {ARROW}</a>
</div>
</article>'''
        save(dest / 'index.html', shell(path, name + ' · ' + d['kind'], d['description'], body,
                                        d['poster'], d['alt'], lang=LANG, labels=labels, languages=urls))
