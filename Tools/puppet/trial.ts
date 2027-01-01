// 選んでもらっている間の動き（<id>.json の trial。待機の案 idle1〜5 など）に付ける光。ゲームには入らない。
// 選ばれたら、その光を src/client/acts/<id>.ts（Tools/puppet/cast/<id>.ts）へ移して、ここから消す
import { BERTA } from "../../src/client/acts/berta";
import { KIRI } from "../../src/client/acts/kiri";
import { VIO } from "../../src/client/acts/vio";
import { move } from "../../src/client/lamp";
import type { Act } from "../../src/client/puppet";
import { SKIN } from "../../src/client/skin";

const C = SKIN.act;

export const LIGHTS: Readonly<Record<string, Readonly<Record<string, Act>>>> = {
    kiri: {
        // 口布を引き上げて、手をはなすと、目が光る
        idle2: { light: (f, b) => { const a = f.on(1.24, 1.84, 0.25); f.glow(b.mark("eye"), 0.06, C.sky, 0.8 * a); f.twinkle(b.head(0.1, 0.03), 0.045, C.steel, f.on(1.3, 1.72, 0.3), 20); } },
        // 床にふれた指先から、気配をさぐる輪が広がる
        idle3: KIRI.acts.idle ?? {},
        // 左右へ、影が分かれて、また重なる。うしろの影は2本のクナイを十字に組み（防ぐ の構え）、前の影は低く身を沈める（攻撃 の入り）
        idle4: {
            light: (f, b) =>
            {
                const k = f.k(0.4, 0.95) * (1 - f.k(1.62, 2.06)), e = k * k * (3 - 2 * k);
                f.ghost(0.2 * e, C.shade, 0.74 * Math.min(1, k * 2.4), { move: "guard", dx: -0.36 * e + 0.014 * Math.sin(f.t * 5), eye: C.sky });
                f.ghost(0.13 * e, C.shade, 0.74 * Math.min(1, k * 2.4), { move: "attack", dx: 0.5 * e + 0.014 * Math.sin(f.t * 5 + 2), eye: C.sky });
                f.glow(b.mark("eye"), 0.06, C.sky, 0.8 * f.on(2.06, 2.62, 0.25)); f.twinkle(b.head(0.1, 0.03), 0.045, C.steel, f.on(2.1, 2.5, 0.3), 20);
            },
        },
    },
    berta: {
        // 石づきを立てた所に、ほこりと小さな輪
        idle1: BERTA.acts.idle ?? {},
        idle2: { light: f => { for (const t of [0.36, 0.76]) { f.dust(t, -0.42, 0.55); f.shock(t, 0.36, [-0.42, 0.01], 0.3, C.gold, 0.2); } } },
        idle4: { light: f => { f.dust(1.42, 0, 0.5); f.dust(1.78, 0.32, 0.8); f.dust(1.78, -0.36, 0.8); f.shock(1.78, 0.36, [0, 0.01], 0.62, C.gold, 0.2); } },
        idle5: { light: (f, b) => { const p = b.item(0.94); f.glow(p, 0.16, C.gold, 0.6 * (f.on(0.42, 0.72, 0.3) + f.on(0.84, 1.54, 0.2))); f.twinkle(p, 0.1, C.cream, f.on(0.44, 0.7, 0.3) + f.on(0.86, 1.5, 0.2), f.t * 60); f.dust(1.98, -0.42, 0.55); } },
    },
    vio: {
        // 指を立てた瞬間に、指先が光る
        idle1: { light: (f, b) => { const p = b.hand("L", 0.01, 0.15), a = f.on(1.86, 2.44, 0.2); f.glow(p, 0.13, C.sun, 0.8 * a); f.twinkle(p, 0.075, C.cream, a, f.t * 40); f.shock(1.88, 0.34, p, 0.2, C.sun); } },
        // 光の地図：指でなぞった所に、道すじが残る。手をにぎると、粒になって消える
        idle3: VIO.acts.idle ?? {},
        // 羅針盤の針：くるくる回ってから、行きすぎて戻り、敵の方（右）で止まる
        idle4: {
            light: (f, b) =>
            {
                if (f.t < 0.46 || f.t > 2.96) return;
                const c = b.hand("L", 0.037, -0.03), k = f.k(0.6, 1.9), turn = (1 - k) ** 2 * 900 + (f.t > 1.9 ? 22 * Math.exp(-(f.t - 1.9) * 5) * Math.cos((f.t - 1.9) * 17) : 22 * k), a = (turn + 12) * Math.PI / 180, x = Math.cos(a), y = Math.sin(a);
                f.dash(c, move(c, -x * 0.03, -y * 0.018), 0.0065, 0.001, C.shade, 1, false, 7); f.dash(c, move(c, x * 0.036, y * 0.022), 0.0075, 0.001, C.hurt, 1, false, 7); f.glow(c, 0.008, C.sun, 1, false);
                f.twinkle(move(c, 0.1, 0.085), 0.035, C.cream, f.on(1.98, 2.4, 0.3), f.t * 40); f.glow(c, 0.11, C.sun, 0.35 * f.on(1.96, 2.5, 0.25));
            },
        },
        // 指揮棒のようにふった跡と、敵を指した先の光
        idle5: {
            light: (f, b) => { if (f.t < 1.7 || f.t > 2.6) return; const p = b.item(0.116, "item2"); f.glow(p, 0.12, C.sun, 0.7 * f.on(1.9, 2.4, 0.25)); f.twinkle(p, 0.07, C.cream, f.on(1.9, 2.36, 0.25), f.t * 50); },
            trail: [{ item: "item2", f: [0.3, 1.16], n: 14, c: C.cream, t: [0.84, 1.98] }],
        },
    },
};
