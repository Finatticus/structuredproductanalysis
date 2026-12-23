#!/bin/sh
# 用法：sh ship.sh "commit 訊息"：測試 -> build -> commit -> 接上最新 main -> push
set -e
cd "$(dirname "$0")"; export PYTHONUTF8=1
python -m unittest discover -s tests 2>&1 | tail -3
python tests/make_vectors.py >/dev/null
python build.py
cd ..; git add _bond-src bond .github/workflows/bond.yml
git diff --cached --quiet && { echo "沒有變更"; exit 0; }
git diff --cached --name-only | grep -vE '^(_bond-src/|bond/|\.github/workflows/bond\.yml$)' && { echo "出現範圍外的檔案，停止"; exit 1; }
git commit -q -m "$1" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
h=$(date +%H%M); if [ "$h" -ge 0645 -a "$h" -lt 0745 ] || [ "$h" -ge 1515 -a "$h" -lt 1615 ]; then echo "早午報更新時段，先不 push"; exit 0; fi
export GIT_TERMINAL_PROMPT=0
for n in 1 2 3; do git fetch -q origin main && git rebase -q origin/main && git push -q origin HEAD:main && { echo "已推送 $(git rev-parse --short HEAD)"; exit 0; }; sleep 5; done
echo "推送失敗"; exit 1
