#!/usr/bin/env bash
# 雛形の {{目印}} を、新しいゲームの名前に置き換える。1回だけ実行する。
# 使い方: Tools/init-new-game.sh <GitHub のオーナー> <リポジトリ名> "<ゲームの表示名>" <名前空間の頭> [Unity側のフォルダ]
#   例:    Tools/init-new-game.sh my-account my-game "My Game" MyGame
set -eu
[ $# -ge 4 ] || { sed -n '2,5p' "$0" >&2; exit 1; }
OWNER="$1"; REPO="$2"; GAME="$3"; NS="$4"; UNITY_DIR="${5:-Assets/Scripts/Unity}"
cd "$(dirname "$0")/.."
files=$(grep -rlE '\{\{(OWNER|REPO|GAME_NAME|NS|UNITY_DIR)\}\}' . --exclude-dir=.git --exclude=init-new-game.sh || true)
[ -n "$files" ] || { echo "置き換える目印が見つかりません（実行済みかもしれません）" >&2; exit 1; }
python3 - "$OWNER" "$REPO" "$GAME" "$NS" "$UNITY_DIR" $files <<'PY'
import sys
owner, repo, game, ns, udir, *files = sys.argv[1:]
m = {"{{OWNER}}": owner, "{{REPO}}": repo, "{{GAME_NAME}}": game, "{{NS}}": ns, "{{UNITY_DIR}}": udir}
for f in files:
    s = open(f, encoding="utf-8").read()
    for k, v in m.items():
        s = s.replace(k, v)
    open(f, "w", encoding="utf-8").write(s)
    print("置き換えた:", f)
PY
echo "完了。次は CLAUDE.md の【書く】を埋め、README.md の「最初にやること」を進めてください。"
