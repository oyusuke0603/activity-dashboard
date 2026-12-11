# 活動ダッシュボード

GitHub Pages で公開する、活動状況のダッシュボードです。画面は `index.html`、数字は `data/latest.json` にあります。

## 自動で更新するもの
`.github/workflows/update.yml` が3時間ごとに `scripts/update.mjs` を実行し、`data/latest.json` を更新します。

| 項目 | 取得元 | 必要な Secret |
|---|---|---|
| GitHub | GitHub API | `DASH_GH_TOKEN` |
| Threads | threads-auto-post の `insights_summary.md` と `account_insights.json`(アカウント全体、毎日23:30) | `DASH_GH_TOKEN` |
| Instagram | Windsor.ai の API | `WINDSOR_API_KEY`(なければ前回の値のまま) |

`DASH_GH_TOKEN` は、自分の全リポジトリの Contents を読める個人用アクセストークン(fine-grained)です。

## 手動で更新するもの
note・Amazon アソシエイト・YouTube は `data/latest.json` の該当部分を書き換えます。ログインが必要で公式 API がないためです。

YouTube の登録者数・動画ごとの再生数と、TikTok のフォロワー・フォロー中・いいね合計は、`scripts/update-public.mjs` がログインなしの公開ページから1日1回取ります(GitHub Actions `update-public.yml` が毎朝 6:40、取れなかった日はパソコンの3時間ごとの更新が取り直す)。新しい動画は YouTube の RSS から自動で足されます。YouTube Studio にしかない再生時間・表示回数・クリック率と、TikTok の日別の数字は手動のままです。
