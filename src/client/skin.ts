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
    foeFx: {                // 敵の大技の光やほこり（仮）。[明るい芯, 地の色, ふち] の3つ。階の光の色（motes）と、敵の体の色に合わせる
        steel: ["#ffffff", "#c8ccd8", "#4a5262"], bone: ["#fff6e0", "#d8c9a2", "#4a3f33"], moss: ["#d9e8a0", "#8fa650", "#37451f"],
        ember: ["#fff1c2", "#ff8a3c", "#8a2a14"], soul: ["#e6fff6", "#6fe0c0", "#1c5a52"], blood: ["#ffdfe4", "#ff4d68", "#6a1228"],
        dark: ["#3a3244", "#14111a", "#0a080d"], dust: ["#cdbfae", "#8f8174", "#4a4038"], rock: ["#b9b0a8", "#77706f", "#2f2a2e"],
    },
    allies: ["#ffb85c", "#5a88b8", "#5f8a70", "#c0605a"], // 地図の上の人の印（自分が金）
} as const;

export const FONT = {
    head: "'Yusei Magic', sans-serif",              // 見出し・カード名・数字・ボタン
    body: "'Zen Maru Gothic', sans-serif",          // 説明文・ひとこと・凡例
} as const;

/** 舞台（800×450）での大きさ。説明文は 12 以上（ui-rules） */
export const SIZE = { stageW: 800, stageH: 450, tile: 44, minTap: 40 } as const;

/** CSS から使えるように、変数にして <html> に付ける */
export function applySkin(root: HTMLElement): void
{
    for (const [k, v] of Object.entries(SKIN)) if (typeof v === "string") root.style.setProperty("--" + k, v);
    root.style.setProperty("--font-head", FONT.head);
    root.style.setProperty("--font-body", FONT.body);
}
