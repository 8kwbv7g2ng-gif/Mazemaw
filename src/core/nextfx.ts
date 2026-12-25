import data from "../../data/events.json";
import { Battle, PlayerBattle, addBleed, addBonus, addPoison, addSummon, foeHp, foeSt, liveFoes } from "./battle";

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

/**
 * 戦いに入った人の分を、戦いに移す。守り・エネルギー・引く枚数・反撃は、その人の最初の番（beginRound）に働くように、装備の分（first）に足す。
 * 毒・出血・獣は、パッシブや装備と同じ道具を通す（「付ける毒＋」などが、イベントの分にも効くように）。
 */
export function applyNext(b: Battle, p: number, fx: NextFx): void
{
    const s = b.st[p] as PlayerBattle;
    if (fx.atk || fx.def)
    {
        addBonus(b, p, fx.atk ?? 0, fx.def ?? 0);
        if (s.pst) s.pst.a0 += fx.atk ?? 0;                          // 戦いの始まりの分に数える（「戦いの中で増えた攻撃」のパッシブに入れない）
    }
    if (fx.luck) { b.luck = b.luck ?? {}; b.luck[p] = (b.luck[p] ?? 0) + fx.luck; }
    if (fx.block || fx.energy || fx.draw || fx.counter)
    {
        const f = s.first ?? { g: 0, draw: 0, e: 0 };
        s.first = { g: f.g + (fx.block ?? 0), draw: f.draw + (fx.draw ?? 0), e: f.e + (fx.energy ?? 0), c: (f.c ?? 0) + (fx.counter ?? 0) };
    }
    for (let i = 0; i < (fx.summon ?? 0) && (b.summons?.length ?? 0) < 3; i++) addSummon(b, p, SUMMON);     // 3体いるときは、カードで呼んだ獣を追い出さない
    for (const i of liveFoes(b))
    {
        const f = foeHp(b, i), st = foeSt(b, i);
        if (fx.poison) addPoison(b, p, i, fx.poison);
        if (fx.weak) st.weak = Math.max(st.weak ?? 0, fx.weak);
        for (const [dmg, turns] of fx.bleed ?? []) addBleed(b, p, i, { dmg, turns });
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
