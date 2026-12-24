import data from "../../data/events.json";
import { gearList } from "./gear";
import { RELICS } from "./relic";
import { ITEM_MAX } from "./gear";
import type { Run, Member } from "./run";
import { addCard, rewardChoices, restUpgrade, withRng } from "./run";
import { gainCoin, currencyName } from "./shop";
import { maxHpOf, passiveSum } from "./passives";

/**
 * ？イベント：data/events.json の表で、中身が決まる。表に1件足すだけで、新しいイベントが増える。
 * ひとつの出来事＝いくつかの選択肢。選択肢は、steps（効果の並び）を順に行う。種類は events.json の _steps を見る。
 */
export type EventStep =
    | { hp: number } | { coin: number } | { card: number } | { upgrade: number } | { relic: number } | { item: number }
    | { chance: number; then: EventStep[]; else?: EventStep[] } | { msg: string };
export interface EventChoice { label: string; need?: { coin?: number }; steps: EventStep[] }
export interface EventDef { id: string; name: string; text: string; solo?: boolean; floors?: number[]; choices: EventChoice[] }

export const CURSED_CHEST_PERCENT = (data as { cursedChestPercent?: number }).cursedChestPercent ?? 0;
export const CURSED_CHEST_ID = "e4";
export const EVENTS: readonly EventDef[] = data.events as unknown as EventDef[];
export const eventDef = (id: string | undefined): EventDef | undefined => EVENTS.find(e => e.id === id);

/** この階・この人数で出られるイベント */
export const eventsFor = (floorNo: number, players: number): EventDef[] =>
    EVENTS.filter(e => (players > 1 || e.solo !== false) && (!e.floors || e.floors.includes(floorNo)));

/** その選択肢を選べるか（コインが足りるか）。選べなければ理由 */
export function choiceBlock(m: Member, c: EventChoice): string | null
{
    const need = c.need?.coin ?? 0;
    return m.coin < need ? currencyName + "が足りない（あと " + (need - m.coin) + "）" : null;
}

/** 選択肢の効果を行い、起きたことの文章を返す（乱数は、保存される乱数から。入れ子にしない） */
export function runChoice(run: Run, p: number, c: EventChoice): string
{
    const m = run.members[p] as Member, out: string[] = [];
    const pas = (k: "betTile" | "betTile2" | "betTileBack"): number => passiveSum(m.passives, k);
    const go = (steps: EventStep[], back = 0): void =>                   // back：外れたとき、失うコインの何％が戻るか（黄金の勘）
    {
        for (const s of steps)
        {
            if ("hp" in s) { const b = m.hp; m.hp = Math.max(m.hp > 0 ? 1 : 0, Math.min(maxHpOf(m), m.hp + s.hp)); const d = m.hp - b; if (d) out.push("体力 " + (d > 0 ? "＋" : "－") + Math.abs(d)); }
            else if ("coin" in s) { if (s.coin > 0) gainCoin(run, p, s.coin); else m.coin = Math.max(0, m.coin + s.coin); out.push(currencyName + " " + (s.coin > 0 ? "＋" : "－") + Math.abs(s.coin)); const ret = s.coin < 0 ? Math.floor(-s.coin * back / 100) : 0; if (ret) { gainCoin(run, p, ret); out.push(ret + " " + currencyName + "は戻ってきた"); } }
            else if ("card" in s) { for (let k = 0; k < s.card; k++) { const cs = rewardChoices(run, 1, p); if (cs[0]) { addCard(run, p, cs[0]); out.push("カードを1枚手に入れた"); } } }
            else if ("upgrade" in s) { for (let k = 0; k < s.upgrade; k++) out.push(restUpgrade(run, p) ? "カードが強くなった" : "強くできるカードがなかった"); }
            else if ("relic" in s) { const l = RELICS.filter(r => !m.relics.includes(r.id)); const r = l.length ? withRng(run, rng => rng.shuffle([...l])[0]) : undefined; if (r) { m.relics.push(r.id); out.push("レリック「" + r.name + "」を手に入れた"); } else out.push("もらえるレリックが無かった"); }
            else if ("item" in s) { const l = gearList("item"); const r = l.length ? withRng(run, rng => rng.shuffle([...l])[0]) : undefined; if (r && m.items.length < ITEM_MAX) { m.items.push(r.id); out.push("「" + r.name + "」を手に入れた"); } else out.push("持ちきれなかった"); }
            else if ("chance" in s) { const won = withRng(run, rng => rng.int(100)) < Math.min(95, s.chance + (m.gl ?? 0) + pas("betTile")); const dbl = won && (m.gx || pas("betTile2") > 0); m.gx = false; if (won) go(s.then); else go(s.else ?? [], pas("betTileBack")); if (dbl) go(s.then); }   // ギャンブルマス強化：確率の上乗せ・勝てば報酬2倍
            else if ("msg" in s) out.push(s.msg);
        }
    };
    go(c.steps);
    return out.map(t => t.replace(/。$/, "")).join("。") + "。";
}
