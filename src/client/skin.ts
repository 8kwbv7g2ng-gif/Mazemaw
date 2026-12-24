// 色・文字・大きさは、ここだけに書く（ui-rules）。画面のコードに色を直接書かない。
// 値の元は docs/shared-decisions.md（夜の迷宮）。新しい色を足すときは、意味をコメントに書く。

export const SKIN = {
    paper: "#1e1a24",      // 黒い紙（舞台の地）
    panel: "#2f2838",      // パネル・カード置き場
    dark: "#14111a",       // 霧・暗い枠の中・下の帯
    tile: "#3a3244",       // 地図の床
    cardBg: "#2a2431",     // カードの地
    ink: "#e8dcc0",        // 線・枠
    text: "#efe6d0",       // 文字
    sub: "#b9b0a0",        // 補助の文字
    gold: "#ffb85c",       // 自分・押せる・いまの番・合図
    goldBg: "#3a3020",     // 自分の枠の中
    goldBg2: "#4a3a20",    // 押すと進むボタンの地
    atk: "#c0605a",        // 攻撃・敵の行動・危険／ロゴの歯ぐきのつや
    atkBg: "#3a2a2a",      // 敵の行動の枠の中
    def: "#5a88b8",        // 守り・仲間
    mix: "#a88a3a",        // 攻撃と守りの両方を持つカード
    enemy: "#5f8a70",      // 小鬼の体／石板のこけ
    boss: "#8a4a6a",       // ボスの体／ロゴの歯ぐき
    cyan: "#7fe3ff",       // 選んでいるカード・合成モード
    eyeWhite: "#ffffff",   // 敵の目
    eyeDark: "#222222",    // 敵の瞳
    onColor: "#ffffff",    // 色つきの丸の中の文字
    fire: "#ff9d4d",       // たき火／石板の溝の灯り
    wood: "#8a5a2a",       // 宝箱の木
    woodLight: "#a8742f",  // 宝箱のふた
    stone: "#8a8a96",      // 罠の石／ボタンの石板の地
    stoneDark: "#4a4452",  // 罠の土台
    heroFace: "#e8c9a0",   // 自分のキャラの顔
    steel: "#c8ccd8",      // 剣・盾のふち
    tileFight: "#4d3135",   // 地図：戦闘のマス（赤みのある暗色）
    tileChest: "#4c3a22",   // 地図：宝箱のマス（茶）
    tileRest: "#4d3a26",    // 地図：休憩のマス（たき火のだいだい）
    tileTrap: "#3d3d4c",    // 地図：罠のマス（青灰）
    tileMystery: "#45324f", // 地図：？イベントのマス（紫）
    tileShop: "#46432a",    // 地図：商人のマス（黄みどり）
    tileDone: "#2c2833",    // 地図：片づけたマス（地より暗い）
    ail: { bleed: "#e0483e", poison: "#a774d6", weak: "#7388b8", stun: "#f4e46a", vuln: "#e48ab4" },     // 状態異常のマークの塗りとふち：出血＝血の赤・毒＝紫・弱体＝くすんだ青・隙＝うすい赤紫・しびれ＝稲妻の黄（金より緑がかった黄にして、「押せる」の金と分ける）
    motes: ["#c3d6de", "#a5dcc4", "#ffb3c4"],             // 戦闘の背景に舞うチリ。階ごと（1階＝青白・2階＝青緑・3階＝桃色）。奥の光の色に合わせる
    rare: ["#ff9db4", "#ffd685", "#a9e8b4", "#8fdcff", "#cba8ff"],      // 特別な合成（レシピ）で新しいカードができるときの、虹の光。紙の色になじむ淡い5色
    allies: ["#ffb85c", "#5a88b8", "#5f8a70", "#c0605a"], // 地図の上の人の印（自分が金）
} as const;

/**
 * 地図の紙と線の色「夜の古地図」（2026-12-23 ユーザーが5つの案から選んだ。ほかの案の見本は Tools/style-samples/map-look/）。
 * paper＝紙（暗いむら・明るいむら）、line＝下絵の線、frame＝縁取りと方位の印、night＝まだ行っていない所の闇の濃さ（1 で真っ暗）、art＝下絵の濃さ。
 * 部屋のふちは ink、床は tile、闇は dark を使う。手描きの闇（木炭の線）にしたら下絵が沈んだので、紙と下絵を明るくした（変更前 paper #33272c・#82684e、line #e2d0aa、night 0.82、art 0.70）
 */
export const MAP = { paper: ["#3a2c2e", "#927455"], line: "#ecdcb8", frame: "#cbb994", night: 0.80, art: 0.85 } as const;
/** 地図の下絵にのせる、階ごとの淡い色。戦闘の背景の奥の光（tools/make-backdrops.mjs の glow）にそろえる */
export const MAP_TINT: readonly string[] = ["#a9c2cc", "#86c6b2", "#fb9aae"];

export const FONT = {
    head: "'Yusei Magic', sans-serif",              // 見出し・カード名・数字・ボタン
    body: "'Zen Maru Gothic', sans-serif",          // 説明文・ひとこと・凡例
} as const;

/** 舞台（800×450）での大きさ。説明文は 12 以上（ui-rules）。tile は地図の1マスの上限（変更前 44。部屋の間に通路を描けるように広げた）。〜Art はアイテムの絵（店のカード・持ち物の行・使う相手を選ぶ画面）と、レリックの絵（店・持ち物）。ail は状態異常のマーク。logoW はタイトルのロゴの幅。relicText は、店のレリックのカードで、文字のために空ける幅（6文字の名前が入る） */
export const SIZE = { stageW: 800, stageH: 450, tile: 56, minTap: 40, cardArt: 72, bagArt: 48, pickArt: 72, relicArt: 88, relicText: 110, relicBagArt: 42, ail: 20, logoW: 364 } as const;

/**
 * プレイヤーの表記（hud.ts）の大きさ。face〜＝顔、stat＝体力とコインの印、item・relic＝上の帯の小さな絵、relics＝帯に並べるレリックの数（多いときは「＋2」のように省く）、
 * shield〜＝守りの盾、orb〜＝エネルギーの玉（変更前 296。下に山札の枚数を入れた）、mate〜＝左の仲間の行（高さ46＋間6。間は ui-rules の「6以上」）、
 * pile〜＝山札と捨て札（絵の大きさ・幅・高さの位置）、skillTop＝ボタンで使うパッシブの高さの位置、foeMid＝敵のまん中、
 * heroMid＝戦闘の自分のまん中（変更前 185。左に仲間の行が入ったので、右へ36寄せた。style.css の .hero と合わせる）、bar＝足もとの体力の棒の幅（変更前 160。中央の枠（召喚獣・敵3体の行動）に6重なっていた）
 */
export const HUD = { face: 42, faceMate: 34, stat: 24, item: 32, relic: 30, relics: 4, shield: 36, shieldMini: 21, orb: 60, orbTop: 288, mateTop: 58, mateStep: 52, mateLeft: 8, mateW: 138, pile: 24, pileW: 104, pileTop: 388, skillTop: 214, heroMid: 221, foeMid: 615, bar: 146 } as const;

/** CSS から使えるように、変数にして <html> に付ける */
export function applySkin(root: { style: { setProperty(name: string, value: string): void } }): void      // 画面の型（HTMLElement）に頼らない書き方。画面なしのテストからも、このファイルを読めるように
{
    for (const [k, v] of Object.entries(SKIN)) if (typeof v === "string") root.style.setProperty("--" + k, v);
    root.style.setProperty("--font-head", FONT.head);
    root.style.setProperty("--font-body", FONT.body);
}
