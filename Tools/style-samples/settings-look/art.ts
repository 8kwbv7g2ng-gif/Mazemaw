// 設定画面の見本で使う絵の部品。ゲームと同じ筆（src/client/marks.ts）と同じ地図の描き方で作る。
// 使い方：node Tools/style-samples/settings-look/make-art.mjs（art.js と rooms.webp ができる）
import { FloorState } from "../../../src/core";
import { brush, loop, markSvg, pawnMark } from "../../../src/client/marks";
import { Pen } from "../../../src/client/mappen";
import { closedPath, closedPoints, mapShape, Pt, seeded } from "../../../src/client/mapshape";
import { mountMap } from "../../../src/client/mapview";
import { MAP, SKIN } from "../../../src/client/skin";

const L = (...n: number[]): Pt[] => Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2] as number, n[i * 2 + 1] as number] as const);
interface Art { fill: { c: string; p: Pt[]; a?: number }[]; line: { p: Pt[]; w?: number }[] }

const teeth = (r0: number, r1: number, n: number): Pt[] => Array.from({ length: n }, (_, i) => i).flatMap(i =>
    ([[-0.32, r0], [-0.2, r1], [0.2, r1], [0.32, r0]] as const).map(([o, r]) => { const a = (i + o) / n * Math.PI * 2 - Math.PI / 2; return [12 + Math.cos(a) * r, 12 + Math.sin(a) * r] as const; }));
const ring = (cx: number, cy: number, rx: number, ry: number, n = 12): Pt[] => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(i / n * 6.283 - 1) * rx, cy + Math.sin(i / n * 6.283 - 1) * ry] as const);

/** 24×24 の絵。並びは marks.ts と同じ（fill＝淡い塗り、line＝筆の線） */
const ART: Record<string, Art> = {
    // 角笛：口から先へ太くなる曲がった角。金の輪と、鳴っている印
    horn: {
        fill: [{ c: SKIN.woodLight, p: L(3, 5.4, 4.2, 10.6, 7.6, 15.6, 12.6, 18.4, 18.4, 18, 22, 14.4, 16.6, 8.4, 15, 11.6, 12, 12.4, 8.8, 10.4, 6, 4.8) }, { c: SKIN.gold, p: L(3, 5.4, 3.6, 8, 7, 7, 6, 4.8), a: 0.9 }, { c: SKIN.dark, p: L(16.6, 8.4, 19.6, 9.8, 22, 14.4, 19.2, 13.4), a: 0.8 }],
        line: [{ p: L(3, 5.4, 4.2, 10.6, 7.6, 15.6, 12.6, 18.4, 18.4, 18, 22, 14.4), w: 2.1 }, { p: L(6, 4.8, 8.8, 10.4, 12, 12.4, 15, 11.6, 16.6, 8.4), w: 1.7 }, { p: L(16.6, 8.4, 19.8, 9.6, 22, 14.4), w: 1.8 }, { p: L(16.6, 8.4, 18.4, 12.4, 22, 14.4), w: 1.5 }, { p: L(2.8, 5.6, 4.4, 4.4, 6.2, 4.7), w: 1.8 }, { p: L(3.7, 8.3, 5.4, 7.9, 7.2, 7), w: 1.4 }, { p: L(9.4, 16.6, 10.4, 14, 11.6, 12.4), w: 1.3 }, { p: L(20, 6.6, 21.2, 4.2), w: 1.6 }, { p: L(22, 8.4, 23.8, 7.4), w: 1.6 }, { p: L(17.4, 5.4, 17.4, 2.8), w: 1.6 }],
    },
    // ランタン：つり輪・かさ・ガラス・中の火
    lantern: {
        fill: [{ c: SKIN.gold, p: L(8, 8.4, 16, 8.4, 17.6, 18.4, 6.4, 18.4), a: 0.42 }, { c: SKIN.wood, p: L(9.6, 4.6, 14.4, 4.6, 17, 8.2, 7, 8.2), a: 0.9 }, { c: SKIN.wood, p: L(6, 18.4, 18, 18.4, 18.6, 21.2, 5.4, 21.2), a: 0.9 }, { c: SKIN.fire, p: L(12.2, 9.8, 14.4, 13.4, 13.8, 16.6, 12, 17.6, 10.2, 16.6, 9.8, 13.6), a: 1 }, { c: SKIN.gold, p: L(12.1, 12.6, 13.2, 15, 12, 17, 10.9, 15), a: 1 }],
        line: [{ p: L(9.6, 4.4, 9.4, 2.2, 12, 1, 14.6, 2.2, 14.4, 4.4), w: 1.5 }, { p: L(9.4, 4.6, 14.6, 4.6), w: 1.8 }, { p: L(9.4, 4.6, 6.6, 8.2, 12, 8.8, 17.4, 8.2, 14.6, 4.6), w: 1.7 }, { p: L(7.8, 8.6, 6.4, 18.2), w: 1.8 }, { p: L(16.2, 8.6, 17.6, 18.2), w: 1.8 }, { p: L(5.4, 18.4, 12, 18.9, 18.8, 18.3), w: 1.9 }, { p: L(5.4, 18.6, 5.2, 21.4, 12, 21.9, 18.8, 21.3, 18.6, 18.5), w: 1.9 }, { p: L(12.2, 9.8, 14.3, 13.4, 13.7, 16.7, 12, 17.7, 10.3, 16.7, 9.9, 13.6, 12.2, 9.8), w: 1 }],
    },
    // 指さす革の手袋
    hand: {
        fill: [{ c: SKIN.woodLight, p: L(8.8, 13, 8.8, 4.2, 10.2, 2.8, 11.8, 4.2, 12, 10, 13.8, 9.4, 15.2, 10.4, 16.8, 10.4, 17.8, 11.6, 19.2, 12.2, 19.4, 16, 17.4, 19.6, 10, 19.6, 5, 14.8, 5.6, 13, 7.2, 13), a: 0.75 }, { c: SKIN.atk, p: L(9.4, 19.4, 17.8, 19.4, 18.4, 22.6, 9, 22.6), a: 0.85 }],
        line: [{ p: L(9, 14.6, 8.8, 9, 8.8, 4.4, 10.3, 2.7, 11.8, 4.4, 12, 11.4), w: 1.9 }, { p: L(12, 11, 13.6, 9.5, 15.2, 10.6, 15.2, 13), w: 1.6 }, { p: L(15.2, 11.2, 16.6, 10.3, 18, 11.8, 17.8, 13.6), w: 1.6 }, { p: L(18, 12.6, 19.4, 12.4, 19.6, 15.8, 17.6, 19.4), w: 1.9 }, { p: L(9, 14.6, 7, 12.9, 5.2, 13.6, 5.6, 15.6, 9.8, 19.6), w: 1.9 }, { p: L(9.2, 19.4, 13.4, 19.9, 18, 19.3), w: 1.8 }, { p: L(9.2, 19.4, 8.8, 22.6, 13.6, 23.1, 18.6, 22.5, 18, 19.3), w: 1.8 }],
    },
    // 開いた巻物
    scroll: {
        fill: [{ c: SKIN.ink, p: L(5.4, 5, 18.6, 5, 18.2, 12, 18.8, 19, 5.4, 19, 5.8, 12), a: 0.3 }, { c: SKIN.woodLight, p: L(3.2, 3.2, 20.8, 3.2, 20.8, 6, 3.2, 6), a: 0.9 }, { c: SKIN.woodLight, p: L(3.2, 18.2, 20.8, 18.2, 20.8, 21, 3.2, 21), a: 0.9 }],
        line: [{ p: L(3, 3.4, 12, 3, 21, 3.4), w: 1.8 }, { p: L(3, 6.2, 12, 6.6, 21, 6.1), w: 1.8 }, { p: ring(2.8, 4.8, 1.2, 1.6), w: 1.3 }, { p: ring(21.2, 4.8, 1.2, 1.6), w: 1.3 }, { p: L(5.4, 6.4, 5.9, 12, 5.3, 18.2), w: 1.7 }, { p: L(18.6, 6.4, 18.1, 12, 18.8, 18.2), w: 1.7 }, { p: L(3, 18.2, 12, 17.8, 21, 18.2), w: 1.8 }, { p: L(3, 21.2, 12, 21.6, 21, 21.1), w: 1.8 }, { p: ring(2.8, 19.7, 1.2, 1.6), w: 1.3 }, { p: ring(21.2, 19.7, 1.2, 1.6), w: 1.3 }, { p: L(8, 9.4, 12, 9.1, 16, 9.5), w: 1.4 }, { p: L(8.2, 12.3, 12, 12.1, 15, 12.4), w: 1.4 }, { p: L(8, 15.1, 11, 14.9, 13.4, 15.2), w: 1.4 }],
    },
    // 燃えるたき火（案5の場面）。地図の休憩のマーク（rest）より、火の色を濃くする
    fire: {
        fill: [{ c: SKIN.wood, p: L(3, 16.6, 12, 18.6, 21, 21, 20.4, 22.6, 11.6, 20.8, 3, 18.4), a: 1 }, { c: SKIN.woodLight, p: L(21, 16.6, 12, 18.6, 3, 21, 3.6, 22.8, 12.4, 20.8, 21, 18.4), a: 1 }, { c: SKIN.atk, p: L(12.4, 0.4, 15, 5, 17.6, 6.6, 18.8, 11.6, 17.4, 16.4, 12, 18.6, 6.8, 16.4, 5.2, 11.4, 7.4, 6.8, 9.8, 5.6), a: 0.85 }, { c: SKIN.fire, p: L(12.3, 4, 14.4, 8.4, 16.8, 11.6, 15.6, 16, 12, 17.8, 8.4, 16, 7.2, 11.8, 9.8, 8.6), a: 1 }, { c: SKIN.gold, p: L(12.2, 8.6, 14.4, 12.6, 13.6, 16.2, 12, 17.4, 10.2, 16.2, 9.6, 12.8), a: 1 }, { c: SKIN.text, p: L(12, 12.6, 13, 15, 12, 17, 11, 15), a: 0.9 }],
        line: [{ p: L(3, 16.8, 12, 18.9, 21, 21.4), w: 1.3 }, { p: L(21, 16.8, 12, 18.9, 3, 21.4), w: 1.3 }, { p: L(3.4, 19.4, 7.4, 20.2), w: 0.9 }, { p: L(20.4, 19.4, 16.6, 20.2), w: 0.9 }],
    },
    // 歯車（設定を開くボタン）
    gear: {
        fill: [{ c: SKIN.steel, p: teeth(7.2, 10.2, 8), a: 0.45 }],
        line: [{ p: [...teeth(7.2, 10.2, 8), teeth(7.2, 10.2, 8)[0] as Pt], w: 1.7 }, { p: ring(12, 12, 3.2, 3.2), w: 1.7 }],
    },
    // 牙のある門（出口）
    gate: {
        fill: [{ c: SKIN.gold, p: L(6.6, 21, 6.6, 11.6, 9, 7.6, 12, 6.4, 15, 7.6, 17.4, 11.6, 17.4, 21), a: 0.5 }, { c: SKIN.stone, p: L(3, 21, 3, 11, 6, 5, 12, 2.4, 18, 5, 21, 11, 21, 21, 17.4, 21, 17.4, 11.6, 15, 7.6, 12, 6.4, 9, 7.6, 6.6, 11.6, 6.6, 21), a: 0.5 }],
        line: [{ p: L(3, 21.4, 2.8, 11.4, 6, 5, 12, 2.3, 18, 5, 21.2, 11.4, 21, 21.4), w: 2 }, { p: L(6.7, 21.2, 6.6, 12, 9, 7.7, 12, 6.4, 15, 7.7, 17.4, 12, 17.3, 21.2), w: 1.7 }, { p: L(8.6, 8.4, 9.4, 11.8, 10.4, 7.2), w: 1.5 }, { p: L(11, 6.9, 12, 10.6, 13, 6.9), w: 1.5 }, { p: L(13.6, 7.2, 14.6, 11.8, 15.4, 8.4), w: 1.5 }, { p: L(1.6, 21.6, 12, 21.9, 22.4, 21.5), w: 2 }],
    },
};

/** 絵1つ。thin は線の細さ（大きく描くときに 0.6 くらいにする） */
function icon(name: string, size: number, seed = 0, thin = 1): string
{
    const art = ART[name];
    if (!art) return markSvg(name, size, seed);
    const rand = seeded(name.length, name.charCodeAt(0), seed, 9), j = (): number => (rand() - 0.5) * 0.5;
    const wash = art.fill.map(({ c, p, a }) => { const dx = j() * 1.2, dy = j() * 1.2; return '<path d="' + closedPath(p.map(([x, y]) => [x + dx, y + dy] as const)) + '" fill="' + c + '" opacity="' + (a ?? 0.55) + '"/>'; }).join("");
    const ink = art.line.map(({ p, w }) => '<path d="' + brush(p.map(([x, y]) => [x + j() * 0.6, y + j() * 0.6] as const), (w ?? 1.7) * thin, rand, 0.3 * thin, 1.7 * Math.max(0.5, thin)) + '"/>').join("");
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" style="display:block;pointer-events:none;overflow:visible">' + wash + '<g fill="' + SKIN.ink + '">' + ink + "</g></svg>";
}

// 設定の部屋の並び（案2）。まん中の横1列と、上に1つ、下に出口
const ROOMS: [string, number, number, string][] = [["sound", 0, 1, SKIN.tileChest], ["view", 1, 0, SKIN.tileRest], ["control", 1, 1, SKIN.tileTrap], ["play", 2, 1, SKIN.tileMystery], ["party", 3, 1, SKIN.tileShop], ["exit", 2, 2, SKIN.tileFight]];
const TS = 106, GX = 188, GY = 74;
const tiles = Array.from({ length: 3 }, (_, y) => Array.from({ length: 4 }, (_, x) => ({ type: ROOMS.some(r => r[1] === x && r[2] === y) ? "chest" : "wall", seen: true, cleared: false })));
const shape = mapShape({ map: { w: 4, h: 3, start: [0, 0], boss: [9, 9], tiles }, players: [], pos: {} } as unknown as FloorState, 0, GX, GY, TS);
const rooms = Object.fromEntries(ROOMS.map(([id, x, y]) => { const s = shape.spots.find(q => q.x === x && q.y === y)!; return [id, { cx: s.cx - 154, cy: s.cy - 66, r: s.r, pts: s.pts.map(([a, b]) => [a - 154, b - 66] as const) }]; }));

Object.assign(globalThis, { PEN: { SKIN, MAP, brush, loop, seeded, smooth: Pen.smooth, closedPath, closedPoints, pawnMark, markSvg, icon, rooms, drawRooms: () => mountMap({ floorIndex: 0, shape, colors: Object.fromEntries(ROOMS.map(([, x, y, c]) => [x + "," + y, c])), me: [396, 236] }) } });
