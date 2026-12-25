// パッシブを選ぶ画面の見本、2回目の5つ。黒を広く使い、主役を1つにしぼる。金は「選んだ物」にだけ使う。見本だけで、ゲームには入れていない。
import { seeded } from "../../../../src/client/mapshape";
interface Item { name: string; text: string }
type Art = Record<string, string>;
const COL = [150, 400, 650] as const;      // 列のまん中。みんなで遊ぶときは、左の仲間の行のぶん、256・471・686 へ寄せる
const img = (src: string | undefined, x: number, y: number, w: number, h: number, cls = "", style = ""): string => '<img class="abs ' + cls + '" alt="" draggable="false" src="' + (src ?? "") + '" style="left:' + x.toFixed(1) + "px;top:" + y.toFixed(1) + "px;width:" + w.toFixed(1) + "px;height:" + h.toFixed(1) + "px;" + style + '">';
const words = (t: string): string => t.replace(/[＋－]\d+％?/g, "<i>$&</i>"), st = (i: number, sel: number): string => (sel === i ? " on" : " off");
const head = (x: number, w: number, top = 58, cls = ""): string => '<div class="abs nhead ' + cls + '" style="left:' + x + "px;top:" + top + "px;width:" + w + 'px">パッシブを1つ選ぼう</div>';
const label = (d: Item, i: number, sel: number, top: number, w = 222): string => '<div class="abs ntext' + st(i, sel) + '" style="left:' + ((COL[i] as number) - w / 2) + "px;top:" + top + "px;width:" + w + 'px"><b>' + d.name + "</b><span>" + words(d.text) + "</span></div>";
/** キャラの絵。(fx,fy)＝絵の中の点を、画面の (x,y) に置く */
const body = (src: string | undefined, fx: number, fy: number, x: number, y: number, k: number, cls = "", style = "", W = 520, H = 500): string => img(src, x - fx * k, y - fy * k, W * k, H * k, cls, style);
/** 火の粉 */
function embers(cx: number, cy: number, rx: number, ry: number, n: number, seed: number): string
{
    const r = seeded(seed, 77);
    return Array.from({ length: n }, () => { const a = r() * 6.28, q = 0.45 + r() * 0.75, s = 1 + r() * r() * 2.6, up = r() * 26; return '<i class="nem" style="left:' + (cx + Math.cos(a) * rx * q).toFixed(1) + "px;top:" + (cy + Math.sin(a) * ry * q - up).toFixed(1) + "px;width:" + s.toFixed(1) + "px;height:" + (s * (1 + r())).toFixed(1) + "px;opacity:" + (0.35 + r() * 0.65).toFixed(2) + '"></i>'; }).join("");
}

/** 1. 焼けた紋章 */
const crest = (it: Item[], sel: number, a: Art): string => img(a.floor, 0, 0, 800, 450, "", "filter:brightness(.26) saturate(.7) blur(1.5px)") + '<div class="abs nvig"></div>' +
    (sel >= 0 ? '<div class="abs nglow" style="left:' + ((COL[sel] as number) - 210) + 'px;top:-22px;width:420px;height:420px"></div>' : "") + head(0, 800) +
    it.map((d, i) => { const s = ([220, 198, 214][i] as number) * (sel === i ? 1.06 : 0.93), y = [175, 179, 177][i] as number; return img(a[(sel === i ? "hot_" : "iron_") + (i + 1)], (COL[i] as number) - s / 2, y - s / 2, s, s, sel === i ? "nhot" : "niron") + label(d, i, sel, 277); }).join("") +
    (sel >= 0 ? embers(COL[sel] as number, 176, 104, 96, 46, sel) : "");

/** 2. 背中の紋章（キャラが主役。右に3つの名前） */
function halo(it: Item[], sel: number, a: Art): string
{
    const cx = 312, x0 = 500, w = 284, h = 87, y0 = 87, s = Math.max(0, sel);
    return img(a.smoke, 0, 0, 800, 450) + '<div class="abs nglow big" style="left:' + (cx - 300) + 'px;top:-90px;width:600px;height:600px"></div>' + img(a["hot_" + (s + 1)], cx - 196, 206 - 196, 392, 392, "nhalo") +
        body(a.front, 160, 60, cx + 4, 96, 1.16, "nbody", "", 260, 380) + '<div class="abs nfall"></div>' + embers(cx, 210, 170, 170, 60, s + 5) + head(x0 + 4, w, 56, "left") +
        it.map((d, i) => '<div class="abs nrow' + st(i, sel) + '" style="left:' + x0 + "px;top:" + (y0 + i * h) + "px;width:" + w + "px;height:" + (h - 6) + 'px">' + img(a[(sel === i ? "hot_" : "iron_") + (i + 1)], 4, 9, 64, 64) + "<b>" + d.name + "</b><span>" + words(d.text) + "</span></div>").join("");
}

/** 3. 刃に刻む */
const blade = (it: Item[], sel: number, a: Art): string => img(a.smoke, 0, 0, 800, 450) + (sel >= 0 ? '<div class="abs nglow" style="left:' + ((COL[sel] as number) - 230) + 'px;top:-50px;width:460px;height:460px;opacity:.6"></div>' : "") +
    img(a["blade_" + (sel + 1)], 0, 0, 800, 450, "nblade") + head(0, 800) + it.map((d, i) => label(d, i, sel, 270)).join("") + (sel >= 0 ? embers(COL[sel] as number, 168, 84, 84, 34, sel + 9) : "");

/** 4. 月と影のポスター */
function poster(it: Item[], sel: number, a: Art): string
{
    const x0 = 0, all = 800, big = 1.34, unit = all / (sel < 0 ? 3 : 2 + big), top = 52, h = 398;
    const tone = [["#2a0d10", "#b3392f", "#ff9a6b"], ["#2a1c0a", "#c8862a", "#ffdb8a"], ["#0c1a22", "#3f7f93", "#c4eef2"]] as const, pose = [["flurry", 285, 262, 0.80, 200], ["dash", 322, 300, 0.74, 206], ["leap", 236, 210, 0.80, 186]] as const;
    let x = x0;
    return it.map((d, i) =>
    {
        const on = sel === i, w = unit * (on ? big : 1), left = x, [deep, role, pale] = tone[i] as readonly [string, string, string], [p, fx, fy, k, py] = pose[i] as readonly [string, number, number, number, number]; x += w;
        const mx = w * 0.5 - (on ? 18 : 16), R = on ? 120 : 94;
        return '<div class="abs npost' + st(i, sel) + '" style="left:' + left.toFixed(1) + "px;top:" + top + "px;width:" + (w - (i < 2 ? 3 : 0)).toFixed(1) + "px;height:" + h + "px;--deep:" + deep + ";--role:" + role + ";--pale:" + pale + '"><div class="abs nmoon" style="left:' + (mx - R) + "px;top:" + (158 - R) + "px;width:" + R * 2 + "px;height:" + R * 2 + 'px"></div>' +
            body(a[p], fx, fy, mx, py - 24, k * (on ? 1 : 0.84), "nsil") + '<div class="abs nshade"></div><b class="abs ntate">' + d.name + '</b><span class="abs ncap">' + words(d.text) + "</span></div>";
    }).join("") + '<div class="abs ntopfade"></div>';
}

/** 5. 一枚絵（選んだ技が、画面いっぱいに出る） */
function splash(it: Item[], sel: number, a: Art): string
{
    const s = Math.max(0, sel), tone = [["#1c090c", "#a3302a", "#ff7d55"], ["#1d1206", "#b87320", "#ffc968"], ["#081319", "#2f6c80", "#a9e4ec"]][s] as string[], pose = ([["flurry", 300, 230, 1.30], ["dash", 334, 300, 1.30], ["leap", 250, 190, 1.24]] as const)[s] as readonly [string, number, number, number];
    const cut = (y: number, h: number, r: number, o: number): string => '<div class="abs nslash" style="top:' + (y - h * 0.3) + "px;height:" + h * 1.6 + "px;opacity:" + o + ";transform:rotate(" + r + "deg);-webkit-mask:url(" + a.brush + ") center/100% 100% no-repeat;mask:url(" + a.brush + ') center/100% 100% no-repeat"></div>';
    const strokes = ([[[128, 92, -24, 0.95], [262, 40, -17, 0.8], [66, 18, -31, 0.7], [330, 10, -12, 0.6]], [[196, 104, -8, 0.95], [120, 22, -8, 0.7], [318, 14, -8, 0.7], [92, 5, -8, 0.6]], [[214, 88, 20, 0.95], [116, 26, 27, 0.7], [320, 14, 14, 0.7], [70, 6, 31, 0.6]]] as const)[s] as readonly (readonly [number, number, number, number])[];
    let y = 92;
    return '<div class="abs" style="inset:0;--deep:' + tone[0] + ";--role:" + tone[1] + ";--pale:" + tone[2] + '"><div class="abs nwash"></div><div class="abs" style="inset:0">' + strokes.map(q => cut(...(q as [number, number, number, number]))).join("") + "</div>" +
        body(a[pose[0]], pose[1], pose[2], 604, 222, pose[3], "nact") + '<div class="abs nleft"></div>' + head(150, 300, 60, "left") +
        it.map((d, i) => { const on = sel === i, top = y; y += on ? 112 : 66; return '<div class="abs npick' + st(i, sel) + '" style="left:' + (on ? 150 : 162) + "px;top:" + top + 'px;width:290px"><b>' + d.name + "</b><span>" + words(d.text) + "</span></div>"; }).join("") + "</div>";
}

const CSS = `
.nhead{font-family:var(--font-head);font-size:18px;line-height:26px;color:var(--ink);opacity:.86;letter-spacing:.1em;text-align:center;text-shadow:0 1px 4px var(--dark)}.nhead.left{text-align:left}
.nvig{inset:0;background:radial-gradient(ellipse 460px 250px at 400px 190px,transparent,color-mix(in srgb,var(--dark) 88%,transparent))}
.nglow{border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--fire) 42%,transparent),color-mix(in srgb,var(--fire) 13%,transparent) 48%,transparent);mix-blend-mode:screen}.nglow.big{background:radial-gradient(closest-side,color-mix(in srgb,var(--fire) 38%,transparent),color-mix(in srgb,var(--fire) 14%,transparent) 50%,transparent)}
.niron{filter:brightness(.92) drop-shadow(0 5px 6px black)}.nhot{filter:brightness(1.05) drop-shadow(0 0 1.5px var(--fire)) drop-shadow(0 0 7px color-mix(in srgb,var(--fire) 75%,transparent)) drop-shadow(0 0 22px color-mix(in srgb,var(--fire) 60%,transparent))}
.nem{position:absolute;border-radius:50%;background:var(--gold);box-shadow:0 0 4px 1px var(--fire)}
.ntext{text-align:center}.ntext b,.nrow b,.npick b{display:block;font-family:var(--font-head);font-weight:400;letter-spacing:.06em;color:var(--ink)}
.ntext b{font-size:25px;line-height:32px}.ntext span,.nrow span,.npick span,.ncap{display:block;font-size:13px;line-height:18px;color:var(--text);word-break:auto-phrase;text-wrap:balance}
.ntext i,.nrow i,.npick i,.ncap i{font-style:normal;white-space:nowrap;color:var(--gold)}
.ntext.off b{opacity:.72}.ntext.off span{opacity:.8}.ntext.on b{color:var(--gold);text-shadow:0 0 14px color-mix(in srgb,var(--fire) 75%,transparent)}
.nhalo{filter:brightness(1.05) drop-shadow(0 0 5px var(--fire)) drop-shadow(0 0 22px var(--fire));opacity:.95}
.nbody{filter:brightness(.62) contrast(1.12) drop-shadow(0 0 1.5px var(--gold)) drop-shadow(0 0 5px color-mix(in srgb,var(--fire) 80%,transparent))}
.nfall{inset:0;background:linear-gradient(transparent 62%,color-mix(in srgb,var(--dark) 92%,transparent) 88%)}
.nrow{border-top:1.5px solid color-mix(in srgb,var(--ink) 26%,transparent);padding:12px 0 0 80px}.nrow b{font-size:23px;line-height:28px}.nrow.off b{opacity:.66}.nrow.off span{opacity:.8}.nrow.off img{opacity:.8}
.nrow.on{border-color:var(--gold);background:linear-gradient(90deg,color-mix(in srgb,var(--fire) 34%,transparent),transparent)}.nrow.on b{color:var(--gold)}.nrow.on img{filter:drop-shadow(0 0 5px var(--fire))}
.nblade{filter:drop-shadow(0 14px 16px black)}
.npost{overflow:hidden;background:var(--deep)}.nmoon{border-radius:50%;background:radial-gradient(circle at 50% 42%,var(--pale),var(--role) 78%)}.npost.off .nmoon{background:var(--role);filter:saturate(.55) brightness(.62)}
.npost.on .nmoon{box-shadow:0 0 70px 10px color-mix(in srgb,var(--role) 75%,transparent)}
.nsil{filter:brightness(.42) contrast(1.4) drop-shadow(0 0 1px var(--pale))}.npost.off .nsil{filter:brightness(.16) contrast(1.3)}
.nshade{inset:0;background:linear-gradient(transparent 46%,color-mix(in srgb,var(--dark) 86%,transparent) 70%,var(--dark) 86%)}
.ntate{writing-mode:vertical-rl;right:9px;top:44px;font-family:var(--font-head);font-weight:400;font-size:27px;line-height:32px;letter-spacing:.08em;color:var(--ink);text-shadow:0 0 6px black,0 0 3px black}.npost.on .ntate{font-size:35px;line-height:40px;color:var(--gold)}.npost.off .ntate{opacity:.75}
.ncap{left:12px;right:12px;top:252px;text-align:center}.npost.off .ncap{opacity:.82}
.ntopfade{left:0;right:0;top:52px;height:26px;background:linear-gradient(color-mix(in srgb,var(--dark) 70%,transparent),transparent)}
.nwash{inset:0;background:radial-gradient(ellipse 420px 330px at 610px 210px,color-mix(in srgb,var(--role) 62%,var(--deep)),var(--deep) 88%)}
.nslash{left:120px;width:900px;background:linear-gradient(90deg,transparent,var(--role) 22%,var(--pale) 56%,var(--role) 90%)}
.nact{filter:drop-shadow(0 0 2px black) drop-shadow(0 10px 18px black)}
.nleft{inset:0;background:linear-gradient(90deg,color-mix(in srgb,var(--dark) 94%,transparent) 26%,color-mix(in srgb,var(--dark) 72%,transparent) 46%,transparent 66%),linear-gradient(transparent 70%,var(--dark) 96%)}
.npick b{font-size:24px;line-height:32px;text-shadow:0 1px 4px black}.npick.off b{opacity:.66}.npick.off span{opacity:.8}.npick.on b{font-size:44px;line-height:58px;color:var(--gold);text-shadow:0 0 18px color-mix(in srgb,var(--role) 90%,transparent),0 2px 3px black}.npick.on span{font-size:15px;line-height:21px}
#stage>.pl.me,#stage>.btn,#stage>.topstrip,#stage>.bar{z-index:5}`;

(window as unknown as { paintSample: unknown }).paintSample = (no: number, sel: number, items: Item[], art: Art): void =>
{
    const stage = document.getElementById("stage") as HTMLElement;
    if (!document.getElementById("smcss")) document.head.insertAdjacentHTML("beforeend", '<style id="smcss">' + CSS + "</style>");
    stage.querySelectorAll(":scope>.abs,:scope>.btn.pas,:scope>.smbox").forEach(e => e.remove());
    const box = document.createElement("div"); box.className = "smbox"; box.style.cssText = "position:absolute;inset:0;z-index:0;isolation:isolate;overflow:hidden;clip-path:inset(52px 0 0 0)";
    box.innerHTML = ([crest, halo, blade, poster, splash][no - 1] as typeof crest)(items, sel, art); stage.prepend(box);
    const ok = stage.querySelector<HTMLElement>("[data-act=pasok]"), bar = stage.querySelector<HTMLElement>(".bar"), w = 260;
    if (ok) { ok.style.left = ([270, 512, 270, 270, 150][no - 1] as number) + "px"; ok.style.top = "352px"; ok.style.width = w + "px"; }
    if (bar) bar.textContent = "選んだら変えられず、最後まで残ります。選び終わったら、地図に出ます。";
};
