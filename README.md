# Aqua Dream Project

幕張の海の清掃ボランティアwebページ
https://risarisato.github.io/AquaDreamProject/

## 概要

Aqua Dream Projectは、千葉市の幕張の浜を中心に、海岸清掃活動やSDGsの普及を通じて、環境保護と持続可能な社会の実現を目指す団体です。

## 主な活動

- 幕張の浜ビーチクリーン
- SDGsの普及・啓発活動
- ボランティア活動
- 地域や企業、教育機関との連携
- 環境教育・ボラゼミ
- 幕張の浜SDGsアワード

## 本プロジェクトの目的

Aqua Dream Projectの活動をより多くの方々に知っていただき、地域社会や環境保護活動への参加につなげることを目的です。ホームページ制作のお手伝いを個人でしているもリポジトリです。

## Webサイト

- [団体公式サイト](https://sites.google.com/view/npoaquadreamproject)
- [Facebook](https://www.facebook.com/profile.php?id=100084508487470)


## 開発状況

現在、ホームページの試作・改善を進めています。

次の3か所は `assets/app.js` がJSONを読み込んで表示します。

- 次回のビーチクリーン：`data/schedule.json` の `nextSection` と、次の開催予定の `announcement`。
  説明や作法メモの改行には `\n` を使います。作法メモは `organizerNote` に記述できます。
- これからの開催予定：同じJSONの `events`。日付の古い順に表示します。
- 開催記録：同じ `events` の実施済み・日程経過分。写真も含め新しい日付から表示します。

見出し・案内文・状態の表示名は `data/site.json` で編集します。
累計参加人数は、実施済みイベントの `participants` の合計を表示します。

そのほかの文章・活動写真は `index.html`、見た目は `assets/style.css` で編集します。
スマホメニューとFacebook埋め込みはHTML・CSSのままです。`data/photos.json` は使用していません。
JSONの読み込みにはHTTPサーバーが必要です。Live Serverなどで `index.html` を開いてください。

## 注意事項

本リポジトリはホームページ制作・改善を目的としたものであり、団体の公式な見解を発信するものではありません。
