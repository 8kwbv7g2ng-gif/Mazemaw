import data from "../../data/enemies.json";
import type { Target } from "./battle";
import { roundHalfUp } from "./cards";
import { Rng } from "./rng";
import type { Skill, SkillFx } from "./skills";

/**
 * 行動1つの、ダメージと狙い方のほかの中身（data/enemies.json の pat の3つ目）。
 * name＝技の名前（大技の番は skill の名前を使うので、書かない）／g＝行動のあとに付く守り（次の自分の行動まで残る）／n＝当てる回数（無ければ1）／fx＝守りきれなかったときの効果／do＝その行動ですること（強みの種類ごと。traits.ts）
 */
export interface ActExtra { name?: string; g?: number; n?: number; fx?: SkillFx; do?: ActDo }
export type ActDo = "open" | "eat" | "giggle" | "grab" | "padlock" | "light" | "smoke" | "sweep" | "suck" | "crush" | "shine" | "swell"
    | "inhale" | "plant" | "thread" | "roll" | "throw" | "bow" | "engrave" | "spawn" | "flee" | "cage" | "march" | "grave";      // 2階（traits2.ts）

/**
 * 敵の強み（1体に1つ。data/enemies.json の trait）。k＝種類、name＝名前、text＝説明（{n} などには、いまの数が入る）。
 * あとの数の意味は、種類ごとに違うので、data/enemies.json の _traits に書いてある。効き目は、1階の敵は traits.ts、2階の敵は traits2.ts
 */
export type TraitKind = "join" | "bite" | "wall" | "sleep" | "crumble" | "melt" | "lamp" | "dodge" | "flames" | "smoke" | "eat" | "stance" | "bind" | "lock" | "mirror" | "split" | "burst" | "giggle" | "mend" | "grow"
    | "swarm" | "perch" | "shell" | "cap" | "grab" | "sweep" | "padlock" | "light" | "bell" | "order" | "jaw" | "duo" | "head" | "fires"
    | "janken" | "rebuild" | "heap" | "coil" | "scavenge" | "flute" | "bellows" | "link" | "sprout" | "mist" | "fluff" | "dregs" | "suckup" | "thread" | "cocoon" | "ball" | "orb" | "drill" | "shieldall" | "medic" | "choice" | "lost" | "riposte"
    | "engrave" | "coffin" | "revive" | "chain" | "bully" | "charge" | "thief" | "antler" | "fade" | "lure" | "cage" | "march" | "bearer" | "beat";
/** じゃんけんの、手ごとの勝ち方（guard＝守りをこれだけ積む／cards＝この番にカードをこれだけ出す／hits＝この敵に、これだけ攻撃を当てる） */
export interface Need { k: "guard" | "cards" | "hits"; n: number; text: string }
export interface Trait
{
    k: TraitKind; name: string; text: string;
    n?: number; dmg?: number; g?: number; up?: number; upAll?: number; pct?: number; at?: number; turns?: number; hits?: number; back?: number; heal?: number; min?: number;
    to?: string; toPct?: number; toHit?: number; backSolo?: number;
    ok?: number; ng?: number; list?: { k: "atk" | "guard" | "energy"; n: number; text: string }[];
    more?: { num: number; den: number; dmg: number; n: number; name: string }[];
    alone?: { name: string; dmg: number }; big?: { name: string; dmg: number; fx?: SkillFx };
    hitsBy?: number[]; guardBy?: number[];
    restName?: string; stirName?: string;
    need?: Need[];                                                               // じゃんけん：行動の並びの順の、勝ち方
    alt?: ({ dmg?: number } & ActExtra)[];                                       // どっちがいい？：行動の並びの順の、もう片方の道具
    fx?: SkillFx;                                                                // 強みが起こす効果（眠りの音 など）
    beats?: number[];                                                            // 合わせる数：番ごとの、1人あたりの枚数
}
/** 敵1体の定義。art＝絵を借りる敵の id（無ければ自分の id）、scale＝絵の大きさ、pair＝いつもほかの敵といっしょに出る（pack があれば、その敵と）、alone＝いつも1体で出る、parts＝いっしょに1体のボスになる、ほかの部分 */
export interface FoeDef { id: string; name: string; max: number; pat: [number, Target, ActExtra?][]; skill?: Skill; trait?: Trait; art?: string; scale?: number; pair?: boolean; pack?: string; alone?: boolean; parts?: string[]; text?: string }

type Lists = { floors: FoeDef[][]; old: FoeDef[]; extra: FoeDef[]; bosses: FoeDef[][] };
const LISTS = data as unknown as Lists;
/** 名前から id を引く相手。いま出る敵と、もう出ない敵（前の版のセーブで、戦いの途中に残っていることがある） */
const NAMED: readonly FoeDef[] = [...LISTS.floors.flat(), ...LISTS.old];
/** ほかの敵から生まれる敵（合体・分かれる など）と、ボスも入れた全部 */
const ALL: ReadonlyMap<string, FoeDef> = new Map([...NAMED, ...LISTS.extra, ...LISTS.bosses.flat()].map(e => [e.id, e]));

/** 階ごとの、ふつうの敵の種類（data/enemies.json）。無い階は空（その階は floors.json の solo を使う） */
export const enemiesFor = (floorIndex: number): FoeDef[] => LISTS.floors[floorIndex] ?? [];
/** 階ごとのボスの種類。無い階は空（その階は floors.json の boss を使う）。2つの体で1体のボスの、もう片方は extra にある（parts） */
export const bossesFor = (floorIndex: number): FoeDef[] => LISTS.bosses[floorIndex] ?? [];
/** 敵の id から、定義を引く。id の無い敵（floors.json の仮の敵）と、知らない id は undefined */
export const foeDef = (id: string | undefined): FoeDef | undefined => (id === undefined ? undefined : ALL.get(id));
export const allFoeDefs = (): FoeDef[] => [...ALL.values()];

/**
 * この挑戦の、この階のボス。遊ぶたびに、3体のうち1体（2026-12-26 ユーザー決定）。挑戦の種と階から決めるので、
 * セーブに書かなくても、負けてもう一度いどむときは同じボスになる。挑戦の乱数を使わないのは、地図やご褒美の並びを変えないため
 */
export function bossOf(seed: number, floorIndex: number): FoeDef | undefined
{
    const list = bossesFor(floorIndex);
    return list.length ? list[new Rng((seed ^ 0x2f6b51c3) + floorIndex * 7919).int(list.length)] : undefined;
}

/** 群れの決まり（data/enemies.json の group）。two・threePercent＝2体・3体になる確率（％）、hpPercent＝1体ずつの体力の割合（％）、two・threeAttackPercent＝2体・3体のときの、1体ずつの攻撃の割合（％） */
export interface GroupRule { twoPercent: number; threePercent: number; hpPercent: number; twoAttackPercent: number; threeAttackPercent: number }
export const groupRule = (): GroupRule => (data as unknown as { group: GroupRule }).group;

/**
 * 群れの仲間（1体目 first のほかの敵）を選ぶ。いつも1体で出る敵は、群れにならず、仲間にも入らない。
 * 仲間がいて初めて強みが働く敵（pair）は、必ず2体か3体になる。同じ敵どうしで組む敵（pack）は、その仲間だけと出る
 */
export function pickPack(first: FoeDef, list: readonly FoeDef[], rng: Rng): FoeDef[]
{
    if (first.alone) return [];
    const g = groupRule(), r = rng.int(100);
    const n = r < g.threePercent ? 2 : first.pair || r < g.threePercent + g.twoPercent ? 1 : 0;
    const mates = first.pack ? list.filter(e => e.id === first.pack) : list.filter(e => !e.alone);
    return n > 0 && mates.length ? Array.from({ length: first.pack ? 1 : n }, () => rng.pick(mates)) : [];
}

/**
 * ボスに負けたあとの、ボスの残り体力。減らした分の一部を、ボスが取り戻す（data/enemies.json の boss）。
 * 減らした分が全部残ると、何度でも挑めば必ず勝ててしまう。最大体力に対する割合にしないのは、少ししか削れなかった人の分も、いくらかは必ず残すため
 */
export const bossHpAfterLoss = (max: number, hp: number): number => hp + roundHalfUp((max - hp) * (data as unknown as { boss: { recoverPercent: number } }).boss.recoverPercent / 100);

/** [名前, id] の並び（古いセーブの敵に、id を付けるため） */
export const enemyIds = (): [string, string][] => NAMED.map(e => [e.name, e.id]);
