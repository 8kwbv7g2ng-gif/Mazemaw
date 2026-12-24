// アイテムとレリックのイラスト（絵は tools/make-item-art.mjs で作る）。
// 種類ごとに、全部の絵を1枚に並べた画像から、1マスだけを見せる。ファイルを分けないのは、店や持ち物を開いたときに、絵がばらばらに遅れて出ないようにするため。
import items from "./art/items.webp";
import itemsIndex from "./art/items.json";
import relics from "./art/relics.webp";
import relicsIndex from "./art/relics.json";

/** id は data/gear.json の items（i1・b1・m1…）と data/relics.json（r1…）。頭の文字が違うので、ぶつからない */
interface Sheet { url: string; cols: number; rows: number; ids: string[] }
const SHEETS: readonly Sheet[] = [{ url: items, ...itemsIndex }, { url: relics, ...relicsIndex }];

let loaded: HTMLImageElement[] = [];

/** 先に読んでおく（店に入った瞬間に、絵が遅れて出ないように） */
export function preloadItems(): void
{
    if (loaded.length) return;
    loaded = SHEETS.map(s => { const im = new Image(); im.src = s.url; return im; });
}

/** アイテム・レリックの絵。size は舞台での大きさ（正方形）。絵がまだ無い物は空の文字を返す（名前と説明だけで遊べるように） */
export function itemArt(id: string, size: number): string
{
    const s = SHEETS.find(k => k.ids.includes(id));
    if (!s) return "";
    const k = s.ids.indexOf(id), x = k % s.cols * size, y = Math.floor(k / s.cols) * size;
    return '<i class="itemart" style="width:' + size + "px;height:" + size + "px;background:url(" + s.url + ") -" + x + "px -" + y + "px/" + s.cols * size + "px " + s.rows * size + 'px"></i>';
}
