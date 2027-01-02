// トビ：部品の付け方と、技の光。動きの数字は Tools/puppet/tobi.json から作る（art/puppet/tobi_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/tobi.webp）の画素
//IMPORT//
import type { Body, Cast, Free, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act, PX = 589.5;               // PX＝立ち絵の、この人の1m
/** 王さま人形の部品。奥の手から糸でつるしてあり、体の部品とはべつに動く（場所は Tools/puppet/extras.mjs） */
const king = (n: string, at: [number, number]): Free => ({ free: n, at, from: "handL" });
/** 人形が、あやつられている（糸と持ち手がある）間。蘇生では、糸が切れて、人形が自分で動く */
const held = (q: Pose): boolean => !((q.nobar ?? 0) > 0.5);
/** 糸：[持ち手の場所, 人形のどの部品の, どこ]。立ち絵の画素 */
const STRINGS: [[number, number], string, [number, number], [number, number]][] = [
    [[826, 290], "ka", [872, 590], [789, 487]], [[847, 352], "kt", [906, 625], [851, 556]], [[871, 318], "kh", [912, 578], [910, 470]], [[930, 306], "kb", [964, 606], [1040, 579]]];
const tie = (b: Body, part: string, o: readonly [number, number], p: readonly [number, number]): P3 => { const q = b.thing(part, (p[0] - o[0]) / PX, (o[1] - p[1]) / PX); return [q[0], q[1], 0.3, 1]; };
/** 糸1本。白い糸に、立ち絵と同じ黒いふち */
const string = (f: Lamp, a: P3, e: P3, al = 1): void => { f.dash(a, e, 0.0062, 0.0062, C.ink, al, false, 5); f.dash(a, e, 0.0031, 0.0031, C.core, al, false, 6); };
export const TOBI: Cast = {
    parts: [
        ["lining", { on: { from: "hip", a: [480, 600], b: [440, 930], points: 3, stiff: 170, drag: 7, wind: 60, flutter: 0.8, limit: 11, flat: true } }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.5 }],
        ["cross", { on: { free: "cross", at: [796, 300], from: "handL" }, when: held }],
        ["hand-b", { on: "handL" }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.5 }],
        ["leg-b", { on: "fL", fabric: 0.3 }],
        ["leg-f", { on: "fR", fabric: 0.3 }],
        ["belt", { on: "hip" }],
        ["coat-f", { on: { from: "hip", a: [405, 590], b: [235, 955], points: 4, stiff: 165, drag: 7, wind: 60, flutter: 0.9, limit: 12, push: ["fR", 0.3], flat: true } }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["frill", { on: "body", fabric: 0.4 }],
        ["tail", { on: { from: "body", a: [521, 326], b: [537, 512], points: 4, stiff: 170, drag: 6.5, wind: 70, flutter: 0.8, limit: 13 } }],
        ["horn-r", { on: { from: "head", a: [540, 104], b: [624, 52], points: 2, stiff: 420, drag: 9, wind: 12, limit: 13 } }],
        ["horn-l", { on: { from: "head", a: [408, 74], via: [[350, 62]], b: [294, 110], points: 2, stiff: 360, drag: 8, wind: 14, limit: 13 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["hat", { on: "head" }],
        ["scarf", { on: "body", fabric: 0.3 }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6 }],
        // 王さま人形（奥から手前へ）
        ["kc", { on: king("kc", [858, 590]) }],
        ["kb", { on: king("kb", [964, 606]) }],
        ["glove", { on: king("glove", [1042, 592]), when: q => (q.glove_s ?? 0) > 0.05 }],
        ["kl", { on: king("kl", [903, 722]) }],
        ["kr", { on: king("kr", [970, 705]) }],
        ["kt", { on: king("kt", [906, 625]) }],
        ["kh", { on: king("kh", [912, 578]) }],
        ["ka", { on: king("ka", [872, 590]) }],
    ],
    tall: [47, 354],
    round: { arm: 12, leg: 15, foot: 9 },
    marks: { eye: [536, 184] },
    sway: { hx: [0, 0, 0.5], hy: [-0.5, 0, 0], pa: [0, 0, 0.25], ca: [-1, 0, 0.4], puff: [0.02, 0, 0], ha: [0, 1.6, -0.5], Ru: [0, 0.8, 0], Lu: [0, 1.1, 0], Lf: [0, -1.4, 0], Lh: [0, 1.2, 0] },
    // 人形をつるす4本の糸と、人形の光
    always: (f, b) =>
    {
        const q = b.now, ph = q.ph ?? 0, c = b.thing("kt");
        if (ph > 0.02) f.glow([c[0], c[1] + 0.06, -0.1, 1], 0.42, C.gold, ph);
        if (held(q) && !((q.nostr ?? 0) > 0.5)) for (const [o, part, axis, p] of STRINGS) string(f, tie(b, "cross", [796, 300], o), tie(b, part, axis, p));
    },
    acts: {
//ACTS//
//OWN// revive
        // 人形が、糸を引いて起こす：あお向けに倒れて、糸が切れたように動かない。こんどは王さま人形が、おなかの上で足をふみならし、逆に糸をあやつって、トビを引っぱり起こす
        revive: {
            wide: true, shake: [{ t: 0.06, px: 2, sec: 0.16 }, { t: 0.56, px: 3, sec: 0.18 }],
            light: (f, b) =>
            {
                f.star(0.06, b.at(0.14, 1.2, 0.5), 1.2, C.hurt); f.dust(0.56, -0.45, 1); f.dust(1.64, -0.1, 0.4); f.dust(1.78, -0.1, 0.4);
                const a = f.on(1.8, 3.02, 0.12);
                if (a > 0.02)
                {
                    // 人形が持つ棒から、トビの手・ひざ・頭へ、糸がのびる
                    const l = tie(b, "ka", [872, 590], [788, 502]), r = tie(b, "kb", [964, 606], [1040, 590]), p = move(l, -0.08, 0), q = move(r, 0.08, 0);
                    for (const [k, e] of [[0, b.hand("R")], [1, b.hand("L")], [0.35, b.knee("fR")], [0.75, b.knee("fL")], [0.5, b.head(0, 0.2)]] as const) string(f, lerp(p, q, k), [e[0], e[1], 0.3, 1], a);
                    f.dash(p, q, 0.016, 0.016, C.ink, a, false, 7); f.dash(p, q, 0.011, 0.011, C.wood, a, false, 8);
                }
                f.revive(1.85, 3, C.cream, -0.08);
            },
        },
    },
};
//FIX// b.TODO(f.kingAt.c) ==> b.thing("kt")
//SKIP// party
//FIX// party(f, p, r, ==> f.party(p, r,
//FIX//  void c; ==> 
//FIX// f.dash(q[j], q[j + 1], 0.0045, 0.0045, C.blush, a, false, 7) ==> string(f, q[j] as P3, q[j + 1] as P3, a)
//FIX// [0.42, 0.7, 0.98, 1.26][i], k = ==> [0.42, 0.7, 0.98, 1.26][i] as number, k =
//FIX// c[2] + Math.sin(u) * 0.15 ==> (Math.sin(u) > 0 ? 0.35 : -0.2)
//FIX// f.friend(-1.05, 1.55, 0.5); f.friend(-1.6, 1.75, 0.42); const t = f.t; ==> const t = f.t, crew = f.crew([[-1.05, 1.55], [-1.6, 1.75]], 1.6), dx = crew.some(m => m.shade) ? 0 : 1.3; crew.forEach((m, i) => f.friend(m, 0.5 - i * 0.08));
//FIX// const x = -1.95 + 1.35 * rnd(i + 5), y ==> const x = dx - 1.95 + 1.35 * rnd(i + 5), y
//FIX// for (const x of [-1.05, -1.6] as const) { const g = f.on(1.7, 2.75, 0.25); f.glow([x, 0.9, -0.1], 0.75, C.sun, g * 0.75, false, 1.2); f.rise(x, 0.5, 8, 1.6, C.sun, g, x * 10, 1.2); } ==> for (const m of crew) f.bless(m, C.sun, f.on(1.7, 2.75, 0.25));
