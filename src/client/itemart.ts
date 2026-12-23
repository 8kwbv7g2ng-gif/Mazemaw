// アイテムのイラスト（仮の見た目。絵は tools/make-item-art.mjs で作る）。
// 全部の絵を1枚に並べた画像から、1マスだけを見せる。ファイルを分けないのは、店や持ち物を開いたときに、絵がばらばらに遅れて出ないようにするため。
import sheet from "./art/items.webp";
import index from "./art/items.json";

let loaded: HTMLImageElement | null = null;

/** 先に読んでおく（店に入った瞬間に、絵が遅れて出ないように） */
export function preloadItems(): void
{
    if (loaded) return;
    loaded = new Image(); loaded.src = sheet;
}

/** アイテムの絵。size は舞台での大きさ（正方形）。絵がまだ無いアイテムは空の文字を返す（名前と説明だけで遊べるように） */
export function itemArt(id: string, size: number): string
{
    const k = index.ids.indexOf(id);
    if (k < 0) return "";
    const x = k % index.cols * size, y = Math.floor(k / index.cols) * size;
    return '<i class="itemart" style="width:' + size + "px;height:" + size + "px;background:url(" + sheet + ") -" + x + "px -" + y + "px/" + index.cols * size + "px " + index.rows * size + 'px"></i>';
}
