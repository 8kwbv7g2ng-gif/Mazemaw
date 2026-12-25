// 商人の店の画面「迷宮の露店」（2026-12-24 ユーザーが5つの見本から選んだ。見本は Tools/style-samples/stall-look/ の2番）。
// 床に広げた敷き布の奥に商人の品、手前に自分の荷物を並べ、押したものの説明を、右の品書きに出す。押しただけでは買わない（押し間違いで、お金が減らないように）。
// 背景の床は、戦闘と同じ階の絵（backdrop.ts）。ここは表示だけで、売り買いのルールは src/core/shop.ts にある。
import { FAV_DISCOUNT, FAV_EXTRA, GearKind, Good, GoodGroup, Member, MerchantDef, buyBlock, costOf, gearDef, priceFor, sellPrice, shopSlots } from "../core";
import { Pen } from "./mappen";
import { Pt, seeded } from "./mapshape";
import { newCanvas } from "./mapsheet";
import { markSvg } from "./marks";
import { chestImg } from "./chestview";
import { merchantHtml } from "./shopart";
import { SKIN, WARES as W } from "./skin";
import { esc } from "./text";
import { Face, coinHtml, faceOf, gearFace, miniCard } from "./wares";

/** 選んでいるもの。商人の品は sid、自分の荷物は場所で指す */
export type ShopPick = { side: "buy"; sid: string } | { side: "sell"; slot: GearKind; i: number };
/** mer＝商人、fav＝得意な品（1つ多く、安い）、floorIndex＝何階か（後ろの景色が変わる）、who＝店にいる人の名前（自分なら null。観戦のときは、見るだけにする）、msg＝直前の売り買いの結果、mates＝左に並ぶ仲間の行の数 */
export interface ShopScene { mer: MerchantDef; fav: GoodGroup | undefined; floorIndex: number; stock: readonly Good[]; me: Member; pick: ShopPick | null; msg: string; who: string | null; mates: number }

// ---------- 並べ方（舞台 800×450 での値） ----------
/** 敷き布。奥ほど狭くして、床に置いたように見せる。奥の辺の左右は、並べ方（Layout）ごとに決める */
const RUG = { top: 184, bottom: 404, br: 592, bl: 8, split: 0.75 } as const;
/** 1列の置き方。x＝左端、w＝列の幅、step＝間かくの上限、size＝押す場所の幅、y＝上端、tilt＝傾き（度。手で置いたように、少しずつ変える） */
interface Row { x: number; w: number; step: number; size: number; y: number; tilt: readonly number[] }
const FAR: Row = { x: 92, w: 444, step: 74, size: 68, y: 162, tilt: [-6, 3, -2, 5] };
const NEAR: Row = { x: 50, w: 504, step: 72, size: 66, y: 277, tilt: [-8, 5, 0, -4, 6, -5, 8] };
/** 商人の品の2列と、敷き布の奥の辺（tl・tr）。3人以上で遊ぶと、左の仲間の行（hud.ts）が奥の列の近くまで下りてくるので、そのときだけ右へ寄せる（変更前は4人だけ。3人のとき、選んで上がったカードの角が行の裏に入っていた） */
interface Layout { far: Row; near: Row; tl: number; tr: number }
const ROOMY: Layout = { far: FAR, near: NEAR, tl: 84, tr: 528 };
const CROWDED: Layout = { far: { ...FAR, x: 162, w: 414, step: 69, size: 63 }, near: { ...NEAR, x: 85, w: 490, step: 70, size: 64 }, tl: 148, tr: 580 };
const layoutFor = (mates: number): Layout => (mates > 1 ? CROWDED : ROOMY);
const BAG: Row = { x: 138, w: 420, step: 82, size: 76, y: 357, tilt: [] };      // 手前の品との間は 6 以上（買う品と売る品が隣り合うので、押し間違えないように。変更前は NEAR 279・BAG 356 で、4.9 しか空いていなかった）
/** 絵の大きさ。商人の品と、自分の荷物（飛んでいく絵も、同じ大きさから始まる） */
export const ART = { good: 54, bag: 38 } as const;

/** 小さいカードの高さ（style.css の .mc）と、ふだんの幅。枠がせまいときは、枠の幅まで細くする（隣のカードと重ならないように） */
const CARD_H = 90, CARD_W = 66;
/** 押す場所どうしの間（ui-rules の下限）と、奥の列に並ぶ数の上限。得意な品で1つ増えて、これを超えた分のレリックは、手前の列の右端へ移す（奥の列を詰めると、カードの名前が読めなくなるため） */
const GAP = 6, FAR_MAX = 6;
const stepOf = (r: Row, n: number): number => Math.min(r.step, Math.floor(r.w / Math.max(1, n)));
const leftOf = (r: Row, i: number, n: number): number => r.x + i * stepOf(r, n);
const sizeOf = (r: Row, n: number): number => Math.min(r.size, stepOf(r, n) - GAP);
const tiltOf = (r: Row, i: number): number => r.tilt[i % Math.max(1, r.tilt.length)] ?? 0;
const place = (r: Row, i: number, n: number): string => "left:" + leftOf(r, i, n) + "px;top:" + r.y + "px;width:" + sizeOf(r, n) + "px;--card:" + Math.min(CARD_W, sizeOf(r, n)) + "px;--r:" + tiltOf(r, i) + "deg";
/** 品物の置き場所。far＝奥の列か、i・n＝その列の何番目か・列の数 */
interface Spot { sid: string; far: boolean; i: number; n: number }
/** 商人の品の置き場所の一覧。奥の列はカードとレリック、手前の列は装備とアイテム */
function spotsFor(fav: GoodGroup | undefined): Spot[]
{
    const all = shopSlots(fav), back = all.filter(x => x.group === "card" || x.group === "relic"), far = back.slice(0, FAR_MAX), near = [...all.filter(x => !back.includes(x)), ...back.slice(FAR_MAX)];
    return [far, near].flatMap((row, k) => row.map((x, i): Spot => ({ sid: x.sid, far: k === 0, i, n: row.length })));
}

// 動き（shopfx.ts）の出発点と行き先。絵のまん中を指す
export const MERCHANT_AT: Pt = [320, 140];      // 5人とも、絵のこの辺りに胸が来る（変更前 [346, 142]。商人が1人だったとき）
/** 財布の欄の左上。PURSE_AT は、その中の金貨 */
const PURSE = { x: 608, y: 318 } as const;
/** 商人の吹き出し・品書き・下の右のボタンの場所。吹き出しは、せりふが2行のとき、4人で並ぶ5枚目のカードにちょうどかからない */
const TALK = "left:396px;top:62px;width:186px", SLIP = "left:604px;top:64px;width:184px;height:244px";
const LEAVE = "left:700px;top:324px;width:88px;height:46px;font-size:15px", UNWATCH = "left:676px;top:324px;width:112px;height:62px;font-size:14px;line-height:1.2";
export const PURSE_AT: Pt = [PURSE.x + 12, PURSE.y + 26];
/** 荷物の列の、左から k 番目の絵 */
export const bagAt = (k: number): Pt => [leftOf(BAG, k, 1) + 23, BAG.y + 22];
/** 商人の品が置いてある所と、傾き。奥の列のレリックは、カードと足もとをそろえるため、30 下げてある（style.css の .gd.relic） */
export function goodAt(g: Good, mates: number, fav: GoodGroup | undefined): { at: Pt; tilt: number }
{
    const look = layoutFor(mates), spot = spotsFor(fav).find(x => x.sid === g.sid) ?? { sid: g.sid, far: true, i: 0, n: 1 }, r = spot.far ? look.far : look.near;
    return { at: [leftOf(r, spot.i, spot.n) + sizeOf(r, spot.n) / 2, r.y + (g.kind === "card" ? CARD_H / 2 : g.kind === "relic" && spot.far ? 30 + ART.good / 2 : ART.good / 2)], tilt: tiltOf(r, spot.i) };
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

/** 得意な品の、割引の言い方（20％引き → 2割引） */
const OFF_WORD = FAV_DISCOUNT / 10 + "割引";
const GROUP_NAME: Record<GoodGroup, string> = { card: "カード", gear: "装備", item: "アイテム", relic: "レリック" };

/** 商人の品1つ。売れた所は空けたままにする（詰めると、選ぼうとした品の場所がずれて、押し間違える） */
function goodHtml(s: ShopScene, { sid, far, i, n }: Spot, look: Layout): string
{
    const g = s.stock.find(x => x.sid === sid), at = place(far ? look.far : look.near, i, n);
    if (!g) return '<span class="gd sold" data-spot="' + sid + '" style="' + at + '">売り切れ</span>';
    const f = faceOf(g, s.me), on = s.pick?.side === "buy" && s.pick.sid === sid;
    const cost = costOf(s.me, g);
    return '<button class="gd ' + (!f.card && far ? g.kind : "") + (on ? " on" : "") + (cost > s.me.coin ? " poor" : "") + '" data-act="shoppick" data-sid="' + sid + '" aria-label="' + f.name + "　" + cost + (g.was !== undefined ? "　" + OFF_WORD : "") + '" style="' + at + '"><span class="lay">' + ghostArt(g, s.me) + '</span><span class="price' + (g.was !== undefined ? " off" : "") + '">' + coinHtml(cost, 15) + "</span></button>";
}

function bagHtml(s: ShopScene): string
{
    const list = owned(s.me);
    const label = '<div class="abs hd" style="left:42px;top:358px;font-size:14px;line-height:1.25;color:var(--gold)">' + (s.who ? "仲間の荷物" : "自分の荷物") + (s.who ? "" : '<br><span style="font:12px var(--font-body);color:var(--text)">選ぶと売れる</span>') + "</div>";
    if (!list.length) return label + '<div class="abs" style="left:146px;top:366px;font-size:13px">売れる荷物は、まだ無い。</div>';
    return label + list.map((o, k) =>
    {
        const on = s.pick?.side === "sell" && s.pick.slot === o.slot && s.pick.i === o.i;
        return '<button class="gd own' + (on ? " on" : "") + '" data-act="shopbag" data-slot="' + o.slot + '" data-i="' + o.i + '" aria-label="' + o.face.name + (s.who ? "　" : "を売る　") + o.price + '" style="' + place(BAG, k, list.length) + '">' + o.face.art(ART.bag) + "<small>＋" + o.price + "</small></button>";
    }).join("");
}

/** 品書き：選んだものの絵・名前・効果と、買う（売る）ボタン。買えないときは、理由を書く。武器・防具は、絵を押すと「くわしく見る」画面（app.ts の lookHtml。効果の全文と、もとの持ち主を考える手がかり）が開く */
function slipHtml(s: ShopScene): string
{
    const pick = s.pick, open = '<div class="slip" style="' + SLIP + '">';
    const good = pick?.side === "buy" ? s.stock.find(g => g.sid === pick.sid) : undefined;
    const own = pick?.side === "sell" ? owned(s.me).find(o => o.slot === pick.slot && o.i === pick.i) : undefined;
    const f = good ? faceOf(good, s.me) : own?.face;
    if (!f) return open + '<div class="word"><span>' + markSvg("shop", 78) + "</span><div>" + (s.msg || "品物を押すと、<br>説明が見られる") + "</div></div></div>";
    const block = good ? buyBlock(s.me, good) : null;
    const slot = good ? (good.kind === "weapon" || good.kind === "armor" ? good.kind : null) : own && own.slot !== "item" ? own.slot : null, id = good ? (good.kind === "card" ? "" : good.id) : own && own.slot !== "item" ? s.me[own.slot] : "";
    const pic = slot ? '<button class="pic more" data-act="look" data-slot="' + slot + '" data-id="' + id + '"' + (good ? ' data-sid="' + good.sid + '"' : "") + ' aria-label="' + f.name + 'を、くわしく見る">' + f.art(58) + "<span>くわしく</span></button>" : '<span class="pic">' + f.art(72) + "</span>";
    const button = s.who ? "" : good
        ? '<button class="btn go deal' + (block ? " dim" : "") + '" data-act="buy" data-sid="' + good.sid + '">買う　' + (good.was !== undefined ? "<s>" + priceFor(s.me, good.was) + "</s>" : "") + coinHtml(costOf(s.me, good), 17) + "</button>"
        : own ? '<button class="btn go deal" data-act="sell" data-slot="' + own.slot + '" data-i="' + own.i + '">売る　' + coinHtml("＋" + own.price, 17) + "</button>" : "";
    return open + '<div class="top">' + pic + '<span><b class="nm">' + f.name + "</b><small>" + f.tag + "</small></span></div><p>" + f.text + (block && !s.who ? '<small class="no">' + block + "</small>" : f.note ? "<small>" + f.note + "</small>" : "") + "</p>" + button + "</div>";
}

export function shopHtml(s: ShopScene): string
{
    const look = layoutFor(s.mates), left = s.fav && s.stock.some(g => g.was !== undefined);
    const deal = s.fav && left ? '<span class="bargain">' + GROUP_NAME[s.fav] + "が " + OFF_WORD + "</span>" : "";
    return merchantHtml(s.mer.id, s.floorIndex) + rugHtml(look) + '<div class="talk" style="' + TALK + '"><b>' + esc(s.mer.name) + "</b>「" + esc(s.stock.length ? s.mer.hello : s.mer.sold) + "」" + deal + "</div>" +
        spotsFor(s.fav).map(x => goodHtml(s, x, look)).join("") + bagHtml(s) + slipHtml(s) +
        '<div class="purse" style="left:' + PURSE.x + "px;top:" + PURSE.y + 'px"><small>お金</small>' + coinHtml(s.me.coin, 20) + "</div>" +
        (s.who ? '<button class="btn go" data-act="unwatch" style="' + UNWATCH + '">観戦をやめて<br>地図にもどる</button>' : '<button class="btn" data-act="shopout" style="' + LEAVE + '">店を出る</button>') +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (s.who ? s.who + " の買い物を観戦中（見るだけ）" : s.msg || (deal ? "この店のお得：赤い値札（" + GROUP_NAME[s.fav as GoodGroup] + "。" + FAV_EXTRA + "つ多く、" + OFF_WORD + "）。" : "") + "布の奥が商人の品、手前が自分の荷物。押すと、右に説明が出ます。") + "</div>";
}

// ---------- 敷き布の絵 ----------
const rugs = new Map<Layout, string>();
const RUG_BOX = { x: 0, y: RUG.top - 8, w: 604, h: RUG.bottom - RUG.top + 24 } as const;

let warming = false;
/** 地図を見ている間に、筆で描く絵（宝箱・敷き布・金貨）を1つずつ描いておく。店に入った瞬間に全部描くと、遅いスマホで1秒近く止まる（4分の1の速さの計測で 0.7 秒だった） */
export function prepareArt(mates: number): void
{
    if (warming) return;
    warming = true;
    const jobs: (() => unknown)[] = [() => chestImg(240), () => rugHtml(layoutFor(mates)), () => coinHtml(0, 13)];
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
