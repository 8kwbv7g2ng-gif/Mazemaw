// ザンク：部品の付け方と、技の光。動きの数字は Tools/puppet/zanku.json から作る（art/zanku_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/zanku.webp）の画素
import { clamp } from "../bones";
import { rnd } from "../lamp";
import type { Cast } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;

export const ZANKU: Cast = {
    parts: [
        ["cape-b", { on: { from: "body", a: [515, 300], b: [545, 850], points: 5, stiff: 130, drag: 7, wind: 120, flutter: 1.5, limit: 14, flat: true, late: 0.2 } }],
        ["cape-f", { on: { from: "body", a: [235, 300], b: [170, 930], points: 6, stiff: 120, drag: 6, wind: 170, flutter: 2, limit: 16, flat: true } }],
        ["upper-b", { on: "L", seg: 0 }],
        ["fore-b", { on: "L", seg: 1 }],
        ["leg-b", { on: "fL", fabric: 0.5 }],
        ["leg-f", { on: "fR", fabric: 0.5 }],
        ["torso", { on: "body" }],
        ["tunic", { on: { from: "hip", a: [400, 535], b: [400, 675], points: 2, stiff: 300, drag: 9, wind: 40, limit: 12, push: ["fL", 0.25], flat: true } }],
        ["belt", { on: "hip" }],
        ["pouch", { on: { from: "hip", a: [290, 500], b: [280, 630], points: 1, stiff: 340, drag: 6, wind: 12, down: true, limit: 14 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["sword", { on: "item" }],
        ["hand-b", { on: "handL" }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0 }],
        ["fur", { on: "body" }],
        ["fore-f", { on: "R", seg: 1 }],
    ],
    tall: [0, 354],
    round: { arm: 10, leg: 24, foot: 9 },
    marks: { eye: [455, 112] },
    sway: { hx: [0, 0, 0.8], hy: [-0.7, 0, 0], pa: [0, 0, 0.4], ca: [-1.4, 0, 0.8], puff: [0.04, 0, 0], ha: [0, 1.6, -0.8], Ru: [0, 1.2, 0], Rf: [0, -1.6, 0], Lu: [0, 1.2, 0], Lf: [0, -1.6, 0] },
    acts: {
        // 真上からたたきつける：床に突いた大剣を引き抜き、頭の上でためて、真っ向からたたき斬る（重いので、ほかの人より少しだけ遅い）
        attack: {
            wide: true,
            shake: [{ t: 0.46, px: 8, sec: 0.31 }], hits: [[0.46, [1.98, 0.98], 1.9, C.hurt]], trail: [{ item: "item", f: [0.444, 0.984], n: 18, c: C.blush }],
            light: (f, b) => { f.crack(0.46, 2, 1.5); f.dust(0.46, 2, 1.7); f.shock(0.46, 0.4, [1.98, 0.05, 0.3], 1, C.amber, 0.22); },
        },
        // ほえて、赤い衝撃波：大剣を床に突き立て、おなかの底からほえる。赤い衝撃が、床をはって敵へ走る
        magic: {
            wide: true,
            shake: [{ t: 0.3, px: 4, sec: 0.21 }, { t: 0.42, px: 2, sec: 0.18 }, { t: 0.68, px: 5, sec: 0.24 }], hits: [[0.68, [2.1, 0.95], 1.6, C.crimson]],
            light: (f, b) =>
            {
                const m = b.head(); f.roar(0.42, m, C.crimson, 5, 1.2, 14); f.aura(C.blood, f.on(0.4, 1.3, 0.2) * 0.9, 0.8, 1.9); const k = f.k(0.32, 0.68);
                if (k > 0 && f.t < 1) for (let i = 0; i < 12; i++) { const u = i / 11 * k, x = 0.55 + (2.15 - 0.55) * u, h = (0.16 + 0.3 * rnd(i)) * clamp(1 - (k - u) * 1.6) * (1 - f.k(0.7, 1)); f.dash([x - 0.02, 0, 0.35], [x + 0.05, h, 0.35], 0.045, 0.004, i % 2 ? C.ember : C.coral, 0.95, false); f.glow([x, 0.06, 0.3], 0.2, C.crimson, h * 2.2); }
                f.crack(0.3, b.at(0.44, 0, 0)[0], 0.8);
            },
        },
        // 片腕で受けて、にらむ：剣を持ったまま、包帯の片腕だけで受け止め、にらみ返して押しのける
        guard: { shake: [{ t: 0.27, px: 3, sec: 0.19 }], light: (f, b) => { f.star(0.27, b.at(0.4, 1.36, 0.45), 1.4); f.star(0.64, b.at(0.66, 1.3, 0.45), 0.8, C.amber); } },
        // 1歩も下がらない：まともに受けて頭がはね上がる。それでも足は動かさず、剣を支えに歯を食いしばる
        damage: { light: (f, b) => { f.star(0.05, b.at(0.16, 1.22, 0.4), 1.4, C.hurt); } },
        // 荒い息と、首鳴らし：剣に手をのせ、肩で大きく息をする。ときどき、首を左右にゴキゴキと鳴らす
        idle: {},
        // 修羅：ひと声ほえて、赤い気をまとう。大剣を続けて3回ふり回し、最後の1回で地面ごとたたき割る
        special: {
            wide: true,
            shake: [{ t: 0.4, px: 4, sec: 0.21 }, { t: 1.02, px: 3, sec: 0.2 }, { t: 1.2, px: 3, sec: 0.2 }, { t: 1.66, px: 9, sec: 0.34 }], hits: [[1.02, [1.98, 1.02], 1.3, C.ember], [1.2, [2, 1.25], 1.3, C.ember], [1.66, [2.05, 0.95], 2.1, C.crimson]], trail: [{ item: "item", f: [0.444, 0.984], n: 20, c: C.hurt }],
            light: (f, b) =>
            {
                f.aura(C.blood, f.on(0.36, 2.6, 0.12), 0.85, 1.95); const m = b.head(); f.roar(0.4, m, C.crimson, 4, 1.2, 40); f.crack(1.66, 2.05, 1.9); f.dust(1.66, 2.05, 2); f.shock(1.66, 0.5, [2.05, 0.05, 0.3], 1.3, C.hurt, 0.22);
            },
        },
        // 剣を支えに立ち上がる：ひざをつき、剣に寄りかかったまま動かなくなる。目に赤い光が戻り、剣を支えに立って、ひと声ほえる
        revive: { shake: [{ t: 0.52, px: 3, sec: 0.19 }, { t: 2.72, px: 4, sec: 0.21 }], light: (f, b) => { f.star(0.06, b.at(0.16, 1.2, 0.4), 1.4, C.hurt); f.dust(0.52, 0, 1); f.revive(1.2, 2.6, C.coral, 0); f.roar(2.72, b.head(), C.ember, 3, 1, 40); } },
    },
};
