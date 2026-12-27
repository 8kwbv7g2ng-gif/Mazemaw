import fixed from "./numbers.json";
import { CARD_DEFS, PASSIVES, PUP, SPIRIT } from "../../../src/core/index";

/**
 * ルールのテストのために、カードとパッシブの数字を「決まった数字」にそろえる（そのテストファイルの中だけ）。
 * 強さの調整（data/ の数字の変更）と、ルールの確かめを分けるため。data/ の数字と説明文が合っているかは、numbers.test.ts で見る。
 */
export function useFixedNumbers(): void
{
    const put = (o: Record<string, unknown>, x: Record<string, unknown>, keep: string[]): void => { for (const k of Object.keys(o)) if (!(k in x) && !keep.includes(k)) delete o[k]; Object.assign(o, structuredClone(x)); };
    for (const x of fixed.cards as unknown as Record<string, unknown>[])
    {
        const d = CARD_DEFS.find(c => c.id === x.id);
        if (d) put(d as unknown as Record<string, unknown>, x, ["text", "name", "pair", "by", "retired"]);
    }
    for (const p of PASSIVES) { const x = (fixed.passives as Record<string, Record<string, unknown>>)[p.id]; if (x) put(p.fx as Record<string, unknown>, x, []); }
    Object.assign(PUP, fixed.pup); Object.assign(SPIRIT, fixed.spirit);
}
