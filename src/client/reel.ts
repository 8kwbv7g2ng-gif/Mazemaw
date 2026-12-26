// 運まかせのカードの、くじ（2026-12-26 ユーザーが見本 B5 を選んだ。Tools/style-samples/summon-look）：3つの絵が回って、コインが3つそろうと当たり。
// 当たりはずれは core がもう決めている。結果を画面に出す前に見せる（app.ts の showReel が、その間は前の画面のままにする）。はずれたときも回す（回った時点で当たりと分かると、つまらない）
import art from "./art/summon/reel.webp";
import { calm } from "./backdrop";
import { stopsAt } from "./fightshow";
import { BEAST, FONT, REEL, SKIN } from "./skin";

let im: HTMLImageElement | null = null, cv: HTMLCanvasElement | null = null, raf = 0, start = 0, won = false;
export function preloadReel(): void { if (!im) { im = new Image(); im.src = art; } }

/** くじを回し始める。返すのは、結果を見せ終わるまでのミリ秒（見せる物が無ければ 0）。画面を作り直しても消えないように残す（data-keep） */
export function startReel(stage: HTMLElement, hit: boolean): number
{
    if (calm()) return 0;
    preloadReel(); cv?.remove();
    cv = document.createElement("canvas");
    cv.className = "reel"; cv.dataset.keep = "1"; cv.width = REEL.w * REEL.px; cv.height = REEL.h * REEL.px;
    cv.style.cssText = "left:" + REEL.x + "px;top:" + REEL.y + "px;width:" + REEL.w + "px;height:" + REEL.h + "px";
    stage.append(cv);
    start = performance.now(); won = hit;
    if (!raf) raf = requestAnimationFrame(loop);
    return (hit ? REEL.win : REEL.lose) * 1000;
}
/** 結果の画面へ進むときに、うすく消す */
export function stopReel(): void
{
    const c = cv;
    cv = null; if (!c) return;
    c.classList.add("out"); window.setTimeout(() => c.remove(), 250);
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v)), ease = (v: number): number => { const q = clamp(v); return q * q * (3 - 2 * q); };

function loop(now: number): void
{
    raf = 0;
    if (!cv?.isConnected) return;
    paint(cv, (now - start) / 1000);
    raf = requestAnimationFrame(loop);
}

function paint(c: HTMLCanvasElement, t: number): void
{
    const g = c.getContext("2d"), midX = REEL.w / 2, midY = REEL.h / 2, end = REEL.stops[2];
    if (!g) return;
    g.setTransform(REEL.px, 0, 0, REEL.px, 0, 0); g.clearRect(0, 0, REEL.w, REEL.h); g.globalAlpha = ease(t / 0.15);
    if (won && t > end)                                   // そろった：うしろから金の光
    {
        const glow = g.createRadialGradient(midX, midY, 0, midX, midY, REEL.w / 2);
        glow.addColorStop(0, SKIN.gold); glow.addColorStop(1, "transparent");
        g.save(); g.beginPath(); g.rect(0, BEAST.top - REEL.y, REEL.w, REEL.h); g.clip();      // 上の帯（持ち物やレリック）には、かけない
        g.globalAlpha = 0.9 * ease((t - end) / 0.12); g.fillStyle = glow; g.translate(midX, midY); g.rotate(t * 0.5);
        for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(REEL.w / 2, -REEL.w * 0.06); g.lineTo(REEL.w / 2, REEL.w * 0.06); g.fill(); }
        g.restore();
    }
    const box = (x: number, y: number, w: number, h: number, fill: string, line: string, r: number): void => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = line; g.stroke(); };
    box(midX - REEL.box[0] / 2, midY - REEL.box[1] / 2, ...REEL.box, SKIN.dark, SKIN.gold, 6);
    REEL.stops.forEach((stop, i) =>
    {
        const x = midX + (i - 1) * REEL.step, on = t >= stop, face = stopsAt(i, won), good = on && face === 0;
        box(x - REEL.pane[0] / 2, midY - REEL.pane[1] / 2, ...REEL.pane, good ? SKIN.goldBg : SKIN.panel, good ? SKIN.gold : SKIN.ink, 4);
        g.save(); g.clip();
        const pic = (k: number, y: number, s: number, a: number): void =>
        {
            if (!im?.complete || !im.naturalWidth) return;
            const w = im.naturalWidth / 3, h = im.naturalHeight, W = REEL.icon * s, H = W * h / w;
            g.save(); g.globalAlpha *= a; g.drawImage(im, k * w, 0, w, h, x - W / 2, y - H / 2, W, H); g.restore();
        };
        if (on) pic(face, midY, 1 + 0.25 * (1 - ease((t - stop) / 0.15)), 1);
        else { const roll = t * REEL.speed + i * 0.4, k = Math.floor(roll); for (let n = -1; n < 2; n++) pic(((k - n + i) % 3 + 3) % 3, midY + (n + roll - k) * 56, 1, 0.75); }
        g.restore();
    });
    if (t > end + 0.04)
    {
        const q = ease((t - end - 0.04) / 0.14), size = won ? REEL.winText : REEL.loseText;
        g.save(); g.translate(midX, midY - REEL.textY); g.scale(1 + 0.8 * (1 - q), 1 + 0.8 * (1 - q)); g.globalAlpha = q; g.font = size + "px " + FONT.head; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = SKIN.dark;
        const s = won ? "大当たり！" : "はずれ…"; g.strokeText(s, 0, 0); g.fillStyle = won ? SKIN.gold : SKIN.sub; g.fillText(s, 0, 0); g.restore();
    }
}
