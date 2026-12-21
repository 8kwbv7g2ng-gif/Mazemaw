#!/usr/bin/env bash
# Stop: src/core・data・tests を触った回だけ、終了時に1回 npm run check を走らせる。
# 失敗したときだけ末尾を Claude に返す（成功時は何も出さずトークンを使わない）。
cd "$CLAUDE_PROJECT_DIR" || exit 0
input=$(cat)
# 続き実行中の再発火で無限ループしない
[ "$(echo "$input" | jq -r '.stop_hook_active // false')" = "true" ] && exit 0
command -v npm >/dev/null || exit 0
[ -d node_modules ] || exit 0
[ -n "$(git status --porcelain -- src data tests tools fixtures)" ] || exit 0
out=$(npm run check 2>&1)
if [ $? -ne 0 ]; then
  echo "npm run check が失敗:" >&2
  echo "$out" | grep -E "error|Error|FAIL|✗|×|expected|Expected|received" | head -30 >&2
  exit 2
fi
