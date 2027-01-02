// 戦闘画面の、敵の絵（仮の見た目。絵は tools/make-enemies.mjs で作る）。2階・3階のボスは、まだ app.ts の bossSvg。
// 1体の絵は、頭・腕・持ち物などの部品に分かれている。部品を軸でつないで組み立て、foes.ts の動きの表のとおりに動かす。
// 端末の「動きを減らす」設定のときは、1回だけ描いて止まる
import { enemiesFor, enemyIds, foeDef } from "../core/enemies";
import { FOE_ART } from "./art/foe";
import { drawFx, FX_AREA, fxLength, type FxPlace } from "./foe-fx";
import { changeOf, landsAt, motionsOf, styleOf, type FoeMotion, type FoePose, type Fx, type Loose, type Move } from "./foes";
import { EASES } from "./ease";
import type { FoeLook } from "./foelook";
import { sound } from "./sfx";
import { FIELD, FOE_SHADE, HUD } from "./skin";

/** 部品1つ。n＝名前、up＝付いている親の番号（−1＝無し）、at＝軸、end＝先（足首・手首。無い部品もある）、x・y＝置く場所、w・h・u・v＝部品の絵の中の大きさと場所（画素）。場所はどれも、体のまん中の足もとが (0, 0) の、舞台の値 */
interface FoePart { n: string; up: number; at: number[]; end?: number[]; x: number; y: number; w: number; h: number; u: number; v: number }
/** k＝舞台の1あたりの画素数、aura＝まわりのうすい光の色、box＝絵の範囲 [左, 上, 右, 下]、ground＝床に着いている範囲 [左, 右]。parts は奥から手前の順 */
interface FoeArt { name: string; k: number; aura: string; box: number[]; ground: number[]; parts: FoePart[]; url: string }
const ART: Record<string, FoeArt> = FOE_ART;
const FALLBACK = "s1";                             // 絵の無い敵は、小鬼の絵を使う
const IDS = new Map(enemyIds());
/** 絵を借りる敵（小こけ玉は、こけ玉の絵）なら、その敵の id。大きさは scaleOf */
const artId = (id: string): string => foeDef(id)?.art ?? id;
const scaleOf = (id: string): number => foeDef(id)?.scale ?? 1;

/** 敵の、絵と動きの id。id を持たない敵（floors.json の仮の敵と、前の版のセーブ）は、名前から引く。群れで同じ敵がいるときの「小鬼Ａ」の印は外す */
export function foeId(f: { id?: string; name: string }): string
{
    const id = f.id ?? IDS.get(f.name) ?? IDS.get(f.name.replace(/[ＡＢＣ]$/, ""));
    return id && ART[artId(id)] ? id : FALLBACK;
}
const artOf = (id: string): FoeArt => ART[artId(id)] as FoeArt;
/** この敵の絵があるか（無いボスは、app.ts の仮の絵を出す） */
export const hasFoeArt = (id: string | undefined): boolean => id !== undefined && ART[artId(id)] !== undefined;

/** 敵のいる場所（舞台の座標）。x＝体のまん中、edge＝こちらを向いた側の端、foot＝足もと、half＝足もとの幅の半分 */
export interface Mark { x: number; edge: number; foot: number; half: number }

const AURA = 5;                                    // まわりのうすい光の広がり（舞台の値）
const FRAME_MS = 33;                               // 約30コマ／秒（docs/quality-bar.md）
const LOW = 6;                                     // 手前の足先が、足もとの線より下へ出てよい量。名前の文字にかからないように
const BLEND = 0.09;                                // 前の動きの途中から、次の動きへつなぐ秒数
const RISE = 0.6, POP = 0.3, POP_FROM = 0.7, FADE_PART = 0.3;     // 起き上がる・ふくらんで現れるのにかける秒数、ふくらみ始めの大きさ（1がふだん）、部品（火など）が消える・現れるのにかける秒数
const GROW = 1.6, GATHER = 16;                     // 大きさが変わる速さ（1秒あたり。骨玉）、ばらばらの部品が集まるときに、とちゅうで浮き上がる高さ
type M = [number, number, number, number, number, number];
type Pose = Record<string, Required<Omit<Move, "to">>>;
type Spot = Pose[string];
const REST: Spot = { r: 0, x: 0, y: 0, s: 1, h: 1, w: 1 };       // 立ち姿のまま
const mul = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const at = (m: M, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
/** 点 (ax, ay) を軸にして、s 倍（縦はさらに h 倍、横はさらに w 倍）にして、r 度回し、(x, y) だけずらす */
const turn = (v: Spot, ax: number, ay: number): M =>
{
    const c = Math.cos(v.r * Math.PI / 180) * v.s, s = Math.sin(v.r * Math.PI / 180) * v.s;
    return [c * v.w, s * v.w, -s * v.h, c * v.h, ax + v.x - c * v.w * ax + s * v.h * ay, ay + v.y - s * v.w * ax - c * v.h * ay];
};
/** 置き方 a から b へ、割合 e だけ進んだ所。部品のまん中（x, y）の場所・向き・大きさを、別々に進める（数をそのまま混ぜると、回るとちゅうで、つぶれて見える） */
function between(a: M, b: M, e: number, x: number, y: number, high: number): M
{
    const [ax, ay] = at(a, x, y), [bx, by] = at(b, x, y), deg = (m: M): number => Math.atan2(m[1], m[0]) * 180 / Math.PI, size = (m: M): number => Math.hypot(m[0], m[1]);
    const r = (deg(a) + near(deg(b) - deg(a)) * e) * Math.PI / 180, k = size(a) + (size(b) - size(a)) * e, c = Math.cos(r) * k, s = Math.sin(r) * k;
    return [c, s, -s, c, ax + (bx - ax) * e - c * x + s * y, ay + (by - ay) * e - high * 4 * e * (1 - e) - s * x - c * y];
}
const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 部品の先。byEnd なら、先（end）の分かっている部品は、その場所。無ければ、軸からいちばん遠い角 */
function farthest(a: FoeArt, p: FoePart, byEnd: boolean): number[]
{
    if (byEnd && p.end) return p.end;
    const [x = 0, y = 0] = p.at, far = (q: number[]): number => Math.hypot((q[0] ?? 0) - x, (q[1] ?? 0) - y);
    return [[p.x, p.y], [p.x + p.w / a.k, p.y], [p.x, p.y + p.h / a.k], [p.x + p.w / a.k, p.y + p.h / a.k]].reduce((m, q) => far(q) > far(m) ? q : m);
}
/** 部品が、立ち姿で向いている方向（度）。先（end）があればそちら、無ければ（持ち物）、軸からいちばん遠い角 */
function facing(a: FoeArt, p: FoePart): number
{
    const [x = 0, y = 0] = p.at, far = farthest(a, p, true);
    return Math.atan2((far[1] ?? 0) - y, (far[0] ?? 0) - x) * 180 / Math.PI;
}
const near = (deg: number): number => ((deg % 360) + 540) % 360 - 180;

const SHOULDER = 70;                               // 肩を回してよい角度。これより回すと、太い腕の付け根の裏側が見えてしまう
/** 「この向きへ」（to）で書いた姿勢を、その敵の立ち姿から回す角度（r）に直す。構えの違う敵が、同じ形で当てられるように */
function aimed(a: FoeArt, m: FoeMotion): FoeMotion
{
    const depth = (i: number): number => i < 0 ? 0 : 1 + depth((a.parts[i] as FoePart).up), last: Record<string, number> = {}, spun: Record<string, number> = {};
    const fix = (pose: FoePose): FoePose =>
    {
        const p = { ...pose };
        for (const [n, v] of Object.entries(spun)) if (Math.abs(v) > 180 && p[n]?.r === undefined && p[n]?.to === undefined) p[n] = { ...p[n], r: 360 * Math.round(v / 360) };      // 何周も回した部品は、回りもどさずに、近い所で止める
        const total = (i: number): number => { const q = a.parts[i]; return !q || q.n === "torso" ? 0 : (p[q.n]?.r ?? 0) + total(q.up); };      // 胴から先の、回した角度の合計
        for (const [n, v] of Object.entries(pose).filter(([, v]) => v.to !== undefined).map(([n, v]) => [a.parts.findIndex(q => q.n === n), v] as const).filter(([i]) => i >= 0).sort((x, y) => depth(x[0]) - depth(y[0])))
        {
            const q = a.parts[n] as FoePart, was = last[q.n] ?? 0, r = was + near((v.to as number) - facing(a, q) - was) - total(q.up);      // 1つ前の姿勢の向きから、近いほうへ回す（真上をこえて振っても、逆回りにならない）
            p[q.n] = { ...v, r: (a.parts[q.up] as FoePart | undefined)?.n === "torso" ? Math.min(SHOULDER, Math.max(-SHOULDER, r)) : r };      // 足りない分は、その先の部品が回る
        }
        a.parts.forEach((q, i) => { last[q.n] = total(i); spun[q.n] = p[q.n]?.r ?? 0; });
        return p;
    };
    return { ...m, ...(m.base ? { base: fix(m.base) } : {}), keys: m.keys.map(k => ({ ...k, p: fix(k.p) })) };
}

/** 力が抜けている構え（slump）のまま受けるダメージの動き：その構えの姿勢に、ダメージの動きを足す。立ち姿から始めると、床に落ちた棺やころんだ獣が、当たるたびに起き上がって見える */
function onTop(low: FoePose, m: FoeMotion): FoeMotion
{
    const sum = (p: FoePose): FoePose => Object.fromEntries([...new Set([...Object.keys(low), ...Object.keys(p)])].map(n =>
    {
        const a = low[n] ?? {}, b = p[n] ?? {}, add = (k: "r" | "x" | "y"): number => (a[k] ?? 0) + (b[k] ?? 0), times = (k: "s" | "h" | "w"): number => (a[k] ?? 1) * (b[k] ?? 1);
        return [n, { r: add("r"), x: add("x"), y: add("y"), s: times("s"), h: times("h"), w: times("w") }];
    }));
    return { ...m, base: sum(m.base ?? {}), keys: m.keys.map(k => ({ ...k, p: sum(k.p) })) };
}

/** 部品1つの絵（body）と、まわりのうすい光（glow）。毎こま光をぼかし直すと重いので、始めに1回だけ作っておく */
interface Skin { body: HTMLCanvasElement; glow: HTMLCanvasElement }
const GLOW = 3;                                    // 光の絵は、縦横 3分の1 の細かさで持つ（ぼけているので、粗くても分からない）
/** 部品の絵を、画素数 d（舞台の1あたり）で用意する */
function skin(a: FoeArt, p: FoePart, im: HTMLImageElement, d: number): Skin
{
    const make = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const w = p.w / a.k, h = p.h / a.k, body = make(w * d, h * d), g = body.getContext("2d"), e = d / GLOW, glow = make((w + AURA * 4) * e, (h + AURA * 4) * e), o = glow.getContext("2d");
    if (g) { g.imageSmoothingQuality = "high"; g.drawImage(im, p.u, p.v, p.w, p.h, 0, 0, body.width, body.height); }
    // 絵そのものは枠の外に描き、影だけを枠の中へ落とす
    if (o) { o.shadowColor = a.aura; o.shadowBlur = AURA * e; o.shadowOffsetX = glow.width * 2; o.drawImage(body, AURA * 2 * e - glow.width * 2, AURA * 2 * e, w * e, h * e); }
    return { body, glow };
}

/** 部品 i を w で置いたときの、いちばん低い所。絵は箱の角まではないので、箱に内側から接する円で見る */
function lowest(a: FoeArt, i: number, w: M): number
{
    const p = a.parts[i] as FoePart, hw = p.w / a.k / 2, hh = p.h / a.k / 2;
    return at(w, p.x + hw, p.y + hh)[1] + Math.hypot(w[1] * hw, w[3] * hh);
}
/** 床に着けておく足。体が動いても、足首がこの場所に残るように、ももとすねの角度を計算で決める */
interface Leg { up: number; low: number; foot: string; hip: number[]; knee: number[]; ankle: number[]; side: number }
/** ひざの無い、1本の足。付け根が動いても、先が床（または part＝足首から先の部品）に残るように、向きと長さを決める */
interface Pin { leg: number; foot: string; part: number; at: number[]; end: number[] }
const STRETCH = [0.8, 1.25] as const;              // 1本の足を、もとの何倍まで縮める・伸ばすか。これより遠いと、足が床をすべる

/** 床の下へ突き抜けやすい、垂れた部品：[付け根, 先の候補…]。足（feet）は別の計算で床に着くので、ここには書かない */
const HANGING: Record<string, [string, ...string[]][]> = {
    man: [["armL", "itemL", "foreL"], ["armR", "itemR", "foreR"], ["itemR", "itemR"]],
    spider: [["legL3", "legL3"], ["legR3", "legR3"]],
    eye: [["armL", "armL"], ["thighL", "thighL"], ["thighM", "thighM"], ["thighR", "thighR"], ["armR", "armR"]],
    stone: [["armL", "foreL"], ["armR", "foreR"]],
    maid: [["armL", "itemL", "foreL"], ["armR", "itemR", "foreR"], ["itemR", "itemR"]],
    wraith: [["armL", "foreL"]],
};
/** 外れて落ちる部品の、外れた瞬間の置き方と、落ち方 */
interface Dropped { m: M; mid: number[]; x: number; r: number; y1: number; up: number; fall: number; high: number }
const GRAVITY = 900;                               // 落ちる速さの増え方（舞台の値／秒の2乗）
const BOUNCE = 0.24;                               // 床に当たってから、はね終わるまでの秒数

/** 垂れた部品1本。つめ・持ち物の先（tip）が、床の下（floor より下）へ出ないように、付け根で持ち上げる */
interface Arm { arm: number; tips: { last: number; tip: number[]; floor: number }[]; side: number }

/** 敵1体。部品を組み立てて canvas に描く */
export class FoeActor
{
    readonly canvas = document.createElement("canvas");
    /** canvas の範囲 [左, 上, 右, 下]。足もとが (0, 0) の、舞台の値。どの動きでも、はみ出さない広さ */
    readonly area: number[];
    /** いまの、体の前後のずれ（影を、体に付いてこさせる） */
    lean = 0;
    private readonly d: number;                                    // 舞台の1あたりの、canvas の画素数
    private readonly ox: number; private readonly oy: number;      // 足もとの、canvas の中での場所
    private readonly skins: Skin[];
    private readonly order: number[];                              // 重ねる順番（奥から）
    private readonly legs: Leg[] = [];
    private readonly pins: Pin[] = [];
    private readonly arms: Arm[] = [];
    private readonly low: number[];                                // 部品ごとの、立ち姿での下の端。倒れたときに床へ着ける高さは、これより上にしない
    private hidden: ReadonlySet<string> = new Set();               // いま見せない部品（消えた火など）
    private shown: number[];                                       // 部品ごとの濃さ（0〜1）。見せる・見せないが変わったら、少しずつ変える
    private readonly size: number; private readonly slow: number;
    private readonly motions: Record<string, FoeMotion>;
    private motion: FoeMotion | null = null;
    private mt = 0;
    private from: Pose | null = null;                              // つなぎ始めの姿勢
    private bt = 0;
    private readonly dropped = new Map<string, Dropped>();         // いまの動きで、外れて落ちた部品
    private next: { name: string; wait: number } | null = null;    // 少し待ってから始める動き（受ける側の用意に合わせる）。name が空なら、待っている間の構え（stance）
    private stance = "idle";                                       // 何もしていないときの動き（次に大技を出すときは ready。ほかは foelook.ts）
    private soft = 0;                                              // 起き上がるときの、つなぎの秒数（ふつうは 0）
    private strewn: Map<number, M> | null = null;                  // 起き上がる前に、床に散らばっていた部品の場所（そこから、体へ集まる）
    private big = 1; private bigTo = 1;                            // いまの大きさと、なりたい大きさ（1＝そのまま。骨玉）

    /** show＝画面での大きさ（1＝そのまま）。小さく出す敵は、その分だけ小さい canvas に描く（群れでも軽いように） */
    constructor(readonly id: string, im: HTMLImageElement, motions: Record<string, FoeMotion> = motionsOf(id), show = 1)
    {
        const a = artOf(id), all0 = Object.fromEntries(Object.entries(motions).map(([n, m]) => [n, aimed(a, m)])), { slump, hurt } = all0;
        this.motions = slump?.base && hurt ? { ...all0, hurtLow: onTop(slump.base, hurt) } : all0;
        const p = a.parts[0] as FoePart, st = styleOf(id);
        this.low = a.parts.map(q => q.up < 0 && !/^(thigh|shin)/.test(q.n) ? q.y + q.h / a.k : LOW); this.shown = a.parts.map(() => 1); this.hide([], true);
        this.size = st.size; this.slow = st.slow ?? 1;
        for (const [up, low, foot] of st.feet)
        {
            const i = a.parts.findIndex(q => q.n === up), j = a.parts.findIndex(q => q.n === low), u = a.parts[i], l = a.parts[j];
            if (!u || !l?.end || l.up !== i) continue;
            const hip = u.at, knee = l.at, ankle = l.end, d = (q: number[], r: number[], k: number): number => (r[k] ?? 0) - (q[k] ?? 0);
            const bend = d(hip, knee, 0) * d(knee, ankle, 1) - d(hip, knee, 1) * d(knee, ankle, 0);      // ひざが、どちらへ曲がっているか
            this.legs.push({ up: i, low: j, foot, hip, knee, ankle, side: Math.abs(bend) > 0.12 * Math.hypot(d(hip, knee, 0), d(hip, knee, 1)) * Math.hypot(d(knee, ankle, 0), d(knee, ankle, 1)) ? Math.sign(bend) : -1 });      // ほぼまっすぐなら、前（左）へ曲げる
        }
        for (const [leg, foot] of st.pins)
        {
            const i = a.parts.findIndex(q => q.n === leg), q = a.parts[i];
            if (q?.end) this.pins.push({ leg: i, foot, part: a.parts.findIndex(o => o.n === foot && o !== q), at: q.at, end: q.end });
        }
        for (const [arm, ...rest] of HANGING[st.body] ?? [])
        {
            const i = a.parts.findIndex(q => q.n === arm), tips = rest.map(n => a.parts.findIndex(q => q.n === n)).filter(j => j >= 0).map(last => { const tip = farthest(a, a.parts[last] as FoePart, false); return { last, tip, floor: Math.max(LOW, tip[1] ?? 0) }; });      // 立ち姿でもっと下にあるなら、そこまでは良い
            if (i >= 0 && tips.length) this.arms.push({ arm: i, tips, side: 0 });
        }
        // 武器より手前に描く足があれば、武器の腕の奥へ移す（踏み込んで振り下ろしたときに、武器がひざに隠れない）
        const all = a.parts.map((_, i) => i), arm = all.findIndex(i => /^(gripR|armR|foreR|itemR)$/.test((a.parts[i] as FoePart).n)), item = a.parts.findIndex(q => q.n === "itemR"), legs = all.filter(i => i > arm && item >= 0 && /^(thigh|shin)/.test((a.parts[i] as FoePart).n));
        this.order = item > Math.max(-1, ...legs) ? all : [...all.slice(0, arm), ...legs, ...all.slice(arm).filter(i => !legs.includes(i))];
        this.area = this.reach(a);
        const [l = 0, t = 0, r = 0, b = 0] = this.area;
        // 部品の画素が、canvas の画素とぴったり重なる場所に置く（止まっているときに、ぼやけない）
        this.d = a.k * show; this.skins = a.parts.map(q => skin(a, q, im, this.d));
        const fit = (v: number, o: number): number => Math.round((o + v) * this.d) / this.d - v;
        this.ox = fit(p.x, -l); this.oy = fit(p.y, -t);
        this.canvas.width = Math.ceil((r - l) * this.d); this.canvas.height = Math.ceil((b - t) * this.d);
        this.play("idle");
        if (this.motion) { this.mt = Math.random() * this.motion.len; this.from = null; }      // 群れの息が、そろわないように
    }

    get moving(): boolean { return this.next !== null || this.motion !== null && !(this.motion.stay && this.mt >= lengthOf(this.motion)) || this.big !== this.bigTo || this.shown.some((v, i) => v !== this.aim(i)); }
    private aim(i: number): number { return this.hidden.has((artOf(this.id).parts[i] as FoePart).n) ? 0 : 1; }
    /** 見せない部品を決める（消えた火・まだ食べていないカードなど）。now＝少しずつでなく、すぐ変える */
    hide(names: readonly string[], now = false): void { this.hidden = new Set([...names, ...(styleOf(this.id).hide ?? [])]); if (now) this.shown = this.shown.map((_, i) => this.aim(i)); }
    /** 大きさを変える（1＝そのまま。骨玉は、体力で変わる）。now＝少しずつでなく、すぐ変える */
    grow(size: number, now = false): void { this.bigTo = size; if (now) this.big = size; }
    get scale(): number { return this.big; }
    /** 小さい所から、ふくらんで現れる（くっついた・分かれた敵） */
    pop(): void { this.from = { root: { ...REST, s: POP_FROM } }; this.bt = 0; this.soft = POP; }
    /** 倒れていた敵が、起き上がる（もどってくるボス・骨の山）。外れて落ちた部品も、体へもどる */
    rise(): void { const lying = this.loosened(); this.next = null; this.start(this.motions[this.stance] ?? null); this.soft = RISE; this.strewn = lying.size ? lying : null; }
    /** 倒れる。over＝もう倒れたあと（途中から画面に出したとき）。かかる秒数を返す */
    fall(over: boolean): number { this.next = null; this.start((this.stance === "slump" ? this.motions.downLow : undefined) ?? this.motions.down ?? null); if (over && this.motion) { this.mt = lengthOf(this.motion); this.from = null; } return this.motion ? lengthOf(this.motion) : 0; }
    motionOf(name: string): FoeMotion | null { return this.motions[name] ?? null; }
    motionLength(name: string): number { const m = this.motions[name]; return m ? lengthOf(m) : 0; }
    /** 動きを始める。表に無い名前なら、何もしない */
    get attacking(): boolean { return (this.next !== null && this.next.name !== "") || this.motion !== null && (this.motion === this.motions.attack || this.motion === this.motions.skill); }
    /** wait＝始めるまで待つ秒数。その間は、いまの構えのまま */
    play(name: string, wait = 0): FoeMotion | null { const m = this.motions[name]; if (m && wait > 0) this.next = { name, wait }; else if (m) this.start(m); return m ?? null; }
    private start(m: FoeMotion | null): void { this.soft = 0; this.from = this.motion ? this.pose() : null; for (const v of Object.values(this.from ?? {})) v.r = near(v.r); this.bt = 0; this.motion = m; this.mt = 0; this.dropped.clear(); this.strewn = null; }
    /** ダメージを受けた。力が抜けている間は、その構えのまま揺れる。いまの一撃で力が抜けるなら、立ったまま痛がってから、くずれる */
    ouch(): void { const late = this.next?.name === ""; if (late) this.next = null; this.play(!late && this.stance === "slump" && this.motions.hurtLow ? "hurtLow" : "hurt"); }
    /** 待っている間の構え（ready＝次に大技を出すので力をためる、wide＝口を開けている、sleep＝眠っている）。その敵に無い構えは idle。ほかの動きの途中なら、終わってから変わる。wait＝変わるまでの秒数（自分の攻撃が当たる前に、棺が落ちたり、敵がころんだりしないように） */
    stand(name: string, wait = 0): void { const was = this.stance; this.stance = this.motions[name] ? name : "idle"; if (was !== this.stance && !this.next && this.motion === this.motions[was]) { if (wait > 0) this.next = { name: "", wait }; else this.play(this.stance); } }

    step(dt: number): void
    {
        this.shown = this.shown.map((v, i) => { const to = this.aim(i), d = dt / FADE_PART; return Math.abs(to - v) <= d ? to : v + Math.sign(to - v) * d; });
        this.big = Math.abs(this.bigTo - this.big) <= GROW * dt ? this.bigTo : this.big + Math.sign(this.bigTo - this.big) * GROW * dt;
        if (this.next && (this.next.wait -= dt) <= 0) { const { name } = this.next; this.next = null; this.play(name || this.stance); }
        const m = this.motion;
        if (!m) return;
        this.bt += dt; this.mt += m.loop ? dt / this.slow : dt;
        if (m.loop) this.mt %= m.len;
        else if (this.mt >= lengthOf(m) && !m.stay) { const low = m === this.motions.hurtLow; this.motion = null; this.play(this.stance); this.from = low ? null : {}; }      // 立ち姿から、つないで始める（力が抜けている構えのまま受けたときは、もうその姿勢にいる）
    }

    /** いまの、部品すべての動き。lag のある部品は、その分だけ前の瞬間の姿勢になる */
    private pose(): Pose
    {
        const out: Pose = {}, m = this.motion, blend = this.soft || (m?.blend ?? BLEND), mix = this.from && this.bt < blend ? EASES.both(this.bt / blend) : 1;
        const names = new Set([...Object.keys(this.from ?? {}), ...Object.keys(m?.base ?? {}), ...(m?.keys.flatMap(k => Object.keys(k.p)) ?? [])]);
        for (const n of names)
        {
            const v = { ...REST }, lag = m?.lag?.[n] ?? 0, t = m?.loop ? (this.mt - lag + m.len) % m.len : this.mt - lag;
            for (const c of ["r", "x", "y", "s", "h", "w"] as const)
            {
                const rest = v[c]; let from = m?.base?.[n]?.[c] ?? rest, t0 = 0, val = from;
                for (const key of m?.keys ?? [])
                {
                    const to = key.p[n]?.[c] ?? rest;
                    if (t >= key.t) { from = val = to; t0 = key.t; continue; }
                    if (t > t0) val = from + (to - from) * EASES[key.ease]((t - t0) / (key.t - t0));
                    break;
                }
                if (c === "x" || c === "y") val *= this.size;
                v[c] = mix < 1 ? (this.from?.[n]?.[c] ?? rest) * (1 - mix) + val * mix : val;
            }
            out[n] = v;
        }
        return out;
    }

    /** 部品ごとの置き方。足は、体の動きに合わせて、床に残る角度へ直す。lift＝体が床より下へ出ないように、持ち上げる量 */
    private place(base: M, pose: Pose, lift = 0): M[]
    {
        const a = artOf(this.id), rest = REST, root = mul([base[0], base[1], base[2], base[3], base[4], base[5] - lift], turn(pose.root ?? rest, 0, 0)), done: (M | undefined)[] = [], bent = new Map<number, Spot>();
        const free = this.loosened(), back = this.strewn && this.bt < RISE ? EASES.both(this.bt / RISE) : 1;
        const hung = (i: number): M => (p => mul(p.up >= 0 ? world(p.up) : p.n === "floor" ? base : root, turn(bent.get(i) ?? pose[p.n] ?? rest, p.at[0] ?? 0, p.at[1] ?? 0)))(a.parts[i] as FoePart);      // floor＝床の小石など。体が跳んでも、床に残る
        const gathered = (i: number): M => { const from = back < 1 ? this.strewn?.get(i) : undefined, p = a.parts[i] as FoePart, to = hung(i); return from ? between(mul(base, from), to, back, p.x + p.w / a.k / 2, p.y + p.h / a.k / 2, GATHER * base[3]) : to; };
        const world = (i: number): M => free.get(i) ? mul(base, free.get(i) as M) : done[i] ??= gathered(i);
        // 踏み込みで後ろ足が届かなくなるときは、足を引きずらずに、腰を落とす
        const trunk = a.parts.findIndex(p => p.n === "torso");
        let drop = 0;
        for (const g of this.legs)
        {
            const [hx = 0, hy = 0] = g.hip, [kx = 0, ky = 0] = g.knee, [ax = 0, ay = 0] = g.ankle, f = pose[g.foot] ?? rest, w = world((a.parts[g.up] as FoePart).up), q = Math.hypot(w[0], w[1]);
            const len = (Math.hypot(kx - hx, ky - hy) + Math.hypot(ax - kx, ay - ky)) * q * 0.995, X = root[0] * (ax + f.x) + root[2] * (ay + f.y) + root[4], Y = root[1] * (ax + f.x) + root[3] * (ay + f.y) + root[5];
            const far = X - (w[0] * hx + w[2] * hy + w[4]), high = Y - (w[1] * hx + w[3] * hy + w[5]);
            drop = Math.max(drop, Math.min(len * 0.3, high - Math.sqrt(Math.max(0, len * len - far * far))) * Math.max(0, 1 + f.y / 8));      // 持ち上げている足（f.y が−）は、数えない
        }
        if (drop > 0) { const w = world(trunk); done.length = 0; done[trunk] = [w[0], w[1], w[2], w[3], w[4], w[5] + drop]; }
        for (const g of this.legs)
        {
            const [hx = 0, hy = 0] = g.hip, [kx = 0, ky = 0] = g.knee, [ax = 0, ay = 0] = g.ankle, f = pose[g.foot] ?? rest, up = (a.parts[g.up] as FoePart).up, w = up < 0 ? root : world(up);
            const X = root[0] * (ax + f.x) + root[2] * (ay + f.y) + root[4] - w[4], Y = root[1] * (ax + f.x) + root[3] * (ay + f.y) + root[5] - w[5], q = w[0] * w[3] - w[1] * w[2];
            const dx = (w[3] * X - w[2] * Y) / q - hx, dy = (w[0] * Y - w[1] * X) / q - hy;                 // 足の付け根から見た、足首を置きたい場所
            const l1 = Math.hypot(kx - hx, ky - hy), l2 = Math.hypot(ax - kx, ay - ky), d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
            const dir = Math.atan2(dy, dx), at = dir - g.side * Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)), low = Math.atan2(Math.sin(dir) * d - Math.sin(at) * l1, Math.cos(dir) * d - Math.cos(at) * l1);
            const deg = (v: number): number => near(v * 180 / Math.PI), r1 = deg(at - Math.atan2(ky - hy, kx - hx));
            bent.set(g.up, { ...rest, r: r1 }); bent.set(g.low, { ...rest, r: deg(low - Math.atan2(ay - ky, ax - kx)) - r1 });
        }
        for (const g of this.pins)
        {
            const [sx = 0, sy = 0] = g.at, [ex = 0, ey = 0] = g.end, up = (a.parts[g.leg] as FoePart).up, w = up < 0 ? root : world(up), own = pose[(a.parts[g.leg] as FoePart).n] ?? rest, f = pose[g.foot] ?? rest;
            const [X, Y] = g.part >= 0 ? at(world(g.part), ex, ey) : at(root, ex + f.x, ey + f.y), q = w[0] * w[3] - w[1] * w[2];
            const dx = (w[3] * (X - w[4]) - w[2] * (Y - w[5])) / q - sx, dy = (w[0] * (Y - w[5]) - w[1] * (X - w[4])) / q - sy, len = Math.hypot(ex - sx, ey - sy);
            bent.set(g.leg, { ...rest, r: near((Math.atan2(dy, dx) - Math.atan2(ey - sy, ex - sx)) * 180 / Math.PI), s: Math.min(STRETCH[1], Math.max(STRETCH[0], Math.hypot(dx, dy) / len)) * own.s });
        }
        // 倒れて横になった体を、床の上へ持ち上げる。腕は、持ち上げたあとで床に着ける（先に着けると、持ち上げたときに飛ぶ）
        if (this.motion?.lie && lift === 0)
        {
            const held = (i: number): boolean => i < 0 || ((a.parts[i] as FoePart).n !== "floor" && !free.has(i) && !this.arms.some(g => g.arm === i) && held((a.parts[i] as FoePart).up));      // 外れて落ちた部品は、もう床の上にある
            const over = Math.max(0, ...a.parts.map((_, i) => held(i) ? lowest(a, i, world(i)) - (base[3] * (Math.max(LOW, this.low[i] ?? 0) + (this.motion?.sink ?? 0)) + base[5]) : 0));
            if (over > 0) return this.place(base, pose, over);
        }
        // 垂らした長い腕と、振り下ろした武器。ふだんの攻撃では、武器が床をかすめて通るので、右腕は倒れるときだけ、武器は大技と倒れるときだけ
        const lying = this.motion?.lie === true;
        for (const g of this.arms)
        {
            const q = a.parts[g.arm] as FoePart;
            if ((q.n === "armR" && !this.motion?.stay) || (q.n === "itemR" && !lying && !this.motion?.base)) continue;
            const end = g.tips.find(e => !free.has(e.last));      // 持ち物が、もう外れて落ちたなら、手の先で見る
            if (!end || free.has(g.arm)) continue;
            const w = world(end.last), up = world(q.up), [sx, sy] = at(up, q.at[0] ?? 0, q.at[1] ?? 0), [tx, ty] = at(w, end.tip[0] ?? 0, end.tip[1] ?? 0), floor = base[3] * end.floor + base[5], R = Math.hypot(tx - sx, ty - sy);
            if (ty <= floor || floor - sy >= R || (floor <= sy && !lying)) { g.side = 0; continue; }
            // 先が床に着く角度は、左右に1つずつある。着いた瞬間に近かったほうを、離れるまで使う（途中で変えると、急に反対側へ跳ねる）
            const to = Math.asin(Math.max(0, floor - sy) / R), now = Math.atan2(ty - sy, tx - sx), off = (v: number): number => near((v - now) * 180 / Math.PI);
            g.side ||= Math.abs(off(to)) <= Math.abs(off(Math.PI - to)) ? 1 : -1;
            const fix = off(g.side > 0 ? to : Math.PI - to);
            bent.set(g.arm, { ...(pose[q.n] ?? rest), r: (pose[q.n]?.r ?? 0) + fix });
            const under = (i: number): boolean => i >= 0 && (i === g.arm || under((a.parts[i] as FoePart).up));
            a.parts.forEach((_, i) => { if (under(i)) done[i] = undefined; });
        }
        return a.parts.map((_, i) => world(i));
    }

    /** 外れて落ちている部品の、いまの置き方（足もとが (0, 0)） */
    private loosened(): Map<number, M>
    {
        const a = artOf(this.id), out = new Map<number, M>(), m = this.motion;
        if (!m?.loose) return out;
        for (const [n, l] of Object.entries(m.loose))
        {
            const i = a.parts.findIndex(p => p.n === n);
            if (i < 0 || this.mt <= l.t || l.t >= this.limit) continue;
            let d = this.dropped.get(n);
            if (!d) this.dropped.set(n, d = this.letGo(a, i, l));
            const t = this.mt - l.t, u = Math.min(1, t / d.fall), v = Math.min(1, Math.max(0, t - d.fall) / BOUNCE), slide = u < 1 ? 0.8 * u : 0.8 + 0.2 * EASES.out(v), spin = (u < 1 ? 0.88 * u : 0.88 + 0.12 * EASES.out(v)) * d.r;
            const [mx = 0, my = 0] = d.mid, y = u < 1 ? my - d.up * t + GRAVITY * t * t / 2 : d.y1 - 4 * d.high * v * (1 - v), turned = turn({ ...REST, r: spin, x: d.x * slide, y: y - my }, mx, my);
            out.set(i, mul(turned, d.m));
        }
        return out;
    }
    private limit = Infinity;      // 外れた瞬間の姿勢を求めている間は、それより前に外れた部品だけを数える
    private letGo(a: FoeArt, i: number, l: Loose): Dropped
    {
        const now = this.mt, bt = this.bt, was = this.limit; this.mt = l.t; this.bt = 9; this.limit = l.t;
        const all = this.place([1, 0, 0, 1, 0, 0], this.pose()), m = all[i] as M; this.mt = now; this.bt = bt; this.limit = was;
        const p = a.parts[i] as FoePart, mid = at(m, p.x + p.w / a.k / 2, p.y + p.h / a.k / 2), spin = turn({ ...REST, r: l.r }, mid[0], mid[1]), up = (l.up ?? 0) * this.size;
        // 付いてくる子（腕の先の手など）も見て、いちばん低い所が床に着くようにする（自分だけで見ると、手が床の下へ沈む）
        const under = (j: number): boolean => j >= 0 && (j === i || (!((a.parts[j] as FoePart).n in (this.motion?.loose ?? {})) && under((a.parts[j] as FoePart).up)));
        const low = Math.max(...a.parts.map((_, j) => under(j) ? lowest(a, j, mul(spin, all[j] as M)) : -Infinity));
        const y1 = Math.max(mid[1] - 1, mid[1] + LOW - 2 + (l.low ?? 0) * this.size - low), fall = Math.max(0.05, (up + Math.sqrt(up * up + 2 * GRAVITY * Math.max(0, y1 - mid[1]))) / GRAVITY);
        return { m, mid, x: l.x * this.size, r: l.r, y1, up, fall, high: Math.min(9, 0.1 * (y1 - mid[1]) + up * up / GRAVITY * 0.1) };
    }

    /** どの動きでも、はみ出さない範囲 */
    private reach(a: FoeArt): number[]
    {
        const box = [a.box[0] ?? 0, a.box[1] ?? 0, a.box[2] ?? 0, a.box[3] ?? 0];
        for (const m of Object.values(this.motions)) for (let t = 0; t <= lengthOf(m); t += 0.05)
        {
            if (t === 0) this.dropped.clear();
            this.motion = m; this.mt = t; this.bt = 9;
            this.place([1, 0, 0, 1, 0, 0], this.pose()).forEach((w, i) =>
            {
                const p = a.parts[i] as FoePart;
                for (const [x, y] of [[p.x, p.y], [p.x + p.w / a.k, p.y], [p.x, p.y + p.h / a.k], [p.x + p.w / a.k, p.y + p.h / a.k]] as [number, number][])
                {
                    const X = w[0] * x + w[2] * y + w[4], Y = w[1] * x + w[3] * y + w[5];
                    box[0] = Math.min(box[0] as number, X); box[1] = Math.min(box[1] as number, Y); box[2] = Math.max(box[2] as number, X); box[3] = Math.max(box[3] as number, Y);
                }
            });
        }
        this.motion = null; this.mt = 0; this.dropped.clear();
        return box.map((v, i) => i < 2 ? Math.floor(v) - AURA * 2 : Math.ceil(v) + AURA * 2);
    }

    draw(): void
    {
        const a = artOf(this.id), g = this.canvas.getContext("2d"), d = this.d;
        if (!g) return;
        const pose = this.pose(), e = d * this.big, at = this.place([e, 0, 0, e, this.ox * d, this.oy * d], pose);
        this.lean = (pose.root?.x ?? 0) + (pose.torso?.x ?? 0) * 0.7;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
        // 先に光を全部描いてから、部品を重ねる（部品の上に、となりの部品の光がかからない）
        const seen = (i: number): boolean => { g.globalAlpha = this.shown[i] ?? 1; return g.globalAlpha > 0; };
        a.parts.forEach((p, i) => { if (!seen(i)) return; const c = (this.skins[i] as Skin).glow; g.setTransform(...(at[i] as M)); g.drawImage(c, p.x - AURA * 2, p.y - AURA * 2, c.width * GLOW / d, c.height * GLOW / d); });
        this.order.forEach(i => { if (!seen(i)) return; const p = a.parts[i] as FoePart, c = (this.skins[i] as Skin).body; g.setTransform(...(at[i] as M)); g.drawImage(c, p.x, p.y, c.width / d, c.height / d); });
        g.globalAlpha = 1;
    }
}
/** 動きの長さ（秒）。遅れてくる部品が、動き終わるまで */
const lengthOf = (m: FoeMotion): number => m.loop ? m.len : m.len + Math.max(0, ...Object.values(m.lag ?? {}));

/** maxW・maxH に入る大きさ（1＝そのまま。大きくはしない） */
const fitOf = (id: string, maxW: number, maxH: number): number => { const a = artOf(id), k = scaleOf(id); return Math.min(1, maxW / (((a.box[2] ?? 0) - (a.box[0] ?? 0)) * k), maxH / -((a.box[1] ?? -1) * k)); };
const EVEN = 1.2;                                  // 群れの中で、いちばん小さく縮めた敵の何倍まで大きく出してよいか
/** 群れのときの、大きさの上限。1体ずつ枠いっぱいにすると、小さい敵が、強い敵より大きく見えてしまうため */
export const groupLimit = (ids: string[], maxW: number, maxH: number): number => EVEN * Math.min(...ids.map(id => fitOf(id, maxW, maxH)));

/** 敵を立たせる場所と大きさ。x＝体のまん中、foot＝足もとの高さ、left〜right＝立ち姿がはみ出してはいけない範囲、limit＝大きさの上限（舞台の座標） */
export interface FoeSpot { x: number; foot: number; left: number; right: number; maxH: number; limit?: number }
function stand(id: string, s: FoeSpot): { a: FoeArt; k: number; cx: number; cy: number }
{
    const a = artOf(id), [l = 0, , r = 0, b = 0] = a.box, k = Math.min(s.limit ?? 1, fitOf(id, s.right - s.left, s.maxH)) * scaleOf(id);
    // 武器や翼が範囲からはみ出すときだけ、その分ずらす
    return { a, k, cx: Math.min(s.right - r * k, Math.max(s.left - l * k, s.x)), cy: s.foot - Math.max(0, b * k - LOW) };
}
const OVER = 20;                                   // 頭より上へ出ている武器や手に、印が重なってよい高さ
/** 頭の上（次の行動の印を出す所）。x は、頭と体のまん中の間（頭が前へ出た獣でも、体の上に見えるように） */
export function foeTop(id: string, s: FoeSpot): { x: number; y: number }
{
    const { a, k, cx, cy } = stand(id, s), h = a.parts.find(p => p.n === "head"), top = a.box[1] ?? 0;
    return h ? { x: cx + (h.x + h.w / a.k / 2) / 2 * k, y: cy + Math.min(h.y, top + OVER) * k } : { x: cx, y: cy + top * k };
}

/** 立ち姿の、左の端と右の端（舞台の座標） */
export function foeSpan(id: string, s: FoeSpot): [number, number]
{
    const { a, k, cx } = stand(id, s);
    return [cx + (a.box[0] ?? 0) * k, cx + (a.box[2] ?? 0) * k];
}
/** 飛ばした物が当たる所。こちらを向いた側（足の左端）の、体の高さのまん中 */
export function foeHit(id: string, s: FoeSpot): [number, number]
{
    const { a, k, cx, cy } = stand(id, s);
    return [cx + (a.ground[0] ?? 0) * k, cy + (a.box[1] ?? 0) * k / 2];
}

/**
 * 敵の絵の枠（大きさ0。足もとの場所に置く）と、足もとの影。絵は、画面に置いたあと mountFoes が入れる。
 * slot＝何番目の敵か、hp＝いまの体力（減ったら、ダメージの動きを始める）、fight＝どの戦いか（同じ種類の敵と続けて戦うとき、前の戦いの続きと取りちがえないように）
 */
export function foeHtml(foe: { slot: number; hp: number; fight: string; look: FoeLook & { id: string } }, spot: FoeSpot): string
{
    const { id, stance, hide, act, call, size = 1 } = foe.look, { a, k, cx, cy } = stand(id, spot), [gl = 0, gr = 0] = a.ground, sw = (gr - gl) * FOE_SHADE.scale + FOE_SHADE.add;
    const px = (n: number): string => (n * k).toFixed(1) + "px";
    return '<div class="abs foe" data-foe="' + id + '" data-slot="' + foe.slot + '" data-hp="' + Math.max(0, foe.hp) + '" data-fight="' + foe.fight + '" data-move="' + act + '" data-call="' + call + '" data-stance="' + stance + '" data-hide="' + hide.join(" ") + '" data-size="' + size.toFixed(3) + '" data-k="' + k.toFixed(4) + '" style="left:' + cx.toFixed(1) + "px;top:" + cy.toFixed(1) + 'px">' +
        '<i style="left:' + px((gl + gr) / 2 - sw / 2) + ";top:" + px(-sw * FOE_SHADE.up) + ";width:" + px(sw) + ";height:" + px(sw * FOE_SHADE.h) + '"></i></div>';
}

/** 敵1体の絵。now＝いま見せている絵、next＝姿が変わるとちゅうの、このあと見せる絵（前の姿が倒れ終わるまで待っている）、old＝その間の、前の姿の場所と大きさ */
interface Show { now: FoeActor; next: FoeActor | null; old: { x: number; y: number; k: number } }
/** 画面に出ている敵。id＝その敵の id（姿が変わるとちゅうは、変わったあとの id）、act＝次の番の動き（何もしないなら空）、call＝大技の名前、k＝画面での大きさ、shade＝影。画面を作り直すたびに新しく作るが、show は、同じ敵なら使い続ける */
interface OnStage { id: string; show: Show; readonly actor: FoeActor; hp: number; fight: string; act: string; call: string; k: number; box: HTMLElement; shade: HTMLElement | null }
const images = new Map<string, HTMLImageElement>();
const foes = new Map<number, OnStage>();
const ACT_SEE = 0.3;                               // 攻撃でない行動だけの番に、次へ進むまで待つ秒数（守る・火をともすなどが、見えないまま終わらないように）
const FALL_HOLD = 0.12;                            // 倒れ終わってから、次の画面へ進むまでの秒数
let raf = 0, last = 0;

/** いま出ている、技の光やほこり。who＝だれの光か、t＝始めてからの秒数（始まるのを待っている間はマイナス） */
const flashes: { who: FoeActor; list: readonly Fx[]; t: number; at: FxPlace }[] = [];
const HERO = [HUD.heroMid - 5, 142] as const, HERO_FOOT = 214, FX_FINE = 1.5;      // 狙われた人（画面の左のキャラ）のまん中と足もと。光の絵の細かさ（舞台の1あたりの画素数）
let sky: HTMLCanvasElement | null = null;          // 光を描く canvas。出ている間だけ、画面に置く
/** 動き m の光を、wait 秒後に始める */
function flash(f: OnStage, m: FoeMotion | null, wait = 0, hero: FxPlace["hero"] = HERO): void
{
    if (!m?.fx?.length) return;
    const x = parseFloat(f.box.style.left), foot = parseFloat(f.box.style.top);
    flashes.push({ who: f.actor, list: m.fx, t: -wait, at: { self: [x, foot + (artOf(f.actor.id).box[1] ?? 0) * f.k / 2], hero, floor: HERO_FOOT, foot, k: f.k } });
    hangSky();
}
/** 光の canvas を、数字（#fx）のすぐ下に重ねる。画面を作り直したあとも、続きを出す */
function hangSky(): void
{
    const above = document.getElementById("fx");
    if (!flashes.length || !above) return;
    if (!sky) { sky = document.createElement("canvas"); sky.className = "abs sky"; sky.style.width = FX_AREA.w + "px"; sky.style.height = FX_AREA.h + "px"; sky.width = FX_AREA.w * FX_FINE; sky.height = FX_AREA.h * FX_FINE; }
    if (!sky.isConnected) above.before(sky);
}
function paintSky(dt: number): void
{
    const g = sky?.getContext("2d");
    if (!sky || !g) return;
    if (!sky.isConnected) flashes.length = 0;      // 戦いの画面が終わった
    for (const f of flashes) f.t += dt;
    for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i] as { t: number }).t >= fxLength((flashes[i] as { list: readonly Fx[] }).list)) flashes.splice(i, 1);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sky.width, sky.height); g.setTransform(FX_FINE, 0, 0, FX_FINE, 0, 0);
    for (const f of flashes) drawFx(g, f.list, f.t, f.at);
    if (!flashes.length) sky.remove();
}

/** 絵を読む。id は、絵の id（artId） */
function image(id: string): HTMLImageElement
{
    let im = images.get(id);
    if (!im) { im = new Image(); im.onload = () => mountFoes(); im.src = artOf(id).url; images.set(id, im); }
    return im;
}

/** その階に出る敵の絵を、先に読んでおく（戦闘に入った瞬間に、絵が遅れて出ないように）。boss＝この挑戦の、この階のボスの id。合体・分かれるなどで、途中から出る敵の絵も読む */
export function preloadFoes(floorIndex: number, boss?: string): void
{
    const ids = [...enemiesFor(floorIndex).map(e => e.id), ...(boss ? [boss] : [])];
    for (const id of new Set(ids.flatMap(id => [id, ...(foeDef(id)?.parts ?? []), ...(foeDef(id)?.trait?.to ? [foeDef(id)?.trait?.to as string] : [])]))) if (hasFoeArt(id)) image(artId(id));
}

function paint(f: OnStage): void
{
    f.box.classList.toggle("near", f.actor.attacking);      // 踏み込んだ敵が、ほかの絵に隠れないように。頭の上の印も、この間だけ消す（style.css）
    f.actor.draw();
    if (f.shade) f.shade.style.transform = "translateX(" + (f.actor.lean * f.k).toFixed(1) + "px)" + (f.actor.scale !== 1 ? " scale(" + f.actor.scale.toFixed(3) + ")" : "");
}

/** 絵を、枠に入れる。k＝画面での大きさ、dx・dy＝枠の場所からのずれ */
function hang(box: HTMLElement, actor: FoeActor, k: number, dx = 0, dy = 0): void
{
    const c = actor.canvas, [l = 0, t = 0, r = 0, b = 0] = actor.area;
    c.style.cssText = "left:" + (l * k + dx) + "px;top:" + (t * k + dy) + "px;width:" + (r - l) * k + "px;height:" + (b - t) * k + "px";
    if (c.parentElement !== box) { box.querySelectorAll("canvas").forEach(e => e.remove()); box.append(c); }
}
/** 姿が変わるとちゅうなら、すぐに、新しい姿にする */
function settle(f: OnStage): void
{
    if (!f.show.next) return;
    f.show.now = f.show.next; f.show.next = null;
    hang(f.box, f.actor, f.k); f.actor.pop(); paint(f);
}
/** 倒れる動きを始めて、床に着く瞬間に、倒れる音を鳴らす。床に落ちずに消える敵では、鳴らさない（変更前は、白い息が消え始めた瞬間に、ドサッと鳴っていた） */
function topple(f: OnStage): void
{
    const m = f.actor.motionOf("down"), floor = landsAt(m);
    f.actor.fall(false); flash(f, m); wake();
    if (floor !== undefined) sound("fall", floor, 0.8, 0.95);
}
/** 前の姿が倒れてから、新しい姿がふくらんで現れる（骨の山になる・まゆが破れて蛾になる・棺が落ちて主が起きる）。wait＝倒れ始めるまでの秒数（自分の攻撃が当たる瞬間） */
function change(slot: number, show: Show, wait: number): void
{
    const { next } = show, now = (): OnStage | undefined => { const f = foes.get(slot); return f?.show === show && show.next === next ? f : undefined; };      // とちゅうで画面を作り直しても、続きを出す。戦いが終わったら、何もしない
    window.setTimeout(() => { const f = now(); if (f) topple(f); }, wait * 1000);
    window.setTimeout(() => { const f = now(); if (f) { settle(f); wake(); } }, (wait + show.now.motionLength("down")) * 1000);
}

const STAND_LATE = 0.05;                            // 自分の攻撃で構えが変わるとき、当たってから変わり始めるまでの秒数（先に、ダメージの動きを始めておく）
const LIE_SEC = 0.2, FADE_SEC = 0.3;                // 倒れたまま見せておく秒数と、うすくなる秒数
/** 倒れる動きを、wait 秒後に始める。倒れ終わって少ししてから、el を to までうすくする。全部で何秒かかるかを返す */
function fell(f: OnStage, wait: number, el: HTMLElement, to: number): number
{
    f.hp = 0; settle(f);
    for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i]?.who === f.actor && (flashes[i]?.t ?? 0) < 0) flashes.splice(i, 1);      // 攻撃する前に、出血などで倒れた：まだ出していない光は出さない
    const lying = f.actor.motionLength("down") + LIE_SEC, sec = lying + FADE_SEC;
    window.setTimeout(() => topple(f), wait * 1000);
    el.animate([{ opacity: 1 }, { opacity: 1, offset: lying / sec }, { opacity: to }], { duration: sec * 1000, delay: wait * 1000, fill: "both" });
    return wait + sec;
}

/** 体力が f.hp まで減った敵に、wait 秒後に、ダメージか倒れる動きをさせる */
function ouch(f: OnStage, wait: number): void
{
    if (f.hp > 0) window.setTimeout(() => { if (!f.show.next) f.actor.ouch(); wake(); }, wait * 1000);
    else { const el = f.box.parentElement ?? f.box, o = Number(el.style.opacity); fell(f, wait, el, o > 0 && o < 1 ? o : FIELD.dead); }      // 群れの1体。名前や体力の枠ごと、うすくする。画面を作り直したあとなら、枠に、倒れたあとの濃さが付いている（app.ts の foesHtml。もどってくる敵は、「あと何番」を読めるように、うすくしすぎない）
}
/** 敵のターンの間に、出血・毒・反撃などで減った体力を、画面を作り直さずに見せる。hps＝敵ごとの、減ったあとの体力（undefined なら、いまのまま）。枠の数も直すのは、次に作り直したとき（mountFoes）に、もう1度痛がらないように */
export function foesHurt(hps: readonly (number | undefined)[]): void
{
    for (const [slot, f] of foes)
    {
        const hp = hps[slot];
        if (hp === undefined || hp >= f.hp) continue;
        f.hp = hp; f.box.dataset.hp = String(hp);
        if (!calm()) ouch(f, 0);
    }
}

/** 画面を作り直したあとに呼ぶ。敵の枠に絵を入れる。体力が減った敵は、hitDelay 秒後（自分の攻撃が当たる瞬間）に、ダメージの動きを始める */
export function mountFoes(hitDelay = 0): void
{
    const boxes = Array.from(document.querySelectorAll<HTMLElement>(".foe[data-foe]"));
    for (const slot of foes.keys()) if (!boxes.some(b => Number(b.dataset.slot) === slot)) foes.delete(slot);
    for (const box of boxes)
    {
        const id = box.dataset.foe ?? FALLBACK, slot = Number(box.dataset.slot), hp = Number(box.dataset.hp), k = Number(box.dataset.k), fight = box.dataset.fight ?? "", im = image(artId(id));
        if (!im.complete || !im.naturalWidth) continue;      // 読み込み中。終わったら、もう一度呼ばれる
        const old = foes.get(slot), was = old?.fight === fight ? old : undefined, same = was && was.id === id && was.k === k ? was : null;      // 体力は、増えることもある（傷をなおす敵・もどってくるボス）ので、戦いの印で見分ける
        const how = !same && was && was.id !== id && hp > 0 && !calm() && was.box.dataset.stance !== "slump" ? changeOf(id) : undefined, fresh = same ? null : new FoeActor(id, im, undefined, k);      // もう床に落ちている棺は、もう一度落とさない
        const spot = (e: HTMLElement, z: number): Show["old"] => ({ x: parseFloat(e.style.left), y: parseFloat(e.style.top), k: z }), here = spot(box, k);
        const show: Show = same?.show ?? (how === "fall" && was ? { now: was.actor, next: fresh, old: spot(was.box, was.k) } : { now: fresh as FoeActor, next: null, old: here });
        const f: OnStage = { id, show, get actor() { return show.now; }, hp, fight, act: box.dataset.move ?? "", call: box.dataset.call ?? "", k, box, shade: box.querySelector("i") };
        foes.set(slot, f);
        if (show.next) hang(box, show.now, show.old.k, show.old.x - here.x, show.old.y - here.y);      // 倒れるまでは、前の姿を、前の場所と大きさのまま
        else hang(box, f.actor, k);
        const shown = show.next ?? show.now, at1 = !same || calm();
        shown.hide((box.dataset.hide ?? "").split(" "), at1); shown.grow(Number(box.dataset.size ?? 1), at1);
        if (hp > 0 || !same) shown.stand(hp > 0 ? box.dataset.stance ?? "idle" : "idle", same && hitDelay > 0 && !calm() ? hitDelay + STAND_LATE : 0);      // いま倒れる敵は、いまの構えのまま倒れる（ころんでいたのに、起き上がってから倒れないように）
        if (!same && hp <= 0) f.actor.fall(true);
        else if (how === "fall") change(slot, show, hitDelay);
        else if (how === "rise") { f.actor.fall(true); f.actor.rise(); }
        else if (!same && was && !calm()) f.actor.pop();      // くっついた・分かれた敵が、急に入れかわって見えないように
        else if (same && same.hp <= 0 && hp > 0) f.actor.rise();
        if (same && hp < same.hp && !calm()) ouch(f, hitDelay);
        paint(f);
    }
    hangSky();
    wake();
}

/** slot 番の敵が立っている場所（こちらの攻撃の光を出す所）。絵がまだ無ければ null。最後の敵を倒した瞬間（戦いのデータはもう無い）でも分かるように、画面から読む */
export function foeMark(slot: number): Mark | null
{
    const f = foes.get(slot);
    if (!f) return null;
    const [l = 0, r = 0] = artOf(f.actor.id).ground, x = parseFloat(f.box.style.left);
    return { x: x + (l + r) / 2 * f.k, edge: x + l * f.k, foot: parseFloat(f.box.style.top), half: ((r - l) * FOE_SHADE.scale + FOE_SHADE.add) / 2 * f.k };
}

/**
 * 生きていて、この番に何かする敵に、その動きを始めさせる。hit＝当たるまでの秒数（だれも動かなければ 0）、skills＝出した大技の名前。
 * ready＝受ける側の用意（ユノの盾など）にかかる秒数。それより早く当たるなら、敵が待ってから始める。at＝攻撃が当たる場所（盾があれば盾。無ければ体）
 */
export function foesAttack(ready = 0, at?: FxPlace["hero"]): { hit: number; skills: string[] }
{
    for (const f of foes.values()) settle(f);      // 姿が変わるとちゅうで「ターン終了」を押しても、前の姿で攻撃しないように
    const on = calm() ? [] : Array.from(foes.values()).filter(f => f.hp > 0 && f.act !== ""), moves = on.map(f => f.actor.motionOf(f.act)), first = Math.max(0, ...moves.map(m => m?.hit ?? (m ? ACT_SEE : 0)));
    const wait = first > 0 ? Math.max(0, ready - first) : 0, hit = first + wait;
    for (const f of on) flash(f, f.actor.play(f.act, wait), wait, at);
    wake();
    return { hit, skills: Array.from(new Set(on.map(f => f.call).filter(n => n !== ""))) };      // 同じ敵が2体いても、名前は1回
}

/** 飛んで逃げる動きを、wait 秒後に始める。見えなくなるまでの秒数を返す（その動きが無い敵は 0） */
function leave(f: OnStage, wait: number): number
{
    const sec = f.actor.motionLength("away");
    if (sec) { f.hp = 0; settle(f); flash(f, f.actor.play("away", wait), wait); }
    return sec ? wait + sec : 0;
}
/** slots 番の敵が、飛んで逃げて、戦いが終わった。見えなくなるまでの秒数を返す（見せる物が無ければ 0） */
export function foesLeave(slots: readonly number[]): number
{
    const sec = calm() ? 0 : Math.max(0, ...slots.map(i => foes.get(i)).map(f => (f && f.hp > 0 && f.box.isConnected ? leave(f, 0) : 0)));
    wake();
    return sec;
}
/** その動きを見せられるか（絵がまだ無い・もういない・「動きを減らす」なら、見せない） */
export const canLeave = (slots: readonly number[]): boolean => !calm() && slots.some(i => { const f = foes.get(i); return !!f && f.hp > 0 && f.box.isConnected && f.actor.motionLength("away") > 0; });

/** 戦いに勝った：残っていた敵を、wait 秒後に全部倒す（away 番の敵は、倒れずに飛んで逃げる）。次の画面へ進んでよいまでの秒数を返す（見せる物が無ければ 0） */
export function foesFall(wait: number, away: readonly number[] = []): number
{
    if (calm()) return 0;
    let sec = 0;
    for (const [i, f] of foes) if (f.hp > 0 && f.box.isConnected) sec = Math.max(sec, ((away.includes(i) && leave(f, wait)) || fell(f, wait, f.box, 0)) + FALL_HOLD);
    return sec;
}

function wake(): void { if (!raf && !calm() && (flashes.length > 0 || Array.from(foes.values()).some(f => f.actor.moving))) { last = performance.now(); raf = requestAnimationFrame(loop); } }

function loop(now: number): void
{
    raf = 0;
    const on = Array.from(foes.values()).filter(f => f.actor.canvas.isConnected);
    if (now - last >= FRAME_MS - 2)
    {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        for (const f of on) if (f.actor.moving) { f.actor.step(dt); paint(f); }
        if (flashes.length) paintSky(dt);
    }
    if (flashes.length || on.some(f => f.actor.moving)) raf = requestAnimationFrame(loop);      // 動いている敵も光も無くなったら止まる
}
