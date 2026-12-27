// その人だけが持つ物（水晶玉・毒のびん・帽子など）の動き。マネキンの数字から、<名前>_x・_y（立ち絵からのずれ。枠の値で、右・下が＋）、_a（向き。度で、時計回りが＋）、_s（大きさ）、_f（左右の返り）を作る（読むのは src/client/puppet.ts の Free）
// 構えでは、_x・_y・_a は 0、_s と _f は 1＝立ち絵のまま。どこから数えるか（手・頭・床）は、acts/<id>.ts の from に書く
// 渡される物：Q・S＝いまと構えの数字、J・J0＝いまと構えの関節（マネキン。m）、per＝1m が枠でいくつか、o＝ここまでに決まった数字、hand(腕)＝手のひらの場所、skull＝頭のまん中、world(点)＝マネキンの場所を枠の場所に、at(点)＝立ち絵の画素を枠の場所に、skull0＝構えの頭のまん中
import { v } from "../pose-guides/all20/src/body.mjs";
import { add, mix, rot, smooth, sub } from "../../src/client/bones.ts";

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
  yohan: ({ Q, S }) => ({ vial_a: -((Q.va ?? 0) - (S.va ?? 0)) }),
};
