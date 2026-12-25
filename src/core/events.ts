import data from "../../data/events.json";
import tiesData from "../../data/ties.json";
import { Card, cardDef, partnersOf } from "./cards";
import { ITEM_MAX, gearDef, gearList } from "./gear";
import type { Run, Member } from "./run";
import { addCard, battleOf, gainRelic, queueMerge, queueUpgrades, rewardChoices, withRng } from "./run";
import { maxHpIn } from "./battle";
import { maxHpOf, passiveSum } from "./passives";
import { revealAround } from "./floor";
import { gainCoin, currencyName } from "./shop";
import { NextStep, addNext, nextText } from "./nextfx";

/**
 * ？イベント：data/events.json の表で、中身が決まる。表に1件足すだけで、新しいイベントが増える。関係のある2人のイベントは data/ties.json。
 * ひとつの出来事＝いくつかの選択肢。選択肢は、steps（効果の並び）を順に行う。種類は events.json の _steps を見る。
 */
export type EventStep =
    | { hp: number } | { hpAll: number } | { maxHp: number } | { coin: number } | { card: number } | { upgrade: number } | { merge: number } | { relic: number } | { item: number | string }
    | { reveal: number } | { next: NextStep } | { fight: EventStep[] }
    | { chance: number; then: EventStep[]; else?: EventStep[] } | { msg: string };
/** p のパッシブを選んでいると、さらに起きること。luck は、その選択肢の成功率の上乗せ（％） */
export interface EventBoost { p: string; luck?: number; steps?: EventStep[] }
/** who：そのキャラだけに出る選択肢 */
export interface EventChoice { label: string; need?: { coin?: number }; steps: EventStep[]; who?: string; boost?: EventBoost }
/** gamble：賭けのイベント（「ギャンブルマス」を強くするカードとパッシブが効く）。art：背景の絵の中身（無ければ、絵は無い）。placed：くじでは出ず、地図を作るときに置く（錬金の釜）。chars・say：関係のある2人のイベントの、2人とせりふ */
export interface EventDef { id: string; name: string; text: string; solo?: boolean; floors?: number[]; gamble?: boolean; placed?: boolean; art?: string; chars?: string[]; say?: [string, string][]; choices: EventChoice[] }

export const CURSED_CHEST_PERCENT = (data as { cursedChestPercent?: number }).cursedChestPercent ?? 0;
export const CURSED_CHEST_ID = "e4";
/** 運がどれだけ良くても、必ず当たりにはしない（カードの賭けと同じ上限） */
const LUCK_MAX = 95;
export const EVENTS: readonly EventDef[] = data.events as unknown as EventDef[];
export const TIES: readonly EventDef[] = tiesData.events as unknown as EventDef[];
export const TIE_PERCENT: number = tiesData.percent;
export const eventDef = (id: string | undefined): EventDef | undefined => EVENTS.find(e => e.id === id) ?? TIES.find(e => e.id === id);
/** この2人のイベント（関係が無ければ undefined） */
export const tieOf = (a: string, b: string): EventDef | undefined => TIES.find(e => a !== b && !!e.chars?.includes(a) && e.chars.includes(b));

/** この階・この人数で出られるイベント。used（この挑戦でもう起きたもの）は除く。全部起きてしまったら、また出す */
export function eventsFor(floorNo: number, players: number, used: readonly string[] = []): EventDef[]
{
    const all = EVENTS.filter(e => !e.placed && (players > 1 || e.solo !== false) && (!e.floors || e.floors.includes(floorNo)));
    const fresh = all.filter(e => !used.includes(e.id));
    return fresh.length ? fresh : all;
}

/** その人に見せる選択肢。i は表での番号（操作で送る番号）。ほかのキャラだけの選択肢は、見せない */
export const choicesFor = (def: EventDef, m: Member): { c: EventChoice; i: number }[] => def.choices.map((c, i) => ({ c, i })).filter(x => x.c.who === undefined || x.c.who === m.char);

/** その選択肢を選べるか（コインが足りるか）。選べなければ理由 */
export function choiceBlock(m: Member, c: EventChoice): string | null
{
    if (c.who !== undefined && c.who !== m.char) return "このキャラには選べない";
    if (c.steps.some(s => "merge" in s) && !m.deck.some((_, i) => partnersOf(m.deck, i).length)) return "合わせられる2枚が、デッキに無い";
    const need = c.need?.coin ?? 0;
    return m.coin < need ? currencyName + "が足りない（あと " + (need - m.coin) + "）" : null;
}

/** 選んでいるパッシブが合えば、その上乗せ */
export const boostFor = (m: Member, c: EventChoice): EventBoost | undefined => c.boost && m.passives.includes(c.boost.p) ? c.boost : undefined;

const sign = (n: number): string => (n > 0 ? "＋" : "－") + Math.abs(n);

function stepText(s: EventStep, luck: number): string
{
    if ("hp" in s) return "体力" + sign(s.hp);
    if ("hpAll" in s) return "全員の体力" + sign(s.hpAll);
    if ("maxHp" in s) return "体力の上限" + sign(s.maxHp);
    if ("coin" in s) return currencyName + sign(s.coin);
    if ("card" in s) return "カード" + s.card + "枚";
    if ("upgrade" in s) return "カードを" + s.upgrade + "枚、選んで強くする";
    if ("merge" in s) return "2枚を選んで合成する。戦いのあとも残る";
    if ("relic" in s) return "レリック" + s.relic + "つ";
    if ("item" in s) return typeof s.item === "string" ? (gearDef("item", s.item)?.name ?? "アイテム") + "1つ" : "アイテム" + s.item + "つ";
    if ("reveal" in s) return s.reveal + "マス先まで見える";
    if ("next" in s) return "次の戦いで " + nextText(s.next);
    if ("fight" in s) return "戦いになる" + (s.fight.length ? "。勝つと、さらに " + stepsText(s.fight) : "");
    if ("chance" in s) return Math.min(LUCK_MAX, s.chance + luck) + "％で " + stepsText(s.then) + "／外れると " + stepsText(s.else ?? []);
    return "";
}

/** 選ぶ前に見せる、効果の文（結果の文 msg は、選んだあとに出す）。luck は、確率に足す分 */
export const stepsText = (steps: readonly EventStep[], luck = 0): string => steps.filter(s => !("msg" in s)).map(s => stepText(s, luck)).join("、") || "何も起きない";

/** この人がこの選択肢を選ぶときの、成功率の上乗せ（合うパッシブ＋「ギャンブルマス」を強くするカードとパッシブ） */
export const luckFor = (m: Member, c: EventChoice, def?: EventDef): number => (boostFor(m, c)?.luck ?? 0) + (def?.gamble ? (m.gl ?? 0) + passiveSum(m.passives, "betTile") : 0);

/** 選んで起きたこと。story＝結果の文、gains＝増えたり減ったりしたもの。fight があれば、このあと戦いになる（中身は、勝ったときに足すもの） */
export interface Outcome { story: string[]; gains: string[]; fight?: EventStep[] }

/** ひとことにまとめた文（出来事の記録に出す） */
export const outcomeText = (o: Outcome): string => [...o.gains, ...o.story].map(t => t.replace(/。$/, "") + "。").join("");


/** 結果の文に出すカードの名前。画面のカード（client の cardview.ts）に書いてある名前と、同じにする（core の cardName の「打・守」は、画面のどこにも出てこないため） */
export const cardLabel = (c: Card): string => (cardDef(c.id)?.name ?? (c.a > 0 && c.g > 0 ? "反撃" : c.a > 0 ? (c.n ? "強斬" : "斬撃") : c.n ? "鉄壁" : "防御")) + (c.n ? "＋" + (c.n > 1 ? c.n : "") : "");

/** 効果を順に行う（乱数は、保存される乱数から。入れ子にしない） */
export function runSteps(run: Run, p: number, steps: readonly EventStep[], luck = 0, gamble = false): Outcome
{
    const m = run.members[p] as Member, out: Outcome = { story: [], gains: [] };
    const gain = (t: string): void => { out.gains.push(t); };
    const go = (list: readonly EventStep[], back = 0): void =>      // back：外れたとき、失うコインの何％が戻るか（黄金の勘）
    {
        for (const s of list)
        {
            if ("hp" in s) { const b = m.hp; m.hp = Math.max(m.hp > 0 ? 1 : 0, Math.min(maxHpOf(m), m.hp + s.hp)); if (m.hp !== b) gain("体力 " + sign(m.hp - b)); else if (s.hp > 0) gain("体力は、もういっぱい"); }
            else if ("hpAll" in s) { healAll(run, s.hpAll); gain("全員の体力 " + sign(s.hpAll)); }
            else if ("maxHp" in s) { m.hpPlus += s.maxHp; m.hp = Math.min(m.hp, maxHpOf(m)); gain("体力の上限 " + sign(s.maxHp) + "（" + maxHpOf(m) + "）"); }
            else if ("coin" in s)
            {
                const b = m.coin; if (s.coin > 0) gainCoin(run, p, s.coin); else m.coin = Math.max(0, m.coin + s.coin);
                if (m.coin !== b) gain(currencyName + " " + sign(m.coin - b));
                const ret = Math.floor((b - m.coin) * back / 100);
                if (ret > 0) { gainCoin(run, p, ret); gain(ret + " " + currencyName + "は戻ってきた"); }
            }
            else if ("card" in s) { for (let k = 0; k < s.card; k++) { const c = rewardChoices(run, 1, p)[0]; if (c) { addCard(run, p, c); gain("カード「" + cardLabel(c) + "」を手に入れた"); } } }
            else if ("upgrade" in s) { const n = queueUpgrades(run, p, s.upgrade); gain(n ? "カードを" + n + "枚、強くできる（このあと選ぶ）" : "強くできるカードがなかった"); }
            else if ("merge" in s) { for (let k = 0; k < s.merge; k++) if (!queueMerge(run, p)) { gain("合わせられる2枚がなかった"); break; } }
            else if ("relic" in s) { for (let k = 0; k < s.relic; k++) { const r = gainRelic(run, p); gain(r ? "レリック「" + r.name + "」を手に入れた" : "もらえるレリックが無かった"); } }
            else if ("item" in s) { for (let k = 0; k < (typeof s.item === "string" ? 1 : s.item); k++) giveItem(run, p, typeof s.item === "string" ? s.item : null, gain); }
            else if ("reveal" in s) { const n = revealAround(run.floor, p, s.reveal); gain(n ? "地図に " + n + " マス、新しく見えた" : "まわりは、もう全部見えている"); }
            else if ("next" in s) { addNext(m.next, s.next); gain("次の戦いで " + nextText(s.next)); }
            else if ("fight" in s) out.fight = [...(out.fight ?? []), ...s.fight];
            else if ("chance" in s)
            {
                const won = withRng(run, rng => rng.int(100)) < Math.min(LUCK_MAX, s.chance + luck);
                const dbl = won && gamble && (m.gx || passiveSum(m.passives, "betTile2") > 0);      // 「ギャンブルマス」の強化：勝てば、報酬が2倍
                if (gamble) m.gx = false;
                if (won) go(s.then); else go(s.else ?? [], gamble ? passiveSum(m.passives, "betTileBack") : 0);
                if (dbl) go(s.then.filter(t => !("msg" in t)));
            }
            else if ("msg" in s) out.story.push(s.msg);
        }
    };
    go(steps);
    return out;
}

/** 選択肢の効果を行い、起きたことを返す。パッシブが合えば、上乗せも行う */
export function runChoice(run: Run, p: number, c: EventChoice, def?: EventDef): Outcome
{
    const m = run.members[p] as Member, boost = boostFor(m, c);
    return runSteps(run, p, [...c.steps, ...(boost?.steps ?? [])], luckFor(m, c, def), def?.gamble === true);
}

/** 全員の体力を増減する。倒れている人は起こさない。戦っている人は、その戦いの体力に入れる。減るときも、これで倒れはしない */
function healAll(run: Run, n: number): void
{
    for (const q of run.floor.players)
    {
        const m = run.members[q] as Member, b = battleOf(run, q);
        if (b) { const h = b.hp[q] ?? 0; if (h > 0) b.hp[q] = Math.max(1, Math.min(maxHpIn(b, q), h + n)); }
        else if (m.hp > 0) m.hp = Math.max(1, Math.min(maxHpOf(m), m.hp + n));
    }
}

/** アイテムを1つ渡す。id が null ならランダム（ひとりで遊ぶときは、仲間がいないと使えない物を出さない） */
function giveItem(run: Run, p: number, id: string | null, gain: (t: string) => void): void
{
    const m = run.members[p] as Member;
    const l = gearList("item").filter(d => run.players > 1 || d.group !== "multi");
    const d = id !== null ? gearDef("item", id) : l.length ? withRng(run, rng => rng.shuffle([...l])[0]) : undefined;
    if (!d) return;
    if (m.items.length >= ITEM_MAX) { gain("「" + d.name + "」は、持ちきれなかった（アイテムは " + ITEM_MAX + " 個まで）"); return; }
    m.items.push(d.id); gain("「" + d.name + "」を手に入れた");
}
