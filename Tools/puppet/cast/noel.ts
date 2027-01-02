// ノエル：部品の付け方と、技の光。動きの数字は Tools/puppet/noel.json から作る（art/puppet/noel_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/noel.webp）の画素
//IMPORT//
import type { Body, Cast, Drape, Fix, Free, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act, HEART = C.crimson, LUCK = C.sun;
/** 長いえり巻きのたれ2本。立ち絵では、うしろへ流れている */
const LONG: Drape = { from: "body", a: [440, 246], b: [146, 366], via: [[400, 262], [350, 254], [300, 220], [250, 188], [200, 190], [152, 214], [122, 262], [124, 318]], points: 9, stiff: 150, drag: 6, wind: 80, flutter: 1, limit: 13, lay: true };
const LOW: Drape = { from: "body", a: [440, 300], b: [160, 492], via: [[392, 384], [330, 410], [270, 426], [214, 452]], points: 5, stiff: 150, drag: 6, wind: 75, flutter: 1, limit: 13, late: 0.12, lay: true, grow: "-tb" };
/** 防ぐとき、手前の手がつかんで引き出した、えり巻きのはし */
const STRAP: Drape = { from: "body", a: [600, 296], b: [600, 466], points: 4, stiff: 220, drag: 9, wind: 20, grab: ["R", "spin"] }, pulled = (q: Pose): boolean => (q.spin ?? 0) > 0.03;
/** 前にたれた、えり巻きのはし */
const FRONT: Drape = { from: "body", a: [614, 296], b: [650, 446], points: 3, stiff: 210, drag: 8, wind: 40, flutter: 0.6, limit: 12 };
/** 長い上着のすそ。表と裏地は、同じ布として揺らす（すき間があかない） */
const COAT: Drape = { from: "hip", a: [490, 500], b: [270, 900], points: 4, stiff: 170, drag: 7, wind: 45, flutter: 0.7, limit: 12, push: ["fR", 0.3], flat: true };
/** 奥の手の扇。札は、手の絵のうしろに並べる（角度と場所は extras.mjs） */
const FAN = (i: number): Free => ({ free: `c${i}`, at: [880, 320], from: "handL" });
const FACE = ["card-10", "card-j", "card-q", "card-k", "card-a"] as const, BACK = "card-back";
/** 何枚のとき、i 枚目を出すか。1枚だけのときは、最後の切り札（A）。4枚のときは、抜いた A が無い */
const shown = (i: number) => (q: Pose): boolean => { const n = Math.round(q.fn ?? 5); return n === 1 ? i === 4 : i < n; };
/** 手前の手の1枚（引いた札・拾った札）。表と裏で、絵を替える */
const PICK: Free = { free: "cr", at: [880, 320], from: "handR" }, held = (q: Pose): boolean => (q.rc ?? 0) > 0.5 || (q.pick ?? 0) > 0.001;
/** 手前の手は、構えの間だけポケットの中。動いたら、出した手の絵に替える */
const out = (q: Pose): boolean => (q.Rout ?? 0) > 0.5, still = (q: Pose): boolean => !out(q);
/** 眼鏡がずれている間は、眼鏡の無い顔と、眼鏡だけの絵に分ける */
const slip = (q: Pose): boolean => Math.abs(q.spec ?? 0) > 0.05, worn = (q: Pose): boolean => !slip(q);
/** えり巻きのはしを引き出して回している間は、うしろの短いたれが、首の方へ引かれて短くなる（tb＝短くなった割合） */
const free = (q: Pose): boolean => (q.tb ?? 0) < 0.95;

/** 飛んでいる札。回りながら、表と裏が入れかわる（turn＝縦の軸の回り。ラジアン） */
const fly = (f: Lamp, i: number, p: P3, ang: number, s: number, turn = 0): void => { const c = Math.cos(turn); f.prop(c < 0 ? BACK : FACE[i % 5] as string, p, ang, s, { sx: Math.max(0.1, Math.abs(c)) }); };
/** 床に落ちた札（ななめ上から見るので、平たい） */
const lying = (f: Lamp, n: string, x: number, z: number, turn: number): void => f.prop(n, [x, 0.03, z, 1], 90 + turn, 1.05, { sx: 0.34 });
/** 回しているえり巻き：立ち絵の編み目の絵を、線にそって曲げる。先には、ふさを付ける */
const spun = (f: Lamp, path: readonly P3[], w: (k: number) => number, a: number): void =>
{
    const e = path[path.length - 1] as P3, d = path[path.length - 3] as P3, l = Math.hypot(e[0] - d[0], e[1] - d[1]) || 1, u = (e[0] - d[0]) / l, v = (e[1] - d[1]) / l, k = w(1) / 0.049;
    f.prop("fringe", [e[0] + u * 0.062 * k, e[1] + v * 0.062 * k, e[2], 1], Math.atan2(v, u) * 180 / Math.PI + 90, k, { a }); f.cloth("knit", path, w, a);
};

export const NOEL: Cast = {
    parts: [
        ["tail-b", { on: LOW, when: free }],
        ["tail-a", { on: LONG }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.4 }],
        ...Array.from({ length: 9 }, (_, i): [string, Fix] => [FACE[i % 5] as string, { on: FAN(i), when: shown(i) }]),
        ["hand-b", { on: "handL" }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.4 }],
        ["coat-b", { on: COAT }],
        ["coat-r", { on: { from: "hip", a: [640, 450], b: [664, 670], points: 3, stiff: 200, drag: 8, wind: 30, flutter: 0.5, limit: 10, push: ["fL", 0.25], flat: true } }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["waist", { on: "hip" }],
        ["coat-f", { on: COAT }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["tab", { on: FRONT }],
        ["strap", { on: STRAP, when: pulled }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.4 }],
        ["head", { on: "head", when: worn }],
        ["lids", { on: "head", when: worn }],
        ["bare", { on: "head", when: slip }],
        ["lids-g", { on: "head", when: q => slip(q) && (q.shut ?? 0) > 0.5 }],
        ["specs", { on: { free: "specs", at: [622, 148], from: "head" }, when: slip }],
        ["collar", { on: "body" }],
        ["scarf", { on: "body", fabric: 0.4 }],
        ["pocket", { on: "handR", when: still }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.3, when: still }],
        ["card-a", { on: PICK, when: q => held(q) && (q.cr_f ?? 1) >= 0 }],
        [BACK, { on: PICK, when: q => held(q) && (q.cr_f ?? 1) < 0 }],
        ["hand-r", { on: "handR", as: "R2", when: out }],
        ["fore-r", { on: "R", as: "R2", seg: 1, fabric: 0.3, when: out }],
    ],
    tall: [84, 354],
    round: { arm: 11, leg: 20, foot: 9 },
    marks: { eye: [613, 148] },
    sway: { hx: [0, 0, 0.4], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-0.9, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 0.9, -0.4], Lu: [0, 0.8, 0], Lf: [0, -1, 0], Lh: [0, 0.8, 0] },
    // 勝負の目：赤く光る眼鏡（red）と、札にうつした赤い光（fr）
    always: (f, b) =>
    {
        const red = b.now.red ?? 0, heat = b.now.fr ?? 0, e = b.mark("eye"), h = b.hand("L", 0.05, 0.08);
        if (red > 0.02) { f.glow([e[0], e[1], 0.7, 1], 0.055, HEART, red * 0.6); f.dash([e[0], e[1], 0.7, 1], [e[0] - 0.2, e[1] + 0.03, 0.7, 1], 0.009, 0.001, C.ember, red * 0.75); }
        if (heat > 0.02) f.glow([h[0], h[1], -0.2, 1], 0.27, HEART, heat);
    },
    acts: {
        // 札を1枚、投げる：扇から1枚ぬいて、手首でピッと投げる。札はするどく回りながら飛んで、敵に当たる
        attack: { wide: true,
            shake: [{ t: 0.35, px: 2, sec: 0.16 }],
            hits: [[0.35, [1.54, 1.1], 1.3, C.gold]],
            light: f =>
            {
                const k = f.k(0.255, 0.35), p: P3 = [0.6 + 0.92 * k, 1.3 - 0.19 * k, 0.55];
                if (k <= 0 || k >= 1) return;
                f.dash([p[0] - 0.02, p[1], 0.5], [p[0] - 0.55 * k, p[1] + 0.1 * k, 0.5], 0.03, 0.002, C.core, 0.8, false, 6); fly(f, 4, p, f.t * 1900, 1.25);
            } },
        // 札のあらし：札を大きな扇に広げ、腕をひとふり。9枚の札がいっせいに飛び、上から下から敵へおそいかかる
        magic: { wide: true,
            shake: [{ t: 0.92, px: 4, sec: 0.21 }],
            hits: [[0.58, [1.84, 1.44], 0.75, C.cream], [0.64, [1.9, 1.32], 0.75, C.cream], [0.7, [1.84, 1.2], 0.75, C.cream], [0.76, [1.9, 1.08], 0.75, C.cream], [0.83, [1.84, 0.96], 0.75, C.cream], [0.92, [1.9, 0.84], 1.6, LUCK]],
            light: f =>
            {
                for (let i = 0; i < 9; i++)
                {
                    const k = f.k(0.37, [0.58, 0.64, 0.7, 0.76, 0.83, 0.92, 0.67, 0.79, 0.88][i] as number), h = (i - 4) * 0.16;
                    if (k <= 0 || k >= 1) continue;
                    const at = (u: number): P3 => [0.74 + 1.1 * u, 1.24 + (0.16 - i * 0.09) * u + h * Math.sin(u * Math.PI) * 1.9, 0.5 + i * 0.006];
                    for (let j = 1; j < 5; j++) f.glow(at(Math.max(0, k - j * 0.05)), 0.07 * (1 - j / 6), C.cream, 0.6 * (1 - j / 5), false);
                    fly(f, i, at(k), f.t * 900 + i * 50, 1.1, f.t * 9 + i);
                }
            } },
        // マフラーで、受け流す：長いマフラーのはしをつかんで、体の前でくるりと回す。攻撃は布にすべって、上へそれていく
        guard: { light: f =>
            {
                const T = f.t, a = f.on(0.05, 0.66, 0.16), c: P3 = [0.56, 1.06, 0.35, 1], k = f.k(0.27, 0.56);
                if (T >= 0.27 && k < 1) { const q: P3 = [0.92 - 0.06 * k + 0.55 * k * k, 1.1 + 1.15 * k, 0.5]; f.moon(q, 0.3, 180 - 95 * k, 130, 0.11, C.ember, 1 - k, { add: false }); f.glow(q, 0.26, C.ember, 0.7 * (1 - k)); }
                if (a > 0.02)
                {
                    const R = 0.5 * (0.55 + 0.45 * f.k(0.05, 0.16)) * (0.75 + 0.25 * a), s = -T * 21;
                    spun(f, Array.from({ length: 31 }, (_, i): P3 => { const u = i / 30, w = s + u * 6.9, r = R * (0.42 + 0.58 * u); return [c[0] + Math.cos(w) * r * 0.62, c[1] + Math.sin(w) * r, 0.45, 1]; }), u => 0.062 * (1 - 0.25 * u), Math.min(1, a * 1.6));
                    f.ring([c[0], c[1], 0.55, 1], R * 1.05, 0.012, C.mint, a * 0.8, { rx: 0.62, add: false });
                }
                f.star(0.27, [0.88, 1.08, 0.6], 1.1, C.mint);
            } },
        // 眼鏡が、飛びそうになる：はずみで眼鏡がぽんとうき上がる。あわてて手で押さえ、くいっとかけ直す
        damage: { light: (f, b) => { f.star(0.05, b.at(0.14, 1.18, 0.5), 1.1, C.hurt); f.twinkle(b.mark("eye"), 0.04, C.white, f.on(0.88, 1.12, 0.3), 20); } },
        // 1枚引いて、にやり：札の扇を持って、胸を張って立つ。ときどき1枚引いて、そっと絵がらを見て、にやりと笑う
        idle: { light: (f, b) => { const t = f.t % 7; f.twinkle(b.mark("eye"), 0.036, C.white, t > 3.4 && t < 3.8 ? Math.sin((t - 3.4) / 0.4 * Math.PI) : 0, 20); } },
        // 全てを賭ける：胸の中の赤い光（自分の体力）を、札にうつす。目が赤く光って人が変わったようになり、札をつきつけると、敵が大爆発する
        special: { wide: true,
            shake: [{ t: 0.66, px: 2, sec: 0.17 }, { t: 1.2, px: 10, sec: 0.36 }],
            hits: [[1.2, [1.9, 1.08], 2.8, C.ember]],
            light: (f, b) =>
            {
                const T = f.t, g = f.on(0.16, 0.62, 0.25), k = f.k(1.04, 1.2), q = f.k(1.2, 1.95);
                if (g > 0) { const u = f.k(0.46, 0.62), c = b.chest(0.12, 0), h = b.hand("L", 0.05, 0.08), p: P3 = [lerp(c, h, u)[0], lerp(c, h, u)[1], 0.5, 1]; f.glow(p, 0.24 + 0.04 * Math.sin(T * 22), HEART, g, false); f.flame(p, 0.062, HEART, g, 3); }
                f.shock(0.66, 0.45, b.at(0.05, 1, -0.4), 1.3, HEART); f.aura(HEART, f.on(0.62, 1.95, 0.12) * 0.9, 0.62, 1.6, b.hip()[0]);
                if (k > 0 && k < 1) { const p: P3 = [0.92 + 0.98 * k, 1.2 - 0.1 * k, 0.5]; f.wave(1.04, 1.2, [0.92, 1.2, -0.1], [1.9, 1.1, -0.1], 0.52, C.ember, 0.18, 1); f.glow([p[0], p[1], -0.1], 0.34, HEART, 0.9, false); fly(f, 4, p, 8, 1.9); }
                if (q > 0 && q < 1) { f.glow([1.92, 1, 0.3], 1.1 * (0.5 + q), C.hurt, (1 - q) * 0.95, false); f.smoke([1.94, 0.95 + 0.25 * q, 0.4], 0.34 + 0.5 * q, C.brick, (1 - q) * 0.8, 9, 11); f.motes([1.92, 1.02, 0.5], 18, 0.15, 1.2, q, C.gold, 0.035, 3); }
                f.shock(1.2, 0.55, [1.92, 1.05, 0.5], 1.5, C.ember); f.shock(1.28, 0.55, [1.92, 1.05, 0.5], 1.1, LUCK); f.crack(1.2, 1.96, 1.2);
            } },
        // 前に倒れ、最後の1枚をめくる：札がばらばらと散らばり、ひざから前へ、ばたりと倒れる。目の前に残った1枚に手をのばし、体を起こしてめくる。絵がらが光り、不敵に笑って立ち上がる
        revive: { shake: [{ t: 0.64, px: 3, sec: 0.19 }],
            light: (f, b) =>
            {
                const T = f.t, s = b.s, last: P3 = [0.8 * s, 0.03, 0.34, 1], drop = f.k(0.12, 0.6);
                f.star(0.06, b.at(0.14, 1.18, 0.5), 1.1, C.hurt); f.dust(0.46, 0, 0.8); f.dust(0.64, 0.45, 1.1);
                for (let i = 0; i < 4; i++)
                {
                    const t0 = 0.1 + i * 0.03, k = f.k(t0, t0 + 0.46), [x, z] = [[-0.62, 0.42], [1.02, -0.05], [-0.3, 0.6], [1.2, 0.38]][i] as [number, number];
                    if (T < t0 || T > 3.13) continue;
                    if (k < 1) fly(f, i, f.arc([0.4 * s, 1.24 * s, 0.3], [x, 0.03, z], 0.35, k), T * 700 + i * 90, 1, T * 8 + i); else lying(f, FACE[i] as string, x, z, [8, -5, -12, 14][i] as number);
                }
                if (T > 0.12 && T < 1.56) { if (drop < 1) fly(f, 4, f.arc([0.42 * s, 1.24 * s, 0.3], last, 0.28, drop), T * 600, 1, T * 7); else { f.glow([last[0], 0.05, 0.3, 1], 0.2, HEART, 0.3 + 0.14 * Math.sin(T * 8), false, 0.4); lying(f, BACK, last[0], 0.34, 4); f.twinkle([last[0] + 0.05, 0.09, 0.5, 1], 0.07, C.cream, 0.45 + 0.45 * Math.sin(T * 7 - 1), 20); } }      // 光は床にうすく（変更前は、丸い光 0.5＋0.3。暗い部屋では、血のように見えた）。札を、白くきらっとさせる
                else if (T >= 1.56 && T < 3.19) { const c = b.thing(BACK), open = T > 2.06; f.glow([c[0], c[1], -0.1, 1], 0.3, open ? LUCK : HEART, f.on(1.9, 3.23, 0.15) * 0.95, false); f.twinkle([c[0] + 0.05, c[1] + 0.06, 0.7, 1], 0.1, C.cream, f.on(2.12, 2.48, 0.3), 20); }
                f.revive(2.06, 3.18, C.blush, 0);
            } },
//OWN// attack
//OWN// magic
//OWN// guard
//OWN// damage
//OWN// idle
//OWN// special
//OWN// revive
//ACTS//
    },
};
