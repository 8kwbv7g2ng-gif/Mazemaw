#!/usr/bin/env python3
"""PreToolUse: CLAUDE.md の最重要ルールを機械的に守らせる。
- src/core に画面・Node の機能・Math.random を書かせない（ルール1・5）
  ※ 型の面でも、tsconfig.json（DOM なし）が止める。これは書く前の早い警告
"""
import json
import re
import sys

data = json.load(sys.stdin)
tool_input = data.get("tool_input", {})
path = (tool_input.get("file_path") or "").replace("\\", "/")
text = tool_input.get("content") or tool_input.get("new_string") or ""


def deny(reason):
    print(reason, file=sys.stderr)
    sys.exit(2)


if "/src/core/" in path and path.endswith(".ts"):
    if re.search(r"\b(document|window|localStorage|navigator)\.", text) or re.search(r"\bfetch\(", text):
        deny("src/core に画面・通信の機能は書けない（CLAUDE.md ルール1）。表示や送受信は src/client 側へ。")
    if re.search(r"from\s+[\"']node:|require\(", text) or re.search(r"from\s+[\"'](fs|path|child_process|os)[\"']", text):
        deny("src/core に Node の機能は書けない（CLAUDE.md ルール1）。ファイルを読む処理は tools/ か tests/ へ。")
    if "Math.random" in text:
        deny("core では Math.random を使わない（CLAUDE.md ルール5）。種つきの Rng を使う。")
