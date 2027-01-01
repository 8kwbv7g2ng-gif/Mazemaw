// マネキンの動き（Tools/pose-guides/all20）を、決まった立ち絵の骨に写して、ゲームが読む数字（src/client/art/puppet/<id>_moves.json）にする
// 使い方：node Tools/puppet/bake.mjs kiri,noa   （名前を書かなければ、<id>.json がある人の全部。1人1秒ほど。Node 22 以上）
//         TRIAL=<場所> node Tools/puppet/bake.mjs kiri   （選んでもらっている間の案を、ゲームの外へ書き出す。見るときは Tools/puppet/film/film.mjs も同じ TRIAL で）
//
// 考え方
// ・構え＝立ち絵そのまま。マネキンの構えと立ち絵の形のちがいは、構えに近いほど立ち絵へ、離れるほどマネキンへ寄せて消す
// ・腕と足は、向きも長さもマネキンを横から見たとおり（手前や奥へ向けた腕は、短く見える）。体の大きさは、その人の立ち絵のもの
// ・手が触る物（頭・もう一方の手の持ち物・床）には、体つきがちがっても、ちゃんと届かせる
// 出力の座標は、立ち絵と同じ 260×380 の枠（y は下が＋）。角度は度で、＋が時計回り。息づかいは入れない（ゲームの側で、いつも足す）
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL } from "../pose-guides/all20/src/all.mjs";
import { LEN, TIPS, clip, joints, sample, v as V3 } from "../pose-guides/all20/src/body.mjs";
import { EXTRA } from "./extras.mjs";
import { pieces } from "./pieces.mjs";
import { add, clamp, follow, joint, len, locate, mix, near, rot, smooth, spine, sub, way } from "../../src/client/bones.ts";

const HERE = dirname(fileURLToPath(import.meta.url)), ART = join(HERE, "../../src/client/art/puppet");
const TRIAL = process.env.TRIAL;                   // 選んでもらっている間の案（<id>.json の trial）も入れて、ここに書いた場所へ書き出す。ゲームの数字は変えない
const CM = 1.757, FLOOR = 354;                     // 身長1cmぶんの枠の値と、足の裏の高さ（Tools/draw-stand/game.json と同じ）
const FPS = 120, CLOSE = 0.24;                     // 計算する細かさと、「構えに近い」とみなす、手や足の離れ方（m）
const REACH = 1.15;                                // 踏みこみで足が届かないとき、足をどこまでのばすか（変更前 1.08。うしろの足が、床から8cmほど浮いていた）
const LOOSE = { place: 0.15, turn: 0.4, part: 0.004 };      // 間引いてよいずれ（場所・角度・割合）
const unit = deg => rot([1, 0], deg), flat = a => [a[0], -a[1]];        // flat＝マネキンの向き（y が上）を、枠の向き（y が下）に
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
// <id>.json：scale・at・bones（立ち絵の関節。画素）、grip（持ち物と手のつながり）、wrist（手首が曲がる限度の角度。書かない人は60度まで）、arm（腕の長さの画素。立ち絵の腕が短く見えているとき）、flip（軸まわりに返す刃）、shield（盾の、はばの変わり方）、thick（寝たときに、体の厚みの分だけ持ち上げる）、turn（ふり返る人。顔の絵を左右に返す）、depth（手の奥行きも出す）、moves（当たる秒など。keys＝その人だけの項目 { 名前: [[秒, 値], …] }）
/** 腕や足が曲がっている側（−1〜1）。まっすぐに近いときは 0 に近づけて、向きが入れかわる瞬間に、ひじやひざが飛ばないようにする */
const bent = (a, b) => clamp(-cross(a, b) / Math.max(1e-6, len(a) * len(b)) / 0.16, -1, 1);

/** 腕や足が、どれだけ折りたたまれているか（0〜1）。折りたたんだ腕は、根元と先がほとんど同じ所に来て、ひじがどちら側かを計算で決めると裏返るので、マネキンのひじの向きを、そのまま使う */
const folded = (a, b, long) => smooth((0.72 - len(sub(b, a)) / long) / 0.34);

/** その人だけの項目（<id>.json の moves の keys）の、sec 秒の値。始めのこまより前は 0、終わりのこまよりあとは最後の値。書いていない項目は undefined */
const keyed = (own, k, sec) => {
  const keys = own.keys?.[k]; if (!keys) return undefined;
  const j = keys.findIndex(q => q[0] > sec), a = keys[Math.max(0, (j < 0 ? keys.length : j) - 1)], b = keys[j < 0 ? keys.length - 1 : j];
  return sec < a[0] ? 0 : a === b ? a[1] : a[1] + (b[1] - a[1]) * smooth((sec - a[0]) / (b[0] - a[0]));
};

export function bakeOne(id) {
  const def = JSON.parse(readFileSync(join(HERE, id + ".json"), "utf8")); if (TRIAL) Object.assign(def.moves, def.trial);
  const C = ALL.find(c => c.id === id), at = q => [def.at[0] + q[0] * def.scale, def.at[1] + q[1] * def.scale];
  const per = CM * 100 * C.cm / 170, bone = def.bones, [hip0, neck0, pivot0, skull0] = ["hip", "neck", "pivot", "skull"].map(k => at(bone[k])), back0 = sub(neck0, hip0);      // per＝マネキンの1m が、枠でいくつか
  const S = sample(clip(C, C.stand, [[0, "", {}], [1, "", {}]]), 0), J0 = joints(S, C), hipK = (FLOOR - hip0[1]) / (J0.hip[1] * per), line0 = spine(hip0, neck0, back0, 0, 0);
  const up = J => { const f = flat(J.up), l = len(f) || 1; return [f[0] / l, f[1] / l]; }, up0 = up(J0), main = C.main ?? "R", off = main === "R" ? "L" : "R";
  /** 胸から見た場所（前へ、上へ。m） */
  const inChest = (J, p) => { const o = flat(V3.sub(p, J.chest)), a = up(J), f = [-a[1], a[0]]; return [o[0] * f[0] + o[1] * f[1], o[0] * a[0] + o[1] * a[1]]; };
  const world = p => [hip0[0] + (p[0] - J0.hip[0]) * per, FLOOR - p[1] * per];
  const arm0 = Object.fromEntries(["R", "L"].map(k => {
    const [s, e, w, g] = bone[k].map(at), uv = flat(V3.sub(J0["el" + k], J0["sh" + k])), fv = flat(V3.sub(J0["ha" + k], J0["el" + k])), own = def.arm?.[k]?.map(q => q * def.scale);
    const lu = own?.[0] ?? len(sub(e, s)) / clamp(len(uv) / LEN.upper, 0.72, 1), lf = own?.[1] ?? len(sub(g, e)) / clamp(len(fv) / LEN.fore, 0.72, 1), hand = way(sub(g, w)), pd = S["pd" + k];
    // e1・g1＝マネキンの向きのまま、この人の腕の長さでたどった、ひじと手。立ち絵とのずれ（fix）を、構えに近いときだけ足す
    const e1 = add(s, uv, lu / LEN.upper), g1 = add(e1, fv, lf / LEN.fore);
    return [k, { s, e, w, g, lu, lf, hold: len(sub(g, w)), hand, wrist: near(hand - way(sub(g, e)), 0), chest: inChest(J0, J0["sh" + k]), spot: locate(line0, s), fix: { e: sub(e, e1), g: sub(g, g1) }, point: pd && S["pt" + k] ? near(hand - way(flat(pd)), 0) : 0 }];
  }));
  // 手の絵が替わる腕（キリの奥の手：印を結ぶ手 ⇔ クナイを持つ手）。alt＝{ 腕: [持つときの関節の名前, 印の項目（1なら、持っていない）] }。3つ目に 1 を書くと逆で、印が 1 のときにその手になる（ヴィオの、指さす手）。印は、マネキンの項目か、その動きの keys。away と書くと、手が構えの場所から 3cm より離れている間（ノエルの、ポケットから出した手。Rout・Lout に書き出す）
  const other = Object.fromEntries(Object.entries(def.alt ?? {}).map(([k, [name, flag, when]]) => { const [, e, w, g] = bone[name].map(at), hand = way(sub(g, w)); return [k, { flag, when, hand, wrist: near(hand - way(sub(g, e)), 0) }]; }));
  const leg0 = Object.fromEntries([["fR", "R"], ["fL", "L"]].map(([k, s]) => {
    const [h, n, a, toe] = bone[k].map(at), tv = flat(V3.sub(J0["kn" + s], J0["hj" + s])), sv = flat(V3.sub(J0["an" + s], J0["kn" + s])), lt = len(sub(n, h)) / clamp(len(tv) / LEN.thigh, 0.85, 1), ls = len(sub(a, n)) / clamp(len(sv) / LEN.shin, 0.85, 1);
    return [k, { h, n, a, toe, lt, ls, an: J0["an" + s], tv, sv, hj: flat(V3.sub(J0["hj" + s], J0.hip)), fix: sub(n, joint(h, a, len(tv) / LEN.thigh * lt, len(sv) / LEN.shin * ls, bent(tv, sv), REACH)) }];
  }));
  const things = [["item", main, "a", "az"], ["item2", off, "b", "bz"]].map(([n, k, a, z]) => ({ n, k, a, z, rest: bone[n] && way(sub(at(bone[n][1]), at(bone[n][0]))), grip: def.grip?.[n] ?? "wrist", seen: !(S[n === "item" ? "hide" : "hide2"] > 0.5),
    slip: def.handle?.[n] && sub(at(bone[n][0]), at(def.handle[n])) }));      // seen＝構えで見えているか、slip＝柄のはしから、にぎる所まで（柄が刃に対して曲がっている物だけ）

  /** 1つの瞬間：マネキンの姿勢 Q と関節 J → 枠での関節。own＝動きごとの書き足し（<id>.json の moves）、sec＝動きの何秒か */
  function pose(Q, J, own = {}, sec = 0) {
    const lie = smooth((Math.abs(Q.lean) - 45) / 35), ca = near(way(up(J)) - way(up0), 0), pa = ca * (0.35 + 0.65 * lie), o = { hx: hip0[0] + (J.hip[0] - J0.hip[0]) * per, hy: FLOOR - J.hip[1] * per * hipK, pa, ca };
    // ひざをつくときは、足の長さがちがっても、ひざがちゃんと床に着くように、腰の高さを直す。kneel＝どれだけ、ひざをついているか（0〜1）
    const kneel = Object.fromEntries(["R", "L"].map(s => [s, smooth((0.24 - J["kn" + s][1]) / 0.12) * (1 - lie)])), knee = s => add([0, o.hy], rot(sub(leg0["f" + s].h, hip0), pa))[1] + flat(V3.sub(J["kn" + s], J["hj" + s]))[1] / LEN.thigh * leg0["f" + s].lt, down = kneel.R >= kneel.L ? "R" : "L";
    o.hy += (FLOOR - J["kn" + down][1] * per - knee(down)) * kneel[down] - (def.thick ?? 0) * lie; const hip = [o.hx, o.hy];
    o.long = len(flat(J.up)) / len(flat(J0.up)); const neck = add(hip, rot(back0, (pa + ca) / 2), o.long), line = spine(hip, neck, back0, pa, ca), turn = Q.hy % 360;
    // 頭：うつむき・かしげ。うしろを向いているときは、うつむく向きが逆になる
    o.ha = (Q.hp - S.hp) * (turn > 180 || turn < 0 ? -1 : 1) + Q.hr * 0.4; o.jx = Q.hx * per; o.jy = -Q.hz2 * per; o.ox = (Q.ox ?? 0) * per; o.oy = -(Q.oy ?? 0) * per;
    // 顔の向き：ふり返るときは、頭の絵を左右に返す。真正面を通る瞬間に、紙を裏返したように細くならないよう、はばは6割までにして、まばたきで隠す
    if (def.turn) { const q = Math.sin(Q.hy * Math.PI / 180) / Math.sin(S.hy * Math.PI / 180); o.hf = (q < 0 ? -1 : 1) * (0.6 + 0.4 * Math.min(1, Math.abs(q))); o.blink = Math.abs(q) < 0.45 ? 1 : 0; }
    const pivot = add(neck, rot(sub(pivot0, neck0), ca)), skull = add(add(pivot, rot(sub(skull0, pivot0), o.ha)), [o.jx, o.jy]), ax = rot(up0, ca), front = [-ax[1], ax[0]], arm = {};
    for (const k of [main, off]) {
      const q = arm0[k], c = inChest(J, J["sh" + k]), ds = add([front[0] * (c[0] - q.chest[0]) * per * 0.8, front[1] * (c[0] - q.chest[0]) * per * 0.8], ax, (c[1] - q.chest[1]) * per * 0.8), s = add(follow(line, q.spot), ds); o[k + "sx"] = ds[0]; o[k + "sy"] = ds[1];
      const uv = flat(V3.sub(J["el" + k], J["sh" + k])), fv = flat(V3.sub(J["ha" + k], J["el" + k])), far = V3.len(V3.sub(V3.sub(J["ha" + k], J["sh" + k]), V3.sub(J0["ha" + k], J0["sh" + k]))), bend = V3.len(V3.sub(V3.sub(J["el" + k], J["sh" + k]), V3.sub(J0["el" + k], J0["sh" + k])));
      const same = Math.exp(-((Math.hypot(far, bend) / CLOSE) ** 2)), e = add(add(s, uv, q.lu / LEN.upper), rot(q.fix.e, ca * 0.5), same); let g = add(add(add(s, uv, q.lu / LEN.upper), fv, q.lf / LEN.fore), rot(q.fix.g, ca * 0.5), same);
      const face = smooth((0.34 - V3.len(V3.sub(J["ha" + k], J.head))) / 0.16) * (1 - same); if (face) g = mix(g, add(skull, flat(V3.sub(J["ha" + k], J.head)), per), face);      // 顔や帽子をさわる手
      if (Q[k + "w"] || def.reach?.[k]) g = mix(g, world(J["ha" + k]), Math.max(Q[k + "w"] ?? 0, def.reach?.[k] ?? 0) * (1 - same));                                                                                                   // 床などに置いた手
      arm[k] = { s, e, g, uv, fv, same };
    }
    // 両手が近いとき（十字に組む・印を結ぶなど）は、手と手の間を、マネキンと同じにする。腕の長さや肩の場所がちがっても、武器がきちんと重なる
    const gap = V3.sub(J["ha" + off], J["ha" + main]), close = smooth((0.46 - V3.len(gap)) / 0.18) * (1 - Math.min(arm[main].same, arm[off].same));
    if (close) { const miss = sub(flat(gap).map(q => q * per), sub(arm[off].g, arm[main].g)); arm[main].g = add(arm[main].g, miss, -close / 2); arm[off].g = add(arm[off].g, miss, close / 2); }
    // 持ち物の向き。構えに近いほど、立ち絵の向きへ
    const tilt = {}; for (const { n, k, a, z, rest, seen } of things) { tilt[n] = -Q[a] + (rest === undefined || !seen ? 0 : near(rest + S[a], 0) * arm[k].same); o[n + "k"] = Math.max(0.12, Math.cos(Q[z] * Math.PI / 180)) / Math.max(0.12, Math.cos(S[z] * Math.PI / 180));
      if (def.shield?.[n]) {      // 盾：面の向きで、はばと、とがった方の向きが変わる。はばは、絵に描いた見え方の [何倍, 何倍] まで
        const [d, q, q0, d0] = n === "item" ? [J.dir, J.side, J0.side, J0.dir] : [J.dir2, J.side2, J0.side2, J0.dir2], [lo, hi] = own.shield ?? def.shield[n]; o[n + "f"] = (cross(d, q) * cross(d0, q0) < 0 ? -1 : 1) * clamp(Math.abs(q[2] / q0[2]), lo, hi); }
      if (def.flip?.includes(n)) { const r = n === "item" ? "f" : "bf", c = Math.cos(Q[r] * Math.PI / 180) / Math.cos(S[r] * Math.PI / 180); o[n + "f"] = Math.sign(c || 1) * Math.max(0.14, Math.min(1, Math.abs(c))); } }      // 軸まわりに返す刃（大鎌）は、軸をはさんで裏返る。真横を向く瞬間も、消えない太さを残す
    for (const h of own.hands ?? []) {      // 手の置き直し：持ち物の絵が替わる瞬間に、手を体のうしろへ隠すなど。at＝腰からの場所、a＝持ち物の向き、t＝[動かし始め, 着く, 離れ始め, 戻る]
      const [t0, t1, t2, t3] = h.t, w = smooth(sec < t1 ? (sec - t0) / (t1 - t0) : (t3 - sec) / (t3 - t2)), n = things.find(q => q.k === h.hand)?.n; if (w <= 0) continue;
      arm[h.hand].g = mix(arm[h.hand].g, add(hip, rot(h.at, pa)), w); arm[h.hand].same *= 1 - w; if (h.a !== undefined && n) tilt[n] = near(tilt[n], h.a) + (h.a - near(tilt[n], h.a)) * w;
    }
    if (Q.o2 > 0 && bone.item) arm[off].g = mix(arm[off].g, add(arm[main].g, unit(tilt.item), Q.og * (def.og ?? 1) * per * (def.long ?? 1) * o.itemk), Q.o2 * (1 - arm[off].same));             // もう一方の手も、同じ物をにぎる
    for (const k of [main, off]) {
      const r = arm[k], o2 = other[k], away = o2?.flag === "away", mark = away ? r.same < 0.985 : (Q[o2?.flag] ?? keyed(own, o2?.flag, sec) ?? 0) > 0.5, q = o2 && mark === !!o2.when ? { ...arm0[k], ...o2 } : arm0[k], l1 = Math.max(0.25, len(r.uv) / LEN.upper) * q.lu, l2 = Math.max(0.25, len(r.fv) / LEN.fore) * q.lf, side = bent(r.uv, r.fv), keep = Math.max(r.same, folded(r.s, r.g, l1 + l2)), e0 = mix(joint(r.s, r.g, l1, l2, side), r.e, keep), natural = way(sub(r.g, e0)) + q.wrist;
      let hand = natural; const pt = clamp(Q["pt" + k] ?? 0), pd = Q["pd" + k]; if (pt && pd) hand += clamp(near(way(flat(pd)) + q.point - natural, 0), -75, 75) * pt;
      const thing = things.find(h => h.k === k && h.rest !== undefined), held = thing && !(Q[thing.n === "item" ? "hide" : "hide2"] > 0.5) && !(Q[thing.n === "item" ? "d" : "bd"] > 0.5) || (Q.o2 > 0.5 && k === off && things[0].rest !== undefined && def.grip?.both);
      // fixed＝手と持ち物が、いつもいっしょに回る、wrist＝手首は60度まで、roll＝持ち物を指で回す（手は、手首のひねりだけ）
      if (held && thing) { const want = near(q.hand + tilt[thing.n] - thing.rest, natural), grip = own.grip ?? thing.grip; if (grip === "fixed") hand = want; else if (grip === "wrist") { const most = def.wrist; hand = natural + (most ? most * Math.tanh((want - natural) / most) : clamp(want - natural, -60, 60)); } else if (grip === "roll") hand = natural + 40 * Math.sin((want - natural) * Math.PI / 180); }
      const hold = q.hold, w = add(r.g, unit(hand), -hold), e = mix(mix(joint(r.s, w, l1, Math.max(4, l2 - hold), side), e0, 0.5), e0, keep);
      Object.assign(o, { [k + "ex"]: e[0], [k + "ey"]: e[1], [k + "wx"]: w[0], [k + "wy"]: w[1], [k + "a"]: hand }, away ? { [k + "out"]: +mark } : {}); if (def.depth) o[k + "z"] = J["ha" + k][2];
    }
    for (const [{ n, k, slip, rest }, s, d, D] of [[things[0], Q.s, Q.d, Q.D], [things[1], Q.bs, Q.bd, Q.B]]) {
      const hand = [o[k + "wx"], o[k + "wy"]], g = add(hand, unit(o[k + "a"]), arm0[k].hold), slid = slip && s < 0 ? rot(slip, tilt[n] - rest).map(v => v * Math.min(1, -s * per / len(slip))) : unit(tilt[n]).map(v => v * -s * per), p = sub(mix(add(arm[k].g, slid), world(D), clamp(d)), g); o[n + "a"] = tilt[n]; o[n + "x"] = p[0]; o[n + "y"] = p[1]; }      // 場所は、手のひらからのずれ
    const seen = { hip, neck, skull, ...Object.fromEntries([main, off].map(k => [k, [arm[k].s, [o[k + "ex"], o[k + "ey"]], [o[k + "wx"], o[k + "wy"]]]])) };
    for (const [k, s, f, f0] of [["fR", "R", Q.rf, S.rf], ["fL", "L", Q.lf, S.lf]]) {
      const q = leg0[k], hj = flat(V3.sub(J["hj" + s], J.hip)), dh = sub(hj, rot(q.hj, ca)).map(v => v * per * 0.6), h = add(add(hip, rot(sub(q.h, hip0), pa)), dh), an = J["an" + s], tv = flat(V3.sub(J["kn" + s], J["hj" + s])), sv = flat(V3.sub(an, J["kn" + s]));
      // 足首の高さ：かかとを上げた足は、絵の靴のつま先が、ちょうど床に着く高さにする（マネキンの足の長さで決めると、短く描いた手前の足が、8cmほど床から浮く）
      const turned = (f[4] ?? 0) - (f0[4] ?? 0), sole = Math.max(...[-6, q.toe[0] - q.a[0]].map(x => rot([x, FLOOR - q.a[1]], turned)[1])), stood = [q.a[0] + (an[0] - q.an[0]) * per, FLOOR - (f[1] - f0[1]) * per - sole], high = q.a[1] - (an[1] - q.an[1]) * per;
      const free = add(add(h, tv, q.lt / LEN.thigh), sv, q.ls / LEN.shin), t = mix([stood[0] + (free[0] - stood[0]) * kneel[s], stood[1]], [free[0], Math.min(q.a[1], (high + free[1]) / 2)], lie);      // 立っている足は床の場所から、寝ている足は体から決める。ひざをついた足は、前後だけ体から
      const l1 = Math.max(0.3, len(tv) / LEN.thigh) * q.lt, l2 = Math.max(0.3, len(sv) / LEN.shin) * q.ls, d = len(sub(t, h)), most = (l1 + l2) * REACH, a = d > most ? add(h, sub(t, h), most / d) : t, same = Math.exp(-((Math.hypot(len(sub(tv, q.tv)), len(sub(sv, q.sv))) / CLOSE) ** 2));
      const n = add(mix(joint(h, a, l1, l2, bent(tv, sv), REACH), add(h, tv, q.lt / LEN.thigh), folded(h, a, l1 + l2) * (1 - same)), q.fix, same);
      Object.assign(o, { [k + "hx"]: dh[0], [k + "hy"]: dh[1], [k + "kx"]: n[0], [k + "ky"]: n[1], [k + "ax"]: a[0], [k + "ay"]: a[1], [k + "a"]: turned }); seen[k] = [h, n, a];
    }
    if (EXTRA[id]) Object.assign(o, EXTRA[id]({ Q, S, J, J0, per, o, hand: k => add([o[k + "wx"], o[k + "wy"]], unit(o[k + "a"]), arm0[k].hold), roll: k => near(o[k + "a"] - arm0[k].hand, 0), key: k => keyed(own, k, sec) ?? 0, skull, skull0, world, at }));      // その人だけの物（水晶玉・びん・帽子など）
    Object.defineProperty(o, "joints", { value: seen });                                                                                                                          // 体の骨の場所（書き出さない。pieces.mjs が使う）
    return o;
  }

  const three = q => +q.toFixed(3), frame = Object.fromEntries(Object.entries(bone).map(([k, q]) => [k, (typeof q[0] === "number" ? at(q) : q.map(at)).map(p => typeof p === "number" ? three(p) : p.map(three))]));
  const rest = pose(S, J0), tip = q => +Math.max(0.1, ...(TIPS[q] ?? []).map(p => p[1])).toFixed(3), out = { id, per: +per.toFixed(3), tip: { item: tip(C.item), item2: tip(C.item2) }, bones: frame, rest: Object.fromEntries(Object.entries(rest).map(([k, q]) => [k, +q.toFixed(3)])), moves: {} };
  if (main === "L") out.rest.main = 1;                     // 1つ目の持ち物を、奥の手で持つ人
  for (const k of def.flags ?? []) out.rest[k] = S[k] ?? 0; for (const m of Object.values(def.moves ?? {})) for (const k of Object.keys(m.keys ?? {})) out.rest[k] = 0; delete out.rest.blink;
  if (def.pieces) for (const k of ["bn", "dress", "heap", ...Object.keys(def.pieces).flatMap(n => ["_x", "_y", "_a"].map(q => "b-" + n + q))]) out.rest[k] = 0;
  for (const m of C.moves) {
    const name = m.v && def.moves?.[m.k + m.v] ? m.k + m.v : m.k, own = def.moves?.[name]; if (!own || (own.v && own.v !== m.v) || out.moves[name]) continue;      // v＝案が2つ以上ある動きの、選ばれた番号。全部使うときは、special1・special2 のように、番号を付けて書く（マリンの獣）
    const c = clip(C, C.stand, m.keys, { loop: m.loop, breath: 0, rewind: m.rewind }), from = own.from ?? 0, to = own.to ?? c.len, n = Math.round((to - from) * FPS), rows = [], bc = m.bones && clip(C, C.stand, m.bones.keys); let was = rest, burst = rest;
    for (let i = 0; i <= n; i++) {
      const Q = sample(c, Math.min(c.len - (m.loop ? 1e-4 : 0), from + i / FPS)), o = pose(Q, joints(Q, C), own, i / FPS);
      if (bc) { const t = i / FPS, B = sample(bc, t); if (t <= m.bones.out) burst = o; Object.assign(o, pieces(def, m.bones, t, { from: burst, to: pose(B, joints(B, C)), jaw: B.jaw, at, world, per })); }
      for (const k of Object.keys(o)) if (turns(k)) o[k] = near(o[k], was[k] ?? 0); was = o;
      for (const k of Object.keys(own.keys ?? {})) o[k] = keyed(own, k, i / FPS);
      for (const k of def.flags ?? []) o[k] = Q[k] ?? 0; if (def.turn && o.blink) o.shut = 1; delete o.blink; rows.push(o);
    }
    const tracks = {}; for (const k of Object.keys(rows[0])) { const t = thin(rows.map(r => r[k]), turns(k) ? LOOSE.turn : /[xyz]$/.test(k) ? LOOSE.place : LOOSE.part); if (t.length > 4 || Math.abs(t[1] - out.rest[k]) > 0.02 || Math.abs(t[3] - out.rest[k]) > 0.02) tracks[k] = t; }
    out.moves[name] = { len: +(to - from).toFixed(3), ...(own.hit === undefined ? {} : { hit: own.hit }), ...(own.at ? { at: own.at } : {}), ...(own.take ? { take: own.take } : {}), ...(own.down ? { down: own.down } : {}), ...(own.every ? { every: own.every } : {}), ...(m.loop && !own.every ? { loop: 1 } : {}), ...(m.foe ? { foe: m.foe } : {}), tracks };
  }
  for (const [name, { still, hit, foe }] of Object.entries(def.moves ?? {})) if (still) out.moves[name] = { len: still, hit, foe, tracks: {} };      // still＝体は構えのまま。呼んである獣だけが動く（マリンの番の終わり。マネキンの動きは無い）
  return out;
}
/** 角度の項目か（体・頭・手・持ち物・足） */
const turns = k => /^(pa|ca|ha|Ra|La|itema|item2a|fRa|fLa|.+_a)$/.test(k);
/** 間引く：まっすぐ結んでも、ずれが tol より小さい間は、こまを捨てる。[こまの番号（1/120秒）, 値, 番号, 値, …] */
function thin(a, tol) {
  const keep = new Set([0, a.length - 1]), todo = [[0, a.length - 1]];
  while (todo.length) { const [i, j] = todo.pop(); let worst = tol, at = -1; for (let q = i + 1; q < j; q++) { const e = Math.abs(a[q] - (a[i] + (a[j] - a[i]) * (q - i) / (j - i))); if (e > worst) { worst = e; at = q; } } if (at > 0) { keep.add(at); todo.push([i, at], [at, j]); } }
  return [...keep].sort((x, y) => x - y).flatMap(i => [i, +a[i].toFixed(tol < 0.01 ? 3 : 1)]);
}

/** 絵と数字の中身のしるし（index.json）。ゲームが URL に付けて、作り直したときに、古い物が残らないようにする */
function mark(id) {
  const file = join(ART, "index.json"), all = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}, h = createHash("md5"); for (const f of [".webp", "_rig.json", "_moves.json"]) h.update(readFileSync(join(ART, id + f)));
  all[id] = h.digest("hex").slice(0, 8); writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => a < b ? -1 : 1)), null, 1) + "\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ids = process.argv[2]?.split(",") ?? readdirSync(HERE).filter(f => /^[a-z]+\.json$/.test(f)).map(f => f.slice(0, -5));
  for (const id of ids) {
    if (!existsSync(join(HERE, id + ".json"))) { console.log("無い：Tools/puppet/" + id + ".json"); continue; }
    const o = bakeOne(id), s = JSON.stringify(o), def = JSON.parse(readFileSync(join(HERE, id + ".json"), "utf8")); let worst = 0, name = "";
    for (const [k, list] of Object.entries({ R: "-ew", L: "-ew", fR: "-ka", fL: "-ka" })) [...list].forEach((c, i) => c === "-" || ["x", "y"].forEach((q, j) => { const e = Math.abs(o.rest[k + c + q] - (def.at[j] + def.bones[k][i][j] * def.scale)); if (e > worst) { worst = e; name = k + c + q; } }));
    writeFileSync(join(TRIAL ?? ART, id + "_moves.json"), s + "\n"); if (!TRIAL) mark(id); console.log(id, Object.entries(o.moves).map(([k, m]) => k + " " + m.len + "秒").join("・"), (s.length / 1024).toFixed(1) + "KB", "構えと立ち絵のずれ " + worst.toFixed(3) + (name && worst > .01 ? "（" + name + "）" : ""));
  }
}
