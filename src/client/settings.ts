// ゲーム中の設定の、項目の表と値。画面は settingsview.ts。
// ここは document や localStorage に頼らない（テストで確かめられるように）。読み書きは settingsview.ts がする。
// 設定は人ごと・端末ごと。挑戦のセーブや通信には入れない（仲間の画面まで変わらないように。セーブの版も上がらない）。

/** 設定の値。数は、つまみの目盛り（0〜10）か、選んだ物の番号 */
export interface Prefs
{
    master: number; bgm: number; se: number; mute: boolean;
    bgmTitle: number; bgmMap: number; bgmBattle: number; bgmShop: number;      // 曲ごとの大きさ。「音楽」にかけ算する
    bright: number; size: number; shake: number; dust: boolean;
    play: number; end: number; left: boolean;
    help: boolean; speed: number; color: boolean;
    turn: number; watch: boolean;
    test: boolean;      // テストプレイ：解放していないキャラも選べる（確かめ用）
}
export type PrefKey = keyof Prefs;

/** はじめの値（見本のとおり。仮） */
export const START: Readonly<Prefs> = {
    master: 8, bgm: 6, se: 8, mute: true,
    bgmTitle: 10, bgmMap: 10, bgmBattle: 5, bgmShop: 10,      // 戦いの曲は、うるさく聞こえるので半分にする（変更前は、ほかの曲と同じ 10）
    bright: 5, size: 0, shake: 2, dust: true,
    play: 0, end: 1, left: false,
    help: true, speed: 1, color: false,
    turn: 1, watch: false,
    test: false,
};

/** 選ぶ設定の番号。app.ts などで、数字のまま比べないように名前を付ける */
export const PLAY = { once: 0, twice: 1 } as const;
export const END = { never: 0, left: 1, always: 2 } as const;
export const TURN = { off: 0, glow: 1 } as const;
/** 画面の揺れの強さ（なし・弱い・ふつう） */
export const SHAKE: readonly number[] = [0, 0.4, 1];
export const RANGE_MAX = 10;
/** 明るさ。目盛り 5 が元の明るさ。1目盛りで 9% 変わる */
export const brightOf = (n: number): number => 1 + (n - START.bright) * 0.09;

interface Base { label: string; help: string; wait?: string }      // wait＝まだ効かない理由。あると、薄く出して、押せなくする
export type Row =
    | Base & { kind: "range"; key: PrefKey }
    | Base & { kind: "toggle"; key: PrefKey }
    | Base & { kind: "pick"; key: PrefKey; options: readonly string[]; soon?: readonly number[] }      // soon＝まだ選べない番号
    | Base & { kind: "open"; id: string; text: string }
    | Base & { kind: "info"; id: "conn" | "name" }
    | Base & { kind: "full" };                                      // 全画面。ブラウザが持つ状態なので、値は覚えない

export interface Category { id: string; name: string; icon: string; hint: string; rows: readonly Row[] }

/** 設定の項目。1行足すと、画面にも出る */
export const CATEGORIES: readonly Category[] = [
    { id: "sound", name: "音", icon: "horn", hint: "音の大きさ。自分の端末だけに効く", rows: [
        { key: "master", kind: "range", label: "全体の音", help: "ぜんぶの音を、まとめて大きく・小さくする" },
        { key: "bgm", kind: "range", label: "音楽", help: "すべての曲を、まとめて大きく・小さくする。0 で流れない" },
        { key: "bgmTitle", kind: "range", label: "タイトルの曲", help: "タイトルと、キャラを選ぶ画面の曲だけを変える" },
        { key: "bgmMap", kind: "range", label: "地図の曲", help: "地図と、出来事の画面の曲だけを変える" },
        { key: "bgmBattle", kind: "range", label: "戦いの曲", help: "戦いの曲だけを変える。戦いの間に動かすと、すぐ聞き比べられる" },
        { key: "bgmShop", kind: "range", label: "店の曲", help: "商人の店の曲だけを変える" },
        { key: "se", kind: "range", label: "効果音", help: "斬る・守る・魔法・足音など。動かすと、その大きさで1回鳴る。0 で鳴らない" },
        { key: "mute", kind: "toggle", label: "裏では消す", help: "ほかのアプリやタブを見ている間は、音を消す" }] },
    { id: "view", name: "画面", icon: "lantern", hint: "見やすさと、動きの強さ。自分の画面だけに効く", rows: [
        { key: "bright", kind: "range", label: "明るさ", help: "暗くて見えにくいときに、上げる" },
        { key: "size", kind: "pick", label: "文字の大きさ", options: ["ふつう", "大きい"], help: "説明の文と、カードの文字を大きくする", wait: "まだ使えない：大きい文字でも、はみ出さない並びを作ってから" },
        { key: "shake", kind: "pick", label: "画面の揺れ", options: ["なし", "弱い", "ふつう"], help: "攻撃が当たったときの揺れ。酔いやすい人は「なし」" },
        { key: "dust", kind: "toggle", label: "背景の動き", help: "灯りのゆれと、舞うチリや火の粉。オフにすると軽くなる" },
        { kind: "full", label: "全画面", help: "ブラウザの枠を隠す。この端末で使えないときは、薄くなる" }] },
    { id: "control", name: "操作", icon: "hand", hint: "押し間違えを減らす設定", rows: [
        { key: "play", kind: "pick", label: "カードの出し方", options: ["1回押す", "2回押す"], help: "2回押す：1回めで選び、もう1回で出す。どちらでも、上へ持ち上げて離せば出る" },
        { key: "end", kind: "pick", label: "終了の確認", options: ["なし", "残りあり", "いつも"], help: "残りあり：まだ出せるカードがあるのに、ターンを終えるときだけ聞き返す" },
        { key: "left", kind: "toggle", label: "左きき用の並び", help: "戦いの、合成とターン終了のボタンを、左に置く" },
        { id: "keys", kind: "open", label: "キーの一覧", text: "見る", help: "パソコンのキーボードで使えるキー", wait: "まだ使えない：いま使えるキーは、設定を開く・閉じる Esc だけ" }] },
    { id: "play", name: "遊び方", icon: "scroll", hint: "薄い項目は、これから使えるようになる", rows: [
        { key: "test", kind: "toggle", label: "テストプレイ", help: "オン：解放していないキャラも、選んで遊べる（確かめ用）" },
        { key: "help", kind: "toggle", label: "説明の文", help: "オフにしても、光る印と「受けるダメージ」は残る", wait: "まだ使えない：練習の戦いと説明の文ができたら、使えるようになる" },
        { key: "speed", kind: "pick", label: "戦いの速さ", options: ["ゆっくり", "ふつう", "はやい"], help: "攻撃などの動きの速さ。自分の画面だけに効く", wait: "まだ使えない：全員の動きができてから" },
        { key: "color", kind: "toggle", label: "色を形でも示す", help: "攻撃・守り・仲間を、色だけでなく形の印でも見分ける", wait: "まだ使えない：形の印を描いてから" },
        { id: "howto", kind: "open", label: "遊び方", text: "読む", help: "守り・合成・観戦の説明を、もう一度読む", wait: "まだ使えない：練習の戦いと一緒に作る" }] },
    { id: "party", name: "仲間", icon: "rally", hint: "いっしょに遊んでいる人のこと", rows: [
        { key: "turn", kind: "pick", label: "番の合図", options: ["なし", "光る", "光る＋音"], soon: [2], help: "待っているあいだに自分の番が来たら、画面のふちが光る（音は、これから）" },
        { key: "watch", kind: "toggle", label: "自動で観戦", help: "先に終わったら、仲間の戦いや選びの画面を、自動で開く" },
        { id: "conn", kind: "info", label: "つながり", help: "30秒とだえると、全員の遊びがそこで止まる（ホストの保存から、再開できる）" },
        { id: "name", kind: "info", label: "自分の名前", help: "遊んでいる間は変えられない（つづきからのとき、名前で席が決まるため）" }] },
];

const VERSION = 1;      // 設定の形の版。1＝最初の形

/** その設定で使える、いちばん大きい数（選ぶ設定は、選べる物の数で決まる） */
function maxOf(key: PrefKey): number
{
    for (const c of CATEGORIES) for (const r of c.rows) if (r.kind === "pick" && r.key === key) return r.options.length - 1;
    return RANGE_MAX;
}

/** 保存した文字から読む。壊れている値・知らない値だけを、はじめの値にする（1つ壊れても、ほかの設定は残す） */
export function parsePrefs(text: string | null): Prefs
{
    const out: Prefs = { ...START };
    let got: unknown = null;
    try { got = text ? JSON.parse(text) : null; } catch { return out; }
    const set = (got as { set?: Record<string, unknown> } | null)?.set;
    if (typeof set !== "object" || set === null) return out;
    for (const key of Object.keys(START) as PrefKey[])
    {
        const v = set[key];
        if (typeof v !== typeof START[key]) continue;
        if (typeof v === "number" && (!Number.isInteger(v) || v < 0 || v > maxOf(key))) continue;
        Object.assign(out, { [key]: v });
    }
    return out;
}
export const packPrefs = (p: Prefs): string => JSON.stringify({ v: VERSION, set: p });

/** いまの設定。中身を書きかえて使う（どの画面からも、同じ物を見る） */
export const prefs: Prefs = { ...START };
