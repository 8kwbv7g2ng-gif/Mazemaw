// 商人の店の絵。商人5人×3階で15枚あり、後ろの景色は、店のある階に合わせてある（絵は Tools/style-samples/shop-look/src/render.mjs で描く）。
// 仮の絵：キャラと同じ描き方で清書したら、同じ名前のファイルを差し替えるだけで済む。
// 舞台の背景（#stage の background）に置くのは、操作のたびに画面の中身を作り直しても、絵が一瞬消えないようにするため。
import agito1 from "./art/shop_agito_1.webp";
import agito2 from "./art/shop_agito_2.webp";
import agito3 from "./art/shop_agito_3.webp";
import bokka1 from "./art/shop_bokka_1.webp";
import bokka2 from "./art/shop_bokka_2.webp";
import bokka3 from "./art/shop_bokka_3.webp";
import homura1 from "./art/shop_homura_1.webp";
import homura2 from "./art/shop_homura_2.webp";
import homura3 from "./art/shop_homura_3.webp";
import ito1 from "./art/shop_ito_1.webp";
import ito2 from "./art/shop_ito_2.webp";
import ito3 from "./art/shop_ito_3.webp";
import karan1 from "./art/shop_karan_1.webp";
import karan2 from "./art/shop_karan_2.webp";
import karan3 from "./art/shop_karan_3.webp";

/** id は data/merchants.json と同じ。並びは1階から */
const ART: Record<string, readonly string[]> = {
    agito: [agito1, agito2, agito3], bokka: [bokka1, bokka2, bokka3], homura: [homura1, homura2, homura3], ito: [ito1, ito2, ito3], karan: [karan1, karan2, karan3],
};
const loaded = new Map<string, HTMLImageElement>();

/** 階を増やして絵がまだ無いときは、いちばん奥の絵を使う */
const pick = (list: readonly string[], floorIndex: number): string => list[Math.min(floorIndex, list.length - 1)] ?? "";

/** その階の5人分を、先に読んでおく（だれに会うかは、店に入るまで決まらない。入った瞬間に、絵が遅れて出ないように） */
export function preloadShops(floorIndex: number): void
{
    for (const list of Object.values(ART))
    {
        const url = pick(list, floorIndex);
        if (loaded.has(url)) continue;
        const im = new Image(); im.src = url;
        loaded.set(url, im);
    }
}

/** 舞台の後ろに、商人の店を置く。party＝左に仲間の行が出ているので、商人の顔にかからないように絵を右へ寄せる（寄せ幅は style.css）。null なら片づける（ふつうの黒い紙に戻す） */
export function setShop(stage: HTMLElement, shop: { id: string; floorIndex: number; party: boolean } | null): void
{
    const url = shop ? pick(ART[shop.id] ?? [], shop.floorIndex) : "";
    if (url) stage.dataset.shop = shop?.party ? "party" : ""; else delete stage.dataset.shop;
    stage.style.backgroundImage = url ? 'url("' + url + '")' : "";
}
