"""Independent examples for editing briefs. Each is reachable from the related main case."""
from scripts.cabina import contact

ARROW = '<span aria-hidden="true">→</span>'
AUDIO_STYLE = """<style>
.listen-card{padding:clamp(1.1rem,3.2vw,2rem);background:#102e36;color:#fff;border-radius:1rem}
.listen-card .tag{color:#a8ece1;line-height:1.4}
.listen-card p[lang=en]:nth-child(2){margin:1rem 0 1.6rem;font:500 clamp(1.65rem,5vw,3.5rem)/1.1 Newsreader,Georgia,serif;max-width:10ch}
.listen-card audio{display:block;width:100%;min-width:0}
.listen-more{font-weight:650;color:#075652;text-underline-offset:.2em;line-height:1.6}
.stage .actions{margin-top:1rem}
.stage .figures p{line-height:1.8}
.crumb{flex-wrap:wrap}
</style>"""

RACE = '/work/one-frame-ahead/'


def build_replay(shell, out, save):
    title = 'One Frame Ahead'
    desc = 'Two cars reach the stripe almost together. A 17-second race, a slow-motion replay and a pair of freeze frames settle it. An original animated sports edit.'
    poster = 'last-frame.webp'
    alt = 'A red car with two stripes gains on a blue car with a checkered nose at Lighthouse Bend.'
    body = f'''<nav class="crumb" aria-label="Portfolio"><a href="/work/"><span aria-hidden="true">←</span> All work</a>
<span aria-hidden="true">/</span> <a href="/work/#editing">Video editing</a></nav>
<article class="study">
<div class="summary">
<p class="tag">Sports animation · Fictional race</p>
<h1>{title}</h1>
<p class="line">Who gets to the stripe first?</p></div>
<div class="stage">
<div class="player"><video controls playsinline preload="none" width="1280" height="720" src="/work/media/last-frame.mp4" poster="/work/media/{poster}" aria-label="One Frame Ahead, widescreen" aria-describedby="race-note">
<track kind="captions" srclang="en" label="English" src="/work/media/last-frame.vtt">
</video></div>
<p class="duration">17 seconds · Sound effects · 16:9</p>
</div>
<div class="response">
<p id="race-note">Maré has the lead. Brasa is closing fast. Try calling the finish at full speed, before the replay.</p>
<p>The two cars started as counters in <a href="/work/curva-do-farol/">a racing game</a>. For the film, I locked the camera on the line, slowed the action to a fifth of its original speed and held two frames. A shutter click marks the change.</p>
<div class="actions">
<details class="figures"><summary>See who won and by how much</summary>
<p>Red car 7 reaches the stripe one frame before blue car 4. At 25 frames per second, that gives Brasa a lead of 0.04 seconds. The time comes from the original race, before the slowdown.</p></details>
<a class="proof" href="/work/media/last-frame-vertical.mp4">Watch the vertical edit · 9:16 <span aria-hidden="true">↗</span></a>
<details class="figures" lang="pt-PT"><summary>Ver em português</summary><p><a href="/work/media/por-um-fotograma.mp4">Ver na horizontal · 16:9</a></p>
<p><a href="/work/media/por-um-fotograma-vertical.mp4">Ver na vertical · 9:16</a></p></details>
</div><a class="project" href="/request.html?service=other&amp;topic=editing">Ask about a sports edit <span aria-hidden="true">→</span></a>
</div></article>'''
    save(out / 'one-frame-ahead' / 'index.html', shell(RACE, title + ' · Animated race replay', desc, body, poster, alt))


JA = '/work/on-mic/ja/'


def build_japanese(shell, out, save, version):
    from scripts.films_ja import FORM

    title = 'ルーターはどこ？'
    desc = '英語のポッドキャストの公開収録を31分に編集。3人の会話から笑いが生まれた30秒を抜き出し、番組の冒頭に置きました。予告編の日本語訳付き。'
    poster = 'on-mic.webp'
    alt = '英語のポッドキャストの公開収録を編集した「On Mic」のカバー'
    form = dict(FORM, title='音声編集のご相談', headline='どんな番組をお考えですか？',
                intro='収録時間、話し手の人数、ご希望の納期をお聞かせください。お見積もりと納期を日本語でメールにてお知らせします。',
                subject='音声編集のお問い合わせ（日本語）',
                hint='例：2人で収録した英語の対談を30分にまとめ、冒頭に短い予告を入れたいです。')
    form['return'] = f'「{title}」に戻る'
    labels = dict(brief=JA + 'request/', start='音声編集のご相談', skip='音声を聴く',
                  home='SignalFeed.dev のホーム（英語）', idea='収録済みの音声はありますか？',
                  more='収録時間と、ご希望の仕上がりをお聞かせください。日本語でお見積もりと納期をお送りします。',
                  describe='編集について相談する', share_alt=alt, form=form)
    dest = out / 'on-mic' / 'ja'
    save(dest / 'request' / 'index.html', contact('ja', JA, labels, version, sample=title, work='on-mic', image=poster))
    body = f'''<nav class="crumb" aria-label="関連作品">
<a href="/work/on-mic/" hreflang="en"><span aria-hidden="true">←</span> 同じ収録素材を使った映像を見る（英語）</a></nav>
<article class="study">
<div class="summary"><p class="tag">ポッドキャスト編集・自主制作</p>
<h1>{title}</h1><p class="line">つながっている間は、すっかり忘れているもの。</p></div>
<div class="stage">
<div class="listen-card"><p class="tag" lang="en">Software Freedom Podcast</p>
<p lang="en">My Device, My Choice</p>
<audio controls preload="none" src="/work/media/on-mic-edit.m4a" aria-label="英語の音声を再生（冒頭30秒は予告編）"></audio></div>
<p class="duration">英語音声・31分01秒・冒頭30秒は予告編</p>
<div class="actions"><a class="listen-more" href="/work/media/on-mic-teaser.m4a">予告編だけを聴く（30秒） ↗</a>
<details class="figures"><summary>予告編の日本語訳</summary>
<p><strong>アナ</strong>　私たちが使う機器って、スマホやノートパソコンだけじゃないですよね。さっきも少し話しましたけど、ルーターはどうですか？　なぜ大事なんでしょう？</p>
<p><strong>ダリオ</strong>　そうですね。ルーターのことって、つい忘れちゃうんです。戸棚に入れっぱなしで、気がつくとほこりだらけ。最初に電源を入れたら、あとはすっかり忘れてしまう。でも実は……</p>
<p><strong>ルーカス</strong>　思い出すのは、動かなくなったときだけですよね。</p>
<p><strong>ダリオ</strong>　そうそう（笑）。ネットにつながらなくなって初めて、「ルーターはどこだ？」って。</p></details></div></div>
<div class="response">
<p>ダリオが戸棚のほこりの話をしていると、ルーカスがすかさずひと言。3人のやり取りが伝わるこの場面を、番組の冒頭に移しました。</p>
<p>予告編の22秒あたりで、ルーカスが口を挟むタイミングにご注目ください。会場の笑い声と話し手の間を残しながら、3人の声の大きさをそろえました。</p>
<div class="actions">
<a class="listen-more" href="/work/media/on-mic-transcript.txt" hreflang="en">英語の全文を読む ↗</a>
<details class="figures"><summary>出典と編集内容</summary>
<p>原音は、2026年12月27日に40C3のSendezentrumで公開収録された <a href="https://media.ccc.de/v/40c3-sendezentrum-110843-my-device-my-choice-a-live-podcast-about-device-neutrality" lang="en">My Device, My Choice. A live podcast about Device Neutrality</a> です。</p>
<p>番組はFree Software Foundation EuropeのSoftware Freedom Podcast。出演はAna Galan、Dario Presutti、Lucas Lasotaの3名です。</p>
<p>録音と元の字幕はmedia.ccc.deより（<a href="https://creativecommons.org/licenses/by/4.0/deed.ja">CC BY 4.0</a>）。SignalFeedが音声の抜粋、構成変更、音量調整、文字起こしの編集と予告編の日本語訳を行いました。番組関係者からの依頼や推薦を受けた作品ではありません。</p></details></div>
<a class="project" href="{labels['brief']}">このような編集を相談する {ARROW}</a></div></article>'''
    save(dest / 'index.html', shell(JA, title + ' · ポッドキャストの音声編集', desc, body, poster, alt, lang='ja', labels=labels))


FR = '/work/the-intern/fr/'


def build_french_interview(shell, out, save, credits):
    title = 'Le stagiaire'
    desc = 'Une interview improvisée, deux montages. Alex raconte comment il a décroché son stage. Combien de secondes peut-on couper sans perdre sa façon de parler ?'
    alt = 'Alex raconte comment il a trouvé un stage dans l’Ohio.'
    body = f'''<nav class="crumb" aria-label="Autre version"><a href="/work/the-intern/" hreflang="en"><span aria-hidden="true">←</span> Voir aussi le format vertical (en anglais)</a></nav>
<article class="study">
<div class="summary"><p class="tag">Montage d’interview · Exercice de fiction</p><h1>{title}</h1>
<p class="line">« Il faut faire plus court. »<br> D’accord. Mais jusqu’où ?</p></div>
<div class="stage"><div class="player"><video controls playsinline preload="none" width="1280" height="720" src="/work/media/the-intern.mp4" poster="/work/media/the-intern.webp" aria-label="Le stagiaire, une interview en deux montages" aria-describedby="langue">
<track kind="subtitles" srclang="fr" label="Français" src="/work/media/le-stagiaire.vtt" default>
</video></div>
<p class="duration" id="langue">40 secondes · En anglais · Sous-titres français</p>
</div>
<div class="response">
<p>Alex raconte comment il a décroché son stage. Au bout de vingt secondes, son interlocuteur le coupe. Il veut une réponse plus courte.</p>
<p>À 28 secondes, la même prise tient en dix secondes. Les hésitations disparaissent, mais le passage sur ses études reste. Sans lui, on sait où Alex a fait son stage, mais on ne sait plus pourquoi.</p>
<div class="actions">
<details class="figures"><summary>Lire le dialogue en français</summary>
<p><strong>Interviewer</strong> — Parle-moi de ton stage chez Sonnyboo.</p>
<p><strong>Alex</strong> — Eh bien, j’étais, euh… J’étais à la fac et, tu sais… Ça se passait bien, mais je ne pensais pas être admis en deuxième cycle, alors… Je me suis dit, tu sais, pourquoi pas un stage ? Et, euh… on m’a pris ici, dans l’Ohio. Euh, très loin de chez moi.</p>
<p><strong>Interviewer</strong> — Attends… Là, tu traînes beaucoup trop.</p><p><strong>Alex</strong> — D’accord.</p>
<p><strong>Interviewer</strong> — Il nous faut des phrases plus courtes, plus rythmées, qui claquent.</p><p><strong>Alex</strong> — OK.</p>
<p><strong>Seconde version</strong> — J’étais à la fac et ça se passait bien, mais je ne pensais pas être admis en deuxième cycle, alors je me suis dit, tu sais, pourquoi pas un stage ? Et on m’a pris ici, dans l’Ohio.</p>
</details>
<details class="figures" id="film-credits"><summary>Images et générique</summary>
<p>Cette scène improvisée est issue du <a href="https://cinestudy.org/2020/06/05/edit-challenge-mockumentary/">défi de montage de Cinestudy</a>. Ce travail de montage comprend les deux versions de la réponse, le mixage des voix, les titres, les illustrations et les sous-titres.</p>
<div lang="en">{credits}</div></details></div>
<a class="project" href="/work/projet/?work=the-intern">Demander un devis <span aria-hidden="true">→</span></a>
</div></article>'''
    save(out / 'the-intern' / 'fr' / 'index.html', shell(FR, title + ' · Montage d’interview', desc, body, 'the-intern.webp', alt, lang='fr', labels={'brief': '/work/projet/?work=the-intern', 'start': 'Votre projet', 'home': 'Accueil de SignalFeed.dev (en anglais)', 'skip': 'Voir l’extrait', 'idea': 'Une autre idée en tête ?', 'more': 'Décrivez votre projet. Vous recevrez un devis et un délai par écrit, en français.', 'describe': 'Décrire mon projet'}, languages={'en': '/work/the-intern/', 'fr': FR}))


PAGES = (RACE, JA, FR)


def build(shell, out, save, version, credits):
    build_replay(shell, out, save)
    build_japanese(shell, out, save, version)
    build_french_interview(shell, out, save, credits)
