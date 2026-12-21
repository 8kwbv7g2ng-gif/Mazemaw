# game-template

Claude Code でゲームを作るときの「進め方の雛形」。前のゲーム（wakusei-kojocho）で育てた、指示・skill・フック・連携の仕組みを、次のゲームに引き継ぐためのもの。ゲームのコードは入っていない。

## 最初にやること（新しいゲームを始めるとき）

1. GitHub で「Use this template」（このリポジトリの Settings で Template repository をオンにしておく）か、中身をコピーして新しいリポジトリを作る
2. 目印を置き換える（1回だけ）
   ```bash
   Tools/init-new-game.sh <オーナー> <リポジトリ名> "<ゲームの表示名>" <名前空間の頭>
   ```
3. `CLAUDE.md` の `【書く】` を埋める（Unity のバージョン、対象、フォルダ、ルール）
4. GitHub のラベルを作る：`実行待ち`・`作業中`・`統括:A`・`統括:B`
5. Claude Code で新しいリポジトリを開き、プラグインを入れる（`.claude/settings.json` の Unity 公式プラグインは自動。ゲーム開発プラグイン集「HermeticOrmus/claude-code-game-development」は手動で追加し、導入日を `game-plugins` に書く）
6. 決める順番は、skill `pre-production` が案内する（`docs/preproduction.md` の8工程：企画の核 → 題材と名前 → 試作で面白さを確認 → 数値 → 技術 → 見た目 → 品質 → 権利）。Claude Code に「新しいゲームを始める」と伝えればよい
7. 自動化は最後。`docs/autonomy-policy.md` に、ユーザーが許可と上限を書いてから `orchestrate`・`auto-merge` が動く

## 中身

| 場所 | 役割 | ゲームごとに直すか |
|---|---|---|
| `CLAUDE.md` | 全体のルール（骨組みは共通、`【書く】`は個別） | 直す |
| `.claude/settings.json` | プラグイン、読ませないフォルダ、フック | ほぼそのまま |
| `.claude/hooks/` | Core に UnityEngine を書かせない／シーン・プレハブを触らせない／終了時にテスト | そのまま（名前は init が置換） |
| `.claude/skills/start-issue`・`finish-issue`・`pr-check` | 作業の始め方・終わり方・PR 前の点検 | pr-check に固有ルールを足す |
| `.claude/skills/orchestrate`・`setup-orchestra`・`auto-merge`・`merge-pr`・`issue-triage` | 子セッションに進めさせる統括、マージ | そのまま（許可は autonomy-policy） |
| `.claude/skills/design-request`・`mock-shots` | Design への依頼、モックの画面確認 | そのまま |
| `.claude/skills/pre-production`・`docs/preproduction*.md`・`playtest-sheet.md`・`quality-bar.md`・`assets-licenses.md`・`Tools/prototype-template/` | 始める前の8工程と、面白さの確認 | そのまま（中身はゲームごとに埋まる） |
| `.claude/skills/csharp-style`・`game-plugins` | C# の書き方、プラグインの使い分け | 例の名前だけ直す |
| `.claude/skills/ui-rules`・`agents/ui-rules-reviewer` | 画面のルールとその点検 | **ゲームごとに書く（雛形は空）** |
| `docs/` | 決定事項、連携ボード、依頼ボックス、Design への常時指示、運用、Issue の順番、自動化の許可 | 中身は空。型だけ使う |
| `.github/` | PR テンプレート（提案式で一言返信）、core-tests | そのまま |
| `Tools/spec-section.sh` | 大きい仕様書から1章だけ読む | そのまま |

## 前のゲームから持ってきた考え方

- 決めるのはユーザーだけ。決定は `docs/shared-decisions.md` に集め、Claude は勝手に書き足さない
- Code と Design は記憶を共有しない。共有したいことは、リポジトリのファイルに書く
- 質問は「選択肢 A（推奨）・B」と「返信が無い場合の扱い」を付け、一言で返せる形にする
- ルールは文章だけでなく、フック（機械的に止める）と点検の skill で守らせる
- 全文を読まない。章だけ読む、照合データは読まない、で節約する
- 自動化は段階を踏む。許可と上限を文書に残し、ユーザーだけが広げる

## 持ってきていないもの（前のゲーム専用）

数値の試算と照合（`line_sim.py` など）、航法コンソールの画面ルール、旧核・新核の区別、約65個のデザインモック。数値の試算が要るゲームでは、前のゲームの `Tools/` と `CLAUDE.md` のルール3、`.github/workflows/core-tests.yml` を参考に足す。
