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
/** 両手で回すとき：左の腰の刀に手を掛ける所、抜く途中、回す所。左右の手は同じ高さで、腰の近く（ユーザーが決めた。2026-12-23）。左手を前に出し、左ひじを外（画面の奥）へ張って、重ならないようにする */
const LHIP: V3 = spin([0.17, -0.31, 0.06]), LBACK: V3 = spin([0.7, -0.2, -0.5]), LHANG = Math.atan2(SBASE.Lk[1], SBASE.Lk[0]) * 180 / Math.PI, LOWR: V3 = [0.14, -0.25, 0.22], LOWL: V3 = [0.375, LOWR[1], -0.14], MIDR: V3 = [0.055, -0.265, 0.23], MIDL: V3 = [0.27, MIDR[1], -0.12], OUTR: V3 = [-0.8, -0.4, 0.4], OUTL: V3 = [0.1, -0.15, -1];
/** 両手で回したあと、つかんで止めるときの刃の向き（度）。斜め下の前にして、右の刃が左手や左腕に重ならないようにする */
const GRIP = -35;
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
    one("5", "両手で同時に回す", "左右の刀を抜いて、腰の前で、同じ高さで回す", [start,
        { t: 0.26, L: LHIP, Lp: LBACK }, { t: 0.52, ct: tilt([7, 3]), h: [SBASE.h[0], SBASE.h[1] - 0.012, SBASE.h[2]] },
        { t: 0.64, m: "flow", R: MIDR, L: MIDL }, { t: 0.76, ct: tilt([4, 2]), h: SBASE.h, R: LOWR, Rp: OUTR, L: LOWL, Lp: OUTL },
        { t: 1.68, R: [LOWR[0], LOWR[1] - 0.01, LOWR[2]], L: [LOWL[0], LOWL[1] - 0.01, LOWL[2]] }, { t: 1.78, R: [LOWR[0] + 0.01, LOWR[1] - 0.02, LOWR[2]], L: [LOWL[0] + 0.01, LOWL[1] - 0.02, LOWL[2]], Rh: 1, Lh: 1, Rk: dir(GRIP), Lk: dir(GRIP) }, { t: 2.14, ct: tilt([4, 2]), R: LOWR, L: LOWL },
        { t: 2.3, m: "flow", R: MIDR, L: MIDL }, { t: 2.44, ct: tilt([7, 3]), R: SBASE.R, Rp: SBASE.Rp, Rk: SBASE.Rk, Rh: 0, L: LHIP, Lp: LBACK, Lk: SBASE.Lk, Lh: 0 },
        { t: 2.62, ct: tilt([5.5, 2.5]) }, { t: 2.9, ct: SBASE.ct, L: SBASE.L, Lp: SBASE.Lp }, end(3.6)], [0.4, 0.64, 1.3, 1.95],
        [{ s: "R", t0: 0.52, t1: 1.78, from: HANG, turns: turns(3, GRIP) }, { s: "L", t0: 0.47, t1: 1.78, from: LHANG, turns: 3 + (GRIP - LHANG) / 360 },
            // しまうとき：もう1回まわして、そのまま腰へ差す（抜くときと同じ絵が使える）
            { s: "R", t0: 2.1, t1: 2.44, from: GRIP, turns: 1 + (HANG - GRIP) / 360 }, { s: "L", t0: 2.1, t1: 2.44, from: GRIP, turns: 1 + (LHANG - GRIP) / 360 }]),
];

/** 防御1「刃を十字に組む」の横向き。真横から見ても十字が見えるように、左手を前（敵の側）、右手をうしろに離し、刃を画面の中で交差させる。
 *  腰の刀は輪に指を通して引き抜き、前へ半回転させてから柄をにぎる（逆手のまま刃を上へ向けると、手首が折れて見えるため）。右ひじは少し外（見る人の側）へ張り、前腕と刃が一直線にならないようにする */
const CR = 60, CL = 126, PULLR: V3 = [0.13, -0.17, 0.2], PULLL: V3 = [0.33, -0.12, -0.1], GR: V3 = [0.29, 0.03, 0.14], GL: V3 = [0.5, 0.06, -0.06], DOWNR: V3 = [-0.7, -0.3, 1], DOWNL: V3 = [0.05, -1, -0.35];
const step = (r: number, l: number): Pick<Pose, "rf" | "lf"> => ({ rf: [r, 0, SBASE.rf[2] as number, SBASE.rf[3] as number, 0], lf: [l, 0, SBASE.lf[2] as number, SBASE.lf[3] as number, 0] });
const drawn = { h: [-0.005, 0.78, 0] as V3, ct: [7, -2] as [number, number], R: PULLR, Rp: OUTR, L: PULLL, Lp: OUTL, ...step(-0.17, 0.18) };
const guard: Move = {
    id: "防御1", name: "刃を十字に組む", note: "輪に指を通して引き抜き、前で十字に組んで、押されながら受け止める", fx: [0.21, [0.4, 1.4, 0.3]], draw: [0.09, 0.145, 0.2, 0.27],
    clip: clip(SBASE, [start,
        { t: 0.09, m: "flow", h: [0.005, 0.815, 0], ct: [9, -2], L: LHIP, Lp: LBACK },
        { t: 0.145, m: "flow", ...drawn },
        { t: 0.2, m: "hit", h: [-0.02, 0.735, 0], pt: [3, 0], ct: [10, 0], ht: [8, 0], R: GR, L: GL, Rp: DOWNR, Lp: DOWNL, Rh: 1, Lh: 1, Rk: dir(CR), Lk: dir(CL), ...step(-0.29, 0.27) },
        { t: 0.27, m: "hit", h: [-0.12, 0.69, 0], pt: [-3, 0], ct: [-9, 0], ht: [4, 0], R: [GR[0] - 0.05, GR[1] + 0.01, GR[2]], L: [GL[0] - 0.05, GL[1] + 0.02, GL[2]] },
        { t: 0.44, h: [-0.06, 0.72, 0], pt: [1, 0], ct: [2, 0], ht: [6, 0], R: [GR[0] - 0.02, GR[1] + 0.01, GR[2]], L: [GL[0] - 0.02, GL[1] + 0.01, GL[2]] },
        { t: 0.515, m: "flow", ...drawn },      // 戻りは、抜くとき（0.145秒）と同じ形を通る。同じ絵を逆向きに使えるので、描く枚数が増えない
        { t: 0.58, m: "flow", h: [0, 0.815, 0], ct: [7, -2], R: SBASE.R, Rp: SBASE.Rp, Rk: SBASE.Rk, Rh: 0, L: LHIP, Lp: LBACK, Lk: SBASE.Lk, Lh: 0, ...step(-0.12, 0.14) }, end(0.72)], true, [
        { s: "R", t0: 0.09, t1: 0.2, from: HANG, turns: (CR - HANG) / 360, grab: 0.03 }, { s: "L", t0: 0.09, t1: 0.2, from: LHANG, turns: (CL - LHANG) / 360, grab: 0.03 },
        { s: "R", t0: 0.46, t1: 0.58, from: CR, turns: (HANG - CR) / 360, grab: 0.03 }, { s: "L", t0: 0.46, t1: 0.58, from: CL, turns: (LHANG - CL) / 360, grab: 0.03 }]),
};
export const SIDE: Record<string, Move> = { idle: SPINS[4] as Move, guard };
