// 戦闘画面の、ふつうの敵の絵（仮の見た目。絵は tools/make-enemies.mjs で作る）。ボスは app.ts の monsterSvg。
// 1体の絵は、頭・腕・持ち物などの部品に分かれている。部品を軸でつないで組み立てるので、foes.ts に動きを書き足すだけで動かせる。
// 動きが無い間は1回だけ描いて止まる（電池と、重さのため）
import data from "../../data/enemies.json";
import { FOE_ART } from "./art/foe";
import { FOE_MOTIONS, type FoeMotion, type Move } from "./foes";
import { EASES } from "./rig";

/** 部品1つ。n＝名前、up＝付いている親の番号（−1＝無し）、at＝軸、x・y＝置く場所、w・h・u・v＝部品の絵の中の大きさと場所（画素）。場所はどれも、体のまん中の足もとが (0, 0) の、舞台の値 */
interface FoePart { n: string; up: number; at: number[]; x: number; y: number; w: number; h: number; u: number; v: number }
/** k＝舞台の1あたりの画素数、aura＝まわりのうすい光の色、box＝絵の範囲 [左, 上, 右, 下]、ground＝床に着いている範囲 [左, 右]。parts は奥から手前の順 */
interface FoeArt { name: string; k: number; aura: string; box: number[]; ground: number[]; parts: FoePart[]; url: string }
const ART: Record<string, FoeArt> = FOE_ART;
const FALLBACK = "s1";                             // 絵の無い敵は、小鬼の絵を使う
const IDS = new Map(data.floors.flat().map(e => [e.name, e.id]));

/** 敵の名前から、絵の id を引く。群れで同じ敵がいるときの「小鬼Ａ」の印は外す（セーブに id を入れずに済むように、名前で引く） */
export function foeId(name: string): string
{
    const id = IDS.get(name) ?? IDS.get(name.replace(/[ＡＢＣ]$/, ""));
    return id && ART[id] ? id : FALLBACK;
}
const artOf = (id: string): FoeArt => ART[id] as FoeArt;

const PAD = 40;                                    // 絵のまわりの余白（舞台の値）。踏み込みや振り上げで、はみ出さないように
const AURA = 5;                                    // まわりのうすい光の広がり（舞台の値）
const FRAME_MS = 33;                               // 約30コマ／秒（docs/quality-bar.md）
const LOW = 6;                                     // 手前の足先が、足もとの線より下へ出てよい量。名前の文字にかからないように
type M = [number, number, number, number, number, number];
const mul = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 敵1体。部品を組み立てて canvas に描く */
export class FoeActor
{
    readonly canvas = document.createElement("canvas");
    private readonly buf = document.createElement("canvas");
    private readonly ox: number; private readonly oy: number;      // 足もとの、canvas の中での場所
    private motion: FoeMotion | null = null;
    private mt = 0;

    constructor(readonly id: string, private readonly im: HTMLImageElement, private readonly motions: Record<string, FoeMotion> = { ...FOE_MOTIONS.all, ...FOE_MOTIONS[id] })
    {
        const a = artOf(id), [l = 0, t = 0, r = 0, b = 0] = a.box, p = a.parts[0] as FoePart;
        // 部品の画素が、canvas の画素とぴったり重なる場所に置く（止まっているときに、ぼやけない）
        const fit = (v: number, o: number): number => Math.round((o + v) * a.k) / a.k - v;
        this.ox = fit(p.x, PAD - l); this.oy = fit(p.y, PAD - t);
        for (const c of [this.canvas, this.buf]) { c.width = Math.ceil((r - l + PAD * 2) * a.k); c.height = Math.ceil((b - t + PAD * 2) * a.k); }
        this.play("idle");
    }

    get moving(): boolean { return this.motion !== null && !(this.motion.stay && this.mt >= this.motion.len); }
    /** 倒れる。over＝もう倒れたあと（途中から画面に出したとき） */
    fall(over: boolean): void { this.motion = this.motions.down ?? null; this.mt = over ? this.motion?.len ?? 0 : 0; }
    /** 動きを始める。表に無い名前なら、何もしない */
    play(name: string): FoeMotion | null { const m = this.motions[name]; if (!m) return null; this.motion = m; this.mt = 0; return m; }

    step(dt: number): void
    {
        const m = this.motion;
        if (!m) return;
        this.mt += dt;
        if (this.mt < m.len) return;
        if (m.loop) this.mt %= m.len;
        else if (!m.stay) { this.motion = null; this.play("idle"); }
    }

    /** いまの、部品1つの動き */
    private move(n: string): Required<Move>
    {
        const out = { r: 0, x: 0, y: 0, s: 1 }, m = this.motion;
        if (!m || !m.keys.some(k => k.p[n])) return out;
        for (const c of ["r", "x", "y", "s"] as const)
        {
            const rest = out[c]; let from = rest, t0 = 0, val = rest;
            for (const key of m.keys)
            {
                const to = key.p[n]?.[c] ?? rest;
                if (this.mt >= key.t) { from = val = to; t0 = key.t; continue; }
                val = from + (to - from) * EASES[key.ease]((this.mt - t0) / (key.t - t0));
                break;
            }
            out[c] = val;
        }
        return out;
    }

    draw(): void
    {
        const a = artOf(this.id), g = this.buf.getContext("2d"), out = this.canvas.getContext("2d");
        if (!g || !out) return;
        const at = (n: string, x: number, y: number): M =>
        {
            const v = this.move(n), c = Math.cos(v.r * Math.PI / 180) * v.s, s = Math.sin(v.r * Math.PI / 180) * v.s;
            return [c, s, -s, c, x + v.x - c * x + s * y, y + v.y - s * x - c * y];
        };
        const root = mul([a.k, 0, 0, a.k, this.ox * a.k, this.oy * a.k], at("root", 0, 0)), done: (M | undefined)[] = [];
        const world = (i: number): M => done[i] ??= (p => mul(p.up < 0 ? root : world(p.up), at(p.n, p.at[0] ?? 0, p.at[1] ?? 0)))(a.parts[i] as FoePart);
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.buf.width, this.buf.height);
        a.parts.forEach((p, i) => { g.setTransform(...world(i)); g.drawImage(this.im, p.u, p.v, p.w, p.h, p.x, p.y, p.w / a.k, p.h / a.k); });
        out.clearRect(0, 0, this.canvas.width, this.canvas.height);
        out.shadowColor = a.aura; out.shadowBlur = AURA * a.k;
        out.drawImage(this.buf, 0, 0);
    }
}

/** maxW・maxH に入る大きさ（1＝そのまま。大きくはしない） */
const fitOf = (a: FoeArt, maxW: number, maxH: number): number => Math.min(1, maxW / ((a.box[2] ?? 0) - (a.box[0] ?? 0)), maxH / -(a.box[1] ?? -1));
const EVEN = 1.2;                                  // 群れの中で、いちばん小さく縮めた敵の何倍まで大きく出してよいか
/** 群れのときの、大きさの上限。1体ずつ枠いっぱいにすると、小さい敵が、強い敵より大きく見えてしまうため */
export const groupLimit = (names: string[], maxW: number, maxH: number): number => EVEN * Math.min(...names.map(n => fitOf(artOf(foeId(n)), maxW, maxH)));

/**
 * 敵の絵の枠と、足もとの影。絵は、画面に置いたあと mountFoes が入れる。
 * slot＝何番目の敵か、hp＝いまの体力（減ったら、ダメージの動きを始める）。x＝体のまん中、foot＝足もとの高さ、left〜right＝はみ出してはいけない範囲（舞台の座標）
 */
export function foeHtml(slot: number, name: string, hp: number, x: number, foot: number, left: number, right: number, maxH: number, limit = 1): string
{
    const id = foeId(name), a = artOf(id), [l = 0, t = 0, r = 0, b = 0] = a.box, [gl = 0, gr = 0] = a.ground, k = Math.min(limit, fitOf(a, right - left, maxH));
    // 武器や翼が範囲からはみ出すときだけ、その分ずらす
    const cx = Math.min(right - r * k, Math.max(left - l * k, x)), cy = foot - Math.max(0, b * k - LOW), sw = (gr - gl) * 1.12 + 14;
    const px = (n: number): string => (n * k).toFixed(1) + "px";
    return '<div class="abs foe" data-foe="' + id + '" data-slot="' + slot + '" data-hp="' + hp + '" style="left:' + (cx + (l - PAD) * k).toFixed(1) + "px;top:" + (cy + (t - PAD) * k).toFixed(1) + "px;width:" + px(r - l + PAD * 2) + ";height:" + px(b - t + PAD * 2) + '">' +
        '<i style="left:' + px((gl + gr) / 2 - sw / 2 - l + PAD) + ";top:" + px(PAD - t - sw * 0.085) + ";width:" + px(sw) + ";height:" + px(sw * 0.17) + '"></i></div>';
}

const images = new Map<string, HTMLImageElement>();
const actors = new Map<number, { actor: FoeActor; hp: number }>();
let raf = 0, last = 0;

function image(id: string): HTMLImageElement
{
    let im = images.get(id);
    if (!im) { im = new Image(); im.onload = () => mountFoes(); im.src = artOf(id).url; images.set(id, im); }
    return im;
}

/** その階に出る敵の絵を、先に読んでおく（戦闘に入った瞬間に、絵が遅れて出ないように） */
export function preloadFoes(floorIndex: number): void { for (const e of data.floors[floorIndex] ?? []) if (ART[e.id]) image(e.id); }

/** 画面を作り直したあとに呼ぶ。敵の枠に絵を入れる。体力が減った敵は、hitDelay 秒後（自分の攻撃が当たる瞬間）に、ダメージの動きを始める */
export function mountFoes(hitDelay = 0): void
{
    const boxes = Array.from(document.querySelectorAll<HTMLElement>(".foe[data-foe]"));
    for (const slot of actors.keys()) if (!boxes.some(b => Number(b.dataset.slot) === slot)) actors.delete(slot);
    for (const box of boxes)
    {
        const id = box.dataset.foe ?? FALLBACK, slot = Number(box.dataset.slot), hp = Number(box.dataset.hp), im = image(id);
        if (!im.complete || !im.naturalWidth) continue;      // 読み込み中。終わったら、もう一度呼ばれる
        let now = actors.get(slot);
        if (now?.actor.id !== id || hp > now.hp) { now = { actor: new FoeActor(id, im), hp }; if (hp <= 0) now.actor.fall(true); now.actor.draw(); actors.set(slot, now); }      // 体力が増えていたら、別の戦いが始まっている
        if (now.actor.canvas.parentElement !== box) box.append(now.actor.canvas);
        if (hp < now.hp) { now.hp = hp; const a = now.actor; if (!calm()) window.setTimeout(() => { if (hp > 0) a.play("hurt"); else a.fall(false); wake(); }, hitDelay * 1000); }
    }
    wake();
}

/** 生きている敵みんなに、動きを始めさせる（敵の攻撃）。当たるまでの秒数を返す（動きが無ければ 0） */
export function playFoes(name: string): number
{
    if (calm()) return 0;
    let hit = 0;
    for (const { actor, hp } of actors.values()) if (hp > 0) hit = Math.max(hit, actor.play(name)?.hit ?? 0);
    wake();
    return hit;
}

function wake(): void { if (!raf && !calm() && Array.from(actors.values()).some(a => a.actor.moving)) { last = performance.now(); raf = requestAnimationFrame(loop); } }

function loop(now: number): void
{
    raf = 0;
    const on = Array.from(actors.values()).filter(a => a.actor.canvas.isConnected);
    if (now - last >= FRAME_MS - 2)
    {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        for (const { actor } of on) if (actor.moving) { actor.step(dt); actor.draw(); }
    }
    if (on.some(a => a.actor.moving)) raf = requestAnimationFrame(loop);      // 動いている敵がいなくなったら止まる
}
