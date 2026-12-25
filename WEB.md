# M-1 STATS

[Web版](docs/index.html) は HTML・CSS・JavaScript で動作します。Streamlit版と同じ hoge.db の決勝データを使用します。ブラウザで docs/index.html を直接開くこともできます。

## 収録データの更新

1. リポジトリ直下で hoge.db を更新します。
2. Python 3.9 以降で `python3 export_web.py` を実行します。決勝のコンビ名、事務所、出番順、採点、投票を docs/data.js に出力します。
3. `node test_web.cjs` で年度別集計、通算の絞り込み、表示用データを検証します。外部パッケージは不要です。
4. hoge.db と docs/data.js の差分を確認して一緒にコミットします。

GitHub Pages の公開元は Settings → Pages → Deploy from a branch → main → /docs です。

## 集計方法

- 合計点は final_performances.total_score を使用します。2001年の年度別結果とコンビ個別画面では一般審査を含む公式得点を表示します。通算成績と大会比較では一般審査を除き、審査員7人の合計（700点満点）で順位と各指標を計算します。
- 1st順位は合計点の降順で同点を同順位とします。決勝進出後の最終順位を表すものではありません。
- 偏差値の計算は大会ごとに行います。審査員別の列は各審査員の採点分布を、合計点の列は合計点の分布を用います。
- 事務所とコンビ名は登録時の情報です。
