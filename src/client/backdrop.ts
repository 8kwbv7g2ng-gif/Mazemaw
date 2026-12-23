// 戦闘の背景。階ごとに1枚（仮の見た目。絵は tools/make-backdrops.mjs で作る）。
// 舞台（#stage）そのものに付ける：画面の中身は操作のたびに作り直すので、中に置くと、絵がちらつくため。
import floor1 from "./art/bg_floor1.webp";
import floor2 from "./art/bg_floor2.webp";
import floor3 from "./art/bg_floor3.webp";

const ART: readonly string[] = [floor1, floor2, floor3];
const loaded = new Set<string>();

/** 階の絵の置き場所。階を増やして絵がまだ無いときは、いちばん奥の絵を使う */
const artOf = (floorIndex: number): string => ART[Math.min(floorIndex, ART.length - 1)] ?? "";

/** 先に読んでおく（戦闘に入った瞬間に、絵が遅れて出ないように） */
export function preloadBackdrop(floorIndex: number): void
{
    const url = artOf(floorIndex);
    if (!url || loaded.has(url)) return;
    loaded.add(url);
    new Image().src = url;
}

/** 舞台の背景を替える。null なら、背景なし（ふつうの黒い紙） */
export function setBackdrop(stage: HTMLElement, floorIndex: number | null): void
{
    const url = floorIndex === null ? "" : artOf(floorIndex);
    if ((stage.dataset.backdrop ?? "") === url) return;             // 同じ絵なら触らない（作り直すと、ちらつく端末がある）
    if (url) { stage.dataset.backdrop = url; stage.style.setProperty("--backdrop", 'url("' + url + '")'); }
    else { delete stage.dataset.backdrop; stage.style.removeProperty("--backdrop"); }
}
