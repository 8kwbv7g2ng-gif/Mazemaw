// パッシブを選ぶ画面の見本5つ。本物の画面（上の帯・石のボタン・下のひとこと）はそのまま使い、まん中だけを差しかえる。見本だけで、ゲームには入れていない。
// 列のまん中は 256・471・686。左の 0〜150 は、ひとり用ではキャラ、みんなで遊ぶときは仲間の行が入る場所として空けてある。
import { Pt, seeded } from "../../../../src/client/mapshape";
import { brush } from "../../../../src/client/marks";
import { SKIN } from "../../../../src/client/skin";

interface Item { name: string; text: string }
type Art = Record<string, string>;
const COL = [256, 471, 686] as const, W = 208;
const img = (src: string | undefined, style: string, cls = ""): string => '<img class="' + cls + '" alt="" draggable="false" src="' + (src ?? "") + '" style="' + style + '">';
const words = (t: string): string => t.replace(/[＋－]\d+％?/g, "<i>$&</i>");
const label = (d: Item, i: number, sel: number, top: number, cls = "", w = W - 14): string => '<div class="abs smtext ' + cls + (sel === i ? " on" : sel >= 0 ? " off" : "") + '" style="left:' + ((COL[i] as number) - w / 2) + "px;top:" + top + "px;width:" + w + 'px"><b>' + d.name + "</b><span>" + words(d.text) + "</span></div>";
const bg = (src: string | undefined): string => img(src, "left:0;top:0;width:800px;height:450px", "abs");
const head = (x: number, w: number, top = 55): string => '<div class="abs smhead" style="left:' + x + "px;top:" + top + "px;width:" + w + 'px">1階のはじまり　パッシブを1つ選ぼう</div>';
/** 左に立つキャラ。絵は 520×500 の枠で、足の裏は下から約64。x は体のまん中、foot は足の高さ */
const hero = (src: string | undefined, x: number, foot: number, k: number): string => '<div class="abs smfoot" style="left:' + (x - 62) + "px;top:" + (foot - 13) + 'px"></div>' + img(src, "left:" + (x - 262 * k) + "px;top:" + (foot - 464 * k) + "px;width:" + 520 * k + "px;height:" + 500 * k + "px", "abs");
/** 手描きの線で囲む枠 */
function frame(pts: readonly Pt[], w: number, color: string, seed: number): string
{
    const r = seeded(seed, 7), n = pts.length;
    return '<g fill="' + color + '">' + pts.map((a, i) => { const b = pts[(i + 1) % n] as Pt, m = 6; return '<path d="' + brush(Array.from({ length: m + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m] as const), w, r, 0.35) + '"/>'; }).join("") + "</g>";
}

/** 1. 牙のくぼみ */
const niche = (it: Item[], sel: number, a: Art): string => bg(a["niche" + (sel + 1)]) + '<div class="abs smtop"></div>' + head(150, 642, 53) +
    it.map((d, i) => '<div class="abs smglow' + (sel === i ? " on" : "") + '" style="left:' + ((COL[i] as number) - 85) + 'px;top:92px;width:170px;height:170px"></div>' + img(a["obj_" + (i + 1)], "left:" + ((COL[i] as number) - 72) + "px;top:" + (sel === i ? 108 : 114) + "px;width:144px;height:144px", "abs smobj" + (sel === i ? " on" : sel >= 0 ? " off" : "")) + label(d, i, sel, 266, "plate")).join("") + hero(a.stand, 78, 402, 0.60);

/** 2. 差し出す手 */
const hands = (it: Item[], sel: number, a: Art): string => bg(a["hands" + (sel + 1)]) + '<div class="abs smtop"></div>' + head(150, 642, 53) +
    it.map((d, i) => '<div class="abs smorb' + (sel === i ? " on" : "") + '" style="left:' + ((COL[i] as number) - 78) + 'px;top:86px;width:156px;height:156px"></div>' + img(a["obj_" + (i + 1)], "left:" + ((COL[i] as number) - 72) + "px;top:" + (sel === i ? 84 : 98) + "px;width:144px;height:144px", "abs smobj" + (sel === i ? " on" : sel >= 0 ? " off" : "")) + label(d, i, sel, 262, "strip")).join("") + hero(a.stand, 78, 402, 0.60);

/** 3. 壁の影。キャラの影に、パッシブの物の影が重なって、別の姿に見える（たくさんの刃・舞う3枚の札・翼） */
function shade(d: Item, i: number, sel: number, a: Art): string
{
    const k = 0.62, on = sel === i, x = COL[i] as number, dark = "filter:brightness(0) blur(1px)", [pose, mx, my, eyx, eyy] = ([["flurry_lit", 285, 464, 322, 176], ["dash_lit", 280, 464, 344, 236], ["leap_lit", 236, 392, 262, 110]] as const)[i] as readonly [string, number, number, number, number], y0 = 272;
    const extra = i === 0 ? img(a.obj_1, "left:" + (x - 118) + "px;top:32px;width:232px;height:232px;transform:rotate(-8deg);" + dark, "abs")
        : i === 1 ? ([[-88, 142, -44], [-60, 102, -26], [-14, 84, -6]] as const).map(([dx, y, r]) => '<div class="abs smleaf" style="left:' + (x + dx - 18) + "px;top:" + y + "px;transform:rotate(" + r + 'deg)"></div>').join("")
        : ([[-168, 1], [-146, 0.98], [-124, 0.92], [-102, 0.82]] as const).map(([r, q]) => img(a.obj_4, "left:" + (x - 75 * q - 6) + "px;top:" + (152 - 75 * q) + "px;width:" + 150 * q + "px;height:" + 150 * q + "px;transform:rotate(" + r + "deg) translateX(" + 50 * q + "px);" + dark, "abs")).join("");
    const eye = (o: number): string => '<i class="smeye" style="left:' + (x + (eyx - mx) * k + o) + "px;top:" + (y0 + (eyy - my) * k - 2) + 'px"></i>';
    return '<div class="abs smshade' + (on ? " on" : sel >= 0 ? " off" : "") + '">' + extra + img(a[pose], "left:" + (x - mx * k) + "px;top:" + (y0 - my * k) + "px;width:" + 520 * k + "px;height:" + 500 * k + "px;" + dark, "abs") + eye(-6) + eye(3) + "</div>" + label(d, i, sel, 272, "strip");
}
const shadow = (it: Item[], sel: number, a: Art): string => bg(a.wall0) + '<div class="abs smtop"></div>' + it.map((d, i) => shade(d, i, sel, a)).join("") + head(150, 642, 53) + hero(a.stand, 70, 402, 0.60);

/** 4. 技のコマ */
function comic(it: Item[], sel: number, a: Art): string
{
    const top = 88, h = 248, cut = 34, x0 = 14, x1 = 786, gap = 9, big = 1.26, all = x1 - x0 - gap * 2 + cut * 2 - cut * 2, unit = all / (sel < 0 ? 3 : 2 + big);
    let x = x0;
    const things = [[0.27, 92, 168, -28], [0.80, 62, 142, 16], [0.24, 78, 150, -24]] as const, poses = ["flurry", "dash", "leap"], face = [[322, 178, 1.04, 0.56, 88], [344, 238, 1.12, 0.62, 74], [262, 112, 0.96, 0.44, 70]] as const;      // 絵の中の顔の場所・倍率・コマの中の顔の場所（横は割合）
    return '<div class="abs smflat"></div>' + head(0, 800, 52) + it.map((d, i) =>
    {
        const on = sel === i, w = unit * (on ? big : 1), L = i === 0 ? 0 : cut / 2, R = i === 2 ? 0 : cut / 2, bw = w + L + R, left = x - L; x += w + gap;
        const q: Pt[] = [[i === 0 ? 0 : cut, 0], [bw, 0], [i === 2 ? bw : bw - cut, h], [0, h]], [fx, fy, k, ax, ay] = face[i] as readonly [number, number, number, number, number], s = k * (on ? 1.06 : 0.98);
        const clip = "clip-path:polygon(" + q.map(p => p[0].toFixed(1) + "px " + p[1] + "px").join(",") + ")";
        return '<div class="abs smpanel' + (on ? " on" : sel >= 0 ? " off" : "") + '" style="left:' + left.toFixed(1) + "px;top:" + top + "px;width:" + bw.toFixed(1) + "px;height:" + h + 'px"><div class="abs" style="inset:0;' + clip + '">' + img(a["panel_" + (i + 1)], "left:" + (bw / 2 - 170) + "px;top:-46px;width:340px;height:340px", "abs") +
            img(a["obj_" + (i + 1)], "left:" + (bw * things[i]![0] - things[i]![2] / 2) + "px;top:" + (things[i]![1] - things[i]![2] / 2) + "px;width:" + things[i]![2] + "px;height:" + things[i]![2] + "px;transform:rotate(" + things[i]![3] + "deg)", "abs") +
            img(a[poses[i] as string], "left:" + (bw * ax - fx * s) + "px;top:" + (ay - fy * s) + "px;width:" + 520 * s + "px;height:" + 500 * s + "px", "abs smpose") + '<div class="abs smfall"></div></div>' +
            '<svg class="abs" width="' + bw + '" height="' + h + '" style="overflow:visible;inset:0">' + frame(q, on ? 4.2 : 3, on ? SKIN.gold : SKIN.ink, i + 3) + "</svg>" +
            '<div class="abs smtext smpt' + (on ? " on" : sel >= 0 ? " off" : "") + '" style="left:' + (i === 0 ? 10 : 14) + "px;width:" + (bw - cut - (i === 1 ? 14 : 20)) + 'px;bottom:9px"><b>' + d.name + "</b><span>" + words(d.text) + "</span></div></div>";
    }).join("");
}

/** 5. 大きな絵札 */
function cards(it: Item[], sel: number, a: Art): string
{
    const w = 184, h = 254;
    return bg(a.floor) + '<div class="abs smdim"></div>' + head(150, 642, 52) + it.map((d, i) =>
    {
        const on = sel === i, x = (COL[i] as number) - w / 2, y = on ? 82 : 91, q: Pt[] = [[5, 5], [w - 5, 5], [w - 5, h - 5], [5, h - 5]];
        const corner = ([[13, 13, 1, 1], [w - 13, 13, -1, 1]] as const).map(([cx, cy, sx, sy], k) => '<path d="' + brush([[cx, cy + 20 * sy], [cx, cy], [cx + 20 * sx, cy]] as const, 2, seeded(k, i), 0.3) + '"/><path d="' + brush([[cx + 7 * sx, cy + 14 * sy], [cx + 7 * sx, cy + 7 * sy], [cx + 14 * sx, cy + 7 * sy]] as const, 1.5, seeded(k, i, 4), 0.3) + '"/>').join("");
        return '<div class="abs smcard' + (on ? " on" : sel >= 0 ? " off" : "") + '" style="left:' + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;transform:rotate(" + (on ? 0 : [-2.2, 0.6, 2.4][i]) + 'deg)">' + img(a["card_" + (i + 1)], "left:0;top:" + [-22, -16, -32][i] + "px;width:" + w + "px;height:" + w * 142 / 98 + "px", "abs") + '<div class="abs smfall"></div>' +
            '<svg class="abs" width="' + w + '" height="' + h + '" style="inset:0">' + frame(q, 2.6, on ? SKIN.gold : SKIN.ink, i + 11) + '<g fill="' + SKIN.gold + '">' + corner + "</g></svg>" +
            '<div class="abs smtext smct" style="left:14px;width:' + (w - 28) + 'px;bottom:12px"><b>' + d.name + "</b><span>" + words(d.text) + "</span></div></div>";
    }).join("") + hero(a.stand, 78, 402, 0.60);
}

const CSS = `
.smhead{font-family:var(--font-head);font-size:22px;line-height:32px;color:var(--gold);text-align:center;text-shadow:0 0 3px var(--dark),0 0 8px var(--dark),0 2px 10px var(--dark)}
.smtop{inset:0;background:linear-gradient(color-mix(in srgb,var(--paper) 96%,transparent) 46px,color-mix(in srgb,var(--paper) 55%,transparent) 84px,transparent 120px,transparent 330px,color-mix(in srgb,var(--paper) 80%,transparent) 412px)}
.smflat{inset:0;background:var(--paper)}.smdim{inset:0;background:radial-gradient(ellipse 420px 210px at 471px 215px,color-mix(in srgb,var(--paper) 35%,transparent),color-mix(in srgb,var(--paper) 88%,transparent))}
.smtext{text-align:center;color:var(--text)}.smtext b{display:block;font-family:var(--font-head);font-weight:400;font-size:19px;line-height:25px;color:var(--gold)}
.smtext span{display:block;font-size:13px;line-height:18px;word-break:auto-phrase;text-wrap:balance}.smtext i{font-style:normal;white-space:nowrap;color:var(--gold)}
.smtext.off{opacity:.8}
.smtext.plate{height:72px;padding:0;text-shadow:0 1px 2px var(--dark),0 0 5px var(--dark)}
.smtext.plate::before,.smtext.strip::before{content:"";position:absolute;z-index:-1}
.smtext.plate::before{inset:-1px -3px -2px;border-radius:5px;background:color-mix(in srgb,var(--dark) 66%,transparent);filter:blur(3px)}
.smtext.strip{height:74px;text-shadow:0 1px 2px var(--dark)}.smtext.strip::before{inset:-3px -9px 0;background:color-mix(in srgb,var(--dark) 84%,transparent);filter:blur(3.5px);border-radius:14px}
.smtext.plate,.smtext.strip{z-index:1}
.smobj{filter:drop-shadow(0 6px 5px color-mix(in srgb,var(--dark) 80%,transparent))}.smobj.off{filter:brightness(.74) saturate(.85)}.smobj.on{filter:drop-shadow(0 0 9px color-mix(in srgb,var(--gold) 85%,transparent)) brightness(1.1)}
.smglow{border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--fire) 10%,transparent),transparent);mix-blend-mode:screen}.smglow.on{background:radial-gradient(closest-side,color-mix(in srgb,var(--gold) 70%,transparent),color-mix(in srgb,var(--fire) 26%,transparent) 55%,transparent)}
.smorb{border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--ink) 20%,transparent),color-mix(in srgb,var(--ink) 7%,transparent) 62%,transparent);mix-blend-mode:screen}.smorb.on{background:radial-gradient(closest-side,color-mix(in srgb,var(--gold) 85%,transparent),color-mix(in srgb,var(--fire) 38%,transparent) 58%,transparent)}
.smfoot{width:124px;height:26px;background:radial-gradient(closest-side,color-mix(in srgb,var(--dark) 90%,transparent),transparent)}
.smshade{inset:0;opacity:.80}.smshade.off{opacity:.72}.smshade.on{opacity:1;filter:drop-shadow(0 0 1.5px var(--gold)) drop-shadow(0 0 10px var(--fire))}
.smleaf{width:36px;height:50px;border-radius:5px;background:black;filter:blur(1px)}
.smeye{position:absolute;width:7px;height:3px;border-radius:50% 50% 50% 50%/70% 70% 40% 40%;background:var(--ink);opacity:.55}.smshade.on .smeye{background:var(--gold);opacity:1;box-shadow:0 0 6px 2px var(--fire)}
.smpanel.off>div:first-child{filter:brightness(.68) saturate(.85)}.smpanel.on{z-index:2;filter:drop-shadow(0 0 9px color-mix(in srgb,var(--fire) 75%,transparent))}
.smfall{inset:0;background:linear-gradient(transparent 50%,color-mix(in srgb,var(--dark) 80%,transparent) 72%,color-mix(in srgb,var(--dark) 94%,transparent))}
.smtext.smpt{height:72px;text-shadow:0 1px 3px var(--dark)}.smtext.smpt b{font-size:22px;line-height:29px}
.smcard{border-radius:9px;overflow:hidden;box-shadow:0 8px 18px var(--dark)}.smcard.off{filter:brightness(.7)}.smcard.on{box-shadow:0 0 22px 5px color-mix(in srgb,var(--fire) 80%,transparent)}
#stage>.pl.me,#stage>.btn,#stage>.topstrip,#stage>.bar{z-index:5}`;

(window as unknown as { paintSample: unknown }).paintSample = (no: number, sel: number, items: Item[], art: Art): void =>
{
    const stage = document.getElementById("stage") as HTMLElement;
    if (!document.getElementById("smcss")) document.head.insertAdjacentHTML("beforeend", '<style id="smcss">' + CSS + "</style>");
    // 本物の画面から、見出し・説明・札だけを外す（上の帯・ボタン・ひとことは残す）
    stage.querySelectorAll(":scope>.abs,:scope>.btn.pas,:scope>.smbox").forEach(e => e.remove());
    const box = document.createElement("div"); box.className = "smbox"; box.style.cssText = "position:absolute;inset:0;z-index:0;isolation:isolate";
    box.innerHTML = ([niche, hands, shadow, comic, cards][no - 1] as typeof niche)(items, sel, art); stage.prepend(box);
    const ok = stage.querySelector<HTMLElement>("[data-act=pasok]"), bar = stage.querySelector<HTMLElement>(".bar");
    if (ok) { ok.style.left = (no === 4 ? 270 : 341) + "px"; ok.style.top = "352px"; }
    if (bar) bar.textContent = "選んだら変えられず、最後まで残ります。選び終わったら、地図に出ます。";
};
