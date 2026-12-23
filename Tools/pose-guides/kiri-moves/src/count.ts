// 動きに、絵が最低何枚いるかを数える。ブラウザの中で動く（count.mjs が呼ぶ）
// 考え方：絵を1枚、関節に沿って曲げて、t 秒の姿勢に近づける。曲げてよい量を超えた分は「ずれ」として残る。
//   全部の瞬間（60コマ/秒）について、ずれが目立たない絵が1枚はある、という最小の組み合わせを探す。
// 決まりの数値は、12枚の絵を動かした ../../prototype-kiri-frames の実績から取った（曲げ方の式も、その blend と同じ）
import * as T from "three";
import { Doll, sample } from "./body";
import { KINDS as FRONT, type Kind, type Move } from "./moves";
import { SIDE, SPINS } from "./side";
import "../../kiri-combo/src/main";

/** 4番目に、横向きの動き（side.ts のクナイ回し5案と、防御）を足す */
const KINDS: Kind[] = [...FRONT, { key: "spin", name: "横向き", rest: 0, cx: 0, moves: [...SPINS, SIDE.guard as Move] }];
type P2 = [number, number];
/** ある瞬間の、絵の中での関節の場所（m）。over＝体などに重なっている手足 */
interface Shot { /** 刀だけを別に回せる間（輪に指を通して、体に重ならない所で回している）の手 */ spin?: string; /** 輪に指を通している手（書いてあるときは、にぎった手の絵と使い分ける） */ ring?: string; t: number; J: Record<string, P2>; /** 刀を腰から抜いている手 */ held: string; over: Set<string>; speed: Record<string, number> }
/** 絵を曲げてよい角度（度）と、残ってよいずれ */
export interface Rule { arm: number; leg: number; body: number; covered: number; /** ずれ：体の高さに対する割合 */ still: number; /** 速い所では、1コマ（1/60秒）の動きの何倍まで許すか */ fast: number }
export const RULES: Record<string, Rule> = {
    ふつう: { arm: 28, leg: 25, body: 18, covered: 8, still: 0.025, fast: 1 },
    きびしい: { arm: 18, leg: 16, body: 12, covered: 5, still: 0.018, fast: 0.7 },
    ゆるい: { arm: 38, leg: 32, body: 24, covered: 14, still: 0.035, fast: 1.4 },
};
/** 横向きのとき、体の奥にある左腕は、切り離して体のうしろで動かせるので、大きく回してよい（度） */
const LOOSE = 70;
const TALL = 1.7, D = Math.PI / 180;
/** 骨：先の関節 → [根元の関節, 決まりの種類] */
const BONES: [string, string, "arm" | "leg" | "body"][] = [["N", "P", "body"], ["H", "N", "arm"], ...(["R", "L"] as const).flatMap(s => [["S" + s, "N", "body"], ["E" + s, "S" + s, "arm"], ["W" + s, "E" + s, "arm"], ["T" + s, "W" + s, "arm"], ["L" + s, "P", "body"], ["K" + s, "L" + s, "leg"], ["A" + s, "K" + s, "leg"], ["O" + s, "A" + s, "leg"]] as [string, string, "arm" | "leg" | "body"][])];
/** 絵の上の目印（胸の真ん中・鼻・帯の留め金）。体の向きが変わると動くが、曲げても付いてこない。[目印, 骨の根元, 骨の先] */
const MARKS: [string, string, string][] = [["chestFront", "P", "N"], ["nose", "N", "H"], ["buckle", "P", "N"]];

const doll = new Doll();
/** 自前のマネキンの、関節の場所 */
function joints(k: number, m: number, t: number): Record<string, T.Vector3>
{
    const p = sample((KINDS[k] as typeof KINDS[0]).moves[m]!.clip, t), { J } = doll.set(p), at = (n: string): T.Vector3 => (doll as unknown as { parts: Map<string, T.Object3D> }).parts.get(n)!.position.clone(), rot = (n: string): T.Quaternion => (doll as unknown as { parts: Map<string, T.Object3D> }).parts.get(n)!.quaternion;
    const out: Record<string, T.Vector3> = { P: J.hip!.clone(), N: J.chest!.clone().add(new T.Vector3(0, 0.17, 0).applyQuaternion(rot("chest"))), H: J.head!.clone(), chest: J.chest!.clone(),
        chestFront: J.chest!.clone().add(new T.Vector3(0, 0, 0.122).applyQuaternion(rot("chest"))), nose: J.head!.clone().add(new T.Vector3(0, 0, 0.115).applyQuaternion(rot("head"))), buckle: J.hip!.clone().add(new T.Vector3(0, 0.05, 0.113).applyQuaternion(rot("pelvis"))) };
    for (const s of ["R", "L"] as const)
    {
        Object.assign(out, { ["S" + s]: at(s + "sh"), ["E" + s]: J[s + "elbow"]!.clone(), ["W" + s]: J[s + "hand"]!.clone(), ["L" + s]: at(s + "hj"), ["K" + s]: J[s + "knee"]!.clone(), ["A" + s]: J[s + "ankle"]!.clone(), ["O" + s]: J[s + "toe"]!.clone() });
        const out1 = p[`${s}h`] > 0.5 && J[s + "hand"]!.distanceTo(J[s + "stow"]!) > 0.03; if (out1) out["held" + s] = new T.Vector3();      // 腰に差したまま握っている間は、しまっているのと同じ見た目
        out["T" + s] = out1 ? J[s + "hand"]!.clone().add(new T.Vector3(...p[`${s}k`]).normalize().multiplyScalar(0.34)) : J[s + "stow"]!.clone().addScaledVector(new T.Vector3((s === "R" ? -1 : 1) * 0.22, -1, -0.12).applyQuaternion(rot("pelvis")).normalize(), 0.34);
    }
    return out;
}
const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]], len = (a: P2): number => Math.hypot(a[0], a[1]), ang = (a: P2): number => Math.atan2(a[1], a[0]), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
function near(p: P2, a: P2, b: P2): number { const d = sub(b, a), q = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1))); return len(sub(p, [a[0] + d[0] * q, a[1] + d[1] * q])); }
/** 手足が、体・頭・ほかの手足に重なっているか（重なった手足を大きく曲げると、下の絵まで引っぱる） */
function covered(J: Record<string, P2>): Set<string>
{
    const out = new Set<string>(), g = (k: string): P2 => J[k] as P2;
    for (const s of ["R", "L"]) for (const [q, a, b, c, from] of [["arm", "S", "E", "W", 0.5], ["leg", "L", "K", "A", 0.6]] as const)
    {
        const pts: P2[] = [], put = (u: P2, v: P2, f0: number): void => { for (let i = 0; i <= 6; i++) { const f = f0 + (1 - f0) * i / 6; pts.push([u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f]); } }; put(g(a + s), g(b + s), from); put(g(b + s), g(c + s), 0);
        const o = s === "R" ? "L" : "R", hit = pts.filter(p => near(p, g("P"), g("N")) < 0.135 || len(sub(p, g("H"))) < 0.115 || (q === "arm" ? near(p, g("S" + o), g("E" + o)) < 0.05 || near(p, g("E" + o), g("W" + o)) < 0.045 || ["R", "L"].some(l => near(p, g("L" + l), g("K" + l)) < 0.07) : near(p, g("L" + o), g("K" + o)) < 0.075 || near(p, g("K" + o), g("A" + o)) < 0.06)).length;
        if (hit >= 4) out.add(q + s);
    }
    return out;
}
function shots(at: (t: number) => Record<string, T.Vector3>, length: number, loop: boolean): Shot[]
{
    const n = Math.round(length * 60), flat = (t: number): Record<string, P2> => Object.fromEntries(Object.entries(at(Math.max(0, Math.min(length, t)))).map(([k, v]) => [k, [v.x, v.y]])), all = Array.from({ length: n + 1 }, (_, i) => flat(i / 60));
    return all.slice(0, loop ? n : n + 1).map((J, i) => { const speed: Record<string, number> = {}; for (const k in J) speed[k] = Math.min(...[all[i - 1], all[i + 1]].map(o => o?.[k] ? len(sub(o[k] as P2, J[k] as P2)) : 0)); return { t: i / 60, J, held: ["R", "L"].filter(s => J["held" + s]).join(""), over: covered(J), speed }; });
}
/** 絵 d を曲げて s の姿勢に近づけたときの、残るずれ（1 を超えたら使えない）、いちばんずれる所、曲げたあとの関節の場所 */
function miss(d: Shot, s: Shot, r: Rule): [number, string, Record<string, P2>]
{
    const Q: Record<string, P2> = { P: s.J.P as P2 }; let worst = 0, where = "";
    for (const h of ["R", "L"]) if (s.ring !== undefined && s.held.includes(h) && d.held.includes(h) && s.ring.includes(h) !== d.ring?.includes(h)) { worst = 9; where = "指" + h; }
    const note = (k: string, q: P2, tip = 1): void => { const e = len(sub(q, s.J[k] as P2)) / (Math.max(r.still * TALL, (s.speed[k] ?? 0) * r.fast) * tip); if (e > worst) { worst = e; where = k; } };
    for (const [k, p, kind] of BONES)
    {
        if (k[0] === "T" && s.spin?.includes(k[1] as string) && d.spin?.includes(k[1] as string)) continue;
        if (k[0] === "T" && !d.held.includes(k[1] as string)) { const o = d.J.P as P2, w = d.J[k] as P2, z = s.J.P as P2; Q[k] = [z[0] + w[0] - o[0], z[1] + w[1] - o[1]]; note(k, Q[k] as P2, 1.6); continue; }      // 腰に差してある刀は、腰に付いて動く
        const a = sub(d.J[k] as P2, d.J[p] as P2), b = sub(s.J[k] as P2, s.J[p] as P2), side = k[1] ?? "", limb = (kind === "arm" && k !== "H" ? "arm" : kind === "leg" ? "leg" : "") + side, loose = s.ring !== undefined && limb === "armL", c = (loose ? LOOSE : d.over.has(limb) ? r.covered : r[kind]) * D, e = loose ? 0.4 : 0.18 * c / (28 * D);
        const turn = Math.max(-c, Math.min(c, wrap(ang(b) - ang(a)))), L = len(a) * Math.max(1 - e, Math.min(1 + e, len(b) / Math.max(1e-3, len(a)))), o = Q[p] as P2; Q[k] = [o[0] + Math.cos(ang(a) + turn) * L, o[1] + Math.sin(ang(a) + turn) * L];
        note(k, Q[k] as P2, k[0] === "T" ? 1.6 : 1);                                            // 刃の先は、手より大きく動いて見えるので少しゆるめる
    }
    for (const [k, a, b] of MARKS)
    {
        const u = sub(d.J[b] as P2, d.J[a] as P2), v = sub(Q[b] as P2, Q[a] as P2), w = sub(d.J[k] as P2, d.J[a] as P2), t = ang(v) - ang(u), z = len(v) / len(u), o = Q[a] as P2; note(k, [o[0] + (w[0] * Math.cos(t) - w[1] * Math.sin(t)) * z, o[1] + (w[0] * Math.sin(t) + w[1] * Math.cos(t)) * z]);
    }
    return [worst, where, Q];
}

/** 全部の瞬間をまかなえる、いちばん少ない絵の組み合わせ。free＝もう持っている絵（待機の構え） */
function fewest(S: Shot[], r: Rule, free: Shot[]): { pick: number[]; cost: number[][] }
{
    const n = S.length, cost = S.map(d => S.map(s => miss(d, s, r)[0])), have = S.map(s => free.some(d => miss(d, s, r)[0] <= 1));
    const by = S.map((_, j) => S.map((_, i) => i).filter(i => (cost[i] as number[])[j]! <= 1)); let best: number[] = [];
    const seek = (left: Uint8Array, count: number, k: number, pick: number[]): boolean =>
    {
        if (!count) { best = pick; return true; } if (!k) return false;
        let j = -1; for (let q = 0; q < n; q++) if (left[q] && (j < 0 || by[q]!.length < by[j]!.length)) j = q;      // 使える絵がいちばん少ない瞬間から決める
        const next = by[j]!.map(i => { const l = left.slice(); let c = count; for (let q = 0; q < n; q++) if (l[q] && (cost[i] as number[])[q]! <= 1) { l[q] = 0; c--; } return { i, l, c }; }).sort((a, b) => a.c - b.c), seen: Uint8Array[] = [];
        for (const o of next) { if (seen.some(l => l.every((x, q) => x <= o.l[q]!))) continue; seen.push(o.l); if (seek(o.l, o.c, k - 1, [...pick, o.i])) return true; }
        return false;
    };
    const left = Uint8Array.from(have, h => h ? 0 : 1), total = left.reduce((a, b) => a + b, 0); let k = 0; while (!seek(left, total, k, [])) k++;
    // 同じ枚数の中で、ずれがいちばん小さくなる所へ寄せる
    const score = (P: number[]): number => { let m = 0; for (let j = 0; j < n; j++) if (!have[j]) { const c = Math.min(...P.map(i => (cost[i] as number[])[j]!)); if (c > 1) return 1e9; m += c * c; } return m; };
    for (let go = true, s = score(best); go;) { go = false; for (let q = 0; q < best.length; q++) for (let i = 0; i < n; i++) { const P = best.slice(); P[q] = i; const v = score(P); if (v < s - 1e-6) { s = v; best = P; go = true; } } }
    return { pick: best.sort((a, b) => a - b), cost };
}

const comboAt = (t: number): Record<string, T.Vector3> => { const g = (window as unknown as { comboFigure(t: number): T.Group }).comboFigure(t), J = g.userData.J as Record<string, T.Vector3>; for (const s in g.userData.held ?? {}) J["held" + s] = new T.Vector3(); return J; };
/** 3連撃は別のマネキンなので、始まりと終わりの構えに残る小さな差（左手 8cm）を、待機の構えへなじませる */
function comboNear(t: number, gap: Record<string, T.Vector3>): Record<string, T.Vector3>
{
    const J = comboAt(t), x = Math.max(0, 1 - t / 0.13, (t - 1.04) / 0.16), w = Math.min(1, x) ** 2 * (3 - 2 * Math.min(1, x)); if (w > 0) for (const k in J) if (gap[k]) (J[k] as T.Vector3).addScaledVector(gap[k] as T.Vector3, w); return J;
}
/** 数える動き。kind が無ければ3連撃。now＝今のお手本にある瞬間（秒） */
interface Item { name: string; kind?: number; move?: number; now: number[] }
function load(m: Item, cutBlade: boolean): Shot[]
{
    if (m.kind === undefined) { const A = joints(2, 4, 0), B = comboAt(0), gap: Record<string, T.Vector3> = {}; for (const k in A) if (B[k]) gap[k] = (A[k] as T.Vector3).clone().sub(A.P as T.Vector3).sub((B[k] as T.Vector3).clone().sub(B.P as T.Vector3)); return shots(t => comboNear(t, gap), 1.2, false); }
    const c = (KINDS[m.kind] as typeof KINDS[0]).moves[m.move as number]!.clip, S = shots(t => joints(m.kind as number, m.move as number, t), c.len, c.loop); if (cutBlade) for (const s of S) s.spin = m.kind === 4 ? s.held : s.held.includes("R") ? "R" : ""; if (m.kind === 4) for (const s of S) { const g = sample(c, s.t).ring; s.ring = ["R", "L"].filter(h => (g?.[h as "R" | "L"]?.w ?? 0) > 0.5).join(""); } return S;
}
/** i 番目の動きについて：今のお手本で足りない瞬間、はじめから数えた最小の枚数、今のお手本に足せばよい絵 */
export function count(list: Item[], i: number, cutBlade: boolean): unknown
{
    const all = list.map(m => { const S = load(m, cutBlade); return { S, now: m.now.map(t => S[Math.min(S.length - 1, Math.round(t * 60))] as Shot) }; }), stand = all[0]!.S[0] as Shot, me = all[i] as typeof all[0], own = i ? [stand] : [], drawn = [...me.now, ...own], every = all.flatMap(a => a.now), sec = (P: number[]): number[] => P.map(q => +(q / 60).toFixed(3));
    const bad = me.S.map(s => { const c = drawn.map(d => miss(d, s, RULES.ふつう as Rule)).sort((a, b) => a[0] - b[0])[0]!; return { t: +s.t.toFixed(2), e: +c[0].toFixed(1), where: c[1] }; }).filter(q => q.e > 1);
    return { name: list[i]!.name, frames: me.S.length, bad, need: Object.fromEntries(Object.entries(RULES).map(([n, r]) => [n, sec(fewest(me.S, r, own).pick)])), add: Object.fromEntries(Object.entries(RULES).map(([n, r]) => [n, sec(fewest(me.S, r, every).pick)])) };
}
/** 決めた絵の組み合わせ（全部の動きで使い回す）で、足りない瞬間がどれだけ残るか */
export function rest(list: Item[], i: number): { t: number; e: number; where: string }[]
{
    const every = list.flatMap(m => { const S = load(m, true); return m.now.map(t => S[Math.min(S.length - 1, Math.round(t * 60))] as Shot); });
    return load(list[i] as Item, true).map(s => { const c = every.map(d => miss(d, s, RULES.ふつう as Rule)).sort((a, b) => a[0] - b[0])[0]!; return { t: +s.t.toFixed(2), e: +c[0].toFixed(1), where: c[1] }; }).filter(q => q.e > 1);
}
/** 確かめる用：t 秒の関節の場所（m） */
export const jointsOf = (m: Item, t: number): Record<string, number[]> => Object.fromEntries(Object.entries(m.kind === undefined ? comboAt(t) : joints(m.kind, m.move as number, t)).map(([k, v]) => [k, v.toArray()]));
/** 確かめる用：絵 draw（秒）で動かすときの、1コマごとの「使う絵の番号と、曲げたあとの関節の場所」 */
export function play(m: Item, draw: number[], stand: Item | undefined): { art: { t: number; J: Record<string, P2>; stand: boolean }[]; frames: { a: number; e: number; Q: Record<string, P2> }[] }
{
    const S = load(m, false), art = [...draw.map(t => ({ s: S[Math.min(S.length - 1, Math.round(t * 60))] as Shot, stand: false })), ...(stand ? [{ s: load(stand, false)[0] as Shot, stand: true }] : [])]; let was = -1;
    const frames = S.map(s => { const c = art.map((d, a) => { const [e, , Q] = miss(d.s, s, RULES.ふつう as Rule); return { a, e, Q, v: e * (a === was ? 0.8 : 1) }; }).sort((x, y) => x.v - y.v)[0]!; was = c.a; return { a: c.a, e: c.e, Q: c.Q }; });
    return { art: art.map(d => ({ t: d.s.t, J: d.s.J, stand: d.stand })), frames };
}
Object.assign(window, { count, rest, jointsOf, play, Doll, sample, KINDS, T3: T });
