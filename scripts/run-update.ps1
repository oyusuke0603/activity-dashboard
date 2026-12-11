# 活動ダッシュボードを更新して GitHub に送る(タスクスケジューラから3時間ごとに実行)
$ErrorActionPreference = 'Stop'
Set-Location 'P:\09_Claude Code\プロジェクト\活動ダッシュボード'
# P: (pCloud) は所有者を記録しないため、このスクリプトの中だけでフォルダを許可する
$env:GIT_CONFIG_COUNT = '1'; $env:GIT_CONFIG_KEY_0 = 'safe.directory'; $env:GIT_CONFIG_VALUE_0 = 'P:/09_Claude Code/プロジェクト/活動ダッシュボード'
$env:GH_TOKEN = (& 'C:\Program Files\GitHub CLI\gh.exe' auth token)
# Windsor の API キーは公開リポジトリの外に置く(P:\09_Claude Code\windsor_key.txt)
$keyFile = 'P:\09_Claude Code\windsor_key.txt'
if (Test-Path $keyFile) { $env:WINDSOR_API_KEY = (Get-Content $keyFile -Raw).Trim() }
# 先に最新を取り込む(GitHub Actions の更新とぶつからないように)
& 'C:\Program Files\Git\cmd\git.exe' pull --rebase -q
& 'C:\Program Files\nodejs\node.exe' scripts/update.mjs
# YouTube・TikTok の公開ページの数字(今日の分が取れていれば何もしない)
& 'C:\Program Files\nodejs\node.exe' scripts/update-public.mjs
& 'C:\Program Files\Git\cmd\git.exe' add data/latest.json
& 'C:\Program Files\Git\cmd\git.exe' diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  & 'C:\Program Files\Git\cmd\git.exe' -c user.name=oyusuke0603 -c user.email=o.yusuke0603@gmail.com commit -q -m 'auto: update dashboard data'
  & 'C:\Program Files\Git\cmd\git.exe' pull --rebase -q
  if ($LASTEXITCODE -ne 0) {
    # ぶつかったら今回の自動コミットだけ取り消す(data/latest.json 以外は触らない)。次回取り直す
    & 'C:\Program Files\Git\cmd\git.exe' rebase --abort
    & 'C:\Program Files\Git\cmd\git.exe' reset -q --soft HEAD~1
    & 'C:\Program Files\Git\cmd\git.exe' restore --staged --worktree data/latest.json
    exit 1
  }
  & 'C:\Program Files\Git\cmd\git.exe' push -q
}


