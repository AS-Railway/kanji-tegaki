# 手書き漢字さがし

マスに漢字を手書きすると、近い順に候補が並ぶ辞書アプリです。約6,700字に対応し、筆順違いや続け字でも探せます。

**サイト：** https://as-railway.github.io/kanji-tegaki/

- 筆順アニメーション、音読み・訓読み、画数、学年、部首、部品、語例
- 旧字・新字・異体字・似た別字を開いて見比べる
- 読み・部品・画数からの検索
- 認識はすべてブラウザの中で行い、書いた字は外部に送りません

## 手元で動かす

```sh
python3 -m http.server 8000
```

`http://localhost:8000/` を開きます。ビルドは不要です。

## ファイル

| ファイル | 内容 |
|---|---|
| `index.html` | 画面 |
| `recognizer.js` | 手書き認識 |
| `worker.js` | 認識を画面と別に動かす処理 |
| `fonts/hoju-*.woff2` | Klee One にない字を補う書体 |
| `data/index.json` | 認識用のお手本 |
| `data/readings.json` | 読み・画数・部品の検索用データ |
| `data/k*.json`, `data/etc.json` | 漢字ごとの筆順・読み・語例 |
| `data/variants.json` | 旧字・新字・異体字・似た別字の対応 |
| `data/extra.json` | 筆順データがない字の読みと画数 |
| `data/weak.json` | 読み取りを間違えやすい字（お題用） |
| `data/imi.json` | 漢字の意味（日本語） |
| `data/hitsujun.json` | 手で作った筆順データ |
| `data/nostroke.json` | 筆順データがない字の一覧 |
| `data/kuse.json` | 追加の手書きデータ |

## データの出典とライセンス

`data/` の漢字データは次のデータを加工したもので、CC BY-SA に従います。

- 筆順・部品：[KanjiVG](https://kanjivg.tagaini.net)（© Ulrich Apel、[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）。座標を簡略化しています。
- 読み・意味・語例：[EDRDG](https://www.edrdg.org/edrdg/licence.html) の KANJIDIC・JMdict（CC BY-SA 4.0）。[kanji-data](https://www.npmjs.com/package/kanji-data)（MIT）経由で取得しています。
- 漢字の意味（`data/imi.json`）：[ウィクショナリー日本語版](https://ja.wiktionary.org/)（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ja)）の2026年12月1日版から抜粋・整形し、約230字は独自に書きました。このファイルも CC BY-SA 4.0 です。
- 旧字・異体字：常用漢字表、KANJIDIC、[Unicode Unihan Database](https://www.unicode.org/license.txt)（© Unicode, Inc.）。似た別字は字の形を比べて作成しています。
- 補助書体（`fonts/`）：[LXGW WenKai](https://github.com/lxgw/LxgwWenKai) から必要な字を抜き出し、27字を KanjiVG の線から追加したもの。SIL Open Font License 1.1（`fonts/OFL.txt`）。
