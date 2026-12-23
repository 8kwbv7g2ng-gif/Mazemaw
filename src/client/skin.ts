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
    motes: ["#c3d6de", "#a5dcc4", "#ffb3c4"],             // 戦闘の背景に舞うチリ。階ごと（1階＝青白・2階＝青緑・3階＝桃色）。奥の光の色に合わせる
    allies: ["#ffb85c", "#5a88b8", "#5f8a70", "#c0605a"], // 地図の上の人の印（自分が金）
} as const;

/**
 * 地図の紙と線の色。paper＝紙（暗いむら・明るいむら）、line＝下絵の線、wall＝部屋と通路のふち、floor＝何も無い部屋と通路の床、
 * frame＝縁取りと方位の印、dark＝まだ行っていない所にかぶせる闇、night＝その闇の濃さ（1 で真っ暗）、art＝下絵の濃さ、trail＝通路の代わりに点線でつなぐ。
 * 仮：5つの案を並べて、ユーザーが選ぶところ。?map=1〜5 で見比べられる。決まったら、選ばれなかった案は消す
 */
export interface MapLook { name: string; paper: readonly [string, string]; line: string; wall: string; floor: string; frame: string; dark: string; night: number; art: number; trail: boolean }
export const MAP_LOOKS: readonly MapLook[] = [
    { name: "夜の古地図", paper: ["#33272c", "#82684e"], line: "#e2d0aa", wall: "#e8dcc0", floor: "#3a3244", frame: "#cbb994", dark: "#14111a", night: 0.82, art: 0.70, trail: false },
    { name: "羊皮紙の古地図", paper: ["#9a7d53", "#d6bd8e"], line: "#3b2a1c", wall: "#2a1d14", floor: "#5a4a3c", frame: "#d6bd8e", dark: "#21160f", night: 0.76, art: 0.78, trail: false },
    { name: "宝の地図", paper: ["#94703f", "#d3ab6c"], line: "#4a2f1c", wall: "#2f1f14", floor: "#5f4a36", frame: "#e0bd84", dark: "#2a1a0e", night: 0.62, art: 0.60, trail: true },
    { name: "青墨の測量図", paper: ["#16222f", "#355067"], line: "#b5d2df", wall: "#d8e6ea", floor: "#25384a", frame: "#a9c6d4", dark: "#0c1219", night: 0.84, art: 0.66, trail: false },
    { name: "生きた皮の地図", paper: ["#52302f", "#a06a5a"], line: "#2a1218", wall: "#1d0d12", floor: "#4a2c32", frame: "#c08a76", dark: "#160a0e", night: 0.78, art: 0.85, trail: false },
];
/** 地図の下絵にのせる、階ごとの淡い色。戦闘の背景の奥の光（tools/make-backdrops.mjs の glow）にそろえる */
export const MAP_TINT: readonly string[] = ["#a9c2cc", "#86c6b2", "#fb9aae"];

export const FONT = {
    head: "'Yusei Magic', sans-serif",              // 見出し・カード名・数字・ボタン
    body: "'Zen Maru Gothic', sans-serif",          // 説明文・ひとこと・凡例
} as const;

/** 舞台（800×450）での大きさ。説明文は 12 以上（ui-rules）。tile は地図の1マスの上限（変更前 44。部屋の間に通路を描けるように広げた） */
export const SIZE = { stageW: 800, stageH: 450, tile: 56, minTap: 40 } as const;

/** CSS から使えるように、変数にして <html> に付ける */
export function applySkin(root: HTMLElement): void
{
    for (const [k, v] of Object.entries(SKIN)) if (typeof v === "string") root.style.setProperty("--" + k, v);
    root.style.setProperty("--font-head", FONT.head);
    root.style.setProperty("--font-body", FONT.body);
}
