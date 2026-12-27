// カルロ：部品の付け方と、技の光。動きの数字は Tools/puppet/carlo.json から作る（art/puppet/carlo_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/carlo2.webp）の画素
import { type P3, rnd } from "../lamp";
import type { Cast, Drape, Fix, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 蘇生で骨がばらばらの間（bare）は、体の部品のかわりに、骨の部品を出す。worn＝服を着た体が見える、cloth＝中の人がいなくなって、くずれ落ちる途中の服も見える、pile＝床にたまった服 */
const bare = (q: Pose): boolean => (q.bn ?? 0) > 0.5, worn = (q: Pose): boolean => !bare(q) || (q.dress ?? 0) > 0.01, cloth = (q: Pose): boolean => worn(q) || (q.heap ?? 0) < 0.8, pile = (q: Pose): boolean => bare(q) && ((q.dress ?? 0) > 0.01 || !cloth(q));
/** 手前の腕は、立ち絵では、マントの中。構えから動いたら、奥の腕と同じ絵で、マントの前に出す */
const REST = [126.9, 123.9] as const, out = (q: Pose): boolean => worn(q) && Math.hypot((q.Rwx ?? 0) - REST[0], (q.Rwy ?? 0) - REST[1]) > 5;
/** ばらばらになる骨。場所は、骨だけの絵（Tools/character-src/parts/carlo_bones.webp）の画素。奥から手前の順 */
const bone = (n: string, at: [number, number]): [string, Fix] => ["b-" + n, { on: { free: "b-" + n, at, from: "world" }, bare: true, when: bare }];
/** 火の玉がまわる輪：[高さ, 大きさ]。立ち絵の、まわりの小さな火と同じ数 */
const WISPS = [0, 1, 2, 3, 4, 5, 6];
const CAPE: Drape = { from: "body", a: [390, 310], b: [235, 925], points: 5, stiff: 125, drag: 6, wind: 150, flutter: 1.6, limit: 13, push: ["fR", 0.3], flat: true };

export const CARLO: Cast = {
    parts: [
        ["cape-b", { on: { from: "body", a: [545, 320], b: [612, 945], points: 4, stiff: 140, drag: 6, wind: 120, flutter: 1.2, limit: 11, push: ["fL", 0.3], flat: true }, when: cloth }],
        ["leg-b", { on: "fL", when: worn }],
        ["leg-f", { on: "fR", when: worn }],
        ["skirt", { on: "legs", fabric: 0.6, when: cloth }],
        ["ribs", { on: "body", when: worn }],
        ["belt", { on: "hip", when: cloth }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.5, when: worn }],
        ["fore-b", { on: "L", seg: 1, when: worn }],
        ["sleeve-b", { on: "L", seg: 1, fabric: 0.4, sleeve: 0.5, when: worn }],
        ["hand-b", { on: "handL", when: worn }],
        ["cape-f", { on: CAPE, when: cloth }],
        ["upper-b", { on: "R", as: "L", seg: 0, fabric: 0.5, when: out }],
        ["mantle", { on: "body", fabric: 0.3, when: cloth }],
        ["neck", { on: "body", when: worn }],
        ["hood", { on: "head", when: cloth }],
        ["skull", { on: "head", when: worn }],
        ["jaw", { on: { free: "jaw", at: [470, 212], from: "head" }, when: worn }],
        ["clasp", { on: "body", when: cloth }],
        ["shovel", { on: "item", when: worn }],
        ["fore-b", { on: "R", as: "L", seg: 1, when: out }],
        ["sleeve-b", { on: "R", as: "L", seg: 1, fabric: 0.4, sleeve: 0.5, when: out }],
        ["hand-f", { on: "handR", when: worn }],
        // ここから下は、骨の姿のときだけ（服を着せていく線より上に描く）。奥から手前の順
        ["heap", { on: { free: "heap", at: [485, 1136], from: "world" }, bare: true, when: pile }],
        bone("uaL", [546, 384]),
        bone("faL", [576, 524]),
        bone("haL", [596, 640]),
        bone("thL", [516, 692]),
        bone("snL", [524, 916]),
        bone("ftL", [560, 1066]),
        bone("pelvis", [452, 548]),
        bone("thR", [392, 694]),
        bone("snR", [352, 932]),
        bone("ftR", [334, 1092]),
        bone("ribs", [455, 379]),
        bone("uaR", [336, 378]),
        bone("jaw", [437, 176]),
        bone("skull", [460, 140]),
        ["shovel", { on: "item", bare: true, when: q => bare(q) && !worn(q) }],
        bone("faR", [313, 527]), bone("haR", [312, 650]),
    ],
    tall: [18, 354],
    round: { arm: 7, leg: 6, foot: 8 },
    marks: { eye: [514, 176] },
    // 骨なので、待機はほとんど動かない（灯火だけがめぐる）
    sway: { hx: [0, 0, 0.4], hy: [-0.3, 0, 0], pa: [0, 0, 0.15], ca: [-0.6, 0, 0.3], ha: [0, 0.9, -0.3], Ru: [0, 0.6, 0], Lu: [0, 0.8, 0], Lf: [0, -1.2, 0], Lh: [0, 1.2, 0] },
    // 手のひらの青い火の明かりと、まわりをめぐる灯火、目の奥の火
    always: (f, b) =>
    {
        const q = b.now, on = q.soul ?? 1, fm = q.fm ?? 1, eye = ((q.eye ?? 0.3) - 0.3) / 0.7, evil = q.evil ?? 0, t = f.t, s = b.s;
        if (!worn(q)) return;
        if (fm > 0.03) { const k = (fm > 1 ? 0.6 + 0.4 * fm : fm) * (1 + 0.04 * Math.sin(t * 11) + 0.03 * Math.sin(t * 17.3)), h = b.hand("L", 0.034, 0.05 + 0.133 * k), p: P3 = [h[0], h[1], -0.2, 1]; f.glow([p[0], p[1] - 0.05 * k, -0.2, 1], 0.36 * k, C.azure, 0.75); f.prop("fire", p, 2.5 * Math.sin(t * 6.1), k); }
        if (eye > 0.02) f.glow(b.mark("eye"), 0.045 + 0.045 * eye, evil > 0.5 ? C.violet : C.azure, 0.35 + 0.45 * eye);
        const c = b.chest();
        if (on > 0.02) for (const i of WISPS)
        {
            const a = t * 0.45 + i / 7 * 6.283, r = (0.56 + 0.1 * Math.sin(i * 2.1)) * s, p: P3 = [c[0] + Math.cos(a) * r, c[1] + (0.12 + Math.sin(i * 1.9 + t * 0.9) * 0.34) * s, Math.sin(a) * 0.35, 1], k = (0.8 + 0.2 * Math.sin(t * 7 + i * 2)) * on;
            f.glow(p, 0.15 * k, C.azure, 0.55); f.prop("wisp", p, 5 * Math.sin(t * 5 + i), k * (0.75 + 0.2 * Math.sin(a)), { a: on });
        }
    },
    acts: {
        // シャベルでガツン：両手でシャベルをふりかぶり、平たい所で頭をガツンとたたく。墓ほりらしい、いちばん素直な一撃
        attack: { wide: true, shake: [{ t: 0.33, px: 4, sec: 0.23 }], hits: [[0.33, [2.06, 1.3], 1.4, C.gold]], trail: [{ item: "item", f: [0.649, 0.992], n: 16, c: C.steel }] },
        // 青い灯火を飛ばす：手のひらの青い火に息をふきかけると、まわりの灯火がいっせいに敵へ飛んでいく
        magic: {
            wide: true,
            shake: [{ t: 0.92, px: 3, sec: 0.19 }], hits: [[0.62, [2.12, 1.36], 0.7, C.sky], [0.68, [2.17, 1.26], 0.7, C.sky], [0.74, [2.12, 1.16], 0.7, C.sky], [0.8, [2.17, 1.06], 0.7, C.sky], [0.86, [2.12, 0.96], 0.7, C.sky], [0.92, [2.17, 0.86], 1.5, C.sky]],
            light: (f, b) =>
            {
                for (let i = 0; i < 6; i++) { const t1 = 0.62 + i * 0.06, t0 = t1 - 0.3, k = f.k(t0, t1); if (f.t < 0.3 || k >= 1) continue; const a0 = i / 6 * 6.283 + 0.14, s: P3 = [Math.cos(a0) * 0.62, 1.4 + Math.sin(i * 1.9) * 0.35, 0.3], bb: P3 = [2.14, 1.36 - i * 0.1, 0.5]; const at = (u: number) => f.arc(s, bb, 0.25 * (i % 2 ? 1 : -0.6), u * u * 0.4 + u * 0.6); for (let j = 1; j < 6; j++) f.glow(at(Math.max(0, k - j * 0.05)), 0.1 * (1 - j / 7), C.azure, 0.8 * (1 - j / 6), false); f.flame(at(k), 0.075, C.azure, 1, i); }
            },
        },
        // シャベルの平たい所で受ける：シャベルを立てて短く持ち、平たい所を盾にして受ける
        guard: { shake: [{ t: 0.27, px: 3, sec: 0.19 }], light: (f, b) => { f.star(0.27, b.at(0.52, 1.36, 0.5), 1.3); } },
        // 骨がずれて、頭がぐらぐら：ガシャッと骨がずれて、頭が外れかける。ぐらぐらする頭を、手で上からカチッとはめ直す
        damage: { light: (f, b) => { f.star(0.05, b.at(0.14, 1.2, 0.5), 1.3, C.hurt); f.twinkle(b.at(-0.12, 1.42, 0.6), 0.1, C.white, f.on(0.67, 0.84, 0.3), 30); } },
        // 灯火がめぐり、あごカタカタ：骨なので、ほとんど動かない。青い灯火だけがまわりをめぐり、ときどき、あごをカタカタ鳴らして笑う
        idle: {},
        // 弔いの輪（仲間を呼びもどす）：シャベルを大地に突き、祈る。青い光の輪が開き、手をさし上げると、倒れた仲間が炎の中から立ち上がる
        special: {
            wide: true,
            shake: [{ t: 0.34, px: 4, sec: 0.21 }],
            light: (f, b) =>
            {
                const x = 1.32, a = f.on(0.36, 2.45, 0.14), k = f.k(1.2, 1.75); f.circle(x, 0.74, C.sky, a, f.t * 1.6); f.circle(x, 0.5, C.azure, a * 0.8, -f.t * 2.2); f.glow([x, 0.3, 0], 0.9, C.azure, a * 0.5, false, 0.9);
                f.beam(x, 0.95, 2.4, C.sky, f.on(1.15, 2.4, 0.25) * 0.8); if (k > 0) f.friend(x, 0.55 + 1.1 * (1 - (1 - k) ** 2), 0.75 * a + 0.1, C.steel);
                for (let i = 0; i < 9; i++) { const q = (f.t * 0.9 + i / 9) % 1, u = i / 9 * 6.283 + f.t; f.flame([x + Math.cos(u) * 0.62 * (1 - q * 0.4), 0.1 + q * 1.5, 0.3 + Math.sin(u) * 0.1], 0.055 * (1 - q * 0.5), C.azure, a * Math.sin(q * 3.14), i); }
            },
        },
        // 骨がばらばらになり、邪悪な力で組み上がる：骨が、ばらばらにはじけ飛んで床に散らばる。黒とむらさきの火が燃え上がると、骨が浮き上がり、足から順にカチカチとはまって、がい骨の姿に。ローブがまき付いて、元の姿へもどる
        revive: {
            wide: true,
            shake: [{ t: 0.13, px: 3, sec: 0.2 }, { t: 0.6, px: 2, sec: 0.155 }, { t: 2.62, px: 2, sec: 0.17 }, { t: 3.02, px: 2, sec: 0.15 }],
            light: (f, b) =>
            {
                const T = f.t, s = b.s;
                f.star(0.1, b.at(0.12, 1.14, 0.6), 1.5, C.hurt); f.shock(0.13, 0.3, b.at(0, 1, 0.5), 0.85, C.cream); f.dust(0.42, 0, 1.3); f.dust(0.58, 0.6, 0.9); f.dust(0.6, -0.6, 0.9);
                for (let i = 0; i < 6; i++) { const k = f.k(0.13, 0.75 + i * 0.05), a = i / 6 * 6.283; if (k > 0 && k < 1) f.prop("wisp", [(-0.05 + Math.cos(a) * (0.45 + 0.5 * k)) * s, (1.2 + Math.sin(a) * 0.35 + 0.25 * k) * s, 0.4], 0, 0.8 * (1 - k), { a: 1 - k }); }
                const on = f.k(1.12, 1.5) * (1 - f.k(3.2, 3.7)), up = f.k(1.42, 1.72);
                if (on > 0.02)
                {
                    // 床の魔法陣・黒とむらさきの火・立ちのぼる暗いもや
                    const beat = 0.85 + 0.15 * Math.sin(T * 9);
                    f.glow([0, 0.03, -0.1], 1.25 * s, C.abyss, 0.85 * on, false, 0.24); f.circle(0, 1.02 * s, C.violet, on * beat, T * 2.2); f.circle(0, 0.62 * s, C.wisteria, on * beat * 0.8, -T * 3);
                    for (let i = 0; i < 13; i++) { const q = i / 12 * 2 - 1, k = (T * (1 + 0.5 * rnd(i)) + rnd(i + 5)) % 1, z = i % 3 ? -0.5 : 0.55; f.hell([(q * 1.02 + 0.05 * Math.sin(i * 5)) * s, (0.05 + k * 0.24) * s + (z > 0 ? -0.05 : 0.02), z], (0.052 + 0.062 * rnd(i + 8)) * s * (0.45 + 0.55 * up) * Math.sin(k * 3.14) ** 0.7, on, i); }
                    f.beam(0, 0.92 * s, 2.3 * s, C.iris, on * up * 0.62);
                    for (let i = 0; i < 16; i++) { const k = (T * (0.7 + 0.3 * rnd(i)) + rnd(i + 30)) % 1, x = (rnd(i + 11) - 0.5) * 1.5 + 0.1 * Math.sin(k * 6 + i); f.glow([x * s, (0.05 + k * 1.75) * s, -0.55], (0.2 + 0.16 * k) * s, i % 3 ? C.night : C.plum, on * up * 0.42 * Math.sin(k * 3.14), false, 1.5); }
                }
                // 浮いている骨は紫に光り、はまる瞬間に、いなずまと星が出る
                for (const [n, t0] of JOIN)
                {
                    if (T < 1.44 || T > t0 + 0.2 || T > 2.92) continue;
                    const q = b.thing("b-" + n);
                    if (T < t0) f.glow([q[0], q[1], -0.05], 0.17, C.iris, 0.55 * up);
                    else { const k = (T - t0) / 0.2; f.twinkle([q[0], q[1], 0.3], (n === "skull" ? 0.17 : 0.1) * (1 - k * 0.5), C.lilac, 1 - k, k * 80); }
                    if (T > t0 - 0.2 && T < t0 + 0.04) f.bolt([(rnd(n.length + t0) - 0.5) * 1.2 * s, 0.02, 0.3], [q[0], q[1], 0.3], t0 * 9, C.violet, 0.011);
                }
                f.shock(2.84, 0.42, [0, 1.62 * s, -0.4], 1.05 * s, C.amethyst);
                if (T > 1.1 && T < 3.24) { const k = f.on(1.1, 3.3, 0.2); f.glow(b.thing("b-skull", 0.045, 0.01), 0.07 + 0.03 * Math.sin(T * 14), C.violet, k); }
                if (T > 3.26 && T < 3.62) { const q = b.item(0.5); f.glow(q, 0.3, C.violet, f.on(3.26, 3.62, 0.3) * 0.9); f.motes(q, 10, 0.05, 0.5, f.k(3.26, 3.62), C.wisteria, 0.03, 40, 1); }
                // ローブが着せられていく高さに、むらさきの輪と火
                const up2 = b.now.dress ?? 0;
                if (bare(b.now) && up2 > 0.01 && up2 < 0.97)
                {
                    const y = 2.2 * s * up2, w = 0.46 * s;
                    f.ring([0, y, 0.4], w, 0.07, C.violet, 0.95, { ry: 0.24, add: false }); f.ring([0, y, 0.41], w * 0.97, 0.025, C.lilac, 1, { ry: 0.24, add: false, z: 8 });
                    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + T * 9; f.hell([Math.cos(a) * w, y + Math.sin(a) * w * 0.22, 0.45], 0.055 * s, 1, i); }
                }
            },
        },
    },
};
/** 骨がはまる秒（マネキンの common.mjs の RISE・SNAP と同じ） */
const JOIN: [string, number][] = [["ftR", 1.86], ["ftL", 1.9], ["snR", 1.97], ["snL", 2.01], ["thR", 2.09], ["thL", 2.13], ["pelvis", 2.22], ["ribs", 2.32], ["uaR", 2.44], ["uaL", 2.47], ["faR", 2.53], ["faL", 2.56], ["haR", 2.61], ["haL", 2.64], ["skull", 2.86]];
