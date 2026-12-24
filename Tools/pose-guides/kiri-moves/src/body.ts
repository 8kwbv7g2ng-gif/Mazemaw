// 斜め前を向いたマネキン。姿勢（Pose）は、腰・胸・頭の向きと、手足の先の位置で書く。ひじとひざは自動で決まる
// 座標（m）：x＝右（敵の方）、y＝上、z＝見る人の方。床は y=0。R＝本人の右の手足（画面の左、橙）、L＝本人の左の手足（画面の右＝敵の側、青）
import * as T from "three";

export type V3 = [number, number, number];
export interface Pose
{
    /** 腰の中心 */ h: V3;
    /** 腰・胸・頭の向き（度）。0＝見る人の方、90＝敵の方 */ py: number; cy: number; hy: number;
    /** 腰・胸・頭の傾き（度）：[敵の方へ, 見る人の方へ]。マイナスは反対。90で寝た形 */ pt: [number, number]; ct: [number, number]; ht: [number, number];
    /** 手の位置：胸の中心からのずれ。Rw・Lw が 1 のときは、床の上の決まった場所 */ R: V3; L: V3; Rw: number; Lw: number;
    /** ひじを向ける方 */ Rp: V3; Lp: V3;
    /** 刃の向き。持っているのは Rh・Lh が 1 の間（ほかの間は腰に差している） */ Rk: V3; Lk: V3; Rh: number; Lh: number; /** 1＝右の刀を、柄の先の輪に指を通して持つ（回すとき） */ Rr: number;
    /** 足首：[x, 床からの高さ, z, つま先の向き, つま先を下げる角度] */ rf: number[]; lf: number[];
    /** ひざを向ける方 */ rn: V3; ln: V3;
    /** クナイ回しの途中（sample が Clip.spins から書く） */ ring?: Partial<Record<"R" | "L", Ring>>;
}
/** w＝輪の持ち方（0＝柄をにぎる、1＝人差し指を輪に通す）、up＝投げ上げた高さ、v＝回る速さ（度/秒。＋は、下→前→上） */
export interface Ring { w: number; up: number; v: number }
/** クナイ回し：t0〜t1 秒の間、from 度（0＝前、90＝上）から turns 回転。even＝ずっと同じ速さ。toss＝投げ上げ [始まり, 終わり, 高さ] */
export interface Spin { s: "R" | "L"; t0: number; t1: number; from: number; turns: number; even?: boolean; toss?: [number, number, number]; /** 指を通す・にぎり直すのにかける秒（書かなければ GRAB） */ grab?: number }
export type Key = Partial<Pose> & {
    t: number;
    /** 着き方：書かない＝止まる、flow＝通りすぎる、hit＝勢いよく着いて止まる */ m?: "flow" | "hit";
    /** 1＝足を床にすべらせる（書かなければ、足は持ち上げて運ぶ） */ slide?: number;
};

const D = Math.PI / 180, V = (x = 0, y = 0, z = 0): T.Vector3 => new T.Vector3(x, y, z), v3 = (a: number[]): T.Vector3 => V(a[0], a[1], a[2]), UP = V(0, 1, 0);
export const UPPER = 0.285, FORE = 0.315, THIGH = 0.41, SHIN = 0.4, SOLE = 0.085;

/** つま先を下げた角度のとき、つま先が床にめりこまない足首の高さ */
export const lift = (pitch: number): number => Math.max(0, 0.165 * Math.sin(pitch * D) + 0.053 * Math.cos(pitch * D) + 0.03 - SOLE);
/** 体の軸を傾けてから、その軸のまわりに向きを回す */
const turn = (yaw: number, tilt: number[]): T.Quaternion =>
{
    const r = V((tilt[1] ?? 0) * D, 0, -(tilt[0] ?? 0) * D), a = r.length();
    return new T.Quaternion().setFromAxisAngle(a > 1e-6 ? r.divideScalar(a) : V(1, 0, 0), a).multiply(new T.Quaternion().setFromAxisAngle(UP, yaw * D));
};
/** 手足1本：付け根 a、行き先 t、上と下の長さ、曲げたい方、床の高さ */
interface Limb { a: T.Vector3; t: T.Vector3; l1: number; l2: number; pole: T.Vector3; floor: number }
const LIMBS = ["R", "L", "Rf", "Lf"] as const, POLE = { R: "Rp", L: "Lp", Rf: "rn", Lf: "ln" } as const;
/** 付け根から行き先への向き d と、届く長さ L（届かないときは over が足りなかった長さ）、軸の上の位置 c、横へ出る長さ h */
function reach({ a, t, l1, l2 }: Limb): { d: T.Vector3; L: number; c: number; h: number; over: number }
{
    const d = t.clone().sub(a), far = d.length(), L = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(far, (l1 + l2) * 0.997)); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * L); return { d, L, c, h: Math.sqrt(Math.max(0, l1 * l1 - c * c)), over: Math.max(0, far - L) };
}
/** ひじ・ひざを出す向き。床より下に出るときは、床に付くまで横へ倒す */
function bend(m: Limb): T.Vector3
{
    const { a, pole, floor } = m, { d, c, h } = reach(m), p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.length() < 1e-4) p.set(0, 0, 1); p.normalize();
    const cy = a.y + d.y * c;
    if (cy + p.y * h < floor && h > 1e-3)
    {
        const e = UP.clone().addScaledVector(d, -d.y), k = e.length();
        if (k > 0.05) { e.divideScalar(k); const s = d.clone().cross(e), q = Math.min(1, (floor - cy) / (h * k)); p.copy(e).multiplyScalar(q).addScaledVector(s, (p.dot(s) < 0 ? -1 : 1) * Math.sqrt(1 - q * q)); }
    }
    return p;
}

const NUM: (keyof Pose)[] = ["h", "py", "cy", "hy", "pt", "ct", "ht", "R", "L", "Rp", "Lp", "Rk", "Lk", "Rr", "rf", "lf", "rn", "ln"];
const chestOf = (p: Pose): T.Vector3 => v3(p.h).add(V(0, 0.14, 0).applyQuaternion(turn(p.py, p.pt))).add(V(0, 0.23, 0).applyQuaternion(turn(p.cy, p.ct)));

export interface Clip { keys: (Pose & Key)[]; len: number; loop: boolean; /** ひじ・ひざの向き（BAKE コマ/秒）。急に裏返らないように、動き全体でつないで、なめらかにしたもの */ bends?: Record<typeof LIMBS[number], T.Vector3[]>; spins?: Spin[] }
const BAKE = 120;
/** 体の中心と、手足4本の付け根・行き先 */
function skeleton(p: Pose): { hip: T.Vector3; chest: T.Vector3; waist: T.Vector3; qp: T.Quaternion; qc: T.Quaternion; limbs: Record<typeof LIMBS[number], Limb> }
{
    const hip = v3(p.h), qp = turn(p.py, p.pt), qc = turn(p.cy, p.ct), waist = hip.clone().add(V(0, 0.14, 0).applyQuaternion(qp)), chest = waist.clone().add(V(0, 0.23, 0).applyQuaternion(qc));
    const arm = (s: "R" | "L", S: number): Limb => ({ a: chest.clone().add(V(S * 0.205, 0.115, 0).applyQuaternion(qc)), t: p[`${s}w`] ? v3(p[s]) : chest.clone().add(v3(p[s])), l1: UPPER, l2: FORE, pole: v3(p[`${s}p`]), floor: 0.045 });
    const leg = (f: number[], pole: V3, S: number): Limb => ({ a: hip.clone().add(V(S * 0.092, -0.03, 0).applyQuaternion(qp)), t: V(f[0], SOLE + (f[1] as number), f[2]), l1: THIGH, l2: SHIN, pole: v3(pole), floor: 0.058 });
    return { hip, chest, waist, qp, qc, limbs: { R: arm("R", -1), L: arm("L", 1), Rf: leg(p.rf, p.rn, -1), Lf: leg(p.lf, p.ln, 1) } };
}
function bake(c: Clip): Clip
{
    const n = Math.round(c.len * BAKE), P = Array.from({ length: n + 1 }, (_, i) => skeleton(sample(c, i / BAKE)).limbs), out = {} as Record<typeof LIMBS[number], T.Vector3[]>;
    for (const k of LIMBS)
    {
        // 手足の向きが変わる分だけ一緒に回る軸 f を作り、その軸からの角度を、つながった数にしてから、ならす
        let d0 = reach((P[0] as typeof P[number])[k]).d, f = bend((P[0] as typeof P[number])[k]), was = 0; const F: T.Vector3[] = [], G: T.Vector3[] = [], A: number[] = [];
        for (const q of P)
        {
            const d = reach(q[k]).d, b = bend(q[k]); f = f.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(d0, d)); f.addScaledVector(d, -f.dot(d)).normalize(); d0 = d;
            const g = d.clone().cross(f), a = Math.atan2(b.dot(g), b.dot(f)); was += Math.atan2(Math.sin(a - was), Math.cos(a - was)); F.push(f); G.push(g); A.push(was);
        }
        out[k] = A.map((_, i) => { let s = 0, w = 0; for (let j = -18; j <= 18; j++) { const e = Math.exp(-j * j / 72); s += e * (A[Math.max(0, Math.min(n, i + j))] as number); w += e; } return (F[i] as T.Vector3).clone().multiplyScalar(Math.cos(s / w)).addScaledVector(G[i] as T.Vector3, Math.sin(s / w)); });
    }
    return { ...c, bends: out };
}
/** 書いていない項目は、1つ前のこまと同じ */
export function clip(base: Pose, keys: Key[], loop = false, spins: Spin[] = []): Clip
{
    let last: Pose = base; const out = keys.map(k => { const p = { ...last, ...k } as Pose & Key; if (!k.m) delete p.m; if (!k.slide) delete p.slide; last = p; return p; });
    return bake({ keys: out, len: out[out.length - 1]?.t ?? 0, loop, spins });
}
/** 0〜1 の間に進む割合：始めの2割で速くなり、終わりの2割で遅くなる */
const roll = (u: number): number => { const a = 0.2, v = 1 / (1 - a); return u < a ? v * u * u / (2 * a) : u > 1 - a ? 1 - v * (1 - u) * (1 - u) / (2 * a) : v * (u - a / 2); };
/** 指を通すとき・にぎり直すときにかける秒 */
const GRAB = 0.09;
function twirl(p: Pose, c: Clip, t: number): void
{
    for (const q of c.spins ?? [])
    {
        if (t < q.t0 || t > q.t1) continue; const f = (x: number): number => { const u = Math.max(0, Math.min(1, (x - q.t0) / (q.t1 - q.t0))); return q.turns * 360 * (q.even ? u : roll(u)); }, a = (q.from + f(t)) * D;
        p[`${q.s}k`] = [Math.cos(a), Math.sin(a), 0]; p[`${q.s}h`] = 1; const e = 1 / 240, h = q.toss ? (t - q.toss[0]) / (q.toss[1] - q.toss[0]) : -1;
        (p.ring ??= {})[q.s] = { w: q.even ? 1 : Math.min(1, (t - q.t0) / (q.grab ?? GRAB), (q.t1 - t) / (q.grab ?? GRAB)), up: q.toss && h > 0 && h < 1 ? q.toss[2] * 4 * h * (1 - h) : 0, v: (f(t + e) - f(t - e)) / (2 * e) };
    }
}
export function sample(c: Clip, time: number): Pose
{
    const K = c.keys, n = K.length, t = Math.max(0, Math.min(c.len, time)); let i = 0; while (i < n - 2 && t >= (K[i + 1] as Key).t) i++;
    const a = K[i] as Pose & Key, b = K[i + 1] as Pose & Key, dt = b.t - a.t, u = (t - a.t) / dt, u2 = u * u, u3 = u2 * u;
    const prev = i > 0 ? K[i - 1] : c.loop ? K[n - 2] : undefined, next = i + 2 < n ? K[i + 2] : c.loop ? K[1] : undefined;
    const tp = i > 0 ? (prev?.t ?? 0) : (prev?.t ?? 0) - c.len, tn = i + 2 < n ? (next?.t ?? 0) : (next?.t ?? 0) + c.len;
    const mix = (x0: number, x1: number, xp: number | undefined, xn: number | undefined): number =>
    {
        const m0 = (a.m === "flow" || c.loop) && xp !== undefined ? (x1 - xp) / (b.t - tp) * dt : 0, m1 = b.m === "hit" ? 2.1 * (x1 - x0) : (b.m === "flow" || c.loop) && xn !== undefined ? (xn - x0) / (tn - a.t) * dt : 0;
        return (2 * u3 - 3 * u2 + 1) * x0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * x1 + (u3 - u2) * m1;
    };
    const out = { ...a } as Record<string, unknown>, at = (p: Pose | undefined, k: string): number[] | undefined => { const q = (p as unknown as Record<string, unknown> | undefined)?.[k]; return q === undefined ? undefined : Array.isArray(q) ? q as number[] : [q as number]; };
    for (const k of NUM)
    {
        const x0 = at(a, k) as number[], x1 = at(b, k) as number[], xp = at(prev, k), xn = at(next, k), r = x0.map((q, j) => mix(q, x1[j] as number, xp?.[j], xn?.[j]));
        out[k] = Array.isArray((a as unknown as Record<string, unknown>)[k]) ? r : r[0];
    }
    const p = out as unknown as Pose;
    // 手：両方のこまで床に置いていれば床の上で、違えば胸からのずれに直してつなぐ
    for (const s of ["R", "L"] as const)
    {
        const w = `${s}w` as "Rw" | "Lw", rel = (q: Pose | undefined): number[] | undefined => q && (q[w] ? v3(q[s]).sub(chestOf(q)).toArray() : q[s]);
        if (a[w] && b[w]) { p[w] = 1; continue; }
        p[w] = 0; if (a[w] || b[w] || prev?.[w] || next?.[w]) { const x0 = rel(a) as number[], x1 = rel(b) as number[], xp = rel(prev), xn = rel(next); p[s] = x0.map((q, j) => mix(q, x1[j] as number, xp?.[j], xn?.[j])) as V3; }
    }
    for (const f of ["rf", "lf"] as const)
    {
        const d = Math.hypot((b[f][0] as number) - (a[f][0] as number), (b[f][2] as number) - (a[f][2] as number));
        if (!b.slide && d > 0.03) (p[f][1] as number) += Math.min(0.09, d * 0.35) * 4 * u * (1 - u); p[f][1] = Math.max(lift(p[f][4] ?? 0), p[f][1] as number);
    }
    p.Rh = u >= 1 ? b.Rh : a.Rh; p.Lh = u >= 1 ? b.Lh : a.Lh;
    if (c.bends) for (const k of LIMBS) { const B = c.bends[k], i0 = Math.floor(t * BAKE), v0 = B[Math.min(B.length - 1, i0)] as T.Vector3, v1 = B[Math.min(B.length - 1, i0 + 1)] as T.Vector3; p[POLE[k]] = v0.clone().lerp(v1, t * BAKE - i0).toArray(); }
    delete p.ring; twirl(p, c, t); return p;
}

const wood = (c: string): T.Material => new T.MeshStandardMaterial({ color: c, roughness: 0.62 });
const M = { body: wood("#d9b98c"), R: wood("#d98a5a"), L: wood("#6f94b8"), joint: wood("#5b4636"), blade: new T.MeshStandardMaterial({ color: "#59606b", roughness: 0.35, metalness: 0.2, flatShading: true }), grip: wood("#3a2a22"), gold: wood("#c79a4e"), strap: wood("#8a4a2c") };

/** 使い回すマネキン1体。set で姿勢を変え、関節の位置を返す（点検にも使う） */
export class Doll
{
    readonly g = new T.Group(); private readonly parts = new Map<string, T.Object3D>();
    private get(k: string, make: () => T.Object3D): T.Object3D { let o = this.parts.get(k); if (!o) { o = make(); this.parts.set(k, o); this.g.add(o); } return o; }
    private ball(k: string, p: T.Vector3, r: number, m: T.Material): void { this.get(k, () => new T.Mesh(new T.SphereGeometry(r, 26, 18), m)).position.copy(p); }
    /** 回っている刃のうしろに残る、うすい跡。人が見る動画だけに出す */
    trails = false;
    private trail(k: string, at: T.Vector3, dir: T.Vector3, v: number): void
    {
        const o = this.get(k, () =>
        {
            const n = 24, P: number[] = [], C: number[] = [], I: number[] = []; for (let i = 0; i <= n; i++) { const a = -i / n, f = (1 - i / n) ** 1.6; for (const r of [0.2, 0.45]) { P.push(Math.cos(a) * r, Math.sin(a) * r, 0); C.push(0.3, 0.33, 0.38, f * (r > 0.3 ? 0.6 : 0.25)); } if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
            const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 4)); g.setIndex(I); return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false }));
        }) as T.Mesh;
        const s = Math.min(1, Math.abs(v) / 1100); o.visible = this.trails && s > 0.25; o.position.copy(at); o.rotation.z = Math.atan2(dir.y, dir.x); o.scale.y = Math.sign(v); (o.material as T.MeshBasicMaterial).opacity = s;
    }
    private limb(k: string, a: T.Vector3, b: T.Vector3, r1: number, r2: number, m: T.Material): void
    {
        const d = b.clone().sub(a), L = d.length(), o = this.get(k, () => new T.Mesh(new T.CylinderGeometry(r2, r1, 1, 26), m)); o.scale.y = L; o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.divideScalar(L || 1)); this.ball(k + "a", a, r1, m); this.ball(k + "b", b, r2, m);
    }
    private egg(k: string, p: T.Vector3, q: T.Quaternion, s: V3, m: T.Material, extra?: (g: T.Group) => void): void
    {
        const o = this.get(k, () => { const g = new T.Group(), e = new T.Mesh(new T.SphereGeometry(1, 32, 24), m); e.scale.set(...s); g.add(e); extra?.(g); return g; }); o.position.copy(p); o.quaternion.copy(q);
    }
    private kunai(k: string, at: T.Vector3, dir: T.Vector3): void
    {
        const o = this.get(k, () =>
        {
            const g = new T.Group(), add = (geo: T.BufferGeometry, m: T.Material, y: number, z = 1): void => { const q = new T.Mesh(geo, m); q.position.y = y; q.scale.z = z; g.add(q); };
            add(new T.CylinderGeometry(0.013, 0.013, 0.19, 12), M.grip, 0); add(new T.TorusGeometry(0.024, 0.008, 10, 24), M.grip, -0.115); add(new T.CylinderGeometry(0.036, 0.012, 0.06, 4), M.blade, 0.12, 0.45); add(new T.ConeGeometry(0.036, 0.19, 4), M.blade, 0.245, 0.45); return g;
        });
        o.position.copy(at); o.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
    }
    set(p: Pose): { J: Record<string, T.Vector3>; over: Record<string, number> }
    {
        const { hip, chest, waist, qp, qc, limbs } = skeleton(p), qh = turn(p.hy, p.ht);
        const place = (k: typeof LIMBS[number]): { mid: T.Vector3; end: T.Vector3; over: number } => { const m = limbs[k], { d, L, c, h, over: o } = reach(m), b = m.pole.addScaledVector(d, -m.pole.dot(d)).normalize(); const mid = m.a.clone().addScaledVector(d, c).addScaledVector(b, h); mid.y = Math.max(mid.y, m.floor); return { mid, end: m.a.clone().addScaledVector(d, L), over: o }; };
        const neck = chest.clone().add(V(0, 0.17, 0).applyQuaternion(qc)), head = neck.clone().add(V(0, 0.09, 0).applyQuaternion(qc)).add(V(0, 0.11, 0.02).applyQuaternion(qh)), J: Record<string, T.Vector3> = { hip, chest, head }, over: Record<string, number> = {};
        this.egg("pelvis", hip, qp, [0.155, 0.125, 0.115], M.body, g => { const b = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.03, 28), M.gold); b.position.set(0, 0.05, 0.113); b.rotation.x = Math.PI / 2; g.add(b); });
        this.ball("waist", waist, 0.098, M.joint);
        this.egg("chest", chest, qc, [0.185, 0.205, 0.122], M.body, g =>
        {
            const on = (i: number): T.Vector3 => { const x = -(0.1 - i * 0.0165), y = 0.145 - i * 0.024; return V(x, y, 0.126 * Math.sqrt(Math.max(0, 1 - (x / 0.185) ** 2 - (y / 0.205) ** 2))); };
            for (let i = 0; i < 12; i++) { const a = on(i), b = on(i + 1), d = b.clone().sub(a), o = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, d.length() * 1.15, 12), M.strap); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); g.add(o); }
        });
        this.limb("neck", neck.clone().lerp(chest, 0.1), neck.clone().lerp(head, 0.45), 0.045, 0.043, M.joint);
        this.egg("head", head, qh, [0.095, 0.125, 0.108], M.body, g =>
        {
            const n = new T.Mesh(new T.ConeGeometry(0.018, 0.05, 16), M.joint); n.position.set(0, -0.012, 0.115); n.rotation.x = Math.PI / 2; g.add(n);
            for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(0.013, 14, 10), M.joint); e.position.set(s * 0.036, 0.022, 0.095); g.add(e); }
        });
        for (const [s, S] of [["R", -1], ["L", 1]] as const)
        {
            const m = M[s], sh = limbs[s].a, a = place(s), wr = a.end.clone().lerp(a.mid, 0.055 / FORE);
            this.ball(s + "sh", sh, 0.062, M.joint); this.limb(s + "ua", sh.clone().lerp(a.mid, 0.12), a.mid.clone().lerp(sh, 0.1), 0.05, 0.041, m); this.ball(s + "el", a.mid, 0.043, M.joint);
            this.limb(s + "fa", a.mid.clone().lerp(wr, 0.1), wr, 0.04, 0.029, m); this.ball(s + "wr", wr, 0.031, M.joint); this.ball(s + "ha", a.end, 0.046, m);
            const stow = hip.clone().add(V(S * 0.17, 0.055, 0.045).applyQuaternion(qp)); J[s + "stow"] = stow;
            const ring = p.ring?.[s], show = (on: boolean, ...n: string[]): void => { for (const q of n) { const o = this.parts.get(s + q); if (o) o.visible = on; } }; show(!!ring && ring.w > 0.4, "fi", "fia", "fib"); show(false, "tr");
            if (ring)
            {
                // 人差し指を前へ伸ばし、その先の輪を中心にして、クナイが回る。にぎるときは、柄の真ん中が手に来る
                const k = v3(p[`${s}k`]), tip = a.end.clone().add(V(0.085, 0.022, 0.2)), eye = tip.clone().add(V(0, ring.up, 0)), held = a.end.clone().addScaledVector(k, 0), hung = eye.clone().addScaledVector(k, 0.115);
                this.kunai(s + "ku", held.lerp(hung, ring.up > 0 ? 1 : ring.w), k); if (ring.w > 0.4) this.limb(s + "fi", a.end, tip.clone().add(V(0.02, 0.004, 0.012)), 0.017, 0.013, m); this.trail(s + "tr", eye, k, ring.v);
            }
            else if (p[`${s}h`] > 0.5) { { const k = v3(p[`${s}k`]).normalize(); this.kunai(s + "ku", a.end.clone().addScaledVector(k, s === "R" ? p.Rr * 0.115 : 0), k); } } else this.kunai(s + "ku", stow, V(S * 0.22, -1, -0.12).applyQuaternion(qp));
            J[s + "hand"] = a.end; J[s + "elbow"] = a.mid; over[s] = a.over;
            const f = s === "R" ? p.rf : p.lf, hj = limbs[`${s}f`].a, k = place(`${s}f`), pitch = (f[4] ?? 0) * D, yaw = (f[3] as number) * D;
            this.ball(s + "hj", hj, 0.075, M.joint); this.limb(s + "th", hj.clone().lerp(k.mid, 0.1), k.mid.clone().lerp(hj, 0.08), 0.078, 0.055, m); this.ball(s + "kn", k.mid, 0.057, M.joint);
            this.limb(s + "si", k.mid.clone().lerp(k.end, 0.1), k.end.clone().lerp(k.mid, 0.05), 0.052, 0.034, m); this.ball(s + "an", k.end, 0.037, M.joint);
            const td = V(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), dn = V(Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)).multiplyScalar(-1);
            const heel = k.end.clone().addScaledVector(td, -0.035).addScaledVector(dn, 0.046), toe = k.end.clone().addScaledVector(td, 0.165).addScaledVector(dn, 0.053); this.limb(s + "fo", heel, toe, 0.037, 0.03, m);
            J[s + "knee"] = k.mid; J[s + "ankle"] = k.end; J[s + "toe"] = toe; J[s + "heel"] = heel; over[s + "f"] = k.over;
        }
        return { J, over };
    }
}
