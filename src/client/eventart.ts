// ？イベントの背景の絵。画面いっぱいに出す（docs/shared-decisions.md）。絵は src/client/art/events/<id>.webp（tools/make-event-art.mjs で作る）。
// 71枚で約10MB あるので、はじめには読まず、そのイベントが起きたときに1枚だけ読む。
// 画面の中身は操作のたびに作り直すので、絵の要素だけは残して使い回す（ほかの人の操作で、絵がちらつかないように）。
import { eventDef } from "../core";
import { floorArt } from "./backdrop";

const FADE_MS = 260;
const urls = new Map<string, string>();
let el: HTMLElement | null = null, shown = "";

/** 絵を読む。絵が無いイベント（前からある4つ）は、その階の戦闘の背景で代える */
async function load(id: string, floorIndex: number): Promise<string>
{
    const key = id + "/" + floorIndex, known = urls.get(key);
    if (known) return known;
    // esbuild が、このフォルダの絵をまとめて数え上げ、id から置き場所（URL）を引けるようにする
    const url = eventDef(id)?.art === undefined ? floorArt(floorIndex) : ((await import("./art/events/" + id + ".webp")) as { default: string }).default;
    const im = new Image(); im.src = url;
    await im.decode();
    urls.set(key, url);
    return url;
}

/** 起きると分かっているイベントの絵を、先に読んでおく（仲間が先に踏んだマスなど） */
export function preloadEventArt(id: string, floorIndex: number): void { load(id, floorIndex).catch(() => { /* 読めなくても遊べる。開いたときに、もう一度読む */ }); }

/** 舞台のいちばん奥に、絵を置く。id が null なら置かない。setStage のあとに呼ぶ */
export function mountEventArt(stage: HTMLElement, id: string | null, floorIndex: number): void
{
    if (id === null) { shown = ""; return; }
    if (!el) { el = document.createElement("div"); el.className = "evart"; }
    const box = el, key = id + "/" + floorIndex;
    stage.prepend(box);
    if (shown === key) return;
    shown = key;
    const known = urls.get(key);
    box.style.backgroundImage = known ? 'url("' + known + '")' : "none";
    if (known) return;
    load(id, floorIndex).then(url =>
    {
        if (shown !== key) return;                  // 読んでいる間に、別の画面へ進んだ
        box.style.backgroundImage = 'url("' + url + '")';
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) box.animate([{ opacity: 0 }, { opacity: 1 }], FADE_MS);
    }).catch(() => { if (shown === key) shown = ""; });
}
