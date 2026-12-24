// 商人の店の画面「迷宮の露店」（2026-12-24 ユーザーが5つの見本から選んだ。見本は Tools/style-samples/shop-look/ の2番）。
// 床に広げた敷き布の奥に商人の品、手前に自分の荷物を並べ、押したものの説明を、右の品書きに出す。押しただけでは買わない（押し間違いで、お金が減らないように）。
// 背景の床は、戦闘と同じ階の絵（backdrop.ts）。ここは表示だけで、売り買いのルールは src/core/shop.ts にある。
import { GearKind, Good, Member, buyBlock, gearDef, priceFor, sellPrice, shopSlots } from "../core";
import { Pen } from "./mappen";
import { Pt, seeded } from "./mapshape";
import { newCanvas } from "./mapsheet";
import { markSvg } from "./marks";
import { lootImg } from "./lootview";
import { merchantImg } from "./merchant";
import { SKIN, WARES as W } from "./skin";
import { Face, coinHtml, faceOf, gearFace, miniCard } from "./wares";

/** 選んでいるもの。商人の品は sid、自分の荷物は場所で指す */
export type ShopPick = { side: "buy"; sid: string } | { side: "sell"; slot: GearKind; i: number };
/** who＝店にいる人の名前（自分なら null。観戦のときは、見るだけにする）、msg＝直前の売り買いの結果、mates＝左に並ぶ仲間の行の数 */
export interface ShopScene { stock: readonly Good[]; me: Member; pick: ShopPick | null; msg: string; who: string | null; mates: number }

// ---------- 並べ方（舞台 800×450 での値） ----------
/** 敷き布。奥ほど狭くして、床に置いたように見せる。奥の辺の左右は、並べ方（Layout）ごとに決める */
const RUG = { top: 184, bottom: 404, br: 592, bl: 8, split: 0.75 } as const;
/** 1列の置き方。x＝左端、w＝列の幅、step＝間かくの上限、size＝押す場所の幅、y＝上端、tilt＝傾き（度。手で置いたように、少しずつ変える） */
interface Row { x: number; w: number; step: number; size: number; y: number; tilt: readonly number[] }
const FAR: Row = { x: 92, w: 444, step: 74, size: 68, y: 162, tilt: [-6, 3, -2, 5] };
const NEAR: Row = { x: 50, w: 504, step: 72, size: 66, y: 277, tilt: [-8, 5, 0, -4, 6, -5, 8] };
/** 商人の品の2列と、敷き布の奥の辺（tl・tr）。4人で遊ぶと、左の仲間の行（hud.ts）が奥の列の高さまで下りてくるので、そのときだけ右へ寄せる */
interface Layout { far: Row; near: Row; tl: number; tr: number }
const ROOMY: Layout = { far: FAR, near: NEAR, tl: 84, tr: 528 };
const CROWDED: Layout = { far: { ...FAR, x: 162, w: 414, step: 69, size: 63 }, near: { ...NEAR, x: 85, w: 490, step: 70, size: 64 }, tl: 148, tr: 580 };
const layoutFor = (mates: number): Layout => (mates > 2 ? CROWDED : ROOMY);
const BAG: Row = { x: 138, w: 420, step: 82, size: 76, y: 357, tilt: [] };      // 手前の品との間は 6 以上（買う品と売る品が隣り合うので、押し間違えないように。変更前は NEAR 279・BAG 356 で、4.9 しか空いていなかった）
/** 絵の大きさ。商人の品と、自分の荷物（飛んでいく絵も、同じ大きさから始まる） */
export const ART = { good: 54, bag: 38 } as const;

/** 小さいカードの高さ（style.css の .mc）と、ふだんの幅。枠がせまいときは、枠の幅まで細くする（隣のカードと重ならないように） */
const CARD_H = 90, CARD_W = 66;
const leftOf = (r: Row, i: number, n: number): number => r.x + i * Math.min(r.step, Math.floor(r.w / Math.max(1, n)));
const tiltOf = (r: Row, i: number): number => r.tilt[i % Math.max(1, r.tilt.length)] ?? 0;
const place = (r: Row, i: number, n: number): string => "left:" + leftOf(r, i, n) + "px;top:" + r.y + "px;width:" + r.size + "px;--card:" + Math.min(CARD_W, r.size) + "px;--r:" + tiltOf(r, i) + "deg";
/** 奥の列（カードとレリック）に並ぶ品か */
const isFar = (x: { kind: Good["kind"] }): boolean => x.kind === "card" || x.kind === "relic";

// 動き（shopfx.ts）の出発点と行き先。絵のまん中を指す
export const MERCHANT_AT: Pt = [346, 142];
/** 財布の欄の左上。PURSE_AT は、その中の金貨 */
const PURSE = { x: 608, y: 318 } as const;
export const PURSE_AT: Pt = [PURSE.x + 12, PURSE.y + 26];
/** 荷物の列の、左から k 番目の絵 */
export const bagAt = (k: number): Pt => [leftOf(BAG, k, 1) + 23, BAG.y + 22];
/** 商人の品が置いてある所と、傾き。レリックは、カードと足もとをそろえるため、30 下げてある（style.css の .gd.relic） */
export function goodAt(sid: string, mates: number): { at: Pt; tilt: number }
{
    const look = layoutFor(mates), me = shopSlots().find(x => x.sid === sid), far = !me || isFar(me), r = far ? look.far : look.near, row = shopSlots().filter(x => isFar(x) === far), i = Math.max(0, row.findIndex(x => x.sid === sid));
    return { at: [leftOf(r, i, row.length) + r.size / 2, r.y + (me?.kind === "card" ? CARD_H / 2 : me?.kind === "relic" ? 30 + ART.good / 2 : ART.good / 2)], tilt: tiltOf(r, i) };
}

interface Own { slot: GearKind; i: number; price: number; face: Face }
/** 売れるもの（武器・防具・アイテム。カードとレリックは売れない） */
function owned(m: Member): Own[]
{
    const all: [GearKind, number, string | null][] = [["weapon", 0, m.weapon], ["armor", 0, m.armor], ...m.items.map((id, i): [GearKind, number, string] => ["item", i, id])];
    return all.flatMap(([slot, i, id]) => { const d = gearDef(slot, id); return d ? [{ slot, i, price: sellPrice(d), face: gearFace(slot, d.id, m, true) }] : []; });
}

/** 布の上の、品物の絵（値段は付けない）。飛んでいくときも同じ絵を使う */
export function ghostArt(g: Good, m: Member): string
{
    const f = faceOf(g, m);
    return f.card ? miniCard(f) : g.kind === "relic" ? '<span class="halo">' + f.art(ART.good) + "</span>" : f.art(ART.good);
}

/** 商人の品1つ。売れた所は空けたままにする（詰めると、選ぼうとした品の場所がずれて、押し間違える） */
function goodHtml(s: ShopScene, sid: string, r: Row, i: number, n: number): string
{
    const g = s.stock.find(x => x.sid === sid), at = place(r, i, n);
    if (!g) return '<span class="gd sold" data-spot="' + sid + '" style="' + at + '">売り切れ</span>';
    const f = faceOf(g, s.me), on = s.pick?.side === "buy" && s.pick.sid === sid;
    const cost = priceFor(s.me, g.price);
    return '<button class="gd ' + (f.card ? "crd" : g.kind) + (on ? " on" : "") + (cost > s.me.coin ? " poor" : "") + '" data-act="shoppick" data-sid="' + sid + '" aria-label="' + f.name + "　" + cost + '" style="' + at + '"><span class="lay">' + ghostArt(g, s.me) + '</span><span class="price">' + coinHtml(cost, 15) + "</span></button>";
}

function bagHtml(s: ShopScene): string
{
    const list = owned(s.me);
    const label = '<div class="abs hd" style="left:42px;top:358px;font-size:14px;line-height:1.25;color:var(--gold)">' + (s.who ? "仲間の荷物" : "自分の荷物") + (s.who ? "" : '<br><span style="font:12px var(--font-body);color:var(--text)">選ぶと売れる</span>') + "</div>";
    if (!list.length) return label + '<div class="abs" style="left:146px;top:366px;font-size:13px">売れる荷物は、まだ無い。</div>';
    return label + list.map((o, k) =>
    {
        const on = s.pick?.side === "sell" && s.pick.slot === o.slot && s.pick.i === o.i;
        return '<button class="gd own' + (on ? " on" : "") + '" data-act="shopbag" data-slot="' + o.slot + '" data-i="' + o.i + '" aria-label="' + o.face.name + "を売る　" + o.price + '" style="' + place(BAG, k, list.length) + '">' + o.face.art(ART.bag) + "<small>＋" + o.price + "</small></button>";
    }).join("");
}

/** 品書き：選んだものの絵・名前・効果と、買う（売る）ボタン。買えないときは、理由を書く */
function slipHtml(s: ShopScene): string
{
    const pick = s.pick, open = '<div class="slip" style="left:604px;top:72px;width:184px;height:236px">';
    const good = pick?.side === "buy" ? s.stock.find(g => g.sid === pick.sid) : undefined;
    const own = pick?.side === "sell" ? owned(s.me).find(o => o.slot === pick.slot && o.i === pick.i) : undefined;
    const f = good ? faceOf(good, s.me) : own?.face;
    if (!f) return open + '<div class="word"><span>' + markSvg("shop", 78) + "</span>" + (s.msg ? s.msg : s.who ? "品物を押すと、説明が見られる" : "「気になる品を、<br>　押してみな」") + "</div></div>";
    const block = good ? buyBlock(s.me, good) : null;
    const button = s.who ? "" : good
        ? '<button class="btn go deal' + (block ? " dim" : "") + '" data-act="buy" data-sid="' + good.sid + '">買う　' + coinHtml(priceFor(s.me, good.price), 17) + "</button>"
        : own ? '<button class="btn go deal" data-act="sell" data-slot="' + own.slot + '" data-i="' + own.i + '">売る　' + coinHtml("＋" + own.price, 17) + "</button>" : "";
    return open + '<div class="top"><span class="pic">' + f.art(72) + '</span><span><b class="nm">' + f.name + "</b><small>" + f.tag + "</small></span></div><p>" + f.text + (block && !s.who ? '<small class="no">' + block + "</small>" : f.note ? "<small>" + f.note + "</small>" : "") + "</p>" + button + "</div>";
}

export function shopHtml(s: ShopScene): string
{
    const look = layoutFor(s.mates), slots = shopSlots(), far = slots.filter(isFar), near = slots.filter(x => !isFar(x));
    const word = s.stock.length ? "「いらっしゃい。<br>　先に買った人の分は、<br>　もう無いよ」" : "「すまないね、品物は<br>　全部売れてしまった」";
    // 商人の絵は、ゆっくり息をする。画面は操作のたびに作り直すので、動きの途中から始める（毎回はじめに戻ると、びくっと動いて見える）
    const breath = "position:absolute;left:236px;top:60px;clip-path:inset(0 0 14% 0);animation-delay:-" + Math.round(performance.now() % 4600) + "ms";
    return '<div class="abs lamp"></div>' + merchantImg(150, breath, "merchant") + rugHtml(look) + '<div class="say" style="left:396px;top:74px;width:182px">' + word + "</div>" +
        far.map((x, i) => goodHtml(s, x.sid, look.far, i, far.length)).join("") + near.map((x, i) => goodHtml(s, x.sid, look.near, i, near.length)).join("") + bagHtml(s) + slipHtml(s) +
        '<div class="purse" style="left:' + PURSE.x + "px;top:" + PURSE.y + 'px"><small>お金</small>' + coinHtml(s.me.coin, 20) + "</div>" +
        (s.who ? '<button class="btn go" data-act="unwatch" style="left:688px;top:324px;width:100px;height:46px;font-size:14px;line-height:1.2">観戦をやめて<br>地図にもどる</button>' : '<button class="btn" data-act="shopout" style="left:700px;top:324px;width:88px;height:46px;font-size:15px">店を出る</button>') +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (s.who ? s.who + " の買い物を観戦中（見るだけ）" : s.msg || "布の奥が商人の品、手前が自分の荷物。押すと、右に説明が出ます。買い終わったら「店を出る」。") + "</div>";
}

// ---------- 敷き布の絵 ----------
const rugs = new Map<Layout, string>();
const RUG_BOX = { x: 0, y: RUG.top - 8, w: 604, h: RUG.bottom - RUG.top + 24 } as const;

let warming = false;
/** 地図を見ている間に、筆で描く絵（宝箱・敷き布・商人・金貨）を1つずつ描いておく。店に入った瞬間に全部描くと、遅いスマホで1秒近く止まる（4分の1の速さの計測で 0.7 秒だった） */
export function prepareArt(mates: number): void
{
    if (warming) return;
    warming = true;
    const jobs: (() => unknown)[] = [() => lootImg("chest", 240), () => lootImg("reward", 240), () => rugHtml(layoutFor(mates)), () => merchantImg(150), () => coinHtml(0, 13)];
    const next = (): void => { jobs.shift()?.(); if (jobs.length) later(); };
    const later = (): void => { if (typeof requestIdleCallback === "function") requestIdleCallback(next, { timeout: 1000 }); else setTimeout(next, 60); };      // Safari には requestIdleCallback が無い
    later();
}

/** 敷き布は1回だけ描いて、とっておく（毎回描くと、押すたびに待たされる） */
function rugHtml(look: Layout): string
{
    const url = rugs.get(look) ?? drawRug(look);
    rugs.set(look, url);
    return '<img class="abs" alt="" draggable="false" src="' + url + '" style="left:' + RUG_BOX.x + "px;top:" + RUG_BOX.y + "px;width:" + RUG_BOX.w + "px;height:" + RUG_BOX.h + 'px;pointer-events:none">';
}

function drawRug({ tl, tr }: Layout): string
{
    // 布の上の位置（u＝左右、v＝奥から手前。どちらも 0〜1）を、画面の位置にする
    const onRug = (u: number, v: number): Pt => { const l = tl + (RUG.bl - tl) * v, r = tr + (RUG.br - tr) * v; return [l + (r - l) * u, RUG.top + (RUG.bottom - RUG.top) * v]; };
    const [cv, c] = newCanvas(RUG_BOX.w, RUG_BOX.h), rand = seeded(24, 12, 2), p = new Pen(c, SKIN.ink, rand);
    c.translate(-RUG_BOX.x, -RUG_BOX.y);
    const quad = (a: number, b: number, e: number, f: number): Path2D => new Path2D("M" + [onRug(a, b), onRug(e, b), onRug(e, f), onRug(a, f)].map(z => z.join(" ")).join("L") + "Z");
    const all = quad(0, 0, 1, 1), inner = quad(0.035, 0.05, 0.965, 0.95);
    // 床に落ちる影
    c.fillStyle = SKIN.dark; c.globalAlpha = 0.6; c.translate(4, 8); c.fill(all); c.translate(-4, -8); c.globalAlpha = 1;
    // 布の地：ふちは赤茶、中は紺。商人の品と自分の荷物の間に、赤茶の帯で境目を付ける
    c.fillStyle = W.hood; c.fill(all); c.save(); c.clip(all);
    c.fillStyle = W.cloak; c.fill(inner); c.fillStyle = SKIN.dark; c.globalAlpha = 0.42; c.fill(inner); c.globalAlpha = 1;
    c.fillStyle = W.hood; c.fill(quad(0.035, RUG.split - 0.015, 0.965, RUG.split + 0.015));
    // 金の縫い取り。辺を3つに分けて、角を残したまま、手で縫ったようにゆらす
    p.ink = SKIN.gold;
    for (const [a, b, e, f] of [[0.02, 0.028, 0.98, 0.972], [0.05, 0.075, 0.95, RUG.split - 0.028], [0.05, RUG.split + 0.03, 0.95, 0.94]] as const)
    {
        const corner = [onRug(a, b), onRug(e, b), onRug(e, f), onRug(a, f)];
        corner.forEach((z, i) => { const n = corner[(i + 1) % 4] as Pt; p.line([z, [(z[0] * 2 + n[0]) / 3, (z[1] * 2 + n[1]) / 3], [(z[0] + n[0] * 2) / 3, (z[1] + n[1] * 2) / 3], n], 1.2, 0.65, 0.15, false); });
    }
    // 織り目
    p.ink = SKIN.dark;
    for (let i = 0; i < 260; i++) { const [x, y] = onRug(rand(), rand()); p.flick([x, y], [x + 8, y - 5], 0.7, 0.35); }
    c.restore();
    // 奥のふちの光と、手前の房
    p.ink = SKIN.ink; p.line([onRug(0, 0), onRug(1, 0)], 1.4, 0.8, 0.05);
    for (let x = RUG.bl + 4; x < RUG.br - 2; x += 9) p.line([[x, RUG.bottom], [x + (rand() - 0.5) * 4, RUG.bottom + 7]], 1.6, 0.85, 0);
    return cv.toDataURL("image/webp", 0.9);
}
