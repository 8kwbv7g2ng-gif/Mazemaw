// 商人の店の画面の見本5つ（ゲームには未使用）。品物・値段・売り買いは本物のルール（src/core）で動く。
// 開き方：index.html#1 〜 #5。撮るとき・見直すときに使う。
import "../../../src/client/style.css";
import "./samples.css";
import { Card, Good, Member, Run, buy, cardKind, currencyName, effDef, gearDef, isBattleUse, makeStock, newRun, priceFor, rarityOf, RARITY_NAMES, relicDef, sell, sellPrice, GearKind, ITEM_MAX } from "../../../src/core";
import { Shape, artUrl } from "../../../src/client/inkart";
import { W, goodsImg } from "./goods";
import { merchantImg } from "../../../src/client/merchant";
import { MAP, SKIN, applySkin } from "../../../src/client/skin";
import { newCanvas } from "../../../src/client/mapsheet";
import { Pen } from "../../../src/client/mappen";
import { Pt, seeded } from "../../../src/client/mapshape";
import floorArt from "../../../src/client/art/bg_floor1_lit.webp";

// ---------- 本物のルールで、店を1つ用意する ----------
const run: Run = newRun(5, 1), me = run.members[0] as Member, stock: Good[] = makeStock(run);
me.coin = 100; me.weapon = "w3"; me.armor = "a1"; me.items = ["i1", "b1"]; me.relics = ["r1"];
/** 選んでいるもの。buy は品物の sid、sell は持ち物の場所 */
type Pick = { side: "buy"; sid: string } | { side: "sell"; slot: GearKind; i: number };
let look = Number(location.hash.slice(1)) || 1, sel: Pick | null = null, tab = 0, said = "", basket: string[] = [], give: string[] = [];
const first = (kind: string): string => stock.find(g => g.kind === kind)?.sid ?? "";

// ---------- 品物の見せ方（どの案でも同じ） ----------
interface Face { id: string; name: string; tag: string; text: string; note?: string; tone: string; card?: Card }
const nb = (s: string): string => '<span style="white-space:nowrap">' + s + "</span>";      // 「＋4」などが、行の終わりで割れないように
const TONE = { weapon: SKIN.atk, armor: SKIN.def, item: SKIN.mix, relic: SKIN.gold } as const;
function cardFace(c: Card): Face
{
    const def = effDef(c), mix = c.a > 0 && c.g > 0, k = cardKind(c);
    const name = (def ? def.name : mix ? "反撃" : c.a > 0 ? "斬撃" : "防御") + "＋".repeat(c.n);
    const text = [c.a ? "敵に " + c.a + " ダメージ。" : "", c.g ? "守り " + c.g + "。" : "", def?.text ? def.text + "。" : ""].join("");
    return { id: "card", name, tag: ({ attack: "攻撃", skill: "スキル", power: "強化" })[k] + "カード・" + RARITY_NAMES[rarityOf(c) - 1], text, note: "デッキに1枚入る（いま " + me.deck.length + " 枚）" + (def?.pair ? "／◇" + def.pair : ""), tone: mix ? SKIN.mix : c.a > 0 ? SKIN.atk : c.g > 0 ? SKIN.def : SKIN.mix, card: c };
}
function gearFace(kind: GearKind, id: string, mine = false): Face
{
    const d = gearDef(kind, id), tone = TONE[kind];
    if (kind === "item") return { id, name: d?.name ?? "？", tag: isBattleUse(d?.use) ? "アイテム・戦闘で使う" : "アイテム・地図で使う", text: (d?.text ?? "") + "。", note: mine ? "" : "アイテムは " + me.items.length + "／" + ITEM_MAX + " 個", tone };
    const now = gearDef(kind, kind === "weapon" ? me.weapon : me.armor), what = kind === "weapon" ? "攻撃のダメージ" : "守り";
    return { id, name: d?.name ?? "？", tag: kind === "weapon" ? "武器" : "防具", text: what + nb("＋" + (d?.bonus ?? 0)) + "。", note: mine ? "いま身につけている" : now ? "いまの" + now.name + nb("（＋" + (now.bonus ?? 0) + "）") + "は、" + nb(sellPrice(now) + currencyName) + "で引き取る" : "", tone };
}
const faceOf = (g: Good): Face => g.kind === "card" ? cardFace(g.card) : g.kind === "relic" ? { id: g.id, name: relicDef(g.id)?.name ?? "？", tag: "レリック・持つだけで効く", text: (relicDef(g.id)?.text ?? "") + "。", note: "", tone: SKIN.gold } : gearFace(g.kind, g.id);
interface Own { slot: GearKind; i: number; id: string; price: number; face: Face }
function owned(): Own[]
{
    const out: Own[] = [], add = (slot: GearKind, i: number, id: string | null): void => { const d = gearDef(slot, id); if (d && id) out.push({ slot, i, id, price: sellPrice(d), face: gearFace(slot, id, true) }); };
    add("weapon", 0, me.weapon); add("armor", 0, me.armor); me.items.forEach((id, i) => add("item", i, id));
    return out;
}

// カードの絵：いまのカードと同じ剣と盾を、品物と同じ筆で
const SWORD: Shape[] = [{ d: "M50 6 L56 12 L28 42 L21 36 Z", c: SKIN.steel }, { d: "M50 12 L26 38", w: 1.1 }, { d: "M14 32 L20 31 L33 44 L32 50 Z", c: SKIN.gold }, { d: "M19 41 L23 45 L12 56 L8 52 Z", c: W.leather }];
const SHIELD: Shape[] = [{ d: "M32 6 Q42 12 55 11 Q56 42 32 59 Q8 42 9 11 Q22 12 32 6 Z", c: SKIN.def }, { d: "M32 12 L32 52 M13 27 L51 27", w: 1.8, ink: SKIN.steel }];
const SWING: Shape[] = [{ d: "M6 22 Q22 4 44 10 M10 32 Q18 20 30 18", w: 2, ink: SKIN.atk }];
const STAR: Shape[] = [{ d: "M32 4 L39 24 L60 25 L43 38 L50 59 L32 46 L14 59 L21 38 L4 25 L25 24 Z", c: SKIN.mix }, { d: "O 32 33 7 7", c: SKIN.cyan, flat: true }];
const cardArt = (c: Card, size: number): string => { const k = c.a > 0 && c.g > 0 ? "mix" : c.a > 0 ? ((effDef(c)?.hits ?? 1) > 1 ? "multi" : "atk") : c.g > 0 ? "def" : "fx";
    return '<img alt="" src="' + artUrl("c:" + k, k === "atk" ? SWORD : k === "multi" ? [...SWING, ...SWORD] : k === "def" ? SHIELD : k === "mix" ? [...SHIELD, ...SWORD] : STAR) + '" style="width:' + size + "px;height:" + size + 'px">'; };
const pic = (f: Face, size: number): string => f.card ? cardArt(f.card, size) : goodsImg(f.id, size);
/** 店に並べる小さいカード（幅 w）。数字は大きく、説明は選んだときに出す */
const mini = (f: Face, w = 78): string => { const c = f.card as Card; return '<span class="mc" style="width:' + w + "px;height:" + Math.round(w * (w < 70 ? 1.36 : 1.3)) + "px;border-color:" + f.tone + '"><i class="cost">' + (effDef(c)?.cost ?? 1) + "</i><b" + (f.name.length > 4 || w < 70 ? ' class="s"' : "") + ">" + f.name + "</b>" + cardArt(c, Math.round(w * (w < 70 ? 0.5 : 0.56))) + '<em>' + (c.a ? '<u style="color:' + SKIN.atkText + '">攻' + c.a + "</u>" : "") + (c.g ? '<u style="color:' + SKIN.defText + '">守' + c.g + "</u>" : "") + (!c.a && !c.g ? "とくしゅ" : "") + "</em></span>"; };
const coin = (n: number | string, size = 14): string => '<span class="coin">' + goodsImg("coin", size + 2) + "<b style=\"font-size:" + size + 'px">' + n + "</b></span>";
const price = (g: Good): number => priceFor(me, g.price);
const isSel = (g: Good): boolean => look === 4 ? basket.includes(g.sid) : sel?.side === "buy" && sel.sid === g.sid;
const ownSel = (o: Own): boolean => look === 4 ? give.includes(o.slot + o.i) : sel?.side === "sell" && sel.slot === o.slot && sel.i === o.i;
const box = (l: number, t: number, w: number, h: number, more = ""): string => "left:" + l + "px;top:" + t + "px;width:" + w + "px;height:" + h + "px;" + more;
/** 押せる品物 */
const good = (g: Good, style: string, inner: string, cls = ""): string => '<button class="gd ' + cls + (isSel(g) ? " on" : "") + (price(g) > me.coin ? " poor" : "") + '" data-buy="' + g.sid + '" style="' + style + '">' + inner + "</button>";
const mine = (o: Own, style: string, inner: string, cls = ""): string => '<button class="gd ' + cls + (ownSel(o) ? " on" : "") + '" data-sell="' + o.slot + ":" + o.i + '" style="' + style + '">' + inner + "</button>";
const picked = (): { f: Face; cost: number; can: boolean; sell: boolean } | null =>
{
    if (sel?.side === "buy") { const s = sel.sid, g = stock.find(x => x.sid === s); if (g) return { f: faceOf(g), cost: price(g), can: price(g) <= me.coin, sell: false }; }
    if (sel?.side === "sell") { const s = sel, o = owned().find(x => x.slot === s.slot && x.i === s.i); if (o) return { f: o.face, cost: o.price, can: true, sell: true }; }
    return null;
};
/** 品書き：選んだ品物の絵・名前・効果・買う（売る）ボタン */
function slip(l: number, t: number, w: number, h: number, big = 74): string
{
    const p = picked();
    if (!p) return '<div class="slip" style="' + box(l, t, w, h) + '"><p style="padding:10px;color:var(--sub)">「' + (said || "気になる品を、押してみな」").replace(/」$/, "") + "」</p></div>";
    return '<div class="slip" style="' + box(l, t, w, h) + '"><div class="top"><span class="pc" style="width:' + big + "px;height:" + big + 'px">' + pic(p.f, big - 8) + '</span><span><b class="nm">' + p.f.name + '</b><small style="color:var(--gold)">' + p.f.tag + "</small></span></div><p>" + p.f.text + (p.f.note ? "<small>" + p.f.note + "</small>" : "") + '</p><button class="btn go deal' + (p.can ? "" : " dim") + '" data-deal="1">' + (p.sell ? "売る　＋" : "買う　") + coin(p.cost, 17) + "</button></div>";
}
const out = (l: number, t: number, w = 112, h = 40): string => '<button class="btn" data-out="1" style="' + box(l, t, w, h, "font-size:15px") + '">店を出る</button>';
const purse = (l: number, t: number): string => '<div class="purse" style="left:' + l + "px;top:" + t + 'px"><small>お金</small>' + coin(me.coin, 20) + "</div>";
const top = (): string => '<div class="pl me" style="left:12px"><b>★自分</b>　体力 40　' + me.coin + currencyName + '<br><small class="go">買い物をしている…</small></div>' + [1, 2, 3].map(p => '<div class="pl" style="left:' + (12 + p * 196) + 'px;opacity:.35"><b>空き</b></div>').join("");
const bar = (s: string): string => '<div class="bar" style="bottom:6px;height:28px;padding:4px 12px;font-size:12px">' + (said || s) + "</div>";
const by = (...k: string[]): Good[] => stock.filter(g => k.includes(g.kind));

// ---------- 背景の絵 ----------
const shade = (c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number): void => { const g = c.createRadialGradient(x, y, 0, x, y, r), h = (n: number): string => Math.round(n * 255).toString(16).padStart(2, "0"); g.addColorStop(0, col + h(a)); g.addColorStop(0.45, col + h(a * 0.4)); g.addColorStop(1, col + "00"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
/** 木の板1枚。木目と、ふちの明るい線・影の線 */
function plank(c: CanvasRenderingContext2D, p: Pen, x: number, y: number, w: number, h: number, col: string, dark: number): void
{
    const wide = w > h, r = p.rand;
    c.fillStyle = col; c.fillRect(x, y, w, h); c.globalAlpha = dark + r() * 0.12; c.fillStyle = SKIN.dark; c.fillRect(x, y, w, h); c.globalAlpha = 1;
    p.ink = SKIN.dark;
    for (let i = 0, n = Math.round((wide ? h : w) / 5); i < n; i++) { const k = (i + 0.3 + r() * 0.5) / n, s = r() * 0.4, e = 0.5 + r() * 0.5, L = wide ? w : h, bend = (r() - 0.5) * 3; const q: Pt[] = [0, 0.5, 1].map(t => { const a = (s + (e - s) * t) * L, b = k * (wide ? h : w) + (t === 0.5 ? bend : 0); return wide ? [x + a, y + b] as const : [x + b, y + a] as const; }); p.line(q, 0.7, 0.35, 0.2); }
    p.line(wide ? [[x, y + h - 0.6], [x + w, y + h - 0.6]] : [[x + w - 0.6, y], [x + w - 0.6, y + h]], 1.5, 0.75, 0.1, false);
    p.ink = SKIN.ink; p.line(wide ? [[x, y + 0.9], [x + w, y + 0.9]] : [[x + 0.8, y], [x + 0.8, y + h]], 0.8, 0.28, 0.4);
}
/** 布の日よけ */
function awning(c: CanvasRenderingContext2D, p: Pen, x: number, y: number, w: number, h: number, n: number): void
{
    const s = w / n;
    for (let i = 0; i < n; i++)
    {
        const a = x + i * s, d = new Path2D("M" + a + " " + y + "H" + (a + s) + "V" + (y + h) + "Q" + (a + s / 2) + " " + (y + h + 15) + " " + a + " " + (y + h) + "Z");
        c.fillStyle = i % 2 ? W.paper : W.hood; c.fill(d);
        const g = c.createLinearGradient(0, y, 0, y + h + 10); g.addColorStop(0, SKIN.dark + "b0"); g.addColorStop(0.5, SKIN.dark + "40"); g.addColorStop(1, SKIN.dark + "90"); c.fillStyle = g; c.fill(d);
        p.ink = SKIN.ink; p.line([[a, y + h], [a + s * 0.22, y + h + 5.5], [a + s / 2, y + h + 7.6], [a + s * 0.78, y + h + 5.5], [a + s, y + h]], 1.6, 0.9, 0.05);
        p.ink = SKIN.dark; for (let k = 0; k < 7; k++) { const q = a + s * (0.55 + p.rand() * 0.42); p.flick([q, y + 4], [q - 3, y + h - 2 + p.rand() * 6], 0.8, 0.35); }
    }
}
const kept = new Map<string, string>();
/** 背景を1回だけ描いて、とっておく */
function scene(key: string, f: (c: CanvasRenderingContext2D, p: Pen) => void): string
{
    let u = kept.get(key);
    if (!u) { const [cv, c] = newCanvas(); c.fillStyle = SKIN.paper; c.fillRect(0, 0, 800, 450); f(c, new Pen(c, SKIN.ink, seeded(key.length, 7, key.charCodeAt(0)))); u = cv.toDataURL("image/webp", 0.9); kept.set(key, u); }
    return '<img class="abs" alt="" src="' + u + '" style="left:0;top:0;width:800px;height:450px">';
}
const vignette = (c: CanvasRenderingContext2D): void => { const g = c.createLinearGradient(0, 62, 0, 84); g.addColorStop(0, SKIN.dark + "b0"); g.addColorStop(1, SKIN.dark + "00"); c.fillStyle = g; c.fillRect(0, 62, 800, 22); c.fillStyle = SKIN.paper; c.fillRect(0, 0, 800, 63); c.fillRect(0, 410, 800, 40); };

// ---------- 1：夜店の棚 ----------
function shelf(): string
{
    const bg = scene("shelf", (c, p) =>
    {
        for (let x = 0; x < 214; x += 30.6) plank(c, p, x, 62, 30.6, 350, W.wood, 0.78);
        for (let x = 214; x < 800; x += 36.7) plank(c, p, x, 62, 36.7, 350, W.wood, 0.70);
        shade(c, 214, 130, 230, SKIN.fire, 0.42); shade(c, 640, 120, 260, SKIN.fire, 0.22); shade(c, 420, 230, 240, SKIN.fire, 0.12);
        for (const y of [204, 305]) { c.fillStyle = SKIN.dark; c.globalAlpha = 0.5; c.fillRect(218, y + 10, 574, 12); c.globalAlpha = 1; plank(c, p, 214, y, 582, 11, SKIN.woodLight, 0.12); }
        plank(c, p, 210, 62, 9, 270, SKIN.woodLight, 0.3); plank(c, p, 791, 62, 9, 270, SKIN.woodLight, 0.4);
        plank(c, p, 0, 226, 210, 13, SKIN.woodLight, 0.12);
        for (let x = 0; x < 210; x += 42) plank(c, p, x, 239, 42, 175, W.wood, 0.52);
        c.fillStyle = W.cloak; c.fillRect(214, 336, 586, 76); const g = c.createLinearGradient(0, 336, 0, 412); g.addColorStop(0, SKIN.dark + "50"); g.addColorStop(1, SKIN.dark + "c0"); c.fillStyle = g; c.fillRect(214, 336, 586, 76);
        p.ink = SKIN.ink; p.line([[216, 338], [798, 338]], 1.8, 0.8, 0.05); p.ink = SKIN.gold; p.line([[220, 342], [798, 342]], 0.9, 0.5, 0.5);
        for (let i = 0; i < 90; i++) { p.ink = SKIN.dark; const x = 216 + p.rand() * 580, y = 345 + p.rand() * 60; p.flick([x, y], [x + 9, y - 7], 0.7, 0.4); }
        awning(c, p, 0, 62, 800, 17, 20); vignette(c);
    });
    const tagged = (g: Good, x: number, y: number, w: number, inner: string, name = true): string => good(g, box(x, y, w, 0, "height:auto"), inner + '<span class="tag">' + (name ? "<small>" + faceOf(g).name + "</small>" : "") + coin(price(g), 14) + "</span>", "stand");
    const cards = by("card").map((g, i) => tagged(g, 228 + i * 88, 97, 84, mini(faceOf(g)), false)).join("");
    const relics = by("relic").map((g, i) => tagged(g, 596 + i * 96, 128, 92, '<span class="halo">' + pic(faceOf(g), 66) + "</span>")).join("");
    const rest = by("weapon", "armor", "item").map((g, i) => tagged(g, 224 + i * 81, 240, 80, pic(faceOf(g), 62))).join("");
    const bag = owned().map((o, i) => mine(o, box(290 + i * 66, 347, 60, 60), pic(o.face, 40) + "<small>＋" + o.price + "</small>", "slot")).join("") + '<span class="slot empty" style="' + box(290 + owned().length * 66, 347, 60, 60) + '">空き</span>';
    return bg + merchantImg(174, "position:absolute;left:14px;top:62px;clip-path:inset(0 0 5% 0)") + cards + relics + rest + slip(8, 232, 200, 174, 48) +
        '<div class="abs hd" style="left:226px;top:352px;font-size:15px;line-height:1.25;color:var(--gold)">荷物を<br>売る</div>' + bag + purse(630, 356) + out(706, 356, 84, 44) + bar("品物を押すと、左の品書きに説明が出ます。下の自分の荷物を押すと、売れます。");
}

// ---------- 2：迷宮の露店（敷き布） ----------
const floorImg = new Image(); floorImg.src = floorArt;
function rug(): string
{
    const bg = scene("rug", (c, p) =>
    {
        c.drawImage(floorImg, 0, 0, 1600, 900, 0, 30, 800, 450); c.fillStyle = SKIN.paper; c.globalAlpha = 0.5; c.fillRect(0, 0, 800, 450); c.globalAlpha = 1;
        const q: Pt[] = [[84, 184], [528, 184], [592, 404], [8, 404]], d = new Path2D("M84 184L528 184L592 404L8 404Z");
        c.fillStyle = SKIN.dark; c.globalAlpha = 0.6; c.translate(4, 8); c.fill(d); c.translate(-4, -8); c.globalAlpha = 1; c.fillStyle = W.hood; c.fill(d); c.save(); c.clip(d);
        const at = (u: number, v: number): Pt => { const x0 = 84 - 76 * v, x1 = 528 + 64 * v; return [x0 + (x1 - x0) * u, 184 + 220 * v]; };
        const quad = (a: number, b: number, e: number, f: number): Path2D => new Path2D("M" + [at(a, b), at(e, b), at(e, f), at(a, f)].map(z => z.join(" ")).join("L") + "Z");
        c.fillStyle = W.cloak; c.fill(quad(0.035, 0.05, 0.965, 0.95)); c.fillStyle = SKIN.dark; c.globalAlpha = 0.42; c.fill(quad(0.035, 0.05, 0.965, 0.95)); c.globalAlpha = 1;
        c.fillStyle = W.hood; c.fill(quad(0.035, 0.735, 0.965, 0.765));
        p.ink = SKIN.gold; for (const [a, b, e, f] of [[0.02, 0.028, 0.98, 0.972], [0.05, 0.075, 0.95, 0.722], [0.05, 0.78, 0.95, 0.94]] as const) p.line([at(a, b), at(e, b), at(e, f), at(a, f), at(a, b)].flatMap((z, i, l) => { const n = l[i + 1]; return n ? [z, [(z[0] * 2 + n[0]) / 3, (z[1] * 2 + n[1]) / 3] as const, [(z[0] + n[0] * 2) / 3, (z[1] + n[1] * 2) / 3] as const] : [z]; }), 1.2, 0.65, 0.15);
        for (let i = 0; i < 260; i++) { p.ink = SKIN.dark; const [x, y] = at(p.rand(), p.rand()); p.flick([x, y], [x + 8, y - 5], 0.7, 0.35); }
        c.restore(); shade(c, 306, 140, 330, SKIN.fire, 0.42); shade(c, 420, 110, 120, SKIN.gold, 0.28);
        p.ink = SKIN.ink; p.line([q[0] as Pt, q[1] as Pt], 1.4, 0.8, 0.05); for (let x = 12; x < 590; x += 9) p.line([[x, 404], [x + (p.rand() - 0.5) * 4, 411]], 1.6, 0.85, 0);
        const v = c.createLinearGradient(560, 0, 640, 0); v.addColorStop(0, SKIN.paper + "00"); v.addColorStop(1, SKIN.paper + "c8"); c.fillStyle = v; c.fillRect(560, 0, 240, 450); vignette(c);
    });
    const lay = (g: Good, x: number, y: number, r: number, inner: string): string => good(g, box(x, y, 78, 0, "height:auto;--r:" + r + "deg"), '<span class="sh">' + inner + "</span>" + '<span class="chip2">' + coin(price(g), 13) + "</span>", "lay");
    const far = by("card").map((g, i) => lay(g, 92 + i * 74, 164, [-6, 3, -2, 5][i] ?? 0, mini(faceOf(g), 66))).join("") + by("relic").map((g, i) => lay(g, 390 + i * 66, 192, 0, '<span class="halo">' + pic(faceOf(g), 52) + "</span>")).join("");
    const near = by("weapon", "armor", "item").map((g, i) => lay(g, 46 + i * 71, 279, [-8, 5, 0, -4, 6, -5, 8][i] ?? 0, pic(faceOf(g), 54))).join("");
    const bag = owned().map((o, i) => mine(o, box(136 + i * 82, 356, 78, 44), pic(o.face, 38) + "<small>＋" + o.price + "</small>", "flat")).join("");
    return bg + merchantImg(150, "position:absolute;left:236px;top:60px;clip-path:inset(0 0 14% 0)") +
        '<div class="say" style="left:396px;top:80px;width:180px">「先に買った人の分は、<br>　もう無いよ」</div>' + far + near + '<div class="abs hd" style="left:42px;top:358px;font-size:14px;line-height:1.25;color:var(--gold)">自分の荷物<br><span style="font-size:12px;color:var(--text)">押すと売れる</span></div>' + bag +
        slip(604, 72, 184, 232, 86) + purse(608, 314) + out(700, 322, 88, 44) + bar("布の奥が商人の品、手前が自分の荷物。押すと、右に説明が出ます。");
}

// ---------- 3：商人の帳面 ----------
const PAGES: { name: string; kinds: string[]; col: string }[] = [{ name: "カード", kinds: ["card"], col: SKIN.atk }, { name: "装備", kinds: ["weapon", "armor"], col: SKIN.def }, { name: "アイテム", kinds: ["item"], col: SKIN.enemy }, { name: "レリック", kinds: ["relic"], col: SKIN.mix }, { name: "売る", kinds: [], col: SKIN.boss }];
function book(): string
{
    const bg = scene("book", (c, p) =>
    {
        for (let y = 62; y < 412; y += 44) plank(c, p, 0, y, 800, 44, W.wood, 0.70);
        shade(c, 60, 90, 330, SKIN.fire, 0.45);
        const rr = (x: number, y: number, w: number, h: number, r: number): Path2D => { const q = new Path2D(); q.roundRect(x, y, w, h, r); return q; };
        c.fillStyle = SKIN.dark; c.globalAlpha = 0.6; c.fill(rr(100, 76, 676, 330, 10)); c.globalAlpha = 1; c.fillStyle = W.hood; c.fill(rr(96, 68, 676, 332, 10)); p.ink = SKIN.ink; p.line([[98, 70], [434, 69], [770, 70]], 1.6, 0.8, 0.05); p.line([[98, 398], [434, 399], [770, 398]], 1.6, 0.8, 0.05);
        const page = (x0: number, x1: number, spine: number): void =>
        {
            const d = new Path2D("M" + x0 + " 78 Q" + (x0 + x1) / 2 + " 72 " + x1 + " 78 L" + x1 + " 392 Q" + (x0 + x1) / 2 + " 386 " + x0 + " 392 Z");
            c.save(); c.fillStyle = MAP.paper[1]; c.fill(d); c.clip(d); c.fillStyle = MAP.paper[0]; c.globalAlpha = 0.62; c.fill(d); c.globalAlpha = 1;
            const g = c.createLinearGradient(spine, 0, spine === x0 ? x1 : x0, 0); g.addColorStop(0, SKIN.dark + "c0"); g.addColorStop(0.12, SKIN.dark + "30"); g.addColorStop(0.6, SKIN.dark + "00"); g.addColorStop(1, SKIN.dark + "50"); c.fillStyle = g; c.fillRect(x0, 60, x1 - x0, 340);
            p.ink = MAP.line; for (let i = 0; i < 150; i++) { const x = x0 + p.rand() * (x1 - x0), y = 78 + p.rand() * 314, l = 4 + p.rand() * 14; p.flick([x, y], [x + l, y + (p.rand() - 0.5) * 3], 0.5, 0.16); }
            c.restore(); p.ink = MAP.line; p.line([[x0, 78], [(x0 + x1) / 2, 75], [x1, 78]], 1.1, 0.7, 0.1);
        };
        page(106, 434, 434); page(434, 762, 434); p.ink = SKIN.dark; p.line([[434, 78], [434, 392]], 2.4, 0.8, 0, false); vignette(c);
    });
    const pg = PAGES[tab] as typeof PAGES[0], rows = tab === 4 ? owned().map(o => ({ html: (s: string, i: string) => mine(o, s, i, "row"), f: o.face, n: "＋" + o.price })) : by(...pg.kinds).map(g => ({ html: (s: string, i: string) => good(g, s, i, "row"), f: faceOf(g), n: String(price(g)) }));
    const marks = PAGES.map((t, i) => '<button class="mark' + (i === tab ? " on" : "") + '" data-tab="' + i + '" style="top:' + (92 + i * 58) + "px;background:" + t.col + '">' + t.name + "</button>").join("");
    const list = rows.map((r, i) => r.html(box(120, 116 + i * 53, 296, 49), pic(r.f, 44) + '<span><b>' + r.f.name + "</b><small>" + r.f.tag + "</small></span>" + coin(r.n, 16))).join("");
    const p = picked();
    const right = p ? '<div class="abs bigpic" style="' + box(534, 88, 130, 118) + '">' + pic(p.f, 116) + '</div><div class="abs hd" style="left:452px;top:208px;width:294px;text-align:center;font-size:24px">' + p.f.name + '</div><div class="abs" style="left:456px;top:240px;width:286px;text-align:center;font-size:14px;line-height:1.55"><small style="color:var(--gold);font-size:12px">' + p.f.tag + "</small><br>" + p.f.text + '<br><small style="font-size:12px;color:var(--text);opacity:.8">' + (p.f.note ?? "") + '</small></div><button class="btn go deal' + (p.can ? "" : " dim") + '" data-deal="1" style="position:absolute;' + box(504, 336, 190, 46) + '">' + (p.sell ? "売る　＋" : "買う　") + coin(p.cost, 18) + "</button>" : "";
    return bg + marks + '<div class="abs hd" style="left:122px;top:84px;font-size:20px;color:var(--gold)">' + (tab === 4 ? "自分の荷物を売る" : pg.name + "の品書き") + "</div>" + list + right + purse(122, 344) + out(316, 350, 100, 38) + bar("左のしおりで、ページをめくります。") ;
}

// ---------- 4：天秤の取引台 ----------
function scale(): string
{
    const cost = basket.reduce((n, s) => n + price(stock.find(g => g.sid === s) as Good), 0), gain = owned().filter(o => give.includes(o.slot + o.i)).reduce((n, o) => n + o.price, 0), left = me.coin - cost + gain, tilt = Math.max(-1, Math.min(1, (cost - gain) / 60));
    const bg = scene("scale", (c, p) =>
    {
        for (let y = 62; y < 412; y += 50) plank(c, p, 0, y, 800, 50, W.wood, 0.62);
        shade(c, 400, 150, 330, SKIN.fire, 0.42);
        for (const [x, w, col] of [[10, 286, W.hood], [560, 230, W.cloak]] as const) { c.fillStyle = SKIN.dark; c.globalAlpha = 0.5; c.fillRect(x + 3, 78, w, 328); c.globalAlpha = 1; c.fillStyle = col; c.fillRect(x, 72, w, 330); c.fillStyle = SKIN.dark; c.globalAlpha = 0.45; c.fillRect(x + 6, 78, w - 12, 318); c.globalAlpha = 1; for (let i = 0; i < 130; i++) { p.ink = SKIN.dark; const a = x + p.rand() * w, b = 74 + p.rand() * 326; p.flick([a, b], [a + 8, b - 6], 0.7, 0.35); } p.ink = SKIN.gold; const m = x + w - 6; p.line([[x + 6, 78], [m, 78], [m, 396], [x + 6, 396], [x + 6, 78]].flatMap((z, i, l) => { const n = l[i + 1]; return n ? [z as unknown as Pt, [(z[0]! + n[0]!) / 2, (z[1]! + n[1]!) / 2] as const] : [z as unknown as Pt]; }), 1.1, 0.7, 0.1); }
        vignette(c);
    });
    const y1 = 128 + tilt * 22, y2 = 128 - tilt * 22;
    const beam: Shape[] = [{ d: "M124 40 L134 40 L138 200 L120 200 Z", c: W.bronze }, { d: "M84 214 Q92 198 129 198 Q166 198 174 214 Z", c: W.bronze }, { d: "M28 " + (y1 - 74) + " Q129 " + (24 + 14) + " 230 " + (y2 - 74) + " L230 " + (y2 - 67) + " Q129 " + 50 + " 28 " + (y1 - 67) + " Z", c: SKIN.gold }, { d: "O 129 40 9 9", c: SKIN.gold },
        { d: "M30 " + (y1 - 70) + " L2 " + (y1 + 22) + " M30 " + (y1 - 70) + " L78 " + (y1 + 22) + " M228 " + (y2 - 70) + " L180 " + (y2 + 22) + " M228 " + (y2 - 70) + " L256 " + (y2 + 22), w: 1.6 }, { d: "M-2 " + (y1 + 22) + " L82 " + (y1 + 22) + " Q74 " + (y1 + 40) + " 40 " + (y1 + 40) + " Q6 " + (y1 + 40) + " -2 " + (y1 + 22) + " Z", c: SKIN.gold }, { d: "M176 " + (y2 + 22) + " L260 " + (y2 + 22) + " Q252 " + (y2 + 40) + " 218 " + (y2 + 40) + " Q184 " + (y2 + 40) + " 176 " + (y2 + 22) + " Z", c: SKIN.gold }];
    const on = (list: Face[], cx: number, y: number): string => list.map((f, i) => '<span class="abs" style="left:' + (cx - 23 + (i - (list.length - 1) / 2) * Math.min(38, 60 / Math.max(1, list.length - 1 || 1))) + "px;top:" + (y - 24) + 'px;z-index:' + i + '">' + (f.card ? mini(f, 62) : pic(f, 48)) + "</span>").join("");
    const cells = by("card").map((g, i) => good(g, box(19 + i * 68, 100, 66, 108), mini(faceOf(g), 62) + coin(price(g), 13), "cell")).join("") + by("weapon", "armor", "item", "relic").map((g, i) => good(g, box(20 + (i % 5) * 54, 214 + Math.floor(i / 5) * 90, 51, 84), pic(faceOf(g), 44) + "<small>" + faceOf(g).name + "</small>" + coin(price(g), 13), "cell")).join("");
    const bag = owned().map((o, i) => mine(o, box(572 + (i % 3) * 70, 104 + Math.floor(i / 3) * 94, 66, 88), pic(o.face, 48) + "<small>" + o.face.name + "</small>" + coin("＋" + o.price, 13), "cell")).join("");
    const sum = basket.length + give.length;
    return bg + '<div class="abs hd" style="left:24px;top:80px;font-size:15px;color:var(--gold)">商人の品</div><div class="abs hd" style="left:574px;top:80px;font-size:15px;color:var(--gold)">自分の荷物</div>' + cells + bag +
        '<img class="abs" alt="" src="' + artUrl("beam" + tilt.toFixed(2), beam, 260, 220, 2, 2) + '" style="left:296px;top:76px;width:268px;height:228px">' + on(basket.map(s => faceOf(stock.find(g => g.sid === s) as Good)), 340, 76 + y1 + 4) + on(owned().filter(o => give.includes(o.slot + o.i)).map(o => o.face), 518, 76 + y2 + 4) +
        '<div class="slip" style="' + box(306, 306, 246, 96) + '"><p style="text-align:center;font-size:13px;padding-top:4px;white-space:nowrap">買う <b style="color:var(--gold)">－' + cost + "</b>　売る <b style=\"color:var(--gold)\">＋" + gain + "</b>　残り" + coin(left, 17) + '</p><button class="btn go deal' + (sum && left >= 0 ? "" : " dim") + '" data-trade="1">まとめて取引する</button></div>' + purse(574, 326) + out(676, 338, 102, 44) + bar("ほしい物と、手放す物を選ぶと、天秤にのります。つり合いを見て、まとめて取引します。");
}

// ---------- 5：大きな品札 ----------
function plates(): string
{
    const bg = scene("plates", (c, p) =>
    {
        const g = c.createLinearGradient(0, 62, 0, 412); g.addColorStop(0, W.hood); g.addColorStop(1, SKIN.paper); c.fillStyle = g; c.fillRect(0, 62, 800, 350); c.fillStyle = SKIN.dark; c.globalAlpha = 0.52; c.fillRect(0, 62, 800, 350); c.globalAlpha = 1;
        for (let i = 0; i < 26; i++) { const x = i * 32 + p.rand() * 10, w = 14 + p.rand() * 14, f = c.createLinearGradient(x, 0, x + w, 0); f.addColorStop(0, SKIN.dark + "00"); f.addColorStop(0.7, SKIN.dark + "80"); f.addColorStop(1, SKIN.dark + "00"); c.fillStyle = f; c.fillRect(x, 62, w, 350); p.ink = SKIN.dark; for (let k = 0; k < 8; k++) { const y = 80 + p.rand() * 280; p.flick([x + w * 0.6, y], [x + w * 0.6 - 3, y + 30], 0.8, 0.4); } }
        shade(c, 200, 120, 260, SKIN.fire, 0.5); shade(c, 520, 230, 340, SKIN.fire, 0.16); plank(c, p, 0, 338, 240, 16, SKIN.woodLight, 0.12); for (let x = 0; x < 240; x += 48) plank(c, p, x, 354, 48, 60, W.wood, 0.5);
        awning(c, p, 0, 62, 800, 10, 20); vignette(c);
    });
    const tabs = PAGES.map((t, i) => '<button class="btn' + (i === tab ? " go" : "") + '" data-tab="' + i + '" style="' + box(250 + i * 90, 92, 86, 40, "font-size:15px") + '">' + t.name + "</button>").join("");
    const plate = (f: Face, i: number, act: string, label: string, can: boolean, n: number): string => { const w = Math.min(130, Math.floor(536 / n) - 8); return '<div class="plate" style="' + box(250 + i * (w + 8), 142, w, 256, "border-color:" + f.tone) + '"><small style="color:var(--gold)">' + (f.tag.split("・")[0] ?? "") + '</small><b class="nm">' + f.name + "</b>" + pic(f, Math.min(78, w - 16)) + "<p>" + f.text + '</p><button class="btn go' + (can ? "" : " dim") + '" ' + act + ">" + label + "</button></div>"; };
    const list = tab === 4 ? owned() : [], goods = by(...(PAGES[tab]?.kinds ?? []));
    const body = tab === 4 ? list.map((o, i) => plate(o.face, i, 'data-now="s:' + o.slot + ":" + o.i + '"', "＋" + coin(o.price, 15), true, list.length)).join("") : goods.map((g, i) => plate(faceOf(g), i, 'data-now="b:' + g.sid + '"', coin(price(g), 16), price(g) <= me.coin, Math.max(4, goods.length))).join("");
    return bg + merchantImg(262, "position:absolute;left:-10px;top:92px;clip-path:inset(0 0 4% 0)") + tabs + body + out(706, 92, 82) + purse(76, 360) + bar("値段のボタンを押すと、すぐ買えます。「売る」の段では、自分の荷物を売れます。");
}

// ---------- 動かす ----------
const stage = document.getElementById("stage") as HTMLElement;
function render(): void { stage.innerHTML = [shelf, rug, book, scale, plates][look - 1]?.() + top(); }
function start(): void { said = ""; basket = []; give = []; tab = 0; sel = null;
    if (look === 1 || look === 2) sel = { side: "buy", sid: first("weapon") }; if (look === 3) { tab = 1; sel = { side: "buy", sid: first("weapon") }; } if (look === 4) { basket = [first("weapon"), first("relic")]; give = ["weapon0", "item1"]; } if (look === 5) tab = 1; render(); }
function doBuy(sid: string): void { const r = buy(run, 0, stock, sid); said = r.ok ? r.msg : r.reason; if (r.ok) sel = null; }
function doSell(slot: GearKind, i: number): void { const r = sell(run, 0, slot, i); said = r.ok ? r.msg : r.reason; sel = null; }
stage.addEventListener("click", ev =>
{
    const t = (ev.target as HTMLElement).closest<HTMLElement>("[data-buy],[data-sell],[data-deal],[data-tab],[data-trade],[data-now],[data-out]"); if (!t) return;
    const d = t.dataset, flip = (l: string[], k: string): string[] => l.includes(k) ? l.filter(x => x !== k) : [...l, k]; said = "";
    if (d.out) said = "（見本なので、店からは出られません。上のボタンで、ほかの見本に切り替えられます）";
    else if (d.tab) { tab = Number(d.tab); const g = by(...(PAGES[tab]?.kinds ?? []))[0], o = owned()[0]; sel = tab === 4 ? (o ? { side: "sell", slot: o.slot, i: o.i } : null) : g ? { side: "buy", sid: g.sid } : null; }
    else if (d.buy) { if (look === 4) basket = flip(basket, d.buy); else sel = { side: "buy", sid: d.buy }; }
    else if (d.sell) { const [slot, i] = d.sell.split(":") as [GearKind, string]; if (look === 4) give = flip(give, slot + i); else sel = { side: "sell", slot, i: Number(i) }; }
    else if (d.now) { const [k, a, b] = d.now.split(":") as [string, string, string]; if (k === "b") doBuy(a); else doSell(a as GearKind, Number(b)); }
    else if (d.trade) { for (const o of owned().filter(x => give.includes(x.slot + x.i)).reverse()) doSell(o.slot, o.i); for (const s of basket) doBuy(s); basket = []; give = []; said = "取引が成立した。"; }
    else if (sel?.side === "buy") doBuy(sel.sid); else if (sel) doSell(sel.slot, sel.i);
    render();
});
// 上の切り替えボタン（?shot を付けると出さない。撮るとき用）
const NAMES = ["夜店の棚", "迷宮の露店", "商人の帳面", "天秤の取引台", "大きな品札"], nav = document.createElement("nav");
if (!location.search.includes("shot")) document.body.prepend(nav);
nav.addEventListener("click", ev => { const n = (ev.target as HTMLElement).closest<HTMLElement>("[data-n]")?.dataset.n; if (n) location.hash = n; });
const fit = (): void =>
{
    nav.innerHTML = NAMES.map((n, i) => '<button data-n="' + (i + 1) + '"' + (look === i + 1 ? ' class="on"' : "") + "><b>" + (i + 1) + "</b><span>" + n + "</span></button>").join("");
    const h = nav.offsetHeight; stage.style.transform = "scale(" + Math.min(innerWidth / 800, (innerHeight - h) / 450) + ")"; stage.style.marginTop = h + "px";
};
addEventListener("resize", fit); addEventListener("hashchange", () => { look = Number(location.hash.slice(1)) || 1; fit(); start(); });
applySkin(document.documentElement); fit(); floorImg.decode().then(start, start);
