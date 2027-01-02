// ヨハン：部品の付け方と、技の光。動きの数字は Tools/puppet/yohan.json から作る（art/puppet/yohan_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/yohan2hat.webp）の画素
import { lerp, type P3, rnd } from "../lamp";
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** びんを持った手は、体の前へ来たら（くちばしへ運ぶときなど）、腕ごと体の手前に描く */
const near = (q: Pose): boolean => (q.Lz ?? -1) > 0.02, far = (q: Pose): boolean => !near(q), held = (q: Pose): boolean => !((q.vh ?? 0) > 0.5), spread = (q: Pose): boolean => (q.cloak ?? 0) > 0.02;

export const YOHAN: Cast = {
    parts: [
        ["cape-b", { on: { from: "body", a: [530, 360], b: [500, 500], points: 2, stiff: 200, drag: 7, wind: 90, flutter: 1, limit: 14, flat: true } }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.6, when: far }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.6, when: far }],
        ["tail-b", { on: { from: "hip", a: [440, 620], b: [450, 950], points: 3, stiff: 170, drag: 7, wind: 120, flutter: 1.4, limit: 12, push: ["fL", 0.3], flat: true } }],
        ["leg-b", { on: "fL", fabric: 0.4 }],
        ["leg-f", { on: "fR", fabric: 0.4 }],
        ["skirt-b", { on: { from: "hip", a: [448, 545], b: [562, 800], points: 3, stiff: 220, drag: 7, wind: 90, flutter: 1, limit: 14, push: ["fL", 0.45], flat: true } }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["skirt-f", { on: { from: "hip", a: [380, 540], b: [235, 985], points: 5, stiff: 150, drag: 6, wind: 170, flutter: 1.8, limit: 13, push: ["fR", 0.25], flat: true } }],
        ["sheath", { on: { from: "hip", a: [312, 480], b: [252, 590], points: 1, stiff: 380, drag: 9, wind: 12, limit: 14 } }],
        ["buckle", { on: "hip" }],
        ["pouch", { on: { from: "hip", a: [345, 505], b: [335, 595], points: 1, stiff: 340, drag: 6, wind: 12, down: true, limit: 14 } }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["cape", { on: { from: "body", a: [440, 300], via: [[340, 335], [225, 380]], b: [130, 440], points: 3, stiff: 170, drag: 6, wind: 210, flutter: 2.4, limit: 16 } }],
        ["hood", { on: "body" }],
        ["head", { on: "head" }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.6, when: near }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.6, when: near }],
        ["smoke", { on: { from: "handL", a: [797, 400], via: [[834, 365], [800, 290], [812, 235], [788, 188], [812, 130]], b: [858, 45], points: 6, stiff: 46, drag: 3.4, wind: 240, flutter: 2.6, limit: 24 }, when: q => held(q) && !((q.nosmoke ?? 0) > 0.5) }],
        ["vial", { on: { free: "vial", at: [772, 374], from: "handL" }, when: held }],
        ["hand-b", { on: "handL" }],
        ["cloak", { on: { veil: "cloak", a: [262, 560], b: [430, 560], foot: 985, hang: ["L", "R"], long: 1.02 }, when: spread }],
        ["lantern", { on: { from: "handR", a: [197, 606], b: [192, 795], points: 1, stiff: 0, drag: 0, wind: 0, swing: "lamp" } }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6 }],
    ],
    tall: [47, 354],
    round: { arm: 13, leg: 24, foot: 9 },
    marks: { eye: [549, 193], beak: [668, 292] },
    sway: { hx: [0, 0, 0.6], hy: [-0.6, 0, 0], pa: [0, 0, 0.3], ca: [-1.4, 0, 0.5], puff: [0.03, 0, 0], ha: [0, 1.6, -0.6], Ru: [0, 1.4, 0], Rf: [0, -1, 0], Lu: [0, 1.6, 0], Lf: [0, -1.8, 0], Lh: [0, 1.2, 0] },
    // 毒のびんは、いつもぼんやり光る。目とランタンは、動きの数字のとおりに光る
    always: (f, b) =>
    {
        const lt = b.now.lt ?? 0, eye = b.now.eye ?? 0;
        if (held(b.now)) f.glow(b.thing("vial", 0, -0.12), 0.17, C.iris, 0.7);
        if (lt > 0.05) f.glow(lerp(b.hand("R"), b.thing("lantern"), 0.62), 0.16 + 0.22 * lt, C.iris, lt);
        f.glow(b.mark("eye"), 0.05 + 0.07 * eye, C.amethyst, 0.25 + 0.75 * eye, true, 1, 9);
    },
    acts: {
        // ランタンでなぐる：背中を丸めたまま、手にさげたランタンをぶんとふり回し、横なぐりにぶつける
        attack: {
            wide: true,
            shake: [{ t: 0.31, px: 4, sec: 0.22 }], hits: [[0.31, [1.4, 1.12], 1.4, C.wisteria]],
            light: (f, b) => { const k = f.k(0.31, 0.85); if (k > 0 && k < 1) f.smoke([1.42, 1.12 + k * 0.2, 0.5], 0.22 + 0.3 * k, C.amethyst, (1 - k) * 0.75, 3, 7); },
        },
        // 毒のびんを投げる：毒のびんを、手首でひょいと投げる。割れた所から、むらさきのけむりがもくもく広がり、それを見て肩をゆらして笑う
        magic: {
            wide: true,
            shake: [{ t: 0.5, px: 2, sec: 0.17 }], hits: [[0.5, [1.88, 0.98], 1, C.wisteria], [0.95, [1.95, 1.05], 0.8, C.violet]],
            light: (f, b) =>
            {
                const k = f.k(0.255, 0.5); if (k > 0 && k < 1) { const p: P3 = [0.92 + (1.9 - 0.92) * k, 1.38 - 0.42 * k + 0.38 * Math.sin(k * Math.PI), 0.4], a = 90 - k * 620; f.prop("vial", p, a - 90); f.glow(p, 0.16, C.amethyst, 0.7, false); }
                for (let i = 0; i < 9; i++) { const q = f.k(0.5, 0.92); if (q > 0 && q < 1) { const a = i * 0.7 + 0.2; f.dash([1.9 + Math.cos(a) * q * 0.4, 0.98 + Math.sin(a) * q * 0.35 - q * q * 0.4, 0.5], [1.9 + Math.cos(a) * (q * 0.4 + 0.05), 0.98 + Math.sin(a) * (q * 0.35 + 0.05) - q * q * 0.4, 0.5], 0.014, 0.002, C.dust, 1 - q, false); } }
                const g = f.on(0.5, 1.58, 0.2), q = f.k(0.5, 1.1); f.smoke([1.98, 0.55 + 0.45 * q, 0.5], 0.3 + 0.42 * q, C.violet, g * 0.8, 11, 12); f.smoke([1.85, 0.3, 0.55], 0.2 + 0.25 * q, C.grape, g * 0.7, 31, 7);
            },
        },
        // 外套で、体をおおう：外套をばっとひるがえして体をつつむ。攻撃は布に吸いこまれ、むらさきのけむりだけが残る
        guard: { light: (f, b) => { const k = f.k(0.27, 0.95); if (k > 0 && k < 1) f.smoke(b.at(0.62 + 0.25 * k, 1.05 + 0.15 * k, 0.5), 0.16 + 0.34 * k, C.amethyst, (1 - k) * 0.8, 7, 9); } },
        // 折れたまま、笑い出す：くの字に折れてよろける。痛がるかと思えば、肩をゆらして、くつくつと笑い出す
        damage: { light: (f, b) => { f.star(0.05, b.at(0.34, 1.18, 0.5), 1.2, C.hurt); } },
        // びんをゆらして、においをかぐ：毒のびんをゆっくり回し、くちばしを近づけてにおいをかぐ。満足そうに、目がぼうっと光る
        idle: {},
        // 毒を飲んで、毒をまく：自分の毒を、くちばしからごくりと飲む。ふるえたあと、両手を広げて大笑いし、体じゅうから毒の霧をまき散らす
        special: {
            wide: true,
            shake: [{ t: 1.32, px: 4, sec: 0.22 }], hits: [[1.56, [1.82, 1.05], 1.4, C.amethyst], [1.86, [1.88, 0.95], 1, C.violet]],
            light: (f, b) =>
            {
                const a = f.on(0.3, 0.84, 0.15);
                if (a > 0) { const c = b.thing("vial", 0, -0.03), bb = b.mark("beak"); for (let i = 0; i < 7; i++) { const k = (f.t * 3 + i / 7) % 1, q = lerp([c[0], c[1], 0.4], [bb[0], bb[1], 0.4], k); f.glow(q, 0.045, C.amethyst, a, false); } }
                const k = f.k(1.32, 2), g = f.on(1.3, 2.75, 0.12);
                if (g > 0) for (let i = 0; i < 26; i++) { const q = rnd(i) * 6.283, u = (0.25 + 1.75 * (1 - (1 - k) ** 2)) * (0.45 + 0.6 * rnd(i + 7)), x = Math.cos(q) * u + 0.15, y = 0.95 + Math.sin(q) * u * 0.55 + Math.sin(f.t * 2 + i) * 0.05; f.glow([x, Math.max(0.12, y), rnd(i + 2) < 0.4 ? -0.5 : 0.5], 0.24 + 0.22 * k, i % 3 ? C.violet : C.wisteria, g * 0.55 * (1 - 0.55 * f.k(1.9, 2.7)), false); }
                f.shock(1.32, 0.45, b.at(0.05, 1.1, -0.4), 1.5, C.amethyst);
            },
        },
        // 自分に薬をかけて、がばっと起きる：あお向けに倒れて、ぴくぴくする。ふるえる手で薬を自分のくちばしに注ぐと、目が光り、機械のようにがばっと起き上がる
        revive: {
            shake: [{ t: 0.52, px: 2, sec: 0.18 }, { t: 2.32, px: 2, sec: 0.18 }],
            light: (f, b) =>
            {
                f.star(0.06, b.at(0.3, 1.2, 0.5), 1.2, C.hurt); f.dust(0.52, -0.6, 1); const a = f.on(1.6, 2.16, 0.2);
                if (a > 0) { const c = b.thing("vial", 0, -0.03), bb = b.mark("beak"); for (let i = 0; i < 6; i++) { const k = (f.t * 3 + i / 6) % 1; f.glow(lerp([c[0], c[1], 0.4], [bb[0], bb[1], 0.4], k), 0.045, C.amethyst, a, false); } }
                f.revive(1.5, 2.9, C.lilac, -0.14);
            },
        },
    },
};
