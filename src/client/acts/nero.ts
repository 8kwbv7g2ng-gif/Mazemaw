// ネロ：部品の付け方と、技の光。動きの数字は Tools/puppet/nero.json から作る（art/puppet/nero_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/nero.webp）の画素
import { lerp, type P3, rnd } from "../lamp";
import type { Cast, Drape, Leg, Pose, Skeleton } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 肩からさげたかばん。帯・かばん・さしてあるステッキは、いっしょに揺れる */
const BAG: Drape = { from: "body", a: [140, 426], via: [[106, 575]], b: [146, 775], points: 2, stiff: 330, drag: 7, wind: 14, limit: 9 };
const book = (q: Pose): boolean => !((q.nobook ?? 0) > 0.5), wide = (q: Pose): boolean => book(q) && (q.bo ?? 1) > 0.4, closed = (q: Pose): boolean => book(q) && !wide(q), drawn = (q: Pose): boolean => !((q.hide2 ?? 1) > 0.5);

/** 立ち絵の、本の上のきらめき（4つの角の星） */
const SPARK = Array.from({ length: 8 }, (_, i): [number, number] => { const u = i / 4 * Math.PI, l = i % 2 ? 0.2 : 1; return [Math.cos(u) * l, Math.sin(u) * l]; });
/** くつは、ひざをつくと、すその中にかくれる（足を前へ出してすわったときは、すそから出る） */
const shown = (k: Leg) => (q: Pose, s: Skeleton): boolean => (q.hy ?? 0) < 258 || s.leg[k].a[0] > s.hip[0] + 40;

/** 片眼鏡がずれている間は、片眼鏡の無い顔をかぶせて、輪とくさりを別に描く */
const slip = (q: Pose): boolean => Math.abs(q.spec ?? 0) > 0.05;

export const NERO: Cast = {
    parts: [
        ["upper-b", { on: "L", seg: 0, fabric: 0.5 }],
        ["shoe-b", { on: "fL", when: shown("fL") }],
        ["shoe-f", { on: "fR", when: shown("fR") }],
        ["robe", { on: "legs", fabric: 0.7 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["sash", { on: { from: "hip", a: [342, 600], b: [346, 860], points: 4, stiff: 190, drag: 7, wind: 60, flutter: 0.8, limit: 12, push: ["fL", 0.55], flat: true } }],
        ["belt", { on: "hip" }],
        ["stick", { on: BAG, when: q => !drawn(q) }],
        ["strap-b", { on: BAG }],
        ["strap", { on: BAG }],
        ["bag", { on: BAG }],
        ["head", { on: "head" }],
        ["bare", { on: "head", when: slip }],
        ["chain", { on: { free: "chain", at: [243, 196], from: "head" }, when: slip }],
        ["lids", { on: "head" }],
        ["mono", { on: { free: "mono", at: [308, 180], from: "head" }, when: slip }],
        ["fur", { on: "body" }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.5, sleeve: 0.8 }],
        ["book", { on: { free: "book", at: [500, 470], from: "handL" }, when: wide }],
        ["cover", { on: { free: "book", at: [500, 470], from: "handL" }, when: closed }],
        ["hand-b", { on: "handL" }],
        ["wand", { on: "item2", when: drawn }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6, sleeve: 0.85 }],
    ],
    tall: [107, 354],
    round: { arm: 13, leg: 22, foot: 8 },
    marks: { eye: [308, 176] },
    sway: { hx: [0, 0, 0.4], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-1, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 1.2, -0.4], Ru: [0, 1, 0], Rf: [0, -1.2, 0], Rh: [0, 1, 0], Lu: [0, 1, 0], Lf: [0, -1.2, 0], Lh: [0, 1, 0] },
    // 開いた本から、紫の光がもれ、紙と星がまわりに浮いている
    always: (f, b) =>
    {
        const q = b.now, g = q.bg ?? 0.35, open = wide(q) ? 1 : 0, c = b.thing("book"), t = f.t, fly = q.pg ?? 0.5;
        if (book(q)) f.glow([c[0], c[1] + 0.02, -0.2, 1], 0.3 + 0.22 * g, C.iris, 0.3 + 0.55 * g);
        if (!open) return;
        for (const [i, x, y, s] of [[0, -0.02, 0.35, 0.05], [1, 0.13, 0.33, 0.028], [2, -0.1, 0.3, 0.036], [3, 0.06, 0.27, 0.032], [4, 0.29, 0.2, 0.034], [5, 0.24, 0.12, 0.03]] as const) { const p = b.thing("book", x, y + 0.012 * Math.sin(t * 1.3 + i * 2)), k = 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.7 + i * 1.9)); f.glow(p, s * 1.1, C.lilac, 0.35 * k); f.poly(p, SPARK, C.white, k, false, 7, 0, s); }
        // 紙は、いつもは2枚が本の右に浮く。ページがめくれる間（pg が大きいとき）は、上へ舞い上がる
        for (const [i, name, x, y] of [[0, "paper1", 0.245, 0.36], [1, "paper2", 0.27, 0]] as const) if (fly > 0.02) f.prop(name, b.thing("book", x + 0.02 * Math.sin(t * 0.9 + i * 2), y + 0.025 * Math.sin(t * 1.2 + i * 2.6)), 7 * Math.sin(t * 0.8 + i), 1, { a: Math.min(1, fly * 2) });
        if (fly > 0.55) for (let i = 0; i < 4; i++) { const k = (t * 0.9 + i / 4) % 1; f.prop(i % 2 ? "paper1" : "paper2", b.thing("book", 0.05 + 0.2 * Math.sin(k * 5 + i * 2), 0.1 + 0.5 * k), 60 + 200 * k + i * 70, 0.75, { a: Math.sin(k * Math.PI) ** 0.5 * (fly - 0.5) * 2 }); }
    },
    acts: {
        // 背中のステッキで、ポカリ：本を開いたまま、背中のステッキをすっと抜き、頭の上からポカリとたたく。先の石がはじけて、紫の火花が散る。くるくる回して、見もせずに背中へしまう
        attack: {
            wide: true,
            shake: [{ t: 0.34, px: 4, sec: 0.22 }], hits: [[0.34, [0.9, 1.1], 1.35, C.amethyst]], trail: [{ item: "item2", f: [0.118, 1], n: 18, c: C.wisteria, t: [0.2, 0.44], a: 0.9 }],
            light: (f, b) =>
            {
                const tip = b.item(0.34, "item2"); const back = f.k(0.72, 0.84); f.glow(tip, 0.15 - 0.09 * back, C.violet, f.on(0.1, 1.16, 0.2) * (0.8 - 0.4 * back)); /* back＝くるくる回して、しまう間。石の光を小さくする（変更前は同じ大きさのままで、顔と髪が紫にそまって見えた） */ const k = f.k(0.34, 0.8);
                if (k > 0 && k < 1) { const p: P3 = [0.9, 1.1, 0.5]; for (let i = 0; i < 12; i++) { const a = rnd(i + 3) * 6.283, r = (0.1 + 0.52 * rnd(i + 9)) * (1 - (1 - k) ** 2.2); f.twinkle([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * 0.85 - 0.3 * k * k, 0.6], 0.05 * (1 - k * 0.5), i % 3 ? C.wisteria : C.white, 1 - k, i * 40 + f.t * 200); } f.smoke([p[0], p[1], 0.45], 0.26 * (0.5 + k), C.dusk, (1 - k) * 0.55, 3, 6); }
                f.shock(0.34, 0.3, [0.9, 1.1, 0.5], 0.55, C.amethyst);
            },
        },
        // 黒い玉を撃つ：ページがひとりでにめくれ、本の上に黒い玉がふくらむ。指をさすと、まっすぐ敵へ飛んでいく
        magic: {
            wide: true,
            shake: [{ t: 0.64, px: 5, sec: 0.24 }], hits: [[0.64, [1.86, 1.08], 1.7, C.wisteria]],
            light: (f, b) =>
            {
                const h = b.hand("L", 0.15, 0.44), g = f.k(0.12, 0.44), k = f.k(0.49, 0.64);
                if (g > 0 && k < 1) { const p: P3 = k > 0 ? [h[0] + (1.86 - h[0]) * k, h[1] + (1.08 - h[1]) * k, 0.6] : [h[0], h[1], 0.5], r = 0.15 * g * (1 + 0.08 * Math.sin(f.t * 40)); f.glow(p, r * 2.6, C.violet, 0.8, false); if (k > 0) for (let i = 1; i < 7; i++) f.glow([p[0] - i * 0.09, p[1], 0.5], r * (1.1 - i * 0.13), C.iris, 0.6 * (1 - i / 7), false); f.ball(p, r, C.night, C.wisteria); f.ring([p[0], p[1], 0.7], r * 1.18, 0.014, C.lilac, 0.95, { add: false, from: f.t * 700, to: f.t * 700 + 250 }); if (k <= 0) f.motes(p, 14, 0.7, 0.1, f.k(0.1, 0.46), C.wisteria, 0.03, 5); }
                f.shock(0.64, 0.5, [1.9, 1.08, 0.6], 1, C.iris); const q = f.k(0.64, 1.1); if (q > 0 && q < 1) f.smoke([1.92, 1.08, 0.6], 0.26 + 0.3 * q, C.plum, (1 - q) * 0.8, 5, 8);
            },
        },
        // 本から、魔法陣の盾：本を開いて前に突き出すと、むらさきの魔法陣が立ち上がって攻撃をはね返す
        guard: {
            light: (f, b) =>
            {
                const a = f.on(0.06, 0.84, 0.16), hit = Math.max(0, 1 - Math.abs(f.t - 0.3) * 8); f.seal([0.92, 1.02, 0.4], 0.62 * (0.4 + 0.6 * f.k(0.06, 0.18)) + hit * 0.04, C.amethyst, a, f.t * 2.4, 0.42); f.star(0.27, [1.06, 1.04, 0.7], 1.2, C.lilac);
                f.shock(0.27, 0.35, [0.98, 1.04, 0.6], 0.62, C.wisteria, 1, 0.5);
            },
        },
        // 片眼鏡がずれて、文句を言う：片眼鏡がずれ落ち、「計算の途中だぞ！」とばかりに指をふって文句を言う。直して、また読み始める
        damage: {
            light: (f, b) =>
            {
                f.star(0.05, b.at(0.16, 1.2, 0.5), 1, C.hurt); const a = f.on(0.32, 0.86, 0.15), p = b.head(-0.02, 0.24);
                for (const [x, y, r] of [[-0.05, 0.03, 40], [0.05, 0.03, -40], [0, -0.04, 90]] as const) { const u = r / 57.3; f.dash([p[0] + x, p[1] + y, 0.5], [p[0] + x + Math.cos(u) * 0.05, p[1] + y + Math.sin(u) * 0.05, 0.5], 0.01, 0.006, C.crimson, a, false, 7); }
                f.twinkle(b.mark("eye"), 0.035, C.white, f.on(1.03, 1.2, 0.3), 20);
            },
        },
        // 読みふけり、片眼鏡を押し上げる：黒魔術の本に夢中。ページをめくり、ときどき片眼鏡をくいっと押し上げる
        idle: { light: (f, b) => { const t = f.t % 7; f.twinkle(b.mark("eye"), 0.035, C.white, t > 4.26 && t < 4.6 ? Math.sin((t - 4.26) / 0.34 * 3.14) : 0, 20); } },
        // 回復を、ひっくり返す：本の上に、やさしい緑の回復の光が集まる。指をパチンと鳴らすと、光がどす黒くひっくり返り、敵をむしばむ
        special: {
            wide: true,
            shake: [{ t: 1.2, px: 6, sec: 0.27 }], hits: [[1.2, [1.86, 1.05], 2, C.wisteria]],
            light: (f, b) =>
            {
                const h = b.hand("L", 0.15, 0.46), T = f.t, g = f.k(0.18, 0.66), dark = T > 0.86, k = f.k(1.09, 1.2);
                if (g > 0 && k < 1) { const p: P3 = k > 0 ? [h[0] + (1.86 - h[0]) * k, h[1] + (1.05 - h[1]) * k, 0.6] : [h[0], h[1], 0.5]; if (!dark) { f.glow(p, 0.42 * g, C.fern, 0.9 * g, false); f.glow(p, 0.2 * g, C.core, g, false); for (let i = 0; i < 6; i++) { const u = (T * 0.9 + i / 6) % 1, q: P3 = [p[0] + Math.sin(i * 2.3 + u * 4) * 0.22, p[1] - 0.15 + u * 0.55, 0.55], a = Math.sin(u * 3.14) * g; f.dash([q[0] - 0.026, q[1], 0.55], [q[0] + 0.026, q[1], 0.55], 0.009, 0.009, C.sprout, a, false, 7); f.dash([q[0], q[1] - 0.026, 0.55], [q[0], q[1] + 0.026, 0.55], 0.009, 0.009, C.sprout, a, false, 7); } } else { const r = 0.17 * (1 + 0.1 * Math.sin(T * 50)); f.glow(p, r * 2.7, C.dusk, 0.9, false); f.ball(p, r, C.pool, C.wisteria); for (let i = 0; i < 5; i++) { const u = T * 9 + i * 1.257; f.dash([p[0] + Math.cos(u) * r, p[1] + Math.sin(u) * r, 0.65], [p[0] + Math.cos(u + 0.5) * r * 1.7, p[1] + Math.sin(u + 0.5) * r * 1.7, 0.65], 0.022, 0.002, C.violet, 0.9, false); } if (k > 0) for (let i = 1; i < 6; i++) f.glow([p[0] - i * 0.1, p[1], 0.5], r * (1.2 - i * 0.16), C.dusk, 0.7 * (1 - i / 6), false); } }
                f.shock(0.86, 0.32, [h[0], h[1], 0.6], 0.55, C.wisteria); f.shock(1.2, 0.55, [1.9, 1.05, 0.6], 1.2, C.dusk); const q = f.k(1.2, 1.85); if (q > 0 && q < 1) f.smoke([1.94, 1 + 0.2 * q, 0.6], 0.34 + 0.4 * q, C.plum, (1 - q) * 0.85, 5, 11);
            },
        },
        // 本をまくらに寝て、起きて文句：ばたりと倒れると、本がちょうど頭の下へ。本が光って目をさまし、何もなかった顔で、ほこりをはたいて続きを読む
        revive: {
            light: (f, b) =>
            {
                const T = f.t; f.star(0.06, b.at(0.14, 1.2, 0.5), 1, C.hurt); f.dust(0.54, -0.45, 0.9);
                if (T > 0.18 && T < 2.98) { const k = f.k(0.18, 0.5), p = lerp([0.28, 1.02, 0.1], [-0.76, 0.04, 0.02], k), tl = k < 1 ? k * 420 : 0; const q = lerp([p[0], p[1] + Math.sin(k * 3.14) * 0.15, 0.02, 1], b.at(0.14, 0.9, -0.05), f.k(2.8, 2.98)), g = f.on(1.1, 2.3, 0.3); f.glow([q[0], q[1] + 0.05, 0.1], 0.45, C.violet, g, false); if (T < 2.98) f.prop(k < 1 ? "cover" : "tome", [q[0] + 0.14 * k, q[1], -0.3 * k, 1], k < 1 ? 30 + tl : -62, 0.9); f.motes([q[0], q[1] + 0.1, 0.2], 14, 0.1, 0.7, (T * 0.7) % 1, C.wisteria, 0.025, 3, g); }
                f.revive(1.2, 2.5, C.lilac, -0.3); f.dust(3.44, 0.1, 0.5); f.dust(3.7, 0.06, 0.5);
            },
        },
    },
};
