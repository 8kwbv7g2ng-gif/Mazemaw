// クロエ：部品の付け方と、技の光。動きの数字は Tools/puppet/kuroe.json から作る（art/puppet/kuroe_moves.json）。場所は、決まった立ち絵（Tools/character-src/stand15/kuroe.webp）の画素
import { lerp, type P3, rnd } from "../lamp";
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 奥の腕は、立ち絵ではそでのかげに隠れている。構えのままなら出さず、動いたら、手前の腕の絵を暗くして描く */
const out = (q: Pose): boolean => Math.hypot((q.Lwx ?? 0) - REST[0], (q.Lwy ?? 0) - REST[1]) > 5, REST = [154.2, 186.1] as const;
/** くつは、立っている間だけ、すそから見える（ひざをつくと、ローブの中に入る） */
const stands = (q: Pose): boolean => (q.hy ?? 0) < 240;

export const KUROE: Cast = {
    parts: [
        ["hair-b", { on: { from: "head", a: [268, 188], b: [178, 505], points: 6, stiff: 130, drag: 5.5, wind: 130, flutter: 1.8, limit: 13 } }],
        ["hand-b", { on: "handL", as: "R", when: out }],
        ["upper-b", { on: "L", as: "R", seg: 0, fabric: 0.6, when: out }],
        ["fore-b", { on: "L", as: "R", seg: 1, fabric: 0.6, sleeve: 0.9, when: out }],
        ["tassel-b", { on: { from: "hip", a: [216, 648], b: [172, 706], points: 1, stiff: 260, drag: 7, wind: 60, limit: 20, push: ["fR", 0.3] } }],
        ["shoe-b", { on: "fL", when: stands }],
        ["shoe-f", { on: "fR", when: stands }],
        ["robe", { on: "legs", fabric: 0.8 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["braid", { on: { from: "hip", a: [404, 556], via: [[428, 660]], b: [402, 822], points: 2, stiff: 240, drag: 8, wind: 40, limit: 8, push: ["fL", 0.7] } }],
        ["belt", { on: "hip" }],
        ["rope", { on: { from: "hip", a: [270, 484], via: [[262, 575]], b: [236, 682], points: 2, stiff: 170, drag: 5, wind: 70, limit: 14, push: ["fR", 0.2] } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["hair-f", { on: { from: "head", a: [326, 160], via: [[346, 245]], b: [398, 346], points: 2, stiff: 220, drag: 7, wind: 80, flutter: 1, limit: 10 } }],
        ["orb", { on: { free: "orb", at: [560.5, 313], from: "handR" } }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6, sleeve: 0.9 }],
    ],
    tall: [70, 354],
    round: { arm: 15, leg: 26, foot: 9 },
    marks: { eye: [366, 126] },
    sway: { hx: [0, 0, 0.5], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-1, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 1, -0.4], Ru: [0, 1.2, 0], Rf: [0, -1.6, 0], Rh: [0, 1.2, 0] },
    // 水晶玉は、いつもぼんやり光り、中の光がゆっくり回る
    always: (f, b) =>
    {
        const c = b.thing("orb"), g = b.now.og ?? 0.35, t = f.t;
        f.glow(c, 0.2 + 0.2 * g, C.iris, 0.35 + 0.4 * g);
        f.glow(b.thing("orb", 0.05 * Math.cos(t * 1.1), 0.045 * Math.sin(t * 1.1)), 0.05, C.lilac, 0.55, true, 1, 9);
        f.twinkle(b.thing("orb", -0.045 * Math.cos(t * 0.8), 0.05 * Math.sin(t * 0.8 + 1)), 0.035, C.cream, 0.5 + 0.4 * Math.sin(t * 2.3), t * 40);
        if (g > 0.5) f.glow(c, 0.1 + 0.08 * (g - 0.5), C.white, (g - 0.5) * 0.8);
    },
    acts: {
        // 水晶玉を、ふわりとぶつける：手の上の水晶玉を、すっと前へ飛ばしてぶつける。玉は弧をえがいて、手の上へ戻ってくる
        attack: {
            wide: true, hits: [[0.33, [1.53, 1.1], 1.2, C.lilac]],
            light: (f, b) => { const a = f.on(0.22, 0.92, 0.15); if (a > 0) for (let i = 1; i < 9; i++) { const h = b.ago("orb", i * 0.012); f.glow(h, 0.09 * (1 - i / 10), C.wisteria, a * (1 - i / 9) * 0.7, false); } },
        },
        // 星の光：水晶玉を両手でかかげると、中の星がこぼれ出る。5つの星が弧をえがいて、次々に敵へ落ちる
        magic: {
            wide: true,
            shake: [{ t: 0.94, px: 2, sec: 0.18 }], hits: [[0.56, [1.86, 1.32], 0.8, C.gold], [0.65, [1.92, 1.21], 0.92, C.gold], [0.74, [1.86, 1.1], 1.04, C.gold], [0.83, [1.92, 0.99], 1.1600000000000001, C.gold], [0.94, [1.86, 0.88], 1.28, C.gold]],
            light: (f, b) =>
            {
                const c = b.thing("orb");
                for (let i = 0; i < 5; i++) { const t1 = [0.56, 0.65, 0.74, 0.83, 0.94][i] as number, t0 = t1 - 0.26, k = f.k(t0, t1); if (k <= 0 || k >= 1) continue; const at = (u: number) => { const a: P3 = [c[0], c[1], 0.4], bb: P3 = [1.88, 1.32 - i * 0.11, 0.5], m: P3 = [(a[0] + bb[0]) / 2 - 0.1, 2.05 + 0.1 * (i % 3), 0.5]; return lerp(lerp(a, m, u), lerp(m, bb, u), u); }; for (let j = 6; j > 0; j--) f.glow(at(Math.max(0, k - j * 0.05)), 0.08 * (1 - j / 8), C.gold, 0.8 * (1 - j / 7), false); f.twinkle(at(k), 0.11, C.cream, 1, f.t * 500); }
                f.motes([c[0], c[1], 0.3], 12, 0.6, 0.1, f.k(0.05, 0.4), C.gold, 0.025, 4);
            },
        },
        // 時計のかべで、時を止める：大きな時計が、光のかべになって開く。ふれた攻撃は、その場でぴたりと止まり、砂のように消える
        guard: {
            light: (f, b) =>
            {
                const a = f.on(0.08, 0.86, 0.16), T = f.t, stop = 0.27; f.clock([0.88, 1.05, 0.3], 0.62 * (0.4 + 0.6 * f.k(0.08, 0.2)), C.wisteria, a, Math.min(T, stop) * 900, Math.min(T, stop) * 5400, 0.55);
                 const k = f.k(0.5, 0.86);
                if (k > 0 && k < 1) for (let i = 0; i < 18; i++) f.glow([1.22 + (rnd(i) - 0.5) * 0.5, 1.12 + (rnd(i + 5) - 0.5) * 0.5 - k * k * 0.9 * (0.4 + rnd(i + 8)), 0.5], 0.035, C.coral, 1 - k, false);
                f.shock(0.27, 0.35, [0.92, 1.08, 0.45], 0.55, C.steel, 1, 0.5);
            },
        },
        // 水晶玉を、抱きかかえる：よろけても、とっさに水晶玉を胸に抱きこむ。自分より、玉のほうを守る
        damage: { light: (f, b) => { f.star(0.05, b.at(0.14, 1.2, 0.5), 1.1, C.hurt); } },
        // 玉を浮かべて、のぞきこむ：手の上で、水晶玉がふわふわ浮いて回る。ときどき顔を近づけて、中に見えるものを読む
        idle: {},
        // 時をためる：うしろに大きな時計が現れ、針がぐるぐる回る。ためた時間を星に変えて、仲間へくばる
        special: {
            wide: true,
            light: (f, b) =>
            {
                const big = f.on(0.3, 2.1, 0.16), turn = f.k(0.36, 1.45) ** 2; f.clock([0, 1.25, -0.6], 0.98 * (0.5 + 0.5 * f.k(0.3, 0.5)), C.wisteria, big * 0.9, turn * 720, turn * 4320); const c = b.thing("orb"); const crew = f.crew([[-1.05, 1.55], [-1.6, 1.75]], 1.6); if (f.mates) crew.forEach(([x, h], i) => f.friend(x, h, 0.5 - i * 0.08)); f.motes([c[0], c[1], 0.3], 18, 1, 0.1, f.k(0.45, 1.35), C.gold, 0.03, 9);
                for (const [i, x, h] of crew.map(([x, tall], i) => [i, x, tall * 0.645] as const)) for (let j = 0; j < 3; j++) { const k = f.k(1.4 + j * 0.09 + i * 0.05, 1.8 + j * 0.09 + i * 0.05); if (k <= 0 || k >= 1) continue; const at = (u: number) => { const a: P3 = [c[0], c[1], 0.4], bb: P3 = [x, h, 0.3], m: P3 = [(a[0] + bb[0]) / 2, 2.15, 0.4]; return lerp(lerp(a, m, u), lerp(m, bb, u), u); }; for (let q = 5; q > 0; q--) f.glow(at(Math.max(0, k - q * 0.05)), 0.06, C.gold, 0.7 * (1 - q / 6), false); f.twinkle(at(k), 0.08, C.cream, 1, f.t * 400); }
                for (const [x] of crew) { const g = f.on(1.8, 2.5, 0.3); f.glow([x, 0.9, -0.1], 0.75, C.gold, g * 0.7, false, 1.2); f.rise(x, 0.5, 8, 1.6, C.gold, g, x * 10, 1.2); }
            },
        },
        // 時を巻きもどして、起きる：くずれるように倒れる。大きな時計の針が逆に回り、倒れた動きがそのまま逆回しになって、もとの姿へ戻る
        revive: {
            light: (f, b) =>
            {
                const T = f.t, u = T > 1.5 ? Math.max(0, 0.72 - (T - 1.5) * 0.52) : T; f.t = u; f.star(0.07, b.at(0.16, 1.2, 0.5), 1.2, C.hurt); f.dust(0.7, 0.1, 0.8); f.t = T; const a = f.on(1.15, 2.95, 0.16), k = Math.max(0, T - 1.45);
                f.clock([0, 1.18, -0.5], 0.92, C.wisteria, a * 0.9, -k * 420, -k * 2520); f.circle(0, 0.72, C.wisteria, a, -T * 3); f.rise(0, 1.1, 14, 1.8, C.gold, a, 3, 1);
            },
        },
    },
};
