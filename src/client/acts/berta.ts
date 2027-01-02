// ベルタ：部品の付け方と、技の光。動きの数字は Tools/puppet/berta.json から作る（art/berta_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/berta.webp）の画素
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 武器を大きく振って、盾の手がうしろへ下がったら、盾は体の向こう側に描く */
const far = (q: Pose): boolean => (q.Lz ?? 0) < -0.125, near = (q: Pose): boolean => !far(q);

const KITE: [number, number][] = [[0, 1], [0.62, 0.84], [0.6, -0.12], [0.32, -0.68], [0, -1], [-0.32, -0.68], [-0.6, -0.12], [-0.62, 0.84]];

export const BERTA: Cast = {
    parts: [
        ["cape", { on: { from: "body", a: [410, 520], via: [[380, 690], [300, 840], [205, 960]], b: [120, 1040], points: 4, stiff: 120, drag: 6, wind: 200, flutter: 2.2, limit: 18, flat: true } }],
        ["arm-b", { on: "L" }],
        ["shield", { on: "item2", flip: true, when: far }],
        ["braid-b", { on: { from: "head", a: [553, 480], b: [588, 564], points: 2, stiff: 260, drag: 8, wind: 40, limit: 16 } }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["skirt", { on: "legs", fabric: 0.4, wrap: 0.8 }],
        ["torso", { on: "body" }],
        ["tasset-b", { on: { from: "hip", a: [560, 790], b: [630, 965], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fL", 0.4] } }],
        ["tasset-f", { on: { from: "hip", a: [450, 785], b: [440, 990], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fR", 0.4] } }],
        ["belt-2", { on: "hip" }],
        ["belt", { on: "hip" }],
        ["pouch", { on: { from: "hip", a: [415, 730], b: [370, 835], points: 1, stiff: 340, drag: 6, wind: 12, down: true, limit: 14 } }],
        ["braid-f", { on: { from: "head", a: [392, 452], via: [[352, 520]], b: [328, 655], points: 2, stiff: 200, drag: 7, wind: 60, limit: 18 }, when: q => (q.hf ?? 1) > 0 }],      // ふり返っている間は、背中にかくれる
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["shield", { on: "item2", flip: true, when: near }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.4 }],
        ["pauldron", { on: { tilt: "R", at: [430, 500], k: 0.35 } }],
        ["spear", { on: "item" }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1 }],
    ],
    tall: [63, 354],
    round: { arm: 10, leg: 18, foot: 8 },
    marks: { eye: [530, 390] },
    sway: { hx: [0, 0, 0.5], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-0.9, 0, 0.4], puff: [0.025, 0, 0], ha: [0, 0.9, -0.4], Ru: [0, 0.9, 0], Rf: [0, -0.9, 0], Lu: [0, 0.9, 0], Lf: [0, -0.9, 0] },
    acts: {
        // 石づきを立てた所に、ほこりと小さな輪
        idle: { light: (f, b) => { f.dust(0.92, -0.42, 0.7); f.shock(0.92, 0.4, [-0.42, 0.01], 0.34, C.gold, 0.2); f.twinkle(b.item(0.94), 0.07, C.cream, f.on(1.2, 1.66, 0.3), f.t * 60); }, trail: [{ item: "item", f: [0.35, 0.98], n: 18, c: C.steel, t: [0.34, 0.86] }] },
        // 盾のかげから、まっすぐ突く：盾をかまえたまま槍を寝かせ、盾の横からまっすぐ1回、深く突く
        attack: {
            wide: true,
            shake: [{ t: 0.29, px: 3, sec: 0.2 }], hits: [[0.29, [1.46, 1.1], 1.3, C.gold]],
            light: (f, b) =>
            {
                const k = f.k(0.2, 0.29), a = f.on(0.2, 0.42, 0.3), t = b.item(1.02);
                for (const [y, l] of [[0.06, 0.7], [-0.05, 0.9], [0, 1.1]] as const) f.dash([t[0], t[1] + y, 0.4], [t[0] - l * k, t[1] + y * 1.6, 0.4], 0.012, 0.001, C.white, a * 0.8, false);
            },
        },
        // 槍をかかげて、光を落とす：槍を高くかかげて光を集め、敵を指すと、空から光の柱が落ちる
        magic: {
            wide: true,
            shake: [{ t: 0.72, px: 4, sec: 0.23 }], hits: [[0.72, [1.95, 1], 1.5, C.gold]],
            light: (f, b) =>
            {
                const t = b.item(0.98), g = f.on(0.22, 0.74, 0.35); f.glow([t[0], t[1], 0.3], 0.55, C.cream, g); f.motes([t[0], t[1], 0.3], 14, 0.8, 0.1, f.k(0.22, 0.66), C.sun, 0.03, 3); f.twinkle([t[0], t[1], 0.5], 0.16, C.cream, g, f.t * 40);
                const a = f.on(0.68, 1.18, 0.14); f.beam(1.95, 0.62, 3.2, C.gold, a * 1.5); f.circle(1.95, 0.6, C.gold, f.on(0.5, 1.3, 0.3), f.t * 2); f.shock(0.72, 0.45, [1.95, 0.05, 0.3], 0.9, C.gold, 0.22);
                f.rise(1.95, 0.8, 14, 1.6, C.cream, f.on(0.72, 1.4, 0.3), 5, 1.4);
            },
        },
        // 盾のかげに、しっかり入る：ひざを落とし、盾の後ろに体をすっぽり入れて受ける。基本に忠実な、手本のような守り
        guard: { shake: [{ t: 0.27, px: 2, sec: 0.18 }], light: (f, b) => { f.star(0.27, b.at(0.56, 1.02, 0.6), 1.3); f.shock(0.27, 0.3, b.at(0.52, 1.02, 0.5), 0.45, C.sky, 1, 0.45); } },
        // 1歩下がっても、盾は下げない：押されて片足を引く。それでも盾だけは、しっかり前にかまえたまま
        damage: { light: (f, b) => { f.star(0.05, b.at(0.2, 1.2, 0.5), 1.1, C.hurt); f.dust(0.16, -0.5, 0.8); } },
        // みんなの盾：盾を前へ突き出すと、体より大きな光の盾が広がる。後ろの仲間の分まで、まとめて受け止める
        special: {
            wide: true,
            shake: [{ t: 1.02, px: 3, sec: 0.2 }],
            light: (f, b) =>
            {
                const a = f.on(0.34, 1.75, 0.12), g = 1 - (1 - f.k(0.34, 0.56)) ** 3, bump = Math.exp(-Math.max(0, f.t - 1.02) * 8) * (f.t > 1.02 ? 1 : 0); f.crew([[-0.95, 1.55], [-1.45, 1.75]]).forEach((m, i) => { f.friend(m, 0.55 - i * 0.1); f.row(m, C.gold, a); });
                f.wall([0.98 - bump * 0.05, 1.12, 0.3], KITE, 1.1 * (0.3 + 0.7 * g), C.gold, a * (1 + bump * 0.6), 0.42); f.star(1.02, [1.18, 1.2, 0.6], 1.5); f.rise(-1.2, 1.2, 12, 1.5, C.cream, a * 0.8, 8, 0.7);
                f.circle(-0.6, 1.25, C.gold, a * 0.7, f.t * 0.6);
            },
        },
        // 槍をつえに立ち、マントをはらう：ひざをついて座りこんでも、盾は放さない。光を受けて槍をつえに立ち、マントのほこりをさっとはらう
        revive: { shake: [{ t: 0.52, px: 2, sec: 0.17 }], light: (f, b) => { f.star(0.06, b.at(0.22, 1.18, 0.5), 1.2, C.hurt); f.dust(0.52, 0, 0.8); f.revive(1.1, 2.6, C.cream, -0.04); } },
    },
};
