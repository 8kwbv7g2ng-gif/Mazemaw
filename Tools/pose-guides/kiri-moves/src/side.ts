// ほぼ横（敵の方）を向いた動き。立ち絵（../../../character-src/kiri_side.webp。体68度・顔74度）と同じ向き
import { clip, type Key, type Pose, type V3 } from "./body";
import { BASE, type Move } from "./moves";

/** 待機の構えを、体ごと回す角度（度）。体の向きが 20 → 68 になる */
const TURN = 48, C = Math.cos(TURN * Math.PI / 180), N = Math.sin(TURN * Math.PI / 180);
const spin = (v: V3): V3 => [v[0] * C + v[2] * N, v[1], -v[0] * N + v[2] * C], tilt = (v: [number, number]): [number, number] => [v[0] * C + v[1] * N, -v[0] * N + v[1] * C];
const foot = (f: number[]): number[] => { const [x, , z] = spin([f[0] as number, 0, f[2] as number]); return [x, f[1] as number, z, (f[3] as number) + TURN, f[4] ?? 0]; };
/** 横向きの構え：右手を腰の刀に添え、左手を敵の方へ出す */
export const SBASE: Pose = {
    ...BASE, h: spin(BASE.h), py: BASE.py + TURN, cy: BASE.cy + TURN, hy: 74, pt: tilt(BASE.pt), ct: tilt(BASE.ct), ht: tilt(BASE.ht), R: spin(BASE.R), L: spin(BASE.L), Rp: spin(BASE.Rp), Lp: spin(BASE.Lp), Rk: spin(BASE.Rk), Lk: spin(BASE.Lk), rf: foot(BASE.rf), lf: foot(BASE.lf), rn: spin(BASE.rn), ln: spin(BASE.ln),
};
const start: Key = { ...SBASE, t: 0 }, up: V3 = [0.26, 0.05, 0.19], bend: V3 = [-0.45, -1, 0.35];

/** 待機5「刀を抜いて指で回す」の横向き版。前の向きのままだと、右手と刀が体に重なるので、体の前（敵の側）へ出して回す */
const idle: Key[] = [start,
    { t: 0.7, ct: tilt([6, 3]), Rk: SBASE.Rk, Rh: 1 },
    { t: 0.86, m: "flow", R: [0.13, -0.16, 0.2], Rp: [-0.8, -0.5, 0.35], Rk: [0.35, -1, 0.05] },
    { t: 1.02, ct: tilt([4, 2]), R: up, Rp: bend, Rk: [0.12, 1, 0.05] },
    { t: 1.14, Rk: [1, 0.05, 0.05], Rr: 1 }, { t: 1.26, Rk: [0.05, -1, 0.05] }, { t: 1.38, Rk: [-1, 0, 0.05] }, { t: 1.5, Rk: [0, 1, 0.05] }, { t: 1.62, Rk: [1, 0.05, 0.05] }, { t: 1.76, Rk: [0.2, -1, 0.05], R: [0.22, 0.0, 0.19] },
    { t: 2.05, ct: tilt([6, 3]), R: SBASE.R, Rp: SBASE.Rp, Rk: SBASE.Rk, Rh: 0, Rr: 0 }, { ...SBASE, t: 2.9 }];
export const SIDE: Record<string, Move> = { idle: { id: "待機", name: "刀を抜いて、体の前で回す", note: "", clip: clip(SBASE, idle, true), draw: [0, 0.86, 1.02, 1.14] } };
