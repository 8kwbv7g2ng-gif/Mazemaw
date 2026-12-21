---
name: game-plugins
description: ゲーム開発プラグインの使い分け。Web（TypeScript）で作る Mazemaw では、Unity 専用のものは使わない。入力、セーブ、UI、バランス、音、最適化の作業を始めるときに読む
---

このゲームは Web（TypeScript）。ゲーム開発プラグイン集「HermeticOrmus/claude-code-game-development」は Unity 向けのものが多いので、**考え方だけ参考にし、Unity の API や手順は使わない。**

- input-systems：入力バッファ・リバインドの考え方（マウス・タッチ・キーボード）
- save-systems：セーブの版管理と移行の考え方（CLAUDE.md ルール4）
- ui-game-design：HUD・メニュー・インベントリの考え方
- playtesting：テレメトリ・ファネル・A/B テスト（バランス見直し）。`docs/playtest-sheet.md` と組み合わせる
- audio-systems：動的 BGM の考え方
- performance-optimization：描画・負荷の考え方（Web では、再描画の回数とデータの大きさ）
- libre-gamedev-hooks：秘密情報・署名キーに触る前と `rm -rf`・強制 push の前に確認を出す（これはそのまま使える）
- unity-development・procedural-generation の Unity 部分は使わない

プラグインのマニュアルと `CLAUDE.md`・`docs/shared-decisions.md` が食い違うときは、後者を優先すること。
