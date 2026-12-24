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
    atk: "#c0605a",        // 攻撃・敵の行動・危険
    atkBg: "#3a2a2a",      // 敵の行動の枠の中
    atkText: "#f0958c",    // 小さい攻撃の数字（atk のままだと、暗いカードの上で読みにくい）
    defText: "#8fb8e6",    // 小さい守りの数字
    def: "#5a88b8",        // 守り・仲間
    mix: "#a88a3a",        // 攻撃と守りの両方を持つカード
    enemy: "#5f8a70",      // 小鬼の体
    boss: "#8a4a6a",       // ボスの体
    cyan: "#7fe3ff",       // 選んでいるカード・合成モード
    eyeWhite: "#ffffff",   // 敵の目
    eyeDark: "#222222",    // 敵の瞳
    onColor: "#ffffff",    // 色つきの丸の中の文字
    fire: "#ff9d4d",       // たき火
    wood: "#8a5a2a",       // 宝箱の木
    woodLight: "#a8742f",  // 宝箱のふた
    stone: "#8a8a96",      // 罠の石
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

/** 筆で描く絵（inkart.ts：商人・宝箱・敷き布）の色。迷宮の道具なので、鮮やかにせず、革・木・さび・真ちゅうの色にそろえる。光る所だけ、上の SKIN の色を使う。light＝つや */
export const WARES = {
    light: "#f4ead2",                                             // つや・紙
    leather: "#8d5c3a", leatherDark: "#54382b",                   // 荷物の革／その影と、革ひも
    wood: "#7d5533",                                              // 宝箱の板（SKIN.wood より、くすんだ色）
    rope: "#d2b98a", sack: "#8f7a5c", moss: "#5e7347",            // 袋の口の縄／袋と荷物の布／荷物の巻いた布
    iron: "#6f717d", bronze: "#a5793f", goldDark: "#8a5a1e",      // 金具／宝箱の錠／金貨の刻みと、金具の影
    cloak: "#3f5570", hood: "#87403f", scarf: "#a88a3a",          // 商人のマントと敷き布の地／フードと敷き布のふち／えり巻き
} as const;

export const FONT = {
    head: "'Yusei Magic', sans-serif",              // 見出し・カード名・数字・ボタン
    body: "'Zen Maru Gothic', sans-serif",          // 説明文・ひとこと・凡例
} as const;

/** 舞台（800×450）での大きさ。説明文は 12 以上（ui-rules）。tile は地図の1マスの上限（変更前 44。部屋の間に通路を描けるように広げた）。〜Art はアイテムの絵（装備のカード・持ち物の行・使う相手を選ぶ画面）と、持ち物のレリックの絵。ail は状態異常のマーク。店での大きさは shopview.ts */
export const SIZE = { stageW: 800, stageH: 450, tile: 56, minTap: 40, cardArt: 72, bagArt: 48, pickArt: 72, relicBagArt: 42, ail: 20 } as const;

/** CSS から使えるように、変数にして <html> に付ける */
export function applySkin(root: HTMLElement): void
{
    for (const [k, v] of Object.entries(SKIN)) if (typeof v === "string") root.style.setProperty("--" + k, v);
    root.style.setProperty("--font-head", FONT.head);
    root.style.setProperty("--font-body", FONT.body);
}
