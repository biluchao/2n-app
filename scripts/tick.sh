#!/usr/bin/env bash
# 一行心跳提交：触发 klines-mirror workflow（GitHub 自带的 cron 在本仓库不触发，
# 用它兜底）。只改 .github/ticks/last，APK 构建对它 paths-ignore，Pages 会正常部署。
set -u
cd "$(dirname "$0")/.." || exit 1
mkdir -p .github/ticks
date -u +%FT%TZ > .github/ticks/last
git add .github/ticks/last
git -c user.name="2N Tick" -c user.email="tick@users.noreply.github.com" commit -q -m "tick: klines mirror $(date -u +%FT%TZ)"
for i in 1 2 3; do
  git pull -q --rebase origin main 2>/dev/null
  git push -q origin main && exit 0
  sleep 5
done
exit 1
