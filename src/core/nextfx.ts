import data from "../../data/events.json";
import { Battle, PlayerBattle, foeCount, foeHp, foeSt } from "./battle";

/**
 * 「次の戦いだけ」の効果。イベントでもらい、その人が次に入る戦い（ひとりの戦いでも、ボス戦でも）の始まりに1回だけ働く。
 * atk 攻撃のダメージ＋／def 守りカードの守り＋／block 最初の守り／energy 最初の番のエネルギー／draw 最初の番に引く枚数＋／counter 最初の番の反撃／
 * luck 運まかせの成功率＋／summon 召喚獣の数／poison・weak・bleed 敵ぜんぶに付く状態（bleed は [ダメージ, 番の数] の並び）／foeAtk 敵の攻撃＋
 */
export interface NextFx { atk?: number; def?: number; block?: number; energy?: number; draw?: number; counter?: number; luck?: number; summon?: number; poison?: number; weak?: number; foeAtk?: number; bleed?: [number, number][] }
/** 表（data/events.json）での書き方。出血だけは、1つ分の [ダメージ, 番の数] で書く */
export type NextStep = Omit<NextFx, "bleed"> & { bleed?: [number, number] };

const NUMS = ["atk", "def", "block", "energy", "draw", "counter", "luck", "summon", "poison", "weak", "foeAtk"] as const;
const SUMMON = data.summon as { name: string; a?: number; g?: number; h?: number; turns: number };

/** 戦いの前に2つ以上もらったら、足し合わせる */
export function addNext(to: NextFx, s: NextStep): void
{
    for (const k of NUMS) { const n = s[k]; if (n) to[k] = (to[k] ?? 0) + n; }
    if (s.bleed) to.bleed = [...(to.bleed ?? []), [...s.bleed] as [number, number]];
}

/** 戦いに入った人の分を、戦いに移す。守り・エネルギー・引く枚数・反撃は、その人の最初の番が始まるとき（beginRound）に働く */
export function applyNext(b: Battle, p: number, fx: NextFx): void
{
    if (fx.atk || fx.def)
    {
        b.bonus = b.bonus ?? {};
        const x = b.bonus[p] ?? { a: 0, g: 0 };
        b.bonus[p] = { a: x.a + (fx.atk ?? 0), g: x.g + (fx.def ?? 0) };
    }
    if (fx.luck) { b.luck = b.luck ?? {}; b.luck[p] = (b.luck[p] ?? 0) + fx.luck; }
    if (fx.block || fx.energy || fx.draw || fx.counter) (b.st[p] as PlayerBattle).first = { block: fx.block ?? 0, energy: fx.energy ?? 0, draw: fx.draw ?? 0, counter: fx.counter ?? 0 };
    for (let i = 0; i < (fx.summon ?? 0); i++)
    {
        b.summons = b.summons ?? []; b.summons.push({ name: SUMMON.name, a: SUMMON.a ?? 0, g: SUMMON.g ?? 0, h: SUMMON.h ?? 0, turns: SUMMON.turns, owner: p });
        if (b.summons.length > 3) b.summons.shift();
    }
    for (let i = 0; i < foeCount(b); i++)
    {
        const f = foeHp(b, i), st = foeSt(b, i);
        if (fx.poison) st.poison = (st.poison ?? 0) + fx.poison;
        if (fx.weak) st.weak = Math.max(st.weak ?? 0, fx.weak);
        if (fx.bleed) st.bleed = (st.bleed ?? []).concat(fx.bleed.map(([dmg, turns]) => ({ dmg, turns })));
        if (fx.foeAtk) f.pat = f.pat.map(([d, t]) => [d > 0 ? d + (fx.foeAtk as number) : d, t]);
    }
}

const sign = (n: number): string => (n > 0 ? "＋" : "－") + Math.abs(n);

/** 画面に出す文（例：「攻撃＋2・敵に毒3」） */
export function nextText(s: NextStep): string
{
    const out: string[] = [];
    if (s.atk) out.push("攻撃" + sign(s.atk));
    if (s.def) out.push("守りカードの守り" + sign(s.def));
    if (s.block) out.push("最初に守り" + s.block);
    if (s.energy) out.push("最初の番のエネルギー" + sign(s.energy));
    if (s.draw) out.push("最初の番のカード" + sign(s.draw) + "枚");
    if (s.counter) out.push("最初の番に反撃" + s.counter);
    if (s.luck) out.push("運まかせの成功率" + sign(s.luck) + "％");
    if (s.summon) out.push("召喚獣が" + s.summon + "体いる");
    if (s.poison) out.push("敵に毒" + s.poison);
    if (s.bleed) out.push("敵に出血" + s.bleed[0] + "×" + s.bleed[1]);
    if (s.weak) out.push("敵が弱体" + s.weak + "回");
    if (s.foeAtk) out.push("敵の攻撃" + sign(s.foeAtk));
    return out.join("・");
}

/** いま持っている「次の戦いだけ」の効果ぜんぶの文。無ければ空 */
export const nextFxText = (fx: NextFx): string => [nextText({ ...fx, bleed: undefined }), ...(fx.bleed ?? []).map(b => nextText({ bleed: b }))].filter(Boolean).join("・");
