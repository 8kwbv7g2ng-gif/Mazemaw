# Mazemaw（仮）

道で別れた仲間と合流して、集めて合成したカードでデッキを育て、約1時間かけてみんなで大ボスを倒す、協力デッキ構築ゲーム。企画は `docs/design.md`、決まったことは `docs/shared-decisions.md`。

状態：始める前の工程（`docs/preproduction-status.md`）の途中。試作は `Tools/prototype-*/`。

## 作り方（Web・TypeScript）

```bash
npm ci            # 最初に1回
npm run check     # 型・テスト・ビルド（これが通ればよい）
npm run fixtures  # ルールや数値を変えたあと、照合データを作り直す
npm run gallery -- attack   # カードの絵の一覧ページを作る（.tmp/gallery/index.html。役割の名前か all）
npm run e2e:net   # 4つのブラウザを WebRTC でつないで、部屋と同期を確かめる（Playwright が要る）
npm run build && npm run check:cards    # 全部のカードを並べて、文字の重なり・はみ出しが無いかを調べる（Playwright が要る）
npm run build && npm run e2e:settings   # 設定の画面を1つずつ変えて、本当に効くかを確かめる（Playwright が要る）
npm run build && npm run e2e:music      # 音楽が本当に鳴り、画面ごとに替わるかを、音の波を測って確かめる（Playwright が要る）
npm run build && npm run e2e:sfx        # 効果音が、キャラの動きに合った瞬間に鳴るかを確かめる（Playwright が要る。良い音かどうかは、人が耳で確かめる）
npm run build && npm run e2e:hand   # 手札を持ち上げて出す・やめる・ねらう操作と、引く動きを、マウス・指・2人で確かめる（Playwright が要る）
npm run build && npm run e2e:show   # 召喚獣の霊と、運まかせのくじの見せ方を確かめる（Playwright が要る）
npm run build && npm run e2e:events   # ？イベントを1つずつ開き、絵が出るか・文がはみ出さないか・選んで先へ進めるかを確かめる（Playwright が要る）
npm run build && npm run e2e:tie   # ブラウザ2つで、関係のある2人のイベントが、2人それぞれに起きるかを確かめる（Playwright が要る）
npm run build && npm run e2e:merge   # 合成できるカードが光るか・できあがりが先に見えるか・合わない理由が出るかを確かめる（Playwright が要る）
npm run build && npm run e2e:upgrade   # ブラウザ2つで、強くするカードを自分で選べるか・仲間が選んだカードが部屋の主に正しく伝わるかを確かめる（Playwright が要る）
npm run build && npm run e2e:keep   # ボスに勝ったあと、その戦いで合成したカードを1枚だけ残せるか・画面に重なりが無いかを確かめる（Playwright が要る）
```

確認用のアドレス：ゲームのアドレスのうしろに `?floor=2` を付けて開くと、2階から始まる（`src/core/shortcut.ts`。いつもの続きは消えない。完成したら消す）

- `src/core/`：ルール（画面にも Node にも頼らない。移しやすい形）
- `src/client/`：ブラウザの画面
- `data/`：カード・敵・数値（JSON）。`Tools/balance_sim.py` と同じ数値（テストが照合）
- `fixtures/`：照合データ（他のエンジンへ移すとき、同じ結果になるかの確かめに使う）
- `tests/`・`tools/`：テストと道具、`Tools/`：試算・試作・デザインのモック

## 試算

```bash
python3 Tools/balance_sim.py --runs 600   # 勝率・長さの試算（結果は docs/balance.md）
```

## このリポジトリの進め方

`CLAUDE.md`（Claude Code 向けのルール）、`docs/operations.md`（誰が何をするか）、`docs/preproduction.md`（始める前の8工程）。雛形は `game-template`。
