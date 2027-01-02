// カルロの蘇生：骨がばらばらに飛び散り、邪悪な力で浮き上がって、足から順に組み上がる。散らばり方と順番は、マネキン（all20/src/bones.mjs）と同じ。
// 骨の部品（b-<名前>。体から離れて動く物）の、骨だけの絵からのずれ（_x・_y）と向き（_a）を作る。書き方は <id>.json の pieces＝{ 名前: [回るときの軸, 体に近いはし（頭は、てっぺん）, 関節に合わせる場所（書かなければ、軸）] }（骨だけの絵の画素）
import { RISE, SNAP } from "../pose-guides/all20/src/moves/common.mjs";
import { add, clamp, mix, near, rot, smooth, sub, way } from "../../src/client/bones.ts";

/** 床に散らばった場所（m）：[x, 高さ, 手前へのずれ, 体に近いはしの向き（90＝上）, 飛ぶ山の高さ, 回る数, 遅れ, 床に着くまでの秒] */
const PILE = {
  skull: [.70, .108, .46, 122, .50, -1, .00, .46], ribs: [-.06, .235, .20, 24, .20, 0, .04, .34], pelvis: [.24, .15, .34, 62, .14, 0, .06, .30],
  uaR: [-.50, .050, .44, 12, .40, -1, .01, .42], faR: [.42, .050, .60, -8, .46, 1, .00, .46], haR: [.96, .040, .30, 6, .56, 1, .00, .52], uaL: [-.30, .19, .10, 146, .42, -1, .02, .42], faL: [.02, .050, .64, 172, .44, 1, .01, .46], haL: [-.84, .040, .36, 174, .60, -2, .00, .54],
  thR: [-.70, .055, .16, 8, .22, -1, .06, .38], snR: [.56, .11, .16, 152, .18, 1, .07, .36], ftR: [-1.04, .058, .24, 74, .26, -1, .07, .42], thL: [.20, .20, .02, 38, .20, 1, .06, .34], snL: [-.30, .055, .60, -6, .18, -1, .08, .38], ftL: [1.10, .058, .14, 100, .30, 1, .07, .44],
};
const DEG = 180 / Math.PI, JAW = 16;               // JAW＝口を開けきったときの、あごの向き（度）

/** 体の骨の、いまの場所と向き。o＝動きの数字、p＝関節（bake.mjs の pose が付ける joints）、lie＝骨だけの絵での、骨の向き（軸から、体に近いはしへ） */
const spots = (o, lie) => {
  const p = o.joints, turn = (q, a, id) => [q, a - lie[id]], q = { ribs: turn(mix(p.hip, p.neck, .68), way(sub(p.neck, p.hip)), "ribs"), pelvis: [p.hip, o.pa], skull: [p.skull, o.ca + o.ha] };
  for (const k of ["R", "L"]) { const [s, e, w] = p[k], [h, n, a] = p["f" + k], bar = (x, y, id) => turn(mix(x, y, .5), way(sub(x, y)), id); for (const [id, v] of [["ua", bar(s, e, "ua" + k)], ["fa", bar(e, w, "fa" + k)], ["ha", turn(w, o[k + "a"] + 180, "ha" + k)], ["th", bar(h, n, "th" + k)], ["sn", bar(n, a, "sn" + k)], ["ft", [a, o["f" + k + "a"]]]]) q[id + k] = v; }
  return q;
};

/** t 秒の、骨ぜんぶの数字。b＝動きの bones（out＝散る秒、up＝浮き始める秒、dress＝[服が着せられる始め, 終わり]）、from・to＝散る瞬間と、組み上がる先の、体の数字、jaw＝口の開き */
export function pieces(def, b, t, { from, to, jaw = 0, at, world, per }) {
  const lie = Object.fromEntries(Object.entries(def.pieces).filter(q => q[1][1]).map(([id, [c, tip]]) => [id, way(sub(tip, c))])), A = spots(from, lie), B = spots(to, lie), out = { bn: t >= b.out && t < b.dress[1] ? 1 : 0, dress: smooth((t - b.dress[0]) / (b.dress[1] - b.dress[0])) }; let i = 0;
  out.heap = out.bn && !out.dress ? clamp((t - b.out) / .34) ** 2 : 0;
  for (const id of Object.keys(PILE)) {
    const [x, y, z, up, h, n, late, dur] = PILE[id], [c, , hold = c] = def.pieces[id].map(at), seed = i++, floor = world([x, y - .1 * z]), hop = world([x - (x > 0 ? .13 : -.13), y - .1 * z]), own = q => [add(q[id][0], rot(sub(c, hold), q[id][1])), near(q[id][1], 0)], [p0, a0] = own(A), [p1, a1] = own(B);
    const k = clamp((t - b.out - late) / dur), g = t - b.out - late - dur; let a = a0 + near(-up - lie[id] - a0, 0) * smooth(k) - n * 360 * (1 - k), p;
    if (k < 1) p = add(mix(p0, hop, k), [0, -1], (hop[1] - p0[1]) * (k - k * k) + 4 * h * per * k * (1 - k));
    else { const e = clamp(g / .17); p = add(mix(hop, floor, e), [0, -1], .3 * h * per * e * (1 - e)); if (id === "skull") a -= ((1 - clamp(g / .62)) ** 2 * .9 + Math.exp(-g * 3.2) * Math.sin(g * 11) * .34) * DEG; }      // 頭は、床で少しころがる
    // 邪悪な力で浮き上がり、うずを巻いて、元の場所へはまる
    const lift = smooth((t - b.up - seed % 5 * .02) / .3); p = add(p, [0, -per], lift * (.1 + .05 * Math.sin(seed * 2.3) + .016 * Math.sin(t * 13 + seed * 2))); a -= lift * .1 * Math.sin(t * 11 + seed) * DEG;
    const s0 = b.up + RISE[id], e = clamp((t - s0) / (SNAP(id) - RISE[id]));
    if (e > 0) { const u = smooth(e), w = Math.sin(u * Math.PI) * per, ph = seed * 1.9 + u * 4.6; p = add(mix(p, p1, u), [Math.cos(ph) * .24 * w, -(id === "skull" ? .22 : .1) * w]); a += near(a1 - a, 0) * u - (seed % 2 ? 360 : -360) * (id === "ribs" || id === "pelvis" ? 0 : 1) * (1 - u); }
    Object.assign(out, { [`b-${id}_x`]: p[0] - c[0], [`b-${id}_y`]: p[1] - c[1], [`b-${id}_a`]: a });
    if (id === "skull") { const j = at(def.pieces.jaw[0]), q = add(p, rot(sub(j, c), a)); Object.assign(out, { "b-jaw_x": q[0] - j[0], "b-jaw_y": q[1] - j[1], "b-jaw_a": a + jaw * JAW }); }
  }
  return out;
}
