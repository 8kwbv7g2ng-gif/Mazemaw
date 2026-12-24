// タイトルのロゴ（仮）。上下のあごが名前をかむ形＝Maze（迷路）＋Maw（大きな口）。画像は使わず、文字と筆の線で描く。
import { seeded, type Pt } from "./mapshape";
import { brush } from "./marks";
import { SKIN } from "./skin";

/** 牙の長さの並び。前歯は小さく、糸切り歯だけ長くする（同じ大きさで並べると、つるした旗に見える） */
const UPPER = [9, 13, 30, 15, 11, 10, 11, 10, 11, 10, 12, 16, 31, 13, 9], LOWER = [8, 12, 24, 12, 9, 8, 9, 8, 9, 8, 12, 25, 12, 8];
const f1 = (n: number): string => n.toFixed(1);

/** あご1つ。x0〜x1＝幅、bow＝曲がり、gum＝歯ぐきの厚み、dir＝牙の向き（1＝下・-1＝上） */
interface Jaw { x0: number; x1: number; y: number; bow: number; gum: number; teeth: readonly number[]; dir: 1 | -1; seed: number }
function jawSvg({ x0, x1, y, bow, gum, teeth, dir, seed }: Jaw): string
{
    const rand = seeded(seed, teeth.length), wide = (l: number): number => 9 + l * 0.42, total = teeth.reduce((n, l) => n + wide(l), 0);
    const at = (t: number, off = 0): Pt => [x0 + (x1 - x0) * t, y - dir * (bow + off) * Math.sin(t * Math.PI)], row = (off: number): Pt[] => Array.from({ length: 25 }, (_, i) => at(i / 24, off));
    let t = 0, fangs = "";
    for (const l of teeth)
    {
        const w = wide(l) / total, [ax, ay] = at(t + w * 0.04), [bx, by] = at(t + w * 0.96), root = -dir * 3;      // 根元は、歯ぐきの下へ少し入れる
        const tx = (ax + bx) / 2 + (0.5 - t) * l * 0.35 + (rand() - 0.5) * 2, ty = (ay + by) / 2 + dir * l;           // 先は、口の真ん中へ少し寄せる
        fangs += '<path d="M' + [ax, ay + root].map(f1).join(" ") + "Q" + [ax + 1, ay + dir * l * 0.55, tx, ty].map(f1).join(" ") + "Q" + [bx - 1, by + dir * l * 0.55, bx, by + root].map(f1).join(" ") + 'Z"/>';
        t += w;
    }
    const flesh = "M" + [...row(0), ...row(gum).reverse()].map(p => p.map(f1).join(" ")).join("L") + "Z";
    return '<g fill="' + SKIN.ink + '">' + fangs + '</g><path d="' + flesh + '" fill="' + SKIN.boss + '"/><path d="' + brush(row(gum * 0.62).slice(3, 14), 2, rand, 0.3) + '" fill="' + SKIN.atk + '" stroke="none"/>';
}

/** 幅 w（舞台の px）で描く。高さは幅の約 0.36 倍 */
export function logoSvg(w: number): string
{
    return '<svg class="logo" width="' + w + '" height="' + Math.round(w * 170 / 470) + '" viewBox="-20 -116 470 170" role="img" aria-label="Mazemaw"><defs><linearGradient id="logofill" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="' + SKIN.text + '"/><stop offset="1" stop-color="' + SKIN.gold + '"/></linearGradient></defs>' +
        '<g stroke="' + SKIN.dark + '" stroke-width="5" paint-order="stroke" stroke-linejoin="round">' + jawSvg({ x0: -14, x1: 444, y: -80, bow: 12, gum: 15, teeth: UPPER, dir: 1, seed: 5 }) + jawSvg({ x0: 8, x1: 422, y: 24, bow: 10, gum: 13, teeth: LOWER, dir: -1, seed: 9 }) + "</g>" +
        '<text x="215" y="0" text-anchor="middle" fill="url(#logofill)" stroke="' + SKIN.dark + '" stroke-width="11" paint-order="stroke" stroke-linejoin="round">Mazemaw</text></svg>';
}
