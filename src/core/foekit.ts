// 敵の強みの、型と、共通の道具。traits.ts（入口と1階の強み）と traits2.ts（2階の強み）の両方が使うので、分けてある（互いに読み込み合わないように）
import type { Battle, Foe, Target } from "./battle";
import { Card, roundHalfUp } from "./cards";
import { ActDo, FoeDef, Trait, foeDef } from "./enemies";
import { alive, foeHp, foeSt, loseHp } from "./field";
import { SkillFx, skillById } from "./skills";

/** 強みの、いまの状態（番をまたいで覚えておく数。無い項目は 0 と同じ）。ただのデータなので、そのまま保存・通信できる */
export interface FoeState
{
    on?: boolean;       // はじめの用意が済んだか
    born?: number;      // 何番目の番に現れたか（はじめからいる敵は 1）
    minion?: boolean;   // ボスから落ちた敵（ボスが倒れると、いっしょに倒れる）
    hits?: number;      // この番、攻撃が当たった回数
    took?: number;      // この番、減った体力
    top?: number;       // この番に受けた、いちばん大きい一撃
    prev?: number;      // 前の番に受けた、いちばん大きい一撃
    did?: number;       // 前の番に出したダメージ（回数も入れた合計）
    keep?: number;      // 守りを、あと何回残すか（ふつうは、自分の行動の前に消える）
    sleep?: number;     // 眠っている残りの番
    stir?: number;      // 起きた番（その番は、まだ動けない）
    dodge?: number;     // この番、あと何回かわすか
    fire?: number;      // ともっている火の数
    beat?: number;      // 火を消すための、当たった回数
    wall?: number;      // 火を消すための、積んだ守り
    lock?: number;      // 錠：攻撃→守り→攻撃の、何番目まで来たか（3で外れる）
    hold?: number;      // つかんでいる：あと何ダメージで放すか
    who?: number;       // つかんでいる人
    key?: boolean;      // 次に配られた手札の1枚に、鍵をかける
    smoke?: number;     // 敵みんなの行動がかくれる番
    twice?: number;     // 2回行動する番
    calm?: number;      // 大技にしない番（ほかの敵の大技と重なるため）
    cards?: number;     // 鐘：出したカードの数
    ring?: boolean;     // 鐘が鳴る番か
    half?: boolean;     // ボス：体力が半分になったときのことが、もう起きた
    back?: number;      // 倒れている：あと何番でもどるか
    // ---- 2階の敵（traits2.ts） ----
    lv?: number;        // 強みごとの、いまの段（しめつけた番・音・わた・灯・薬・骨の山の残り番・行列の歩み など、1つの数）
    up?: number;        // 強みで増えた攻撃（足す数そのもの）
    was?: number;       // 前の番に減った体力
    slack?: number;     // すきだらけの番（受けるダメージが増える）
    trip?: number;      // ころんだ番（その番は動けない）
    full?: number;      // 姿が変わる前の、体力の上限
    spent?: boolean;    // 1回しか使えないことを、もう使った（仲間を呼ぶ・自分を起こす など）
    raised?: boolean;   // もう、起こせない（1度起こされた・くだけた）
    seen?: Record<number, string>;   // この番、最後に出したカードの名前（人ごと。baseName の形）
    name?: Record<number, string>;   // 刻まれた名前（人ごと）
    nameAt?: number;    // 刻まれた名前のカードを使えない番
    mark?: number;      // カードを出す前の took（そのカードで減った体力を知るため）
    loot?: Record<number, number>;   // ぬすんだコイン（人ごと）
    fled?: boolean;     // 逃げた（倒したことにならない）
    pick?: number;      // 人が選んだ道具（0か1）
    caged?: number[];   // おりの中の人
    bars?: number;      // おりが開くまでの、残りのダメージ
    turn?: number;      // おりに入れた回数（入れる人を、順番に替えるため）
}
/** 食べられたカード（だれの、どのカードか） */
export interface Eaten { p: number; c: Card }
/** 強みが起こしたこと（直前の操作の分だけ。画面で知らせるため）。i＝敵、p＝人、n＝数、lost＝はじけたときに、人が実際に失った体力（守りで減った分を引いた数。何人もいれば、いちばん大きい数） */
export interface News { k: NewsKind; i: number; p?: number; n?: number; lost?: number }
export type NewsKind = "dodge" | "bite" | "wake" | "split" | "join" | "open" | "shell" | "burst" | "free" | "grab" | "out" | "eat" | "back" | "junk" | "key" | "light" | "ring" | "mend" | "melt" | "sweep" | "heal" | "return" | "drop" | "half" | "floor" | "smoke" | "cap"
    // 2階の敵。win＝勝負に勝った／heap＝くずれて骨の山になった／loose＝ほどけた／scrap＝骨をつぎ足した／note＝音がたまった／hush＝音が消えた／lull＝眠くなった／sprout＝小さなきのこが生えた／pass＝すりぬけた／puff＝わたが取れた／plant＝わたを植えた
    // sip＝残ったエネルギーを吸った／suckup＝吸って育った／tie＝糸でつないだ／cut＝つながったもう片方が捨てられた／hatch＝羽化した／grow＝玉が大きくなった／care＝手当て／lost＝カードを山札の底へ／slash＝切り返し／name＝名を刻んだ
    // spawn＝中から出てきた／raise＝起こした／chain＝痛みが返った／trip＝ころんだ／steal＝コインをぬすんだ／flee＝逃げた／loot＝ぬすまれたコインが2倍で返った／stand＝灯が1つ消えて立ち上がった／cage＝閉じこめた／uncage＝おりが開いた／shut＝おりの中へは守りが届かない
    // step＝1歩進んだ／grave＝墓に着いた／rise＝棺の主が起きた／tune＝数がちょうど合った
    | "win" | "heap" | "loose" | "scrap" | "note" | "hush" | "lull" | "sprout" | "pass" | "puff" | "plant" | "sip" | "suckup" | "tie" | "cut" | "hatch" | "grow" | "care" | "lost" | "slash" | "name"
    | "spawn" | "raise" | "chain" | "trip" | "steal" | "flee" | "loot" | "stand" | "cage" | "uncage" | "shut" | "step" | "grave" | "rise" | "tune";
/** 何によるダメージか。card＝カードと追撃、pet＝召喚獣、back＝反撃など、end＝番の終わりの効果、item＝アイテム、dot＝出血・毒、boom＝敵の破裂、self＝自分で減る分、link＝つながった敵から回ってきた分（守りも強みも効かない） */
export type HurtBy = "card" | "pet" | "back" | "end" | "item" | "dot" | "boom" | "self" | "link";

/** 敵の行動1つ分（強みと状態を入れたあと）。n＝当てる回数、g＝行動のあとに付く守り、big＝その敵だけの動きを見せる行動か、rest＝何もしない番 */
export interface FoeAct { name: string; dmg: number; n: number; target: Target; g: number; fx?: SkillFx; big: boolean; do?: ActDo; rest?: boolean; stun?: boolean }

export const traitOf = (f: Foe): Trait | undefined => foeDef(f.id)?.trait;
export const stateOf = (f: Foe): FoeState => (f.t = f.t ?? {});
export const say = (b: Battle, x: News): void => { (b.news = b.news ?? []).push(x); };
/** 群れや、長引いた階で変わる強さ（％）を、強みのダメージにもかける。もとが1以上なら、1は残す */
export const scaled = (f: Foe, n: number): number => (n > 0 ? Math.max(1, roundHalfUp(n * (f.pw ?? 100) / 100)) : 0);
export const share = (n: number, percent: number): number => roundHalfUp(n * percent / 100);
/** 体力の上限を n つに分けた、1つ分（ねずみ1匹の体力、とけて減る量） */
export const part = (f: Foe, n: number): number => Math.max(1, Math.ceil(f.max / Math.max(1, n)));
/** もとの体力（data の max）と比べた、いまの体力の上限の割合で、回復の量などを増やす */
export const byHp = (f: Foe, d: FoeDef, n: number): number => Math.max(1, roundHalfUp(n * f.max / d.max));
/** 現れてから、何番たったか（現れた番は 0） */
export const age = (b: Battle, f: Foe): number => Math.max(0, b.turn - (f.t?.born ?? 1));

/** 敵 i が、いま行動の並び pat の何番目にいるか（0から） */
export function stepOf(b: Battle, i: number): number
{
    const f = foeHp(b, i), n = f.pat.length;
    return (((b.turn - 1 - (f.late ?? 0)) % n) + n) % n;     // 1番目の番から延ばすと負になるので、並びの最後へ回す
}

export const REST: FoeAct = { name: "", dmg: 0, n: 1, target: "self", g: 0, big: false, rest: true };
export const total = (a: FoeAct): number => a.dmg * a.n;

/** 並び pat の、いまの番の行動（強みを入れる前） */
export function plainAct(b: Battle, i: number, step: number): FoeAct
{
    const f = foeHp(b, i), d = foeDef(f.id), sk = skillById(f.id), row = f.pat[step], x = d?.pat[step]?.[2], big = !!sk && sk.at - 1 === step;
    const fx = big ? sk.fx ?? x?.fx : x?.fx;
    return { name: (big ? sk.name : x?.name) ?? "", dmg: row?.[0] ?? 0, n: x?.n ?? 1, target: row?.[1] ?? "self", g: x?.g ?? 0, big, ...(fx ? { fx } : {}), ...(x?.do ? { do: x.do } : {}) };
}

/** その敵の、いまの番の、ふつうの行動の名前（大技の名前ではないほう） */
export const rowName = (b: Battle, i: number): string => foeDef(foeHp(b, i).id)?.pat[stepOf(b, i)]?.[2]?.name ?? "攻撃";
export const isHit = (how: HurtBy): boolean => how !== "dot" && how !== "boom" && how !== "self" && how !== "link";
/** 敵の番ではない時に、敵が人に返すダメージ。守りで減り、これだけでは倒れない（体力は1で止まる。出血や毒と同じ） */
export const nip = (b: Battle, p: number, n: number): number => loseHp(b, p, Math.max(0, n - (b.st[p]?.block ?? 0)));

/** もとの敵から生まれた敵を作る。体力と、攻撃の強さ（％）は、呼ぶ側が決める */
export function bornFoe(id: string, hp: number, pw: number, target: Target, late = 0): Foe
{
    const d = foeDef(id) as FoeDef, one = { max: hp, hp, pw } as Foe;
    return { id, name: d.name, max: hp, hp, pat: d.pat.map(x => [scaled(one, x[0]), target] as [number, Target]), ...(pw === 100 ? {} : { pw }), ...(late ? { late } : {}) };
}

/** 敵 f の姿が変わる（骨の山・大蛾・棺の主など）。体力と上限は、呼ぶ側が決める。付いている毒などと、名前の後ろの「Ａ・Ｂ」は、そのまま。行動の並びは、この番から始めなおす */
export function turnInto(b: Battle, f: Foe, id: string, hp: number, max: number): void
{
    const d = foeDef(id), was = foeDef(f.id)?.name ?? "", target = f.pat[0]?.[1] ?? "self";
    if (!d) return;
    const tail = was !== "" && f.name.startsWith(was) ? f.name.slice(was.length) : "", late = Math.max(0, b.turn - 1) % d.pat.length;
    f.id = d.id; f.name = d.name + tail; f.max = max; f.hp = hp;
    f.pat = d.pat.map(x => [scaled(f, x[0]), b.kind === "boss" ? x[1] : target] as [number, Target]);
    delete f.lateAt;
    if (late) f.late = late; else delete f.late;
}
/** 強さが変わる行動：ダメージの合計が、大技の min 以上のときだけ、大技（名前も変わる） */
export function graded(b: Battle, i: number, a: FoeAct): FoeAct
{
    const f = foeHp(b, i), sk = skillById(f.id), big = total(a) >= scaled(f, sk?.min ?? 0);
    return { ...a, big, name: big ? sk?.name ?? a.name : rowName(b, i) };
}

/** 戦いの間だけの印（敵の鍵・糸）を外した、カードの写し */
export const plain = (c: Card): Card => { const x = { ...c }; delete x.lock; delete x.tie; return x; };

/**
 * 強みの、いまの見せ方。name＝名前、count＝名前の横の短い数や文字（無ければ名前だけ）、text＝説明（いまの数を入れたもの）、hot＝いま気をつける時か、goal＝いま、みんなでめざすこと（かがり火の巨像の、火の消し方。1行ずつ）。
 * 敵が並んでいるときは、せまくて count だけを出すことがあるので、count だけでも意味が分かる言葉にする。名前と続けて読むとくどくなるなら、せまいときの言い方を brief に書く
 */
export interface TraitView { k: string; name: string; text: string; count?: string; brief?: string; hot?: boolean; goal?: string[] }
