"""A side-by-side scale check for an illustrated product listing."""
from scripts import films_ja
from scripts.cabina import contact

KEY = 'side-note'
LANGS = {'en': '/work/side-note/', 'ja': '/work/side-note/ja/'}
SOURCE = '/work/media/side-note.webp'
ALT = '淡いピンクの背景に、濃いワイン色のライダースジャケット。左に「Side Note」の文字、襟元には三日月形の引き手。'


def preview(lang, alt):
    ja = lang == 'ja'
    label = 'サムネイルの表示サイズ' if ja else 'Thumbnail display size'
    fit = '大きく表示' if ja else 'Large'
    small = '一覧サイズ（180px）' if ja else 'Store size (180px)'
    enlarge = '元の画像を見る' if ja else 'View the original image'
    return f'''<fieldset class="side-size">
<legend>{label}</legend>
<input type="radio" name="scale" id="scale-fit" checked>
<label for="scale-fit">{fit}</label>
<input type="radio" name="scale" id="scale-small">
<label for="scale-small">{small}</label>
<div class="side-preview"><a href="{SOURCE}" aria-label="{enlarge}">
<img src="{SOURCE}" alt="{alt}" width="1254" height="1254"></a></div>
</fieldset>'''


def build(shell, out, save, version):
    path = LANGS['ja']
    dest = out / KEY / 'ja'
    form = {**films_ja.FORM,
            'title': 'デザインのご相談',
            'subject': 'デザインのお問い合わせ（日本語）',
            'headline': 'どんなデザインをお考えですか？',
            'intro': '用途や画像の点数、ご希望の納期をお聞かせください。料金と納期を日本語でメールにてお知らせします。',
            'return': '「Side Note」に戻る',
            'hint': '例：衣装の写真を使って、正方形の商品サムネイルを1点作りたいです。'}
    labels = dict(brief=path+'request/', start='制作のご相談', skip='作品を見る',
                  home='SignalFeed.dev ホーム（英語）', idea='デザインのご相談',
                  more='用途やサイズをお知らせください。料金と納期を日本語でメールにてご案内します。',
                  describe='相談内容を書く', share_alt=ALT, form=form)
    save(dest / 'request' / 'index.html', contact(
        'ja', path, labels, version, sample='Side Note', work=KEY, topic='design', image='side-note.webp'))
    body = f'''<nav class="crumb" aria-label="作品と言語"><a href="/work/turn-to-shine/ja/">映像作品を見る</a> <span aria-hidden="true">/</span> <a lang="en" hreflang="en" href="{LANGS['en']}">English</a></nav>
<article class="study">
<div class="summary">
<p class="tag">商品サムネイル・自主制作</p>
<h1 lang="en">Side Note</h1>
<p class="line">幅180ピクセルの一覧表示で、どこまで伝わる？</p></div>
<div class="stage">{preview('ja', ALT)}</div>
<div class="response">
<p>架空のライダースジャケットを題材に、正方形の商品画像を作りました。小さく表示しても、斜めに走るファスナーとウエストのラインが目に入る構図です。大きくすると、襟元に三日月形の引き手が見えます。</p>
<p>商品名は2行に分け、文字と袖の間に余白を残しました。「一覧サイズ」に切り替えると、縮小したときの見え方を確認できます。</p>
<div class="actions"><a class="proof" href="{SOURCE}">元の画像を見る {films_ja.ARROW}</a></div>
<a class="project" href="{labels['brief']}">制作のご相談 {films_ja.ARROW}</a></div>
</article>'''
    desc = '架空のライダースジャケットを使った商品サムネイルの自主制作例です。通常表示と幅180ピクセルの一覧表示を切り替えてご覧いただけます。'
    save(dest / 'index.html', shell(path, 'Side Note · 商品サムネイル', desc, body,
                                   'side-note.webp', ALT, lang='ja', labels=labels, languages=LANGS))
