// マリンが笛で呼ぶ獣（狼・熊・鷹・子狼）。人形（puppet.ts）と同じ絵の束にある部品を、骨の線にそって曲げて描く。
// 動きの形は、ユーザーが選んだマネキンの動画（Tools/pose-guides/all20/src/fx.mjs の wolf・bear・hawk・pup）と同じ。絵の切り分けと、関節の場所は Tools/puppet/pets.py。
// 場所はメートル：x＝鼻の向く側が＋、y＝床からの高さ（鷹は、体のまん中が 0）。角度は度で、＋が、頭を上げる向き
import table from "./art/puppet/pets.json";
import { add, clamp, follow, len, limb, locate, mix, rot, smooth, sub, type Line, type Spot, type V } from "./bones";

export type Beast = "wolf" | "bear" | "hawk" | "pup";
/** 獣の姿勢。書かない項目は、立っている（鷹は、羽を広げている） */
export interface Gait
{
    /** 走る進み（1で1周） */
    run?: number;
    /** 体ごとのかたむき */
    tilt?: number;
    /** ふり返り。0＝右向き、1＝左向き（間は、頭から先に向きが変わる） */
    turn?: number;
    /** すわる・とまる（0〜1） */
    sit?: number;
    /** 頭を下げる（−で上を向く） */
    nod?: number;
    /** 口を開ける（狼） */
    bite?: number;
    /** しっぽ（−1〜1） */
    wag?: number;
    /** とびかかる（前足を前へ、後ろ足をうしろへ）・かみついてぶら下がる（狼） */
    leap?: number;
    grab?: number;
    /** 体をしずめる（着地） */
    low?: number;
    /** 立ち上がる・前足（1＝ふり上げる、0＝前へたたきつける）（熊） */
    up?: number;
    paw?: number;
    /** 羽ばたきの進み。書かなければ open 度に広げたまま。fold＝羽をたたむ、claw＝爪を前へ出す（鷹） */
    beat?: number;
    open?: number;
    fold?: number;
    claw?: number;
    /** 顔をなめる（子狼） */
    lick?: number;
}
/** 部品1つ：絵の名前、曲げた骨の線、暗くする割合（奥の足） */
type Bit = readonly [string, readonly V[], number?];
export interface PetImage { n: string; x: number; y: number; w: number; h: number; uv: number[] }
interface Skin { spots: Spot[]; rest: V[]; at: V[]; order: number[]; out: Float32Array }

const REST = table.bones as unknown as Record<string, V[]>, TAU = Math.PI * 2, M = 100;      // M＝計算の中では、1m を 100 にする（limb は、短すぎる線を点とみなすため）
const FAR = 0.62, CELL = 5;                          // 奥の足の暗さ／網の目の細かさ
const rest = (n: string): V[] => { const j = REST[n]; if (!j) throw new Error("獣の部品が無い：" + n); return j; };
const at = (j: readonly V[], i: number): V => j[i] as V;
/** 関節ごとに、ずらす */
const shift = (j: readonly V[], d: readonly V[]): V[] => j.map((p, i) => add(p, d[i] ?? d[d.length - 1] ?? [0, 0]));
/** c を中心に、まるごと回す */
const spin = (j: readonly V[], deg: number, c: V = at(j, 0)): V[] => j.map(p => add(c, rot(sub(p, c), deg)));
/** 骨の長さはそのままで、向きだけを決める。a＝骨ごとの向き（度。0＝前、90＝上） */
const reach = (j: readonly V[], from: V, a: readonly number[]): V[] => { const o: V[] = [from]; a.forEach((q, i) => o.push(add(at(o, i), rot([len(sub(at(j, i + 1), at(j, i))), 0], q)))); return o; };
const blend = (a: readonly V[], b: readonly V[], k: number): V[] => k <= 0 ? [...a] : a.map((p, i) => mix(p, at(b, i), k));
const lerps = (a: readonly number[], b: readonly number[], k: number): number[] => a.map((v, i) => v + ((b[i] as number) - v) * k);
/** 骨の線に付いた点が、曲げたあとにどこへ動くか（肩など） */
const ride = (n: string, now: readonly V[], p: V): V => { const l = (j: readonly V[]): Line => line(n, j), q = follow(l(now), locate(l(rest(n)), [p[0] * M, p[1] * M])); return [q[0] / M, q[1] / M]; };
function line(n: string, j: readonly V[]): Line
{
    const r = rest(n), sizes = r.slice(1).map((p, i) => len(sub(p, at(r, i))) * M);
    return limb(j.map((p): V => [p[0] * M, p[1] * M]), sizes, sizes.map(() => 7));
}

/** 足1本の、走るときのずれ。sw＝前後、li＝持ち上げ。hip＝付け根の動き、foot＝上げたとき、足の先を下へ向ける角度 */
function stride(j: readonly V[], hip: V, sw: number, li: number, x: readonly number[], back: readonly number[], y: readonly number[], foot: number): V[]
{
    const o = j.map((p, i): V => { const k = Math.max(0, 1 - i * 0.6); return [p[0] + hip[0] * k + sw * (x[i] as number) + li * (back[i] as number), p[1] + hip[1] * k + li * (y[i] as number)]; }), n = o.length;
    o[n - 1] = add(at(o, n - 2), rot(sub(at(j, n - 1), at(j, n - 2)), -foot));
    return o;
}

function wolf(q: Gait): Bit[]
{
    if ((q.sit ?? 0) > 0.55) return wolfSit(q);
    const run = q.run !== undefined, ph = (q.run ?? 0) * TAU, b = run ? 1 : 0, sit = (q.sit ?? 0) / 0.55, low = (q.low ?? 0) * 0.13, leap = q.leap ?? 0, grab = q.grab ?? 0, air = Math.max(leap, grab);
    const bob = 0.05 * b * Math.sin(ph) * (1 - air), arch = 0.045 * b * Math.sin(ph + 0.4) * (1 - air), hip: V = [0.05 * sit, bob - low - 0.20 * sit], sh: V = [0, -bob - low * 0.8 + 0.03 * sit];
    const body = shift(rest("wolf-body"), [hip, [hip[0] * 0.7, hip[1] * 0.7 + arch * 0.7 - low * 0.2], [0, (hip[1] + sh[1]) / 2 + arch], sh, [sh[0] + low * 0.5, sh[1] * 1.15 - 0.03 * b]]);
    const nod = -30 * (q.nod ?? 0) + bob * 90 + 9 * (q.bite ?? 0), neck = at(body, 4), carry = (n: string): V[] => spin(shift(rest(n), [sub(neck, at(rest("wolf-body"), 4))]), nod, neck);
    const jaw = carry("wolf-jaw"), wide = -27 * clamp(q.bite ?? 0);
    const wave = b * (1 - air), tail = rest("wolf-tail"), t0 = add(at(tail, 0), hip), a = 8 * (q.wag ?? 0), up = 26 * wave + 34 * air;
    const tl = reach(tail, t0, [218 - up * 1.1 + 7 * Math.sin(ph - 0.6) * wave + a, 225 - up * 1.5 + 11 * Math.sin(ph - 1.5) * wave + a * 2]);
    const hind = (off: number, d: V): V[] =>
    {
        const j = shift(rest("wolf-hind"), [d]), u = ph + off, sw = b * Math.sin(u) * 0.31, li = b * Math.max(0, Math.cos(u)) * 0.17, go = stride(j, hip, sw, li + low * 0.1, [0, 0.4, 0.9, 1, 1], [0, 0.1, -0.35, -0.15, -0.15], [0, 0.55, 1.15, 1, 1], 60 * li / 0.17), root = at(go, 0), k = 8 * Math.sin(ph * 6 + off * 3);
        return blend(blend(go, reach(j, root, [-122 + off * 14, -158 + off * 10, -166 + off * 8, -150]), leap), reach(j, root, [-96 + off * 18, -132 + off * 14 + k, -112 + k, -62]), grab);
    };
    const fore = (off: number, d: V): V[] =>
    {
        const j = shift(rest("wolf-fore"), [d]), u = ph + 2.9 + off, sw = b * Math.sin(u) * 0.34, li = b * Math.max(0, Math.cos(u)) * 0.17, go = stride(j, sh, sw, li, [0, 0.45, 0.85, 1, 1], [0, 0.15, 0.45, 0.05, -0.1], [0, 0.35, 1.15, 0.85, 0.7], 75 * li / 0.17), root = at(go, 0);
        return blend(blend(go, reach(j, root, [-48 - off * 14, 8 - off * 12, 16, -12]), leap), reach(j, root, [-30 - off * 16, 6 - off * 10, 4, -34]), grab);
    };
    const far = 1 - b;
    return [["wolf-fore", fore(0, [0.03 + 0.03 * far, 0.015]), FAR], ["wolf-hind", shift(hind(0, [0.03, 0.015]), [[0, 0], [0.06 * far, 0], [0.24 * far, 0], [0.28 * far, 0]]), FAR], ["wolf-tail", tl], ["wolf-body", body],
        ...((q.bite ?? 0) > 0.03 ? [["wolf-jaw", spin(jaw, wide)], ["wolf-fang", jaw]] as Bit[] : [["wolf-jaw", jaw]] as Bit[]), ["wolf-head", carry("wolf-head")], ["wolf-hind", hind(0.55, [0, 0])], ["wolf-fore", fore(0.55, [0, 0])]];
}
function wolfSit(q: Gait): Bit[]
{
    const k = clamp(((q.sit ?? 1) - 0.55) / 0.45), down = 0.10 * (1 - k), rise = 5 * (1 - k), nod = -30 * (q.nod ?? 0), b0 = rest("wsit-body"), body = shift(b0, [[0, down * 0.4], [0.02 * (1 - k), down], [0.03 * (1 - k), down * 0.6], [0.03 * (1 - k) - 0.0006 * nod, down * 0.5 + 0.0012 * nod]]);
    const neck = at(body, 3), carry = (n: string): V[] => spin(shift(rest(n), [sub(neck, at(b0, 3))]), nod + 6 * (q.bite ?? 0) - rise, neck), jaw = carry("wsit-jaw"), tail = rest("wsit-tail"), a = 7 * Math.max(0, q.wag ?? 0);
    const leg = (d: V): V[] => { const s = add(ride("wsit-body", body, [0.097, 0.547]), d); return [s, add(s, [-0.045, -0.232]), [s[0] + 0.005, 0.105 + d[1]], [s[0] + 0.035, 0.040 + d[1]], [s[0] + 0.12, 0.012 + d[1]]]; };
    return [["wolf-fore", leg([0.075, 0.022]), FAR], ["wsit-tail", spin(tail, -a)], ["wsit-body", body], ["wsit-jaw", spin(jaw, -24 * clamp(q.bite ?? 0))], ["wsit-head", carry("wsit-head")], ["wolf-fore", leg([0, 0])]];
}

function bear(q: Gait): Bit[]
{
    const sit = q.sit ?? 0, up = q.up ?? 0;
    if (sit > 0.5) return bearSit(q);
    if (up > 0.42) return bearUp(q);
    const run = q.run !== undefined, ph = (q.run ?? 0) * TAU, b = run ? 1 : 0, bob = 0.05 * b * Math.sin(ph), s = sit / 0.5, u = up / 0.42;
    const hip: V = [0.04 * s, bob - 0.14 * s - 0.05 * u], sh: V = [-0.10 * u, -bob * 1.05 + 0.02 * s], r = rest("bear-body"), flat = shift(r, [hip, [hip[0] * 0.8, hip[1] * 0.8 + 0.02 * b * Math.sin(ph + 0.4)], [0, (hip[1] + sh[1]) / 2 + 0.03 * b * Math.sin(ph + 0.4)], [0, sh[1]], [0, sh[1] * 1.2]]);
    const body = u > 0 ? flat.map((p, i): V => i ? add(at(flat, 0), rot(sub(p, at(flat, 0)), 33 * u * Math.min(1, 0.55 + i * 0.15))) : p) : flat;      // 立ち上がるときは、腰から先を起こす
    const neck = at(body, 4), hind = (off: number, d: V): V[] =>
    {
        const j = shift(rest("bear-hind"), [d]), w = ph + off, li = b * Math.max(0, Math.cos(w)) * 0.12;
        return stride(j, hip, b * Math.sin(w) * 0.23, li, [0, 0.45, 0.95, 1], [0, 0.1, -0.25, -0.1], [0, 0.5, 1.15, 0.8], 38 * li / 0.12);
    };
    const fore = (off: number, d: V): V[] =>
    {
        const j = shift(rest("bear-fore"), [d]), w = ph + 2.7 + off, li = b * Math.max(0, Math.cos(w)) * 0.14, go = stride(j, sh, b * Math.sin(w) * 0.27, li, [0, 0.45, 0.95, 1], [0, 0.15, 0.2, -0.1], [0, 0.4, 1.1, 0.75], 55 * li / 0.14);
        return u > 0 ? blend(go, reach(j, ride("bear-body", body, at(j, 0)), [-70, -40, -20]), u) : go;
    };
    return [["bear-fore", fore(0, [0.06, 0.02]), FAR], ["bear-hind", shift(hind(0, [0.05, 0.02]), [[0, 0], [0.05 * (1 - b), 0], [0.18 * (1 - b), 0]]), FAR], ["bear-body", body], ["bear-head", spin(shift(rest("bear-head"), [sub(neck, at(r, 4))]), -26 * (q.nod ?? 0) + bob * 70 + 12 * u, neck)], ["bear-hind", hind(0.5, [0, 0])], ["bear-fore", fore(0.5, [0, 0])]];
}
function bearUp(q: Gait): Bit[]
{
    const k = clamp(((q.up ?? 1) - 0.42) / 0.58), paw = clamp(q.paw ?? 0), lean = -16 * (1 - smooth(k)) - 21 * (1 - paw) * k + 7 * paw * k, r = rest("bup-body"), hip = at(r, 1), body = r.map((p, i): V => i < 2 ? add(p, [i ? -0.0016 * lean : 0, -0.05 * (1 - k) * i]) : add(add(hip, rot(sub(p, hip), lean * (i > 2 ? 1.15 : 0.8))), [0, -0.05 * (1 - k)]));
    const neck = at(body, 3), head = spin(shift(rest("bup-head"), [sub(neck, at(r, 3))]), lean * 0.6 - 30 * (1 - paw) + 2 * paw, neck), j = rest("bup-arm");
    const arm = (p: number, d: V): V[] => reach(j, add(ride("bup-body", body, at(j, 0)), d), lerps([-6, -18, -34], [102, 62, 26], p).map(v => v + lean * 0.3 - 60 * (1 - k) * p));
    const step: V = [-0.40 + 0.20 * (1 - paw) * smooth(k), 0];      // 立つ場所は、かける絵の後ろ足の上。たたきつけるときに、1歩ふみ出す
    return ([["bup-arm", arm(paw * 0.92, [0.13, 0.03]), FAR], ["bup-body", body], ["bup-head", head], ["bup-arm", arm(paw, [0, 0])]] as [string, V[], number?][]).map(([n, a, d]) => [n, shift(a, [step]), d]);
}
function bearSit(q: Gait): Bit[]
{
    const k = clamp(((q.sit ?? 1) - 0.5) / 0.5), d = 0.09 * (1 - k), r = rest("bsit-body"), nod = -24 * (q.nod ?? 0), body = shift(r, [[0, 0], [0, d * 0.7], [0, d], [-0.0005 * nod, d + 0.0009 * nod]]), neck = at(body, 3);
    return [["bsit-body", body], ["bsit-head", spin(shift(rest("bsit-head"), [sub(neck, at(r, 3))]), nod, neck)]];
}

function hawk(q: Gait): Bit[]
{
    if ((q.sit ?? 0) > 0.5 && (q.fold ?? 0) > 0.5) return hawkSit(q);
    const turn = (q.tilt ?? 0) - 20, claw = clamp(q.claw ?? 0), sit = q.sit ?? 0, lift: V = [0, 0.085 * sit], body = shift(spin(rest("hawk-body"), turn, [0, 0]), [lift]), head = rest("hawk-head"), neck = ride("hawk-body", body, at(head, 0));
    const legs = rest("hawk-legs"), hip = add(ride("hawk-body", body, at(legs, 0)), rot([0.07 * claw, 0.01 * claw], turn)), a = (turn - 18 + 100 * claw) * (1 - sit), look = turn + clamp((q.tilt ?? 0) * 0.25 - turn, -25, 28) - 30 * (q.nod ?? 0);      // 頭は前を向いたまま。首が折れない角度まで
    const leg = (d: V, k: number): V[] => { const o = spin(shift(legs, [sub(hip, at(legs, 0))]), a, hip); return o.map((p): V => add(add(hip, [(p[0] - hip[0]) * k, (p[1] - hip[1]) * k]), d)); }, big = 1 + 0.35 * claw;
    const feet: Bit[] = [["hawk-legs", leg([0.03, 0.012], big), FAR + 0.1], ["hawk-legs", leg([0, 0], big)]];
    return [["hawk-wing", rest("hawk-wing"), FAR], ...(claw > 0.3 ? [] : feet), ["hawk-body", body], ...(claw > 0.3 ? feet : []), ["hawk-head", spin(shift(head, [sub(neck, at(head, 0))]), look, neck)], ["hawk-wing", rest("hawk-wing")]];
}
function hawkSit(q: Gait): Bit[]
{
    const k = clamp(((q.fold ?? 1) - 0.5) / 0.5), r = rest("hper-body"), nod = -26 * (q.nod ?? 0), body = shift(r, [[-0.03 * (1 - k), 0.04 * (1 - k)], [0, -0.03 * (1 - k)], [0.02 * (1 - k) - 0.0004 * nod, -0.05 * (1 - k) + 0.0008 * nod]]), neck = at(body, 2), down: V = [0, -0.19];      // とまる絵は、足の下が 0。飛ぶ絵（体のまん中が 0）と、場所をそろえる
    return ([["hper-body", body], ["hper-head", spin(shift(rest("hper-head"), [sub(neck, at(r, 2))]), nod + 4 * (q.wag ?? 0), neck)]] as [string, V[]][]).map(([n, j]) => [n, shift(j, [down])]);
}
/** 鷹の羽。もとの絵は、いっぱいに上げた形。つけ根から先への線と、羽の幅の向きを、羽ばたきの角度で決める。つけ根の側（a1）より先の側（a2）が遅れて付いてくる。たたむときは、つけ根で後ろへ回す */
function wing(p: V, q: Gait, far: boolean): V
{
    const [s, w, t] = rest("hawk-wing") as [V, V, V], axis = sub(t, s), l = len(axis), u: V = [axis[0] / l, axis[1] / l], back: V = [-u[1], u[0]], d = sub(p, s), k = (d[0] * u[0] + d[1] * u[1]) / l, c = d[0] * back[0] + d[1] * back[1], mid = clamp(((w[0] - s[0]) * u[0] + (w[1] - s[1]) * u[1]) / l, 0.1, 0.9);
    const beat = q.beat === undefined ? null : q.beat * TAU, a1 = beat === null ? q.open ?? 30 : 12 + 56 * Math.sin(beat), a2 = beat === null ? (q.open ?? 30) * 0.85 : 12 + 64 * Math.sin(beat - 0.95), sin = (a: number): number => Math.sin(a * Math.PI / 180) / 0.914;
    const tip = (a: number): V => { const f = sin(a); return [axis[0] * (f > 0 ? 0.62 + 0.38 * f : 0.62 - 0.30 * -f), axis[1] * f]; };      // 下げた羽は、後ろへ流れずに、体の下へ出る
    const inner = clamp(k / mid) * mid + Math.min(0, k), outer = Math.max(0, k - mid), a = a1 + (a2 - a1) * smooth(clamp(k / mid - 0.5)), wide = Math.atan2(-back[1], -back[0]) * 180 / Math.PI - 8, b = 8 + wide * sin(a), T1 = tip(a1), T2 = tip(a2), side = rot([-c, 0], b);
    const open: V = [T1[0] * inner + T2[0] * outer + side[0], T1[1] * inner + T2[1] * outer + side[1]], shut = rot([d[0] * 0.80, d[1] * 0.80], 52), o = mix(open, shut, smooth(clamp(q.fold ?? 0))), turn = (q.tilt ?? 0) - 20;
    const n = add(add(ride("hawk-body", spin(rest("hawk-body"), turn, [0, 0]), s), [0, 0.085 * (q.sit ?? 0)]), rot(o, turn * 0.8 - (far ? 24 * (1 - clamp(q.fold ?? 0)) : 0)));
    return far ? add(n, [0.045, 0.012]) : n;
}

function pup(q: Gait): Bit[]
{
    if ((q.sit ?? 0) > 0.5)
    {
        const r = rest("psit-body"), nod = -30 * (q.nod ?? 0), body = shift(r, [[0, 0], [0, 0], [-0.0003 * nod, 0.0006 * nod]]), neck = at(body, 2);
        return [["psit-tail", spin(rest("psit-tail"), -9 - 9 * (q.wag ?? 0))], ["psit-body", body], ["psit-head", spin(shift(rest("psit-head"), [sub(neck, at(r, 2))]), nod + 3 * (q.wag ?? 0), neck)]];
    }
    const run = q.run !== undefined, ph = (q.run ?? 0) * TAU, b = run ? 1 : 0, nod = q.nod ?? 0, bob = 0.022 * b * Math.sin(ph), hip: V = [0, bob + 0.012 * nod], sh: V = [0.01 * nod, -bob - 0.075 * nod], r = rest("pup-body"), body = shift(r, [hip, [0, bob * 0.4 - 0.015 * nod], sh, [sh[0] + 0.045 * nod, sh[1] * 1.45]]), neck = at(body, 3);
    const carry = (n: string): V[] => spin(shift(rest(n), [sub(neck, at(r, 3))]), -31 * nod + bob * 200, neck), tail = rest("pup-tail"), w = 15 * (q.wag ?? 0);
    const leg = (n: string, off: number, root: V, d: V, bend: number): V[] => { const u = ph + off, li = b * Math.max(0, Math.cos(u)) * 0.07, j = shift(rest(n), [d]); return stride(j, root, b * Math.sin(u) * 0.13, li, [0, 0.45, 0.9, 1, 1], [0, 0.1, -0.2, -0.1, -0.1], [0, 0.45, 1.1, 1, 0.9], 50 * li / 0.07).map((p, i): V => i === 1 ? add(p, [-0.05 * bend * nod, -0.02 * bend * nod]) : p); };
    return [["pup-fore", leg("pup-fore", 3.1, sh, [0.035, 0.022], 1), FAR + 0.1], ["pup-hind", shift(leg("pup-hind", 0, hip, [0.03, 0.02], 0), [[0, 0], [0.04 * (1 - b), 0], [0.10 * (1 - b), 0]]), FAR + 0.1], ["pup-tail", spin(shift(tail, [hip]), w - 14 * b, add(at(tail, 0), hip))], ["pup-body", body],
        ...((q.lick ?? 0) > 0.2 ? [["pup-tongue", shift(carry("pup-tongue"), [[0, -0.012 * (q.lick ?? 0)]])]] as Bit[] : []), ["pup-head", carry("pup-head")], ["pup-hind", leg("pup-hind", 0.7, hip, [0, 0], 0)], ["pup-fore", leg("pup-fore", 3.8, sh, [0, 0], 1)]];
}

const KINDS: Record<Beast, (q: Gait) => Bit[]> = { wolf, bear, hawk, pup };
/** 獣ごとの、体の前後の長さの半分（ふり返るときに使う） */
const HALF: Record<Beast, number> = { wolf: 0.72, bear: 0.72, hawk: 0.38, pup: 0.36 };

/** 獣の部品の網。1つの人形に1つ */
export class Zoo
{
    private skins = new Map<string, Skin>();

    /** images＝絵の束の部品、scale・at＝立ち絵の画素 → 枠（獣の部品は、foot が at に来るように書き出してある） */
    constructor(private images: Record<string, PetImage>, scale: number, private at: readonly number[]) { this.per = table.per * scale; }
    private per: number;                             // 獣の絵の 1m が、枠のいくつか

    private skin(n: string): Skin
    {
        const old = this.skins.get(n), im = this.images[n];
        if (old) return old;
        if (!im) throw new Error("獣の部品の絵が無い：" + n);
        const cols = clamp(Math.round(im.w / CELL), 3, 16), rows = clamp(Math.round(im.h / CELL), 3, 16), l = line(n, rest(n)), pts: V[] = [], uv: V[] = [], order: number[] = [];
        for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++)
        {
            pts.push([(im.x + im.w * c / cols - (this.at[0] as number)) / this.per, ((this.at[1] as number) - im.y - im.h * r / rows) / this.per]);
            uv.push([(im.uv[0] as number) + (im.uv[2] as number) * c / cols, (im.uv[1] as number) + (im.uv[3] as number) * r / rows]);
            if (r < rows && c < cols) { const j = r * (cols + 1) + c; order.push(j, j + 1, j + cols + 1, j + 1, j + cols + 2, j + cols + 1); }
        }
        const s: Skin = { rest: pts, spots: pts.map(p => locate(l, [p[0] * M, p[1] * M])), at: pts.map((): V => [0, 0]), order, out: new Float32Array(order.length * 4) };
        order.forEach((j, i) => { const q = uv[j] as V; s.out[i * 4 + 2] = q[0]; s.out[i * 4 + 3] = q[1]; });
        this.skins.set(n, s);
        return s;
    }

    /** 奥から手前の順に、部品の三角形（場所2つ・絵の中の場所2つ）を作って渡す。put＝獣の場所（m）→ 枠 */
    draw(kind: Beast, q: Gait, put: (p: V) => V, paint: (tris: Float32Array, shade: number) => void): void
    {
        const turn = this.turning(kind, q.turn ?? 0), c = Math.cos((q.tilt ?? 0) * Math.PI / 180), s = Math.sin((q.tilt ?? 0) * Math.PI / 180), tilt = kind === "hawk" ? (p: V): V => p : (p: V): V => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];      // 鷹は、体・頭・羽が、別々にかたむく
        for (const [n, joints, shade = 1] of KINDS[kind](q))
        {
            const k = this.skin(n), l = n === "hawk-wing" ? null : line(n, joints);
            k.spots.forEach((spot, i) => { const p = l ? follow(l, spot) : wing(k.rest[i] as V, q, shade < 1), w = l ? tilt([p[0] / M, p[1] / M]) : p; k.at[i] = put([turn(w[0], w[1]), w[1]]); });
            k.order.forEach((j, i) => { const p = k.at[j] as V; k.out[i * 4] = p[0]; k.out[i * 4 + 1] = p[1]; });
            paint(k.out, shade);
        }
    }

    /** ふり返り。頭の側から先に向きが変わるように、前後の場所を曲げる（板を裏返したように見せない） */
    private turning(kind: Beast, k: number): (x: number, y: number) => number
    {
        if (k <= 0) return x => x;
        if (k >= 1) return x => -x;
        const h = HALF[kind], tall = h * (kind === "hawk" ? 0 : 0.62), N = 24, xs: number[] = [0], way = (x: number): number => Math.cos(Math.PI * smooth(clamp(k * 1.8 - (1 - (x / h + 1) / 2) * 0.8)));
        for (let i = 1; i <= N * 2; i++) { const x = -h + (i - 0.5) * h / N; xs.push((xs[i - 1] as number) + way(x) * h / N); }
        const zero = xs[N] as number;
        return (x, y) =>
        {
            const u = clamp((x + h) / (2 * h)) * N * 2, i = Math.min(N * 2 - 1, Math.floor(u)), v = (xs[i] as number) + ((xs[i + 1] as number) - (xs[i] as number)) * (u - i), round = clamp(Math.abs(y - tall) / h) ** 2 * h * 0.42 * (1 - Math.abs(way(clamp(x, -h, h))));      // 折れ目は、上と下をひっこめて丸くする（まっすぐな線だと、紙を折ったように見える）
            return v - zero - round + (x > h ? (x - h) * way(h) : x < -h ? (x + h) * way(-h) : 0);
        };
    }
}
