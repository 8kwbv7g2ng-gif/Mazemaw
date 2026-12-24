import data from "../../data/merchants.json";
import { Good, GoodGroup } from "./map";

/**
 * 商人5種類。だれに会うかは毎回変わり、同じ階で同じ商人には会わない（選ぶのは shop.ts の openShop）。
 * 得意な品の段は、品が多く並び、値段も安い（両方とも、ユーザーが決めた）。名前・せりふ・数は data/merchants.json。
 */
export const GOOD_GROUPS: readonly GoodGroup[] = ["card", "gear", "item", "relic"];

/** good が any の商人は、得意な段が店ごとに変わる */
export interface MerchantDef { id: string; name: string; good: GoodGroup | "any"; hello: string; sold: string }

export const MERCHANTS = data.merchants as readonly MerchantDef[];
export const FAV_EXTRA: number = data.extra;
export const FAV_DISCOUNT: number = data.discountPercent;

export const merchantDef = (id: string | undefined): MerchantDef | undefined => MERCHANTS.find(m => m.id === id);

/** 品物が、店のどの段に並ぶか（武器と防具は、同じ「装備」の段） */
export const groupOf = (kind: Good["kind"]): GoodGroup => kind === "weapon" || kind === "armor" ? "gear" : kind;
