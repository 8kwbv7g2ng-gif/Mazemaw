// 設定のカードと、プレイヤーの表記（hud.ts）で使う小さな絵。筆と塗りの描き方は、地図のマーク（marks.ts）と同じ。
// 形は、設定画面の見本（Tools/style-samples/settings-look/art.ts）から持ってきた。
import { brush, markSvg } from "./marks";
import { closedPath, Pt, seeded } from "./mapshape";
import { SKIN } from "./skin";

const L = (...n: number[]): Pt[] => Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2] as number, n[i * 2 + 1] as number] as const);
/** 24×24 の中の絵。fill＝淡い塗り（a は濃さ。省くと 0.55）、line＝筆の線（w は太さ。省くと 1.7） */
interface Art { fill: { c: string; p: Pt[]; a?: number }[]; line: { p: Pt[]; w?: number }[] }

const teeth = (r0: number, r1: number, n: number): Pt[] => Array.from({ length: n }, (_, i) => i).flatMap(i =>
    ([[-0.32, r0], [-0.2, r1], [0.2, r1], [0.32, r0]] as const).map(([o, r]) => { const a = (i + o) / n * Math.PI * 2 - Math.PI / 2; return [12 + Math.cos(a) * r, 12 + Math.sin(a) * r] as const; }));
const ring = (cx: number, cy: number, rx: number, ry: number, n = 12): Pt[] => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(i / n * 6.283 - 1) * rx, cy + Math.sin(i / n * 6.283 - 1) * ry] as const);
const HEART = L(12, 21, 6.6, 16.4, 3, 11.6, 3.4, 6.8, 7, 4.2, 10.4, 5.2, 12, 8, 13.8, 5.2, 17.2, 4.2, 20.8, 6.8, 21, 11.6, 17.4, 16.4);
const SHIELD = L(12, 2.4, 16, 4.6, 20.6, 5, 20.4, 12, 17.6, 17.8, 12, 21.8, 6.4, 17.8, 3.6, 12, 3.4, 5, 8, 4.6);
/** 角ばった札の形。角ごとに、辺の少し内側へ2点置く（1点だけだと、なめらかな線でつながれて丸くなるため） */
const slab = (...n: number[]): Pt[] =>
{
    const c = L(...n), at = (a: Pt, b: Pt): Pt => [a[0] + (b[0] - a[0]) * 0.1, a[1] + (b[1] - a[1]) * 0.1] as const;
    return c.flatMap((p, i) => [at(p, c[(i + c.length - 1) % c.length] as Pt), at(p, c[(i + 1) % c.length] as Pt)]);
};
const PILE = [slab(4, 3, 16.6, 2.7, 17, 18.4, 4.4, 18.6), slab(8, 6.2, 20.4, 5.9, 20.8, 21.4, 8.4, 21.6)] as const;      // 上の札・下の札
const TOSS = [slab(10.6, 3.7, 21.1, 6.3, 17.3, 21.5, 6.9, 18.9), slab(1.9, 6.1, 12.3, 3.5, 16.1, 18.7, 5.6, 21.3)] as const;
const LOCK = slab(5, 10.6, 19, 10.4, 19.2, 21, 4.8, 21.2);
const CARD = L(5.4, 3.6, 18.6, 3.2, 19, 20.6, 5.8, 20.9);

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
    // 歯車（設定を開くボタン）
    gear: {
        fill: [{ c: SKIN.steel, p: teeth(7.2, 10.2, 8), a: 0.45 }],
        line: [{ p: [...teeth(7.2, 10.2, 8), teeth(7.2, 10.2, 8)[0] as Pt], w: 1.7 }, { p: ring(12, 12, 3.2, 3.2), w: 1.7 }],
    },
    // 体力
    heart: { fill: [{ c: SKIN.atk, p: HEART, a: 0.95 }], line: [{ p: [...HEART, HEART[0] as Pt], w: 1.8 }, { p: L(6.4, 10.6, 6.8, 8.4, 8.4, 7.4), w: 1.3 }] },
    // コイン
    coin: { fill: [{ c: SKIN.gold, p: ring(12, 12, 9, 9, 16), a: 0.85 }], line: [{ p: ring(12, 12, 9.2, 9.2, 18), w: 1.8 }, { p: ring(12, 12, 5.4, 5.6, 14), w: 1.1 }, { p: L(12.2, 9, 11.9, 12, 12.1, 15), w: 1.7 }] },
    // 守り。中に数字を重ねるので、模様は入れない
    shield: { fill: [{ c: SKIN.def, p: SHIELD, a: 1 }], line: [{ p: [...SHIELD, SHIELD[0] as Pt], w: 1.7 }] },
    // 山札：裏向きにそろえて重ねたカード（菱形は、裏の模様）
    draw: {
        fill: [{ c: SKIN.cardBg, p: PILE[1], a: 1 }, { c: SKIN.cardBg, p: PILE[0], a: 1 }, { c: SKIN.gold, p: L(10.6, 6, 14, 10.7, 10.6, 15.4, 7.2, 10.7), a: 0.75 }],
        line: [{ p: [...PILE[0], PILE[0][0] as Pt], w: 1.7 }, { p: [[17.4, 6] as const, ...PILE[1].slice(2, 7), [8.3, 19] as const], w: 1.5 }],
    },
    // 捨て札：表向きで、ばらばらに重なったカード
    disc: {
        fill: [{ c: SKIN.cardBg, p: TOSS[1], a: 1 }, { c: SKIN.cardBg, p: TOSS[0], a: 1 }, { c: SKIN.ink, p: L(12.4, 7.2, 18.4, 8.7, 17.2, 13.4, 11.2, 11.9), a: 0.45 }],
        line: [{ p: [...TOSS[0], TOSS[0][0] as Pt], w: 1.7 }, { p: [[9.8, 4.2] as const, TOSS[1][1] as Pt, TOSS[1][0] as Pt, TOSS[1][7] as Pt, TOSS[1][6] as Pt, [9.4, 20.3] as const], w: 1.5 }],
    },
    // 錠前（まだ使えないキャラ）
    lock: {
        fill: [{ c: SKIN.gold, p: LOCK, a: 0.45 }],
        line: [{ p: [...LOCK, LOCK[0] as Pt], w: 1.8 }, { p: L(7.6, 10.4, 7.6, 6.6, 9.4, 3.6, 12, 2.8, 14.6, 3.6, 16.4, 6.6, 16.4, 10.4), w: 2 }, { p: L(12, 14, 12.1, 17.6), w: 2.4 }],
    },
    // 手札の1枚
    card: { fill: [{ c: SKIN.cardBg, p: CARD, a: 1 }, { c: SKIN.ink, p: L(8.4, 7, 15.8, 6.8, 16, 12, 8.6, 12.2), a: 0.45 }], line: [{ p: [...CARD, CARD[0] as Pt], w: 2 }, { p: L(8.6, 15.4, 12, 15.2, 15.8, 15.5), w: 1.5 }] },
};

const cache = new Map<string, string>();

/** 絵1つ。ここに無い名前は、地図のマーク（marks.ts）を出す。thin は線の細さ（大きく描くときに 0.85 くらいにする） */
export function uiIcon(name: string, size: number, thin = 1): string
{
    const art = ART[name];
    if (!art) return markSvg(name, size);
    const key = name + thin;
    let body = cache.get(key);
    if (body === undefined)
    {
        const rand = seeded(name.length, name.charCodeAt(0), 9), j = (): number => (rand() - 0.5) * 0.5;
        const wash = art.fill.map(({ c, p, a }) => { const dx = j(), dy = j(); return '<path d="' + closedPath(p.map(([x, y]) => [x + dx, y + dy] as const)) + '" fill="' + c + '" opacity="' + (a ?? 0.55) + '"/>'; }).join("");
        body = wash + '<g fill="' + SKIN.ink + '">' + art.line.map(({ p, w }) => '<path d="' + brush(p.map(([x, y]) => [x + j() * 0.6, y + j() * 0.6] as const), (w ?? 1.7) * thin, rand, 0.3 * thin) + '"/>').join("") + "</g>";
        cache.set(key, body);
    }
    return '<svg class="uiicon" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true">' + body + "</svg>";
}
