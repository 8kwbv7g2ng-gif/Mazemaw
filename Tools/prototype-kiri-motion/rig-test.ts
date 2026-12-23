// マネキンの動きを、キリの今の絵の骨組みで描く試し。build-test.mjs から呼ばれる。ゲームには入れない。
// 小刀とさやは仮の絵（図形）。本物の絵が来たら、この中の drawBlade・drawSheath は要らなくなる
import { REST, Rig, type Key, type PartImage, type Pose, type RigSpec } from "../../src/client/rig";
import { KIRI } from "../../src/client/rigs";
import kiriParts from "../../src/client/art/kiri_rig.json";
import rigUrl from "../../src/client/art/kiri_rig.webp";
import glowUrl from "../../src/client/art/kiri_glow.webp";

/** マネキンの姿勢（index.html の B と同じ名前） */
type Doll = Record<"hx" | "hy" | "ln" | "tw" | "hd" | "na" | "nr" | "nw" | "fa" | "fr" | "fw" | "nx" | "ny" | "np" | "fx" | "fy" | "fp", number>;
const DEG = 180 / Math.PI, UPPER = 40, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** 手の向きと伸ばし具合から、肩とひじの角度を出す（ひじは、手を前に出すと下へ曲がる向き） */
function arm(a: number, reach: number, len: number, top: number): [number, number]
{
    const l2 = len - UPPER, d = clamp(reach, 12, len - 0.5);
    const g = Math.acos(clamp((UPPER ** 2 + d * d - l2 * l2) / (2 * UPPER * d), -1, 1)) * DEG;
    const e = 180 - Math.acos(clamp((UPPER ** 2 + l2 * l2 - d * d) / (2 * UPPER * l2), -1, 1)) * DEG;
    return [a + g - 90 - top * 0.5, -e];
}

function convert(d: Doll, held: number): Pose
{
    const [af, afe] = arm(d.na, d.nr, 86, d.ln), [ab, abe] = arm(d.fa, d.fr, 81, d.ln);
    return { ...REST, hx: d.hx, hy: 129 - 0.977 * (329 - d.hy), pel: d.ln * 0.25, lean: d.ln * 0.75, twist: d.tw, head: d.hd,
        af, afe, afw: clamp(d.nw, -25, 25), ab, abe, abw: clamp(d.fw, -25, 25), fist: held, held, kf: d.nw, kb: d.fw,
        ffx: 31 + d.nx, ffy: d.ny, ffa: d.np, bfx: d.fx - 19, bfy: d.fy, bfa: d.fp };
}

const load = (url: string): Promise<HTMLImageElement> => new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ng; im.src = url; });
const PX = 2.55, PROP_H = 90;                       // もとの部品の絵と同じ細かさ

function drawBlade(g: CanvasRenderingContext2D): void
{
    g.fillStyle = "#241d1f"; g.fillRect(-11, -3.2, 21, 6.4);
    g.strokeStyle = "#6b5a4a"; g.lineWidth = 0.8;
    for (let x = -9; x < 9; x += 4) { g.beginPath(); g.moveTo(x, -3); g.lineTo(x + 3, 3); g.stroke(); }
    g.beginPath(); g.moveTo(12, -3.6); g.lineTo(46, -3.8); g.quadraticCurveTo(52, -3, 55, 1.5); g.quadraticCurveTo(34, 4.2, 12, 3.6); g.closePath();
    g.fillStyle = "#c8ccd8"; g.fill(); g.strokeStyle = "#17131a"; g.lineWidth = 1.3; g.stroke();
    g.beginPath(); g.moveTo(13, 1); g.lineTo(51, 0.6); g.strokeStyle = "#f6f8ff"; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = "#a8742f"; g.strokeStyle = "#17131a"; g.lineWidth = 1; g.fillRect(9.5, -6, 3.2, 12); g.strokeRect(9.5, -6, 3.2, 12);
}
function drawSheath(g: CanvasRenderingContext2D): void
{
    g.beginPath(); g.moveTo(12, -5); g.lineTo(52, -4.6); g.lineTo(58, 0); g.lineTo(52, 5); g.lineTo(12, 5); g.closePath();
    g.fillStyle = "#3a2620"; g.fill(); g.strokeStyle = "#17131a"; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = "#a8742f"; g.fillRect(12, -5, 4, 10); g.fillRect(48, -4.6, 3, 9.4);
}

export async function renderAll(dolls: Doll[], base: Doll, fps: number, idle: number): Promise<{ frames: string[]; }>
{
    const [im, glow] = await Promise.all([load(rigUrl), load(glowUrl)]);
    // もとの部品の絵の下に、小刀とさやを描き足す
    const H = im.height + PROP_H, sheets = [im, glow].map((src, k) =>
    {
        const c = document.createElement("canvas"), z = src.width / im.width;
        c.width = src.width; c.height = H * z;
        const g = c.getContext("2d") as CanvasRenderingContext2D;
        g.drawImage(src, 0, 0);
        [drawBlade, drawSheath].forEach((draw, i) =>
        {
            g.save(); g.scale(z, z); g.translate((i * 80 + 16) * PX, im.height + 45); g.scale(PX, PX);
            if (k) { g.globalAlpha = 0.6; g.filter = "blur(4px)"; }
            draw(g); g.restore();
        });
        return c;
    }) as [HTMLCanvasElement, HTMLCanvasElement];
    const parts: PartImage[] = kiriParts.parts.map(p => ({ ...p, uv: [p.uv[0], (p.uv[1] as number) * im.height / H, p.uv[2], (p.uv[3] as number) * im.height / H] as number[] }));
    const prop = (n: string, i: number): PartImage => ({ n, x: -16, y: -16, w: 78, h: 32, uv: [i * 80 * PX / im.width, (im.height + 45 - 16 * PX) / H, 78 * PX / im.width, 32 * PX / H] });
    parts.push(prop("knife-front", 0), prop("knife-back", 0), prop("hilt-front", 0), prop("hilt-back", 0), prop("sheath-front", 1), prop("sheath-back", 1));

    const b = convert(base, 0), keys: Key[] = dolls.map((d, i) =>
    {
        const t = i / 120, q = convert(d, t >= 0.17 && t < 1.03 ? 1 : 0), p: Partial<Pose> = {};
        for (const k of Object.keys(q) as (keyof Pose)[]) p[k] = q[k] - b[k];
        return { t: Math.max(t, 0.0001), ease: "line", p };
    });
    const flat = { a: [0, 0] as [number, number], b: [20, 0] as [number, number], joints: [], soft: 5 };
    const front = { at: [156, 186] as [number, number], angle: 150 }, back = { at: [196, 188] as [number, number], angle: 128 };
    const spec: RigSpec = { ...KIRI, base: b,
        order: ["cloth-a", "cloth-b", "hilt-back", "sheath-back", "pelvis", "knife-back", "hand-back", "arm-back", "leg-back", "leg-front", "sash", "head", "torso", "hilt-front", "sheath-front", "knife-front", "hand-front", "fist", "arm-front"],
        chains: { ...KIRI.chains, "knife-front": flat, "knife-back": flat, "hilt-front": flat, "hilt-back": flat, "sheath-front": flat, "sheath-back": flat },
        props: [
            { n: "knife-front", on: "hand-front", show: "held", grip: 13 }, { n: "knife-back", on: "hand-back", show: "held", grip: 7 },
            { n: "hilt-front", on: "hip", show: "away", ...front }, { n: "hilt-back", on: "hip", show: "away", ...back },
            { n: "sheath-front", on: "hip", show: "always", ...front }, { n: "sheath-back", on: "hip", show: "always", ...back },
        ],
        motions: { attack: { len: (dolls.length - 1) / 120, hit: 0.29, keys } } };
    const cv = document.createElement("canvas"); cv.width = 940; cv.height = 940;
    const rig = new Rig(cv, spec, parts, sheets, [-10, -98, 470, 470]), frames: string[] = [];
    const shot = (): void => { rig.draw(); const o = document.createElement("canvas"); o.width = o.height = 940; const g = o.getContext("2d") as CanvasRenderingContext2D; g.fillStyle = "#14111a"; g.fillRect(0, 0, 940, 940); g.fillStyle = "#2f2838"; g.fillRect(0, 908, 940, 40); g.drawImage(cv, 0, 0); frames.push(o.toDataURL("image/webp", 0.86)); };
    const n = idle * 2 + Math.round((dolls.length - 1) / 120 * fps) + 1;
    for (let i = 0; i < n; i++)
    {
        if (i === idle) rig.play("attack");
        shot();
        for (let k = 0; k < 10; k++) rig.step(1 / fps / 10);
    }
    return { frames };
}
