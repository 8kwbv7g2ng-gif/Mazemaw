// その人だけが持つ物（水晶玉・毒のびん・帽子など）の動き。マネキンの数字から、<名前>_x・_y（立ち絵からのずれ。枠の値で、右・下が＋）、_a（向き。度で、時計回りが＋）、_s（大きさ）、_f（左右の返り）を作る（読むのは src/client/puppet.ts の Free）
// 構えでは、_x・_y・_a は 0、_s と _f は 1＝立ち絵のまま。どこから数えるか（手・頭・床）は、acts/<id>.ts の from に書く
// 渡される物：Q・S＝いまと構えの数字、J・J0＝いまと構えの関節（マネキン。m）、per＝1m が枠でいくつか、o＝ここまでに決まった数字、hand(腕)＝手のひらの場所、skull＝頭のまん中、world(点)＝マネキンの場所を枠の場所に、at(点)＝立ち絵の画素を枠の場所に、skull0＝構えの頭のまん中
import { v } from "../pose-guides/all20/src/body.mjs";
import { add, clamp, mix, rot, smooth, sub, way } from "../../src/client/bones.ts";

/**
 * 頭から外れる帽子（ジャック・ヴィオ）：cap_x・cap_y・cap_a。hk＝外れた度合い、HA＝つばのまん中の場所、ha＝てっぺんの向き（90＝上）、at0＝立ち絵での、つばのまん中（画素）
 * 手で持っている間は、マネキンでなく、絵の手に合わせる（腕の長さがちがうので、そのままだと手から離れて見える）
 */
const cap = ({ Q, J, J0, o, hand, skull, skull0, world, at }, at0) => {
  const k = Q.hk ?? 0; if (!k) return { cap_x: 0, cap_y: 0, cap_a: 0 };
  const home = at(at0), tilt = o.ca + o.ha, brim = world(v.add(J0.head, J0.hu, .077)), miss = sub(home, brim), side = ["R", "L"].map(q => [q, v.len(v.sub(Q.HA, J["ha" + q]))]).sort((a, b) => a[1] - b[1])[0], w = smooth((0.34 - side[1]) / 0.16);
  const off = add(add(world(Q.HA), miss), sub(sub(hand(side[0]), world(J["ha" + side[0]])), miss), w), p = sub(mix(add(skull, rot(sub(home, skull0), tilt)), off, k), home); return { cap_x: p[0], cap_y: p[1], cap_a: tilt + (90 - (Q.ha ?? 90) - tilt) * k };
};
export const EXTRA = {
  // クロエの水晶玉（手前の手からのずれ）
  kuroe: ({ Q, S, per }) => ({ orb_x: (Q.orb[0] - S.orb[0]) * per, orb_y: -(Q.orb[1] - S.orb[1]) * per }),
  // ヨハンの毒のびん（奥の手にさげている。va＝かたむき）
  // ネロの本（奥の手の上。本のまん中を軸に回る。ba＝本の背の向き）と、ずれる片眼鏡
  nero: ({ Q, S, per }) => ({ book_a: -(Q.ba - S.ba), mono_x: (Q.spec ?? 0) * 0.02 * per, mono_y: (Q.spec ?? 0) * 0.045 * per }),
  // ジャックの帽子と、コイン（奥の手の指先から、手の甲へ）
  jack: a => ({ ...cap(a, [276, 118]), coin_x: ((a.Q.cp ?? [.02, .135])[0] - .02) * a.per, coin_y: -((a.Q.cp ?? [.02, .135])[1] - .135) * a.per }),
  // カルロのあご（開くほど、下へ回る）
  carlo: ({ Q }) => ({ jaw_a: (Q.jaw ?? 0) * 16 }),
  // トビの王さま人形。胴（kt）に、頭・腕・足・マントをつなぐ。場所は奥の手から数え、pabs が 1 の間は、床やトビの体の上に自分で立つ（PB）
  // pp＝いつもの場所からのずれ、pr＝体の回り、pa・pb＝腕の上がり、pk＝足のけり、pu＝パンチ（腕がのびて、手が赤いグローブになる）、cw＝持ち手の傾き。立ち絵の人形は、もともと左の手を高く上げているので、腕は「どれだけ動いたか」で決める
  tobi: ({ Q, S, per, hand, world, at }) => {
    const h = sub(hand("L"), at([796, 286])), pa = Q.pa ?? .1, pb = Q.pb ?? pa, pk = Q.pk ?? 0, pu = Q.pu ?? 0, pp = Q.pp ?? [0, 0], a = -((Q.pr ?? 0) - (S.pr ?? 0)), sway = 10 * Math.sin(a * Math.PI / 180), kick = p => Math.atan2(-.21 + .16 * p, .05 + .22 * p) * 180 / Math.PI, mid = at([906, 625]);
    const c = mix(add(add(mid, h), [pp[0] * per, -pp[1] * per]), Q.PB ? world(Q.PB) : mid, clamp(Q.pabs ?? 0)), lift = (v, up, down) => v > .1 ? (v - .1) * up : (v - .1) * down, armB = a - lift(pb, 62, 62) * (1 - .8 * pu), out = { cross_a: -((Q.cw ?? 0) - (S.cw ?? 0)) };
    const put = (n, q, turn) => { const o = at(q), p = sub(add(c, rot(sub(o, mid), a)), add(o, h)); out[n + "_x"] = p[0]; out[n + "_y"] = p[1]; out[n + "_a"] = turn; };
    put("kt", [906, 625], a); put("kh", [912, 578], a + sway); put("ka", [872, 590], a + lift(pa, 28, 85)); put("kb", [964, 606], armB); put("kl", [903, 722], a + (pk - .15) * 18); put("kr", [970, 705], a - (kick(pk) - kick(S.pk ?? .15))); put("kc", [858, 590], a - sway * 1.4 + pk * 4);
    const reach = rot([(1042 - 964) * (1 + .8 * pu), 592 - 606], armB), g = add(add([out.kb_x, out.kb_y], [0, 0]), sub(at([964 + reach[0], 606 + reach[1]]), at([1042, 592]))); return { ...out, kb_f: 1 + .8 * pu, glove_x: g[0], glove_y: g[1], glove_a: armB, glove_s: pu };
  },
  // ロッタの財布。いつもは帯に下がっている。hold＝両手で持つ、wh＝ひもでふり回す（wa＝手から見た向き、wl＝ひもの長さ）、ws＝ふくらみ
  lotta: ({ Q, per, o, hand, at }) => {
    const hold = clamp(Q.hold ?? 0), wh = clamp(Q.wh ?? 0), k = Math.max(hold, wh), home = at([387, 562]), belt = add([o.hx, o.hy], rot(sub(home, at([402, 556])), o.pa)), w = (Q.wa ?? -90) * Math.PI / 180, d = [Math.cos(w), -Math.sin(w)];
    const to = wh > hold ? add(hand("R"), d, ((Q.wl ?? .3) + .05) * per) : add(mix(hand("R"), hand("L"), .5), [.05 * per, -.02 * per]), p = sub(mix(belt, to, k), home), up = wh > hold ? mix([0, -1], [-d[0], -d[1]], k) : [0, -1];
    return { purse_x: p[0], purse_y: p[1], purse_a: Math.atan2(up[0], -up[1]) * 180 / Math.PI + o.pa * (1 - k), purse_s: 1 + ((Q.ws ?? 1.3) * 1.08 - 1) * k, purse_k: k };
  },
  // トモエの刀。柄（hilt）は、さやに納めている間、さやの口に付いている（draw＝少しだけ抜いた長さ）。still＝さやが、立ち絵の場所にある（着物に落ちる影を描く）
  tomoe: ({ Q, per, o, hand, at }) => {
    const grip = at([300, 645]), rest = way(sub(at([430, 492]), grip)), g = add(hand("R"), [o.item2x, o.item2y]), a = o.item2a - rest, home = at([391, 553]), p = sub(add(add(g, rot(sub(home, grip), a)), rot([1, 0], o.item2a), (Q.draw ?? 0) * per), home), off = sub(g, grip);
    return { hilt_x: p[0], hilt_y: p[1], hilt_a: a, still: Math.hypot(off[0], off[1]) < 5 && Math.abs(a) < 8 ? 1 : 0 };
  },
  yohan: ({ Q, S }) => ({ vial_a: -((Q.va ?? 0) - (S.va ?? 0)) }),
};
