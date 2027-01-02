// その人だけが持つ物（水晶玉・毒のびん・帽子など）の動き。マネキンの数字から、<名前>_x・_y（立ち絵からのずれ。枠の値で、右・下が＋）、_a（向き。度で、時計回りが＋）、_s（大きさ）、_f（左右の返り）を作る（読むのは src/client/puppet.ts の Free）
// 構えでは、_x・_y・_a は 0、_s と _f は 1＝立ち絵のまま。どこから数えるか（手・頭・床）は、acts/<id>.ts の from に書く
// 渡される物：Q・S＝いまと構えの数字、J・J0＝いまと構えの関節（マネキン。m）、per＝1m が枠でいくつか、o＝ここまでに決まった数字、hand(腕)＝手のひらの場所、skull＝頭のまん中、world(点)＝マネキンの場所を枠の場所に、at(点)＝立ち絵の画素を枠の場所に、skull0＝構えの頭のまん中、roll(腕)＝手が構えから何度回ったか、key(名前)＝その動きの keys の値
import { dirOf, v } from "../pose-guides/all20/src/body.mjs";
import { add, clamp, mix, rot, smooth, sub, way } from "../../src/client/bones.ts";

/**
 * 頭から外れる物：<名前>_x・_y・_a。k＝外れた度合い、P＝その物のまん中の場所、turn＝てっぺんの向き（90＝上）、at0＝立ち絵での、まん中（画素）、[fore, up]＝マネキンの頭のまん中から、かぶっているときの場所まで（m）
 * 手で持っている間は、マネキンでなく、絵の手に合わせる（腕の長さがちがうので、そのままだと手から離れて見える）
 */
const loose = (name, { J, J0, o, hand, skull, skull0, world, at }, at0, k, P, turn, [fore, up]) => {
  if (!k) return { [name + "_x"]: 0, [name + "_y"]: 0, [name + "_a"]: 0 };
  const home = at(at0), tilt = o.ca + o.ha, brim = world(v.add(v.add(J0.head, J0.hf, fore), J0.hu, up)), miss = sub(home, brim), side = ["R", "L"].map(q => [q, v.len(v.sub(P, J["ha" + q]))]).sort((a, b) => a[1] - b[1])[0], w = smooth((0.34 - side[1]) / 0.16);
  const off = add(add(world(P), miss), sub(sub(hand(side[0]), world(J["ha" + side[0]])), miss), w), p = sub(mix(add(skull, rot(sub(home, skull0), tilt)), off, k), home); return { [name + "_x"]: p[0], [name + "_y"]: p[1], [name + "_a"]: tilt + (90 - (turn ?? 90) - tilt) * k };
};
/** 帽子（ジャック・ヴィオ）：cap_x・cap_y・cap_a。hk＝外れた度合い、HA＝つばのまん中の場所、ha＝てっぺんの向き */
const cap = (a, at0) => loose("cap", a, at0, a.Q.hk ?? 0, a.Q.HA, a.Q.ha, [0, .077]);
export const EXTRA = {
  // クロエの水晶玉（手前の手からのずれ）
  kuroe: ({ Q, S, per }) => ({ orb_x: (Q.orb[0] - S.orb[0]) * per, orb_y: -(Q.orb[1] - S.orb[1]) * per }),
  // ヨハンの毒のびん（奥の手にさげている。va＝かたむき）
  // ネロの本（奥の手の上。本のまん中を軸に回る。ba＝本の背の向き）と、ずれる片眼鏡（spec＝ずれた度合い）。くさりは、耳から片眼鏡まで、のびて付いていく
  nero: ({ Q, S, per, o, at }) => { const k = (Q.spec ?? 0) * per, slid = [k * 0.012, k * 0.027], v0 = rot(sub(at([291, 191]), at([243, 196])), o.ca + o.ha), v1 = add(v0, slid); return { book_a: -(Q.ba - S.ba), mono_x: slid[0], mono_y: slid[1], chain_a: way(v1) - way(v0), chain_s: Math.hypot(...v1) / Math.hypot(...v0) }; },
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
  // トモエの刀。柄（hilt）は、さやに納めている間、さやの口に付いている（draw＝少しだけ抜いた長さ）。slide＝さやから出ている分の刃（さやの中の分は描かない）。still＝さやが、立ち絵の場所にある（着物に落ちる影を描く）
  // 奥の手は、柄やさやの、にぎる所へ吸い付ける。さやを床に立てたときは、先が床に着くように、にぎる所をずらす
  tomoe: ({ Q, J, per, o, hand, world, at }) => {
    const grip = at([300, 645]), hilt = at([432, 493]), home = at([391, 553]), rest = way(sub(at([430, 492]), grip)), a = o.item2a - rest, u = rot([1, 0], o.item2a), put = (q, g) => add(g, rot(sub(q, grip), a)), long = 434 * (home[0] - grip[0]) / 91, out = {};
    let g = add(hand("R"), [o.item2x, o.item2y]);
    const foot = v.add(J.item2, J.dir2, -.62)[1], tip = put(at([82, 868]), g), stand = smooth((.12 - foot) / .1); if (stand) { const k = (world([0, Math.max(0, foot), 0])[1] - tip[1]) / Math.min(-.5, u[1]) * stand; g = add(g, u, k); out.item2x = o.item2x + u[0] * k; out.item2y = o.item2y + u[1] * k; }
    const mouth = put(home, g), bare = Q.hide < .5, tsuba = bare ? add(add(hand("L"), [o.itemx, o.itemy]), rot(sub(home, hilt), o.itema - way(sub(at([154, 917]), hilt)))) : add(mouth, u, (Q.draw ?? 0) * per), gap = sub(mouth, tsuba), d = Math.hypot(gap[0], gap[1]);
    const inside = d < long && (bare ? Math.abs(((way(gap) - o.itema) % 360 + 540) % 360 - 180) < 14 : d > .6), p = sub(tsuba, home), s = sub(tsuba, at([60, 1040])), off = sub(g, grip), l = hand("L");
    Object.assign(out, { hilt_x: p[0], hilt_y: p[1], hilt_a: a, slide_x: s[0], slide_y: s[1], slide_a: bare ? o.itema : o.item2a + 180, slide_f: inside ? Math.min(1, (d + 7) / long) : 0, still: Math.hypot(off[0], off[1]) < 5 && Math.abs(a) < 8 ? 1 : 0 });
    if (!bare) {
      const e = sub(l, g), t = (e[0] * u[0] + e[1] * u[1]) / per, side = sub(e, [u[0] * t * per, u[1] * t * per]), h = add(put(hilt, g), u, (Q.draw ?? 0) * per), far = sub(h, l), k = Math.max(smooth((.17 - Math.hypot(far[0], far[1]) / per) / .05), 0), w = t < .05 ? smooth((.15 - Math.hypot(side[0], side[1]) / per) / .06) : 0, m = k ? [far[0] * k, far[1] * k] : [-side[0] * w, -side[1] * w];
      if (k || w) Object.assign(out, { Lwx: o.Lwx + m[0], Lwy: o.Lwy + m[1], Lex: o.Lex + m[0] * .5, Ley: o.Ley + m[1] * .5 });
    }
    return out;
  },
  // ヴィオの帽子と眼鏡（slip＝鼻の上でずり落ちた分、specs＝顔から外れた眼鏡。sk＝外れた度合い、SP＝場所、sa＝向き）と、両手で広げた地図
  // 地図は、奥の手と手前の手の間に張る。手と手を結ぶ線が横、マネキンの紙の「上」（mt・mz）が縦。ななめから見るので、縦と横は直角にならない（_q）。手は、下のふちから少し上をつかむ
  vio: a => {
    const { Q, J, per, hand, at } = a, sk = Q.sk > .004 ? Math.min(1, Q.sk) : 0, low = Q.HA ? smooth((.5 - Q.HA[1]) / .4) : 0;      // low＝帽子が床に近い（絵の巻物はマネキンより太くて、帽子がうしろに隠れるので、右へずらす。つばが前へ下がっている分だけ、起こす）
    const out = { ...loose("cap", a, [318, 132], Q.hk ?? 0, low ? [Q.HA[0] + .32 * low, Math.max(Q.HA[1], .06 * low), Q.HA[2]] : Q.HA, (Q.ha ?? 90) + 9 * low, [0, .077]), ...loose("specs", a, [350, 180], sk, Q.SP, Q.sa, [.11, -.004]), slip_x: (Q.spec ?? 0) * .02 * per, slip_y: (Q.spec ?? 0) * .045 * per, chart_x: 0, chart_y: 0, chart_a: 0, chart_q: 0, chart_f: 1, chart_h: 1 };
    if (!(Q.mo > .5)) return out;
    const L = hand("L"), R = hand("R"), d = sub(L, R), u3 = v.norm(v.perp(dirOf(Q.mt ?? 90, Q.mz ?? 0), v.norm(v.sub(J.haR, J.haL)))), u = [u3[0] * per, -u3[1] * per], mid = add(mix(L, R, .5), u, .16), home = at([232, 878]), box = sub(at([410, 996]), at([55, 760])), turn = way(d);
    return { ...out, chart_x: mid[0] - home[0], chart_y: mid[1] - home[1], chart_a: turn, chart_f: Math.hypot(d[0], d[1]) / box[0], chart_h: Math.hypot(u[0], u[1]) * .42 / box[1], chart_q: ((way([-u[0], -u[1]]) - 90 - turn) % 360 + 540) % 360 - 180 };
  },
  // ノエルの札と眼鏡。c0〜c8＝奥の手の扇（10・J・Q・K・A・10・J・Q・K）。立ち絵の扇は、マネキンより少し広い（まん中 67.4度・広がり 84.2度）。4枚のときは、抜いた A の場所をあけておく（ほかの札が飛ばない）
  // cr＝手前の手の1枚。抜いた札（マネキンの rc）か、床から拾った札（keys の pick。turn が 1 になると、表に返る）。眼鏡（specs）は、ネロの片眼鏡と同じずれ方
  noel: ({ Q, per, o, at, roll, key }) => {
    const px = at([1, 0])[0] - at([0, 0])[0], n = Math.round(Q.fn ?? 5), m = n === 4 ? 5 : n, s = Q.fan ?? 62, wide = s < 62 ? s * 84.2 / 62 : 84.2 + (s - 62) * .85, hold = rot([13 * px, -16 * px], roll("L")), up = a => rot([1, 0], -a), out = { specs_x: (Q.spec ?? 0) * .02 * per, specs_y: (Q.spec ?? 0) * .045 * per };
    for (let i = 0; i < 9; i++) { const a = (Q.fa ?? 60) + 7.4 + (m > 1 ? wide / 2 - wide * Math.min(i, m - 1) / (m - 1) : 0) + (m === 5 ? ([0, 3, .8, 1.6, 0][i] ?? 0) * clamp(s / 62) : 0), p = add(hold, up(a), 41 * px); out[`c${i}_x`] = p[0]; out[`c${i}_y`] = p[1]; out[`c${i}_a`] = 90 - a; }
    const pull = (Q.rc ?? 0) > .5, g = pull ? 1 : key("pick"), a = pull ? Q.ra ?? 78 : 20 + 62 * g, p = sub(add(rot([-2 * px, -13 * px], o.Ra), up(a), 33 * px), sub(at([880, 320]), at([545, 565])));      // 札の下のはしを、親指と人さし指の間に。札の絵は、奥の手のひら（880,320）に置いてある
    return { ...out, cr_x: p[0], cr_y: p[1], cr_a: 90 - a, cr_f: pull ? Math.cos(Q.rf2 ?? 0) : Math.cos((1 - key("turn")) * Math.PI - (1 - g) * 1.1) };
  },
  yohan: ({ Q, S }) => ({ vial_a: -((Q.va ?? 0) - (S.va ?? 0)) }),
};
