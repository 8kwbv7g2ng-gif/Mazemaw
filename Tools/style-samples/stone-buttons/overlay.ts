// ほかの画面のボタンも石板にする 5案（見本）。動いている本物のゲームに重ねて、ボタンの見た目だけを差し替える。ゲームには入っていない。見方：README.md
import { drawSlab, type Lit, type Slab } from "../../../src/client/stone";
import { closedPath, seeded, type Pt, type Rand } from "../../../src/client/mapshape";
import { Pen } from "../../../src/client/mappen";
import { newCanvas } from "../../../src/client/mapsheet";
import { MAP, SKIN } from "../../../src/client/skin";

type Kind = "stone" | "rim" | "wood" | "paper";
const OUTSIDE = ["title", "menu", "lobby", "guide", "credits", "end"], PAD = 26;
let mode = 0;

/** この画面・このボタンを、どの素材にするか（null＝いまのまま） */
function kindOf(screen: string, h: number): Kind | null
{
    if (OUTSIDE.includes(screen) || document.querySelector(".over [data-act=askno]")) return mode ? "stone" : null;      // 遊ぶ前と後の画面は、どの案でもタイトルと同じ石板
    if (mode === 2) return h >= 40 ? "stone" : null;
    if (mode === 3) return "stone";
    if (mode === 4) return "rim";
    if (mode === 5) return screen === "battle" ? "stone" : screen === "event" ? "wood" : "paper";
    return null;
}

// ---- 案5の、木と紙（Tools/style-samples/title-buttons/ の 2番・3番を、小さいボタンでも使えるようにしたもの） ----
const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number): string => { const y = rgb(b); return "#" + rgb(a).map((v, i) => Math.round(v + ((y[i] ?? 0) - v) * t).toString(16).padStart(2, "0")).join(""); };
const P = (pts: readonly Pt[], dx = 0, dy = 0): Path2D => new Path2D("M" + pts.map(([x, y]) => (x + dx).toFixed(2) + " " + (y + dy).toFixed(2)).join("L") + "Z");
function edge(w: number, h: number, rand: Rand, rough: number, chip: number): Pt[]
{
    const out: Pt[] = [], c = 3, side = (a: Pt, b: Pt, nx: number, ny: number): void =>
    {
        const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
        for (let i = 0; i <= n; i++) { const t = i / n, d = i && i < n && rand() < chip ? 1 + rand() * 2.4 : 0, j = (rand() - 0.5) * 2 * rough; out.push([a[0] + (b[0] - a[0]) * t + nx * (d + j), a[1] + (b[1] - a[1]) * t + ny * (d + j)]); }
    };
    side([c, 0], [w - c, 0], 0, 1); side([w, c], [w, h - c], -1, 0); side([w - c, h], [c, h], 0, -1); side([0, h - c], [0, c], 1, 0);
    return out;
}
function drawOther(kind: "wood" | "paper", slot: number, { w, h, deep, lit }: Slab): HTMLCanvasElement
{
    const [cv, c] = newCanvas(w + PAD * 2, h + PAD * 2), dense = cv.width / (w + PAD * 2), rand = seeded(slot, 7), pts = edge(w, h, rand, kind === "wood" ? 0.8 : 1, 0.1), face = P(pts);
    c.translate(PAD, PAD);
    if (lit) { c.save(); c.shadowColor = c.fillStyle = lit === "cyan" ? SKIN.cyan : SKIN.gold; c.shadowBlur = 9 * dense; c.fill(face); c.restore(); }
    const base = kind === "wood" ? mix(lit ? SKIN.woodLight : SKIN.wood, SKIN.dark, lit ? 0.24 : 0.4) : mix(MAP.frame, lit ? SKIN.gold : MAP.paper[1], lit ? 0.28 : 0.34);
    c.fillStyle = mix(base, SKIN.dark, 0.7); c.fill(P(pts, 0, kind === "wood" ? deep : 2));
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, mix(base, SKIN.ink, 0.15)); g.addColorStop(0.5, base); g.addColorStop(1, mix(base, kind === "wood" ? SKIN.dark : SKIN.wood, 0.25)); c.fillStyle = g; c.fill(face);
    c.save(); c.clip(face);
    if (kind === "wood")
    {
        const pen = new Pen(c, mix(base, SKIN.dark, 0.75), rand);
        for (let y = 3; y < h; y += 3.4) pen.line(Array.from({ length: Math.ceil(w / 14) + 2 }, (_, i) => [i * 14 - 4, y + Math.sin(i * 0.3 + y) * 1.4] as const), 0.5 + rand() * 0.8, 0.5 + rand() * 0.3, 0.25, false);
    }
    else
    {
        const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, SKIN.wood + "80"); e.addColorStop(0.12, SKIN.wood + "00"); e.addColorStop(0.88, SKIN.wood + "00"); e.addColorStop(1, SKIN.wood + "80"); c.fillStyle = e; c.fillRect(0, 0, w, h);
        new Pen(c, SKIN.dark, rand).outline([[4, 4], [w - 4, 4], [w - 4, h - 4], [4, h - 4]], 1, 0.7, 0.15);
    }
    c.restore(); c.strokeStyle = SKIN.dark; c.lineWidth = 1.8; c.stroke(face);
    if (kind === "wood") for (const x of w > 60 ? [6, w - 6] : []) { c.fillStyle = lit ? SKIN.gold : SKIN.steel; c.beginPath(); c.arc(x, h / 2, 2.2, 0, 7); c.fill(); c.strokeStyle = SKIN.dark; c.lineWidth = 1; c.stroke(); }
    if (kind === "paper" && lit) { const seal = Array.from({ length: 14 }, (_, i) => [w - 6 + Math.cos(i / 14 * 6.283) * (5 + rand()), 6 + Math.sin(i / 14 * 6.283) * (5 + rand())] as const); c.fillStyle = SKIN.atk; const p = new Path2D(closedPath(seal)); c.fill(p); c.strokeStyle = SKIN.dark; c.lineWidth = 1; c.stroke(p); }
    cv.style.cssText = "left:" + -PAD + "px;top:" + -PAD + "px;width:" + (w + PAD * 2) + "px;height:" + (h + PAD * 2) + "px";
    return cv;
}

/** 作り直された画面のボタンに、もう一度着せる */
function dress(): void
{
    const stage = document.getElementById("stage"); if (!stage || !mode) return;
    const screen = stage.dataset.screen ?? "", scale = stage.getBoundingClientRect().width / stage.offsetWidth;
    stage.querySelectorAll<HTMLElement>(".btn:not([data-act=foe]):not(.dressed)").forEach((b, i) =>
    {
        const w = Math.ceil(b.getBoundingClientRect().width / scale), H = b.offsetHeight, kind = kindOf(screen, H); if (!kind) return;
        const lit: Lit = b.classList.contains("on") ? "cyan" : b.classList.contains("go") ? "gold" : null, deep = Math.max(2, Math.min(6, Math.round(H / 9))), box: Slab = { w, h: H - deep, deep, lit, down: false, rim: kind === "rim" };
        const cv = kind === "stone" || kind === "rim" ? drawSlab(10 + i % 5, box) : drawOther(kind, 10 + i % 5, box);
        b.classList.add("dressed", "d-" + kind); b.style.paddingBottom = parseFloat(getComputedStyle(b).paddingBottom) + deep + "px"; b.style.width = w + "px"; b.style.height = H + "px"; cv.className = "dress"; b.append(cv);
    });
}
const css = document.createElement("style");
css.textContent = `.dressed{background:none!important;border-color:transparent!important;box-shadow:none!important;isolation:isolate;line-height:1.1;text-shadow:0 -1.5px 0 var(--dark),0 0 3px var(--dark)}
.dressed.flow{position:relative}.dressed .dress{position:absolute;z-index:-1;pointer-events:none;margin:-2px 0 0 -2px}
.dressed.go{color:var(--gold)}.dressed.on{color:var(--cyan)}
.d-paper,.d-paper.go{color:var(--dark);text-shadow:none}`;
document.head.append(css);
new MutationObserver(dress).observe(document.getElementById("stage") as HTMLElement, { childList: true, subtree: true });
/** 見本の番号を変える（0＝いまのまま）。着せた物を外して、着せ直す */
(window as unknown as { stoneMode: (n: number) => void }).stoneMode = n =>
{
    document.querySelectorAll<HTMLElement>(".dressed").forEach(b => { b.classList.remove("dressed", "d-stone", "d-rim", "d-wood", "d-paper"); b.querySelector(".dress")?.remove(); b.setAttribute("style", b.dataset.was ?? ""); });
    document.querySelectorAll<HTMLElement>("#stage .btn").forEach(b => { b.dataset.was = b.getAttribute("style") ?? ""; });
    mode = n; dress();
};
