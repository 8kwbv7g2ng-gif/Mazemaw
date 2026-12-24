// combo.ts の動きを、画面に出すための部品の準備と、描く道具。build-page.mjs から使う。ゲームには入れない
import { Rig, type PartImage } from "../../src/client/rig";
import kiri from "../../src/client/art/kiri_rig.json";
import rigUrl from "../../src/client/art/kiri_rig.webp";
import glowUrl from "../../src/client/art/kiri_glow.webp";
import gripUrl from "./grips.webp";
import grips from "./grips.json";
import { COMBO, LEN, SCENES } from "./combo";

const load = (u: string): Promise<HTMLImageElement> => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = u; });

/** ゲームの部品の絵の下に、くないの絵を足した1枚を作る（骨組みは、絵を1枚しか使えないため） */
async function make(size: number, view: [number, number, number, number]): Promise<Rig>
{
    const [body, glow, grip] = await Promise.all([load(rigUrl), load(glowUrl), load(gripUrl)]), W = body.width, H = body.height + grip.height, z = glow.width / W;
    const sheet = document.createElement("canvas"), light = document.createElement("canvas");
    sheet.width = W; sheet.height = H; light.width = glow.width; light.height = H * z;
    const s = sheet.getContext("2d") as CanvasRenderingContext2D, l = light.getContext("2d") as CanvasRenderingContext2D;
    s.drawImage(body, 0, 0); s.drawImage(grip, 0, body.height);
    l.save(); l.filter = `blur(${10 * z}px)`; l.drawImage(grip, 0, body.height * z, W * z, grip.height * z); l.restore();
    l.globalCompositeOperation = "source-in"; l.fillStyle = "rgba(224,160,72,.6)"; l.fillRect(0, 0, light.width, light.height);
    l.globalCompositeOperation = "source-over"; l.drawImage(glow, 0, 0);
    const fit = body.height / H;
    const short = (n: string): number => n === "pelvis" ? 0.62 : 1;      // 大きく踏み込むと、またの布の先がとがって見えるので、下を短くする
    const parts: PartImage[] = [...kiri.parts.map(p => ({ ...p, h: p.h * short(p.n), uv: [p.uv[0], (p.uv[1] as number) * fit, p.uv[2], (p.uv[3] as number) * fit * short(p.n)] as number[] })),
        ...grips.parts.map(p => { const [x, y, w, h] = p.px as [number, number, number, number]; return { ...p, uv: [x / W, (y + body.height) / H, w / W, h / H] }; })];
    const c = document.createElement("canvas"); c.width = c.height = size;
    return new Rig(c, COMBO, parts, [sheet, light], view);
}
Object.assign(window, { K: { make, LEN, SCENES } });
