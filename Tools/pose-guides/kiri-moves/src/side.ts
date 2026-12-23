// ほぼ横（敵の方）を向いた動き。立ち絵（../../../character-src/kiri_side.webp。体68度・顔74度）と同じ向き
import { clip, type Key, type Pose, type Spin, type V3 } from "./body";
import { BASE, type Move } from "./moves";

/** 待機の構えを、体ごと回す角度（度）。体の向きが 20 → 68 になる */
const TURN = 48, C = Math.cos(TURN * Math.PI / 180), N = Math.sin(TURN * Math.PI / 180);
const spin = (v: V3): V3 => [v[0] * C + v[2] * N, v[1], -v[0] * N + v[2] * C], tilt = (v: [number, number]): [number, number] => [v[0] * C + v[1] * N, -v[0] * N + v[1] * C];
const foot = (f: number[]): number[] => { const [x, , z] = spin([f[0] as number, 0, f[2] as number]); return [x, f[1] as number, z, (f[3] as number) + TURN, f[4] ?? 0]; };
/** 横向きの構え：右手を腰の刀に添え、左手を敵の方へ出す */
export const SBASE: Pose = {
    ...BASE, h: spin(BASE.h), py: BASE.py + TURN, cy: BASE.cy + TURN, hy: 74, pt: tilt(BASE.pt), ct: tilt(BASE.ct), ht: tilt(BASE.ht), R: spin(BASE.R), L: spin(BASE.L), Rp: spin(BASE.Rp), Lp: spin(BASE.Lp), Rk: spin(BASE.Rk), Lk: spin(BASE.Lk), rf: foot(BASE.rf), lf: foot(BASE.lf), rn: spin(BASE.rn), ln: spin(BASE.ln),
};
const start: Key = { ...SBASE, t: 0 }, end = (t: number): Key => ({ ...SBASE, t }), bend: V3 = [-0.45, -1, 0.35];
/** 腰に差した刀の向き（度。0＝前、90＝上）。ここから回し始める */
const HANG = Math.atan2(SBASE.Rk[1], SBASE.Rk[0]) * 180 / Math.PI;
/** 腰から前へ n 回と少し回して、刃が前（deg 度）を向いた所で止まる回転数 */
const turns = (n: number, deg = 0): number => n + (deg - HANG) / 360, dir = (deg: number): V3 => [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180), 0];
const FRONT: V3 = [0.3, -0.02, 0.2], LOW: V3 = [0.25, -0.24, 0.22];
const one = (id: string, name: string, note: string, keys: Key[], draw: [number, number, number, number], spins: Spin[]): Move => ({ id, name, note, clip: clip(SBASE, keys, true, spins), draw });

/** 待機のクナイ回し。どれも、人差し指を柄の先の輪に通して回す。刃は、下→前→上→うしろ の順に回る */
export const SPINS: Move[] = [
    one("1", "抜いて3回転、つかんで戻す", "胸の前で回し、柄をパシッとつかむ", [start,
        { t: 0.62, ct: tilt([6, 3]) },
        { t: 0.8, m: "flow", R: [0.12, -0.17, 0.22], Rp: [-0.8, -0.5, 0.35] },
        { t: 0.98, ct: tilt([4, 2]), R: FRONT, Rp: bend },
        { t: 1.66, R: [0.29, -0.03, 0.2] }, { t: 1.76, R: [0.31, -0.05, 0.2], Rh: 1, Rk: dir(8) }, { t: 2.1, R: [0.3, -0.03, 0.2], Rk: dir(4) },
        { t: 2.3, m: "flow", R: [0.12, -0.17, 0.22], Rp: [-0.8, -0.5, 0.35], Rk: dir(-60) }, { t: 2.5, ct: tilt([6, 3]), R: SBASE.R, Rp: SBASE.Rp, Rk: SBASE.Rk, Rh: 0 }, end(3.4)], [0, 0.752, 1.154, 1.9],
        [{ s: "R", t0: 0.62, t1: 1.76, from: HANG, turns: turns(3, 8) }]),
    one("2", "腰の前で回して、そのまま差す", "早撃ちの人のように、低い所で回す", [start,
        { t: 0.6, ct: tilt([6, 3]) }, { t: 0.78, R: LOW, Rp: [-0.7, -0.6, 0.4] }, { t: 1.72, R: LOW },
        { t: 1.95, R: SBASE.R, Rp: SBASE.Rp, Rk: SBASE.Rk, Rh: 0 }, end(2.9)], [0, 0.7, 1.2, 1.72],
        [{ s: "R", t0: 0.6, t1: 1.95, from: HANG, turns: 4 }]),
    one("3", "ずっと回し続ける", "余裕のある立ち方。止まらずに回る", [
        { ...SBASE, t: 0, R: [0.29, -0.1, 0.2], Rp: bend }, { t: 0.7, ct: tilt([6.5, 3]), R: [0.3, -0.12, 0.2], h: [SBASE.h[0], SBASE.h[1] - 0.006, SBASE.h[2]] }, { t: 1.4, ct: SBASE.ct, R: [0.29, -0.1, 0.2], h: SBASE.h }], [0, 0.1, 0.2, 0.3],
        [{ s: "R", t0: 0, t1: 1.4, from: 0, turns: 4, even: true }]),
    one("4", "回して投げ上げ、つかむ", "2回転 → 上へ放る → 落ちてきた柄をつかむ", [start,
        { t: 0.6, ct: tilt([6, 3]) }, { t: 0.78, m: "flow", R: [0.12, -0.17, 0.22], Rp: [-0.8, -0.5, 0.35] }, { t: 0.96, ct: tilt([4, 2]), R: [0.3, -0.06, 0.2], Rp: bend },
        { t: 1.34, R: [0.3, -0.12, 0.2] }, { t: 1.44, R: [0.3, 0.02, 0.2], ht: tilt([-3, 3]) }, { t: 1.9, R: [0.3, -0.02, 0.2] }, { t: 2.02, R: [0.3, -0.09, 0.2], Rh: 1, Rk: dir(8), ht: SBASE.ht }, { t: 2.3, R: [0.3, -0.05, 0.2], Rk: dir(4) },
        { t: 2.5, m: "flow", R: [0.12, -0.17, 0.22], Rp: [-0.8, -0.5, 0.35], Rk: dir(-60) }, { t: 2.7, ct: tilt([6, 3]), R: SBASE.R, Rp: SBASE.Rp, Rk: SBASE.Rk, Rh: 0 }, end(3.6)], [0, 0.78, 1.2, 2.1],
        [{ s: "R", t0: 0.6, t1: 1.98, from: HANG, turns: turns(4, 8), toss: [1.4, 1.93, 0.27] }]),
    one("5", "両手で同時に回す", "左右の刀を抜いて、少しずらして回す", [start,
        { t: 0.42, L: spin([0.17, -0.31, 0.06]), Lp: spin([0.7, -0.2, -0.5]) }, { t: 0.62, ct: tilt([6, 3]) },
        { t: 0.98, ct: tilt([4, 2]), R: [0.2, -0.13, 0.22], Rp: bend, L: [0.43, 0.06, -0.12], Lp: SBASE.Lp }, { t: 1.78, R: [0.2, -0.14, 0.22], L: [0.43, 0.05, -0.12], Rh: 1, Lh: 1, Rk: dir(8), Lk: dir(8) }, { t: 2.05, R: [0.2, -0.12, 0.22], L: [0.43, 0.06, -0.12] },
        { t: 2.45, ct: tilt([6, 3]), R: SBASE.R, Rp: SBASE.Rp, Rk: SBASE.Rk, Rh: 0, L: spin([0.17, -0.31, 0.06]), Lp: spin([0.7, -0.2, -0.5]), Lk: SBASE.Lk, Lh: 0 }, end(3.3)], [0, 0.8, 1.3, 1.9],
        [{ s: "R", t0: 0.62, t1: 1.78, from: HANG, turns: turns(3, 8) }, { s: "L", t0: 0.62, t1: 1.7, from: Math.atan2(SBASE.Lk[1], SBASE.Lk[0]) * 180 / Math.PI, turns: 3 + (8 - Math.atan2(SBASE.Lk[1], SBASE.Lk[0]) * 180 / Math.PI) / 360 }]),
];
export const SIDE: Record<string, Move> = { idle: SPINS[0] as Move };
