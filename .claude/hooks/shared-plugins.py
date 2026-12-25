#!/usr/bin/env python3
"""SessionStart: 両アカウントで共通にするプラグインが、足りないときだけ知らせる。
- 一覧は docs/operations.md の「共通プラグイン」の表が正（二重に持つと食い違うので、ここには書かない）
- クラウドはリポジトリの設定からプラグインを入れないので、追加は人がアカウントごとに行う。ここは気づくための点検だけ
- 全部そろっていれば何も出さない（トークンを使わない）。点検できないときも、セッションは止めない
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIST_FILE = "docs/operations.md"
HEADING = "## 共通プラグイン"
ADD_URL = "https://claude.ai/customize/plugins"


def wanted():
    """表の1列目の `名前` を集める。"""
    names, inside = [], False
    for line in (ROOT / LIST_FILE).read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            inside = line.strip() == HEADING
        elif inside and (m := re.match(r"\|\s*`([^`]+)`\s*\|", line)):
            names.append(m.group(1))
    return names


def enabled():
    """有効なプラグインの名前。入れた経路（@synced・@claude-plugins-official など）は問わない。"""
    out = subprocess.run(
        ["claude", "plugin", "list", "--json"], capture_output=True, text=True, timeout=10, check=True
    ).stdout
    return {p["id"].split("@")[0] for p in json.loads(out) if p.get("enabled")}


def main():
    # 端末に claude コマンドが無い使い方（IDE だけなど）では点検できない
    if not shutil.which("claude"):
        return
    try:
        names = wanted()
        if not names:
            print(f"共通プラグインの点検：{LIST_FILE} の「{HEADING[3:]}」の表から名前を読めなかった。表の形を確かめること。")
            return
        have = enabled()
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError, AttributeError) as e:
        print(f"共通プラグインの点検ができなかった（{type(e).__name__}）。作業はそのまま進めてよい。")
        return
    missing = [n for n in names if n not in have]
    if missing:
        # 開始直後は取り込みが終わっていないことがあるので、伝える前にもう一度確かめさせる
        print(
            f"共通プラグインが足りない：{'、'.join(missing)}（一覧は {LIST_FILE}）。\n"
            "取り込みの途中かもしれないので、`python3 .claude/hooks/shared-plugins.py` をもう一度実行し、"
            "まだ足りないときだけ、最初の返事の終わりにユーザーへ1〜2行で伝える："
            f"このアカウントで {ADD_URL} を開いて追加し、新しいセッションを始める。"
        )


if __name__ == "__main__":
    main()
    sys.exit(0)
