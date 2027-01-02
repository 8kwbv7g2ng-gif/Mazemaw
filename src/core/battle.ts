import floors from "../../data/floors.json";
import cardsData from "../../data/cards.json";
import economy from "../../data/economy.json";
import { Card, CardDef, HealUp, canMerge, cardDef, cardKind, effDef, isAttack, isStuck, mergeCard, roundHalfUp, sameCard } from "./cards";
import { ActExtra, foeDef } from "./enemies";
import { alive, allFoes, coinNow, defeated, foeCount, foeHp, foeSt, isLow, isUp, liveFoes, loseHp, maxHpIn, newPst, pstOf } from "./field";
import { ActiveFx, PUP, PassiveFx, SPIRIT, isBetCard, isBuffCard, isCounterCard, isDefBuffCard, isHealCard, isHurtCard, isInstant, isLuckCard, isReviveCard, isStatusCard, passiveMax, passiveSum } from "./passives";
import { Rng } from "./rng";
import { Skill, SkillFx, weaken } from "./skills";
import {
    Eaten, FoeAct, FoeState, News, actsOf, afterAct, afterTurn, beforeHit, cagedGuard, cardDone, drillOf, engraved, floorHurt, foeWakes, foesBegin, foesDealt, grabCost, hurtFoe, isCaged, landed, lured, noteCard, noteGuard, pickFoe, plain, say, stepOf, victimsOf,
    wouldLose, wouldStand,
} from "./traits";
import type { EventStep } from "./events";
import type { CountKey, Tally } from "./unlock";

// 戦いの場を読む道具と、狙いの決まりは、ここからも読めるようにしておく（呼ぶ側は、どのファイルにあるかを気にしなくてよい）
export { alive, coinNow, defeated, foeCount, foeHp, foeHps, foeSt, liveFoes, maxHpIn, totalFoeHp } from "./field";
export { pickFoe } from "./traits";

/** 出血・毒・弱体・しびれは、敵ごとに持つ（1体目の分は、昔どおり Battle に持つ） */
export interface Bleed { dmg: number; turns: number; by?: number; leech?: boolean }
/**
 * id は enemies.json の敵の id（大技と強みを引くのに使う。floors.json の仮の敵には無い）。late は、ほかの敵と大技が重ならないように、行動を後ろへ延ばした回数（無ければ 0）。lateAt は、最後に延ばした番（その番は、前の番と同じ行動になる）
 * block＝敵の守り（人の守りと違って、受けた分だけ減る。出血・毒は、守りをぬける）／pw＝強みのダメージの割合（％。群れや、長引いた階で変わる。無ければ 100）／t＝強みの、いまの状態／ate＝食べたカード／gone＝ほかの敵と合体して、いなくなった
 */
export interface Foe { id?: string; late?: number; lateAt?: number; name: string; max: number; hp: number; pat: [number, Target][]; bleed?: Bleed[]; poison?: number; weak?: number; stun?: number; vuln?: number; vulnNext?: number; curse?: number; block?: number; pw?: number; t?: FoeState; ate?: Eaten[]; gone?: boolean }
export type Target = "self" | "one" | "all";
/** pat は [ダメージ, 狙い方, ほかの中身（無くてもよい）] の並び。JSON から読んだものをそのまま渡せるように、型はゆるくしてある */
export interface EnemySpec { id?: string; name: string; max: number; pat: readonly (readonly (number | string | ActExtra | undefined)[])[] }
/** 守りの強化カード（Guardian）の、その戦いの間の効果 */
export interface Pwx { endAtk?: number; gAtk?: { min: number; a: number }; grow?: number; growN?: number; counter?: number; rage?: boolean; cut?: number; cutUsed?: boolean; nextAtk?: number; assist?: number; assistT?: number; last?: boolean; regen?: number; healDmg?: number; healEcho?: boolean; summonG?: number; nextMult?: number; luckEach?: number; coinEach?: number; lowAtk?: number;
    atkDraw?: number; atkDrawN?: number; atkDrawK?: number;          // 残影の型：攻撃カードを atkDraw 枚出すたび、atkDrawN 枚引く。atkDrawK＝いま何枚めまで数えたか
    hurtAoe?: number;                                                // 痛みの輪：体力を減らすカードを出すたび、敵みんなに
    rampHurt?: number; rampAtk?: number;                             // 修羅道：毎番の始まりに、減る体力と、増える攻撃
    blockEnergy?: number;                                            // 根を張る：番の始まりに、前の番の守りが残っていれば、エネルギー＋
    allyRamp?: number;                                               // 軍旗：毎番の始まりに、全員の攻撃＋
    restCharge?: number;                                             // 時の砂：番の終わりに残ったエネルギー1につき、次の攻撃＋
    poisonGuard?: number;                                            // 毒見役：番の終わりに、毒のダメージを受けた敵1体につき、守り＋
    echo?: number;                                                   // 二人三脚：毎番、最初の攻撃カードのダメージの何％を、もう1回与えるか
    onceAoe?: number;                                                // 墓標：「1戦1回」のカードを出すたび、敵みんなに
    hitUp?: number;                                                  // 勝ち癖：運まかせが当たるたび、戦いの間の攻撃＋
    missEnergy?: number;                                             // 七転び八起き：運まかせがはずれるたび、次の番のエネルギー＋
    hurtG?: number;                                                  // 父の形見の札：体力を減らすカードを出すたび、守り
}
/**
 * 装備とレリックの、戦いに効く分の合計（gear.ts の battlePerks が作る）。0 は、効果なし。
 * startBlock・firstEnergy・firstDraw＝最初の番だけの守り・エネルギー・引く枚数／charge＝最初の攻撃に＋／lowHpAtk＝体力が半分以下で攻撃＋／wager＝はじめに失う体力（攻撃の＋は、Battle.bonus に入っている）
 * splash＝ほかの敵への％／endAtk＝番の終わりに残った守りの％／assist＝仲間の攻撃に追撃／counter＝反撃／cut＝番の最初の攻撃を減らす／gAll＝毎番の全員の守り／regen＝毎番の全員の回復／last＝1度だけ、この体力で耐える
 * startPoison＝敵みんなに毒／healDmg＝回復のカードで敵にダメージ／luck＝運まかせの成功率／bleed＝攻撃した敵の出血／summon＝いっしょに戦う獣
 */
export interface PerkSum
{
    startBlock: number; firstEnergy: number; firstDraw: number; charge: number; lowHpAtk: number; wager: number;
    splash: number; endAtk: number; assist: number; counter: number; cut: number; gAll: number; regen: number; last: number;
    startPoison: number; healDmg: number; luck: number; bleed: Bleed; summon: { name: string; a: number; turns: number };
}
/**
 * 召喚獣：持ち主の番の終わりに行動する。敵には狙われない。turns は残りの番数、max は呼んだときの番数（元に戻すときに使う）。
 * aoe＝攻撃が敵みんなに当たる／pack＝ほかの召喚獣1体につき、攻撃＋／poison＝行動するたびに、敵に毒／burst＝去るとき、敵みんなにダメージ／ghost＝亡霊（1人のときの蘇生カード）
 */
export interface Summon { name: string; a: number; g: number; h: number; turns: number; owner: number; max?: number; aoe?: boolean; pack?: number; poison?: number; burst?: number; ghost?: boolean }
/** 呼ぶ召喚獣（data の summon・ghost・pup など） */
export interface SummonSpec { name: string; a?: number; g?: number; h?: number; turns: number; aoe?: boolean; pack?: number; poison?: number; burst?: number; ghost?: boolean }
/**
 * パッシブのための数え（人ごと・1つの戦いの間）。
 * used＝1戦に1回のもので、もう使ったもの／tu＝1番に1回のもので、この番に使ったもの／arm＝ボタンで構えている最中のもの
 */
export interface Pst
{
    turn: number;                       // この人にとって、何番目の番か（途中参加でも、入って最初の番が1）
    a0: number;                         // 戦いの始まりの攻撃の＋（武器・レリック）。戦いの中で増えた分を知るため
    coin: number;                       // 持っているコイン。操作のたびに、財布（Member.coin）と同じ数にそろう（run.ts の settleCoin）。変更前は、戦いに入ったときのコインのまま
    atk: number; atkAll: number;        // 出した攻撃カードの数（この番／この戦い）
    n?: number;                         // この番に出したカードの数（種類は問わない。勝手に出たカードも数える。無ければ0）
    buf: number;                        // この番に出したバフカードの数
    used: string[]; tu: string[]; arm: string[];
    lost: number;                       // この戦いで失った体力の合計
    rage: number;                       // 受けたダメージの分の、次の攻撃の＋
    carried: number;                    // 前の番から来たエネルギー
    soak: number;                       // この番、守りで防いだ量（余った守りを知るため）
    nextBlock: number; nextDraw: number;   // 次の番の始まりに足す守り・引く枚数
    streak: number; missed: boolean;    // 運まかせの続けて成功した数／直前に外れたか
    hitAtk: number;                     // 攻撃されて増えた攻撃の＋（上限を見るため）
    ghostAtk?: number;                  // 亡霊を呼んで増えた攻撃の＋（上限を見るため。無ければ0）
    grd?: number;                       // この番に出した守りカードの数（無ければ0）
    healed?: number; rested?: number;   // この戦いで、守りを得て回復した量（世話焼きの鎧）・攻撃せずに番を終えてエネルギーを得た回数（母の盾）。上限を見るため。無ければ0
    free1?: boolean;                    // この番、最初に出すカードがコスト0（番の始まりに決まる。先に見えると、どれを出すか考えられるので）
    flip?: "atk" | "def";               // 戦いの最初のコイン投げの結果（表＝攻撃／裏＝守り）。画面で知らせるため
    last?: "a" | "g";                   // この番、直前に出したのが攻撃か守りか（交互に出したかを見るため）
    dice?: boolean;                     // 直前の番の終わりに振ったさいころが、当たったか。画面で知らせるため
    crit?: boolean;                     // いま出した攻撃カードが、2倍の大当たりだったか。画面で知らせるため
    hurtN?: number;                     // この戦いで出した、体力を減らすカードの数（無ければ0）
    auto?: Card[];                      // いま出したカードの効果で、山札から勝手に出たカード（狂乱）。画面で知らせるため
    hitN?: number; parN?: number;       // 前の番に受けた敵の攻撃の数と、そのうち受け流した数（無ければ0。番の終わりに数え直す）。何回も当てる攻撃は、当たった回数だけ数える
    back?: number;                      // この戦いで、敵に返したダメージの合計（反撃・倍返し・とげなど）
    tauntN?: number;                    // この戦いで出した「かばう」カードの数（無ければ0）
    maxUp?: number;                     // この戦いの間だけの、体力の上限の＋
    g0?: number;                        // 戦いの始まりの守りの＋（防具）。a0 と同じで、戦いの中で増えた分を知るため（無ければ0）
    bufN?: number;                      // この戦いで出したバフカードの数（無ければ0）
    healSum?: number;                   // この戦いで、この人が回復した量の合計（仲間への分・あふれた分も。無ければ0）
    onceN?: number;                     // この戦いで使った「1戦1回」のカードの数（無ければ0）
    coinUp?: number;                    // この戦いで増やしたコインの合計（払った分は引かない。無ければ0）
    missN?: number;                     // この戦いで、はずれた運まかせのカードの数（無ければ0）
    luckNext?: number;                  // 次に出す運まかせだけの、成功率の＋（幸運の鈴。番をまたいで残る）
    redo?: boolean;                     // いま出したカードが、はずれて、振り直したか。画面で知らせるため
    parryTurns?: number; tauntTurns?: number;             // 次の番からも、番の始まりに受け流し・かばうになる、残りの番の数（見切り・庇い流しなどを合成したとき。無ければ0）
    // ここから下は、この番の間だけ（beginRound の先頭で消す）
    skl?: number;                       // 出したスキルカードの数（段取り上手）
    healT?: boolean;                    // もう、だれかを回復した（光の槍）
    healDraw?: number;                  // 回復カードを出したら引く、残りの枚数（癒しの連鎖）
    healG?: number;                     // 回復カードを出すたびに得る守り（反転の盾）
    healFree?: number;                  // コストが0になる回復カードの、残りの枚数（呪いの囁き）
    onceLess?: number;                  // 次に出す「1戦1回」のカードのコスト－（育つ祈り）
    reroll?: number;                    // 運まかせがはずれたら、振り直せる回数（イカサマ札）
    buffLess?: number;                  // 次に出すバフカードのコスト－（指揮棒）
    hitPoison?: number;                 // 攻撃が当たるたびに付ける毒（毒塗りの剣）
    atkGuard?: number;                  // 攻撃カードを出すたびに得る守り（背中を預ける）
    fol?: number;                       // 出た追い打ち・追撃のダメージの合計（合わせ技）
    folDraw?: number;                   // 追い打ち・追撃が出たら引く、残りの枚数（足並みそろえ）
    echoed?: boolean;                   // 最初の攻撃カードを、もうくり返したか（二人三脚）
    guardPct?: number;                  // これから得る守りが、何％になるか（盾役）
    skillLess?: number;                 // 次に出すスキルカードのコスト－（すり足）
    calm?: number;                      // 攻撃カードを出さずに番を終えると、次の番に多く引く数（引き際）
    keepG?: boolean; keepHand?: boolean;       // 残った守りが、次の番の始まりに消えない（城壁）／残した手札を、番の終わりに捨てない（軽い足取り）
    full?: boolean;                     // 手札がいっぱいで、引くはずのカードを引けなかったか（カードを出すたびに消す）。画面で知らせるため
}
/**
 * 敵の大技で、人に付いた効果（戦いが終わると消える）。bleed・poison は番の終わりのダメージ。
 * あとの5つは「次の番だけ」：付いた次の番に効き、その番の終わりに消える。daze＝減るエネルギー、snare＝減る手札、burn＝カード1枚ごとのダメージ、lull＝出せるカードの枚数の上限
 */
export interface Ail { bleed?: { dmg: number; turns: number }[]; poison?: number; daze?: number; snare?: number; weak?: boolean; burn?: number; lull?: number }
/** その人の最初の番だけの効果（装備・レリック・イベントでもらった分の合計）。g＝守り／draw＝引く枚数／e＝エネルギー／c＝反撃（無ければ 0） */
export interface FirstTurn { g: number; draw: number; e: number; c?: number }
/** spent＝この番に出したカード（番の終わりに、捨て札へ行く）。held＝次の番の始まりに、手札に戻るカード（当たった「大当たり」など） */
export interface PlayerBattle { ail?: Ail; pas?: string[]; pst?: Pst; pwx?: Pwx; splash?: number; draw: Card[]; disc: Card[]; spent?: Card[]; held?: Card[]; hand: Card[]; energy: number; block: number; done: boolean; charge?: number; nextEnergy?: number; played?: number; dbl?: number; free?: boolean; noBlock?: boolean; powerEnergy?: number; pwBleed?: { dmg: number; turns: number }; first?: FirstTurn }

/** 戦いの中で合成したカード。from＝もとになった、デッキのカード（重ねて合成したら、その全部） */
export interface Merged { from: Card[]; made: Card }

/**
 * 1つの戦い。ただのデータ（JSON にできる）なので、保存・通信・照合ができる。
 * 戦いの中の体力は hp に持ち、戦いが終わったら呼ぶ側が挑戦の状態へ書き戻す（#4）。
 */
export interface Battle
{
    kind: "solo" | "boss";
    enemy: Foe;
    mobs?: Foe[];                       // ほかの敵（敵が複数のとき。enemy が1体目、mobs が2体目から）
    ps: number[];                       // 戦いに入っている人（途中参加で増える）
    turn: number;                       // 1から。敵の次の行動は pat[(turn-1-late) % 長さ]（stepOf）
    st: Record<number, PlayerBattle>;
    hp: Record<number, number>;         // 人ごとの体力
    hpPlus?: Record<number, number>;    // イベントで増減した、体力の上限の分（人ごと。無ければ 0）
    merged?: Record<number, Merged[]>;  // ボス戦で合成したカード（人ごと）。勝つと、1枚だけデッキに残せる。ふつうの戦いでは残せないので、記録しない
    prize?: EventStep[];                // 勝ったときに、いつものごほうびに足すもの（イベントから始まった戦い）
    down: number[];                     // 体力が0になった人（手札を出せず、狙われない）
    bleed?: Bleed[];   // 敵の出血（番の終わりごとにダメージ。重なる）
    luck?: Record<number, number>;      // 運まかせの成功率の上乗せ（％。人ごと）
    coinGain?: Record<number, number>;  // いまの操作で、カードなどで増えた・払ったコイン（人ごと）。操作のあとに、財布へ入れて消す（変更前は、戦いの間ためておき、勝ったときに渡した）
    tally?: Record<number, Tally>;      // いまの操作で数えた分（キャラの解放に使う。人ごと）。操作のあとに、Member.tally へ足して消す
    dotBy?: Record<number, number>;     // 敵ごとの、最後に毒・出血を付けた人（解放の数え：毒や出血で倒れた敵は、その人の分）
    noRevive?: number[];                // この階では蘇生できない人（命の献上をした人）
    poison?: number;                    // 敵の毒（番の終わりごとにその数だけダメージ。1ずつ減る）
    weak?: number;                      // 敵の攻撃が弱まる残り回数
    stun?: number;                      // 敵が動けない残り回数（ボスには効かない）
    vuln?: number;                      // この番、敵が余分に受けるダメージ（隙を作る）
    vulnNext?: number;                  // 次の番に、余分に受けるダメージ（この番にたまる）
    curse?: number;                     // 戦いの間、反転回復で余分に受けるダメージ（呪いの刻印）
    counter?: Record<number, number>;   // この番、敵に攻撃されたら敵に返すダメージ（人ごと）
    parry?: number[];                   // この番、敵の攻撃を受け流す人
    gl?: Record<number, number>;        // ギャンブルマスで勝てる確率の上乗せ（勝ったあと、その人に残る）
    gx?: Record<number, boolean>;       // 次のギャンブルマスの報酬が2倍（勝ったあと、その人に残る）
    summons?: Summon[];                 // 召喚獣（最大3体）
    atkd?: number[];                    // この番、もう攻撃した人（アシストの条件）
    mult?: Record<number, number>;      // この番、受けたダメージを何倍で返すか（倍返し）
    parryRet?: number[];                // この番、受け流した攻撃を敵に返す人（返し技）
    parryVuln?: Record<number, number>; // この番、受け流すたびに、その敵が次の番に受けるダメージの＋（空振り誘い。人ごと）
    counterAll?: number[];              // この番、反撃が敵みんなに当たる人（反撃の嵐）
    half?: number;                      // 敵の攻撃が半分になる、残りの番の数（この番も数える。母なる壁）
    gAll?: number;                      // 毎番、全員の守りに足す数（守りの輪）
    taunt?: number;                     // 「かばう」を出した人。この番、敵の攻撃（1人狙い）を引き受ける
    news?: News[];                      // 直前の操作で、敵の強みが起こしたこと（画面で知らせるため。操作のたびに消す）
    bonus?: Record<number, { a: number; g: number }>;   // 武器・防具の＋（攻撃のダメージに a、守りに g。無ければ 0）
}

const P = floors.player;
/** 運まかせの、成功率の上限（％）と、成功率の上乗せの上限（％）。上乗せに上限が無いと、上乗せの数だけ強くなるカード（笑いの大トリ）が、2倍にするカードで、どこまでも強くなる */
export const LUCK_CAP: number = cardsData.luck.cap, LUCK_MAX: number = cardsData.luck.max;

/**
 * 敵の体力の倍率を、パーティの人数ごとに、整数のパーセントで返す（data/floors.json の表）。
 * 小数のまま掛けると、丸めが他の言語とずれるので、整数で持つ。
 * 式（0.4＋0.3×人数）をやめて表にしたのは、3人・4人のときだけを難しくできるようにするため。
 */
const byPlayers = (kind: "solo" | "boss", players: number): number => (floors.hpPercentByPlayers[kind] as Record<string, number>)[String(players)] ?? 100;
export const bossHpPercent = (players: number): number => byPlayers("boss", players);
export const soloHpPercent = (players: number): number => byPlayers("solo", players);

/** 階ごとの敵の定義（data/floors.json）。floorIndex は 0 から */
export function floorEnemy(floorIndex: number, kind: "solo" | "boss"): EnemySpec
{
    const f = floors.floors[floorIndex];
    if (!f) throw new Error("そんな階は無い：" + floorIndex);
    return f[kind];
}

export function newBattle(kind: "solo" | "boss", spec: EnemySpec, ps: number[], hpPercent = 100): Battle
{
    const max = Math.floor((spec.max * hpPercent + 50) / 100);
    return {
        kind,
        enemy: { ...(spec.id !== undefined ? { id: spec.id } : {}), name: spec.name, max, hp: max, pat: spec.pat.map(x => [x[0] as number, x[1] as Target] as [number, Target]) },
        ps: [...ps], turn: 0, st: {}, hp: {}, down: [],
    };
}

/** ボス戦を作る。体力は人数で増える。人数は最初に戦いに入る人数ではなく、パーティの人数。2つの体で1体のボス（parts）は、もう片方を2体目の敵として並べる */
export function newBossBattle(floorIndex: number, partySize: number, ps: number[], spec: EnemySpec = floorEnemy(floorIndex, "boss")): Battle
{
    const pct = bossHpPercent(partySize), b = newBattle("boss", spec, ps, pct), parts = (foeDef(spec.id)?.parts ?? []).flatMap(id => foeDef(id) ?? []);
    if (parts.length) b.mobs = parts.map(x => newBattle("boss", x, ps, pct).enemy);
    return b;
}
/** ボスの体の番号。ボスから落ちた敵（歯など）は、数えない */
const bossParts = (b: Battle): number[] => allFoes(b).filter(i => !foeHp(b, i).t?.minion);
/** ボスの残り体力と、上限。2つの体のボスは、足した数 */
export const bossBody = (b: Battle): { hp: number; max: number } => bossParts(b).reduce((n, i) => { const f = foeHp(b, i); return { hp: n.hp + Math.max(0, f.hp), max: n.max + f.max }; }, { hp: 0, max: 0 });
/** 前の戦いで残った体力から始める。2つの体のボスは、上限の割合で分ける（どちらも、1は残る） */
export function setBossLeft(b: Battle, left: number): void
{
    const { max } = bossBody(b);
    for (const i of bossParts(b)) { const f = foeHp(b, i); f.hp = Math.max(1, Math.min(f.max, roundHalfUp(f.max * left / max))); }
}

export function newSoloBattle(floorIndex: number, p: number, spec: EnemySpec = floorEnemy(floorIndex, "solo")): Battle
{
    return newBattle("solo", spec, [p]);
}

/**
 * 手札が上限（floors.json の handMax）か。いっぱいなら、それ以上は引かず、カードは山札に残る（2026-12-25 ユーザー決定。変更前は上限なし）。
 * 引けるカードがあるのに引けなかったら、覚えておく。黙っていると、効果が出ない不具合に見えるので、doCard がひとことで知らせる
 */
function stopFull(s: PlayerBattle, can: (c: Card) => boolean): boolean
{
    if (s.hand.length < P.handMax) return false;
    if (s.draw.some(can) || s.disc.some(can)) pstOf(s).full = true;
    return true;
}
function drawN(s: PlayerBattle, n: number, rng: Rng): void
{
    for (let i = 0; i < n; i++)
    {
        if (stopFull(s, () => true)) break;                                       // 捨て札を混ぜる前に止まる
        if (s.draw.length === 0) { s.draw = rng.shuffle(s.disc); s.disc = []; }
        const c = s.draw.pop();
        if (!c) break;
        s.hand.push(c);
        s.energy = Math.max(0, s.energy - (cardDef(c.id)?.junk ?? 0));           // じゃまな札（笑いだけ）：引いたとき、エネルギーが減る
    }
}
/** 敵がかけた鍵と、つないだ糸の印があれば外す（番が終わると外れる印なので、手札から離れるときと、手札に残すときに通す） */
const clean = (c: Card): Card => (c.lock || c.tie ? plain(c) : c);
/** 手札などを、捨て札へ送る */
const toDisc = (s: PlayerBattle, cards: readonly Card[]): void => { s.disc = s.disc.concat(cards.map(clean)); };

/** 手札を全部捨てて、同じ枚数を引く */
function redrawHand(s: PlayerBattle, rng: Rng): void
{
    const n = s.hand.length;
    toDisc(s, s.hand); s.hand = [];
    drawN(s, n, rng);
}

// ---- パッシブを読む・数える道具 ----
const pwxOf = (s: PlayerBattle): Pwx => (s.pwx = s.pwx ?? {});
/** その人のパッシブの、効果の合計 */
const pv = (b: Battle, p: number, k: PassiveFx): number => passiveSum(b.st[p]?.pas, k);
/** 1戦に1回の効果：まだ使っていなければ、使って true */
function onceFight(b: Battle, p: number, k: PassiveFx): boolean
{
    if (pv(b, p, k) <= 0) return false;
    const t = pstOf(b.st[p] as PlayerBattle);
    if (t.used.includes(k)) return false;
    t.used.push(k);
    return true;
}
/** 1番に1回の効果：この番にまだ使っていなければ、使って true */
function onceTurn(b: Battle, p: number, k: PassiveFx): boolean
{
    if (pv(b, p, k) <= 0) return false;
    const t = pstOf(b.st[p] as PlayerBattle);
    if (t.tu.includes(k)) return false;
    t.tu.push(k);
    return true;
}
const healHp = (b: Battle, p: number, n: number): void => { b.hp[p] = Math.min(maxHpIn(b, p), (b.hp[p] ?? 0) + n); };
/** p が、q を n 回復する。回復した量を数える。あふれた分も数えるのは、体力が満タンのときに、回復カードと、数えて強くなるカード（あふれる光）が、両方とも無駄にならないように */
function healBy(b: Battle, p: number, q: number, n: number): void
{
    const s = b.st[p];
    healHp(b, q, n);
    if (!s || n <= 0) return;
    const t = pstOf(s);
    t.healSum = (t.healSum ?? 0) + n; t.healT = true;
}
/** 守り n を得るときに、本当に付く数（「この番、得る守りが○倍」を入れた数） */
const guardOf = (s: PlayerBattle, n: number): number => roundHalfUp(n * (s.pst?.guardPct ?? 100) / 100);
/** 守りを足す（「この番、守りが0になる」の間は付かない）。from＝守りをくれた人（自分なら書かなくてよい）。おりの中の人には、仲間の守りは届かない */
function gainBlock(b: Battle, p: number, n: number, from = p): void
{
    const s = b.st[p] as PlayerBattle;
    if (n <= 0 || s.noBlock) return;
    if (from !== p && isCaged(b, p)) { say(b, { k: "shut", i: 0, p }); return; }
    const got = guardOf(s, n);
    s.block += got;
    noteGuard(b, got);
    const h = pv(b, p, "blockHeal"), most = pv(b, p, "blockHealMax"), t = pstOf(s);
    if (!h || !onceTurn(b, p, "blockHeal") || (most > 0 && (t.healed ?? 0) >= most)) return;       // 1つの番に1回だけ、1戦でも上限まで（何度も回復できると、弱い敵を残して体力を満タンにできてしまう）
    const was = b.hp[p] ?? 0;
    healHp(b, p, h); t.healed = (t.healed ?? 0) + (b.hp[p] ?? 0) - was;       // 満タンで回復しなかった番は、数えない
}
/** この戦いの間の、攻撃・守りの＋を増やす */
export function addBonus(b: Battle, p: number, a: number, g = 0): void
{
    b.bonus = b.bonus ?? {};
    const x = b.bonus[p] ?? { a: 0, g: 0 };
    x.a += a; x.g += g; b.bonus[p] = x;
}
/** 成功率の上乗せ（％） */
export function luckOf(b: Battle, p: number): number
{
    const per = pv(b, p, "coinLuckPer"), own = b.luck?.[p] ?? 0;
    if (!per) return Math.min(LUCK_MAX, own);
    const purse = Math.min(pv(b, p, "coinLuckMax"), Math.floor(coinNow(b, p) / per));      // 黄金の勘：いま持っているコインの分（払うと下がり、増えると上がる）
    return Math.max(0, Math.min(LUCK_MAX, own + purse));                                    // コインの分を「笑いの渦」で使ったあとに、コインを払っても、もとの成功率より下がらないように
}
/** 成功率の上乗せを増やす（負なら減らす）。上限（LUCK_MAX）より上には行かない */
export function addLuck(b: Battle, p: number, n: number): void
{
    if (!n) return;
    b.luck = b.luck ?? {};
    b.luck[p] = Math.min(LUCK_MAX, (b.luck[p] ?? 0) + n);      // コインの分（luckOf が足す）は、ここには入れない。入れると、2回数えてしまう
}
/** コインが増える（負なら払う）。財布に入れるのは、操作のあと（run.ts の settleCoin） */
function addCoin(b: Battle, p: number, n: number): void
{
    const s = b.st[p];
    if (!n || !s) return;
    if (n > 0) n += pv(b, p, "coinPlus");                                     // 儲け話
    b.coinGain = b.coinGain ?? {};
    b.coinGain[p] = (b.coinGain[p] ?? 0) + n;
    if (n > 0) { const t = pstOf(s); t.coinUp = (t.coinUp ?? 0) + n; }
}
/** キャラの解放のための数え。操作のあとに、その人の記録（Member.tally）へ足す（コインと同じ。run.ts の settleTally） */
function addTally(b: Battle, p: number, k: CountKey, n = 1): void
{
    if (n <= 0) return;
    b.tally = b.tally ?? {};
    const t = b.tally[p] ?? {};
    t[k] = (t[k] ?? 0) + n;
    b.tally[p] = t;
}
/** 敵の体力の控え。あとで tallyKills に渡して、その間に倒れた敵の数を、倒した人の分に足す */
const foeHpList = (b: Battle): number[] => allFoes(b).map(i => foeHp(b, i).hp);
/** その間に増えて、そのまま倒れた敵（分かれたこけ玉など）も数える。逃げた敵・くっついて消えた敵（gone）は、倒していないので数えない */
const tallyKills = (b: Battle, p: number, was: readonly number[]): void => addTally(b, p, "kill", allFoes(b).filter(i => (was[i] ?? 1) > 0 && foeHp(b, i).hp <= 0 && !foeHp(b, i).gone).length);
/** この番の反撃を増やす */
function addCounter(b: Battle, p: number, n: number): void
{
    b.counter = b.counter ?? {};
    b.counter[p] = (b.counter[p] ?? 0) + n;
}
/** 倒れた。残った仲間のうち、弔いの力を持つ人は攻撃が増える */
function fall(b: Battle, p: number): void
{
    b.down.push(p);
    delete b.st[p]?.ail;                                                     // 大技の効果は、倒れたら消える
    for (const q of alive(b)) { const n = pv(b, q, "allyDownAtk"); if (n) addBonus(b, q, n); }
}
export function addBleed(b: Battle, p: number, i: number, x: Bleed): void
{
    const st = foeSt(b, i);
    st.bleed = st.bleed ?? [];
    st.bleed.push({ ...x, dmg: x.dmg + pv(b, p, "bleedDmg"), turns: x.turns + pv(b, p, "bleedTurns") });
    (b.dotBy ??= {})[i] = p;
}
export function addPoison(b: Battle, p: number, i: number, n: number): void
{
    const st = foeSt(b, i);
    st.poison = (st.poison ?? 0) + n + pv(b, p, "poisonPlus");
    (b.dotBy ??= {})[i] = p;
    addTally(b, p, "ailment");                                               // 毒を付けた回数（敵1体につき1回）
}
/** 召喚獣のダメージが当たった敵 i と、減った体力 n（敵の守りで、全部止まったら 0）。miss＝かわされた */
export interface PetHit { i: number; n: number; miss?: true }
const petHurt = (b: Battle, foes: readonly number[], n: number): PetHit[] => foes.map(i =>
{
    const left = foeHp(b, i).t?.dodge ?? 0, lost = hurtFoe(b, i, n, "pet");
    return { i, n: lost, ...((foeHp(b, i).t?.dodge ?? 0) < left ? { miss: true as const } : {}) };
});
/** 召喚獣が去るとき（番数が尽きた・4体目に押し出された・帰した）。還る魂の亡霊は、最後に敵みんなを攻撃する */
const farewell = (b: Battle, m: Summon): PetHit[] => (m.burst ? petHurt(b, liveFoes(b), m.burst) : []);
/** 召喚獣を呼ぶ（全部で3体まで。超えたら、いちばん古いものが去る） */
export function addSummon(b: Battle, p: number, x: SummonSpec): void
{
    const turns = x.turns >= 99 ? x.turns : x.turns + pv(b, p, "summonLong");
    b.summons = b.summons ?? [];
    b.summons.push({ name: x.name, a: x.a ?? 0, g: x.g ?? 0, h: x.h ?? 0, turns, owner: p, max: turns, ...(x.aoe ? { aoe: true } : {}), ...(x.pack ? { pack: x.pack } : {}), ...(x.poison ? { poison: x.poison } : {}), ...(x.burst ? { burst: x.burst } : {}), ...(x.ghost ? { ghost: true } : {}) });
    if (b.summons.length > 3) farewell(b, b.summons.shift() as Summon);
}
/** 亡霊を呼ぶ（1人のときの蘇生カードと、墓守の知恵）。亡霊のパッシブも、ここで働く */
function callGhost(b: Battle, p: number, x: { name: string; a: number; turns: number; n?: number; burst?: number }): void
{
    const t = pstOf(b.st[p] as PlayerBattle);
    for (let k = 0; k < (x.n ?? 1); k++) addSummon(b, p, { name: x.name, a: x.a, turns: x.turns, burst: x.burst, ghost: true });
    gainBlock(b, p, pv(b, p, "ghostBlock"));
    const more = Math.min(pv(b, p, "ghostAtk"), pv(b, p, "ghostAtkMax") - (t.ghostAtk ?? 0));
    if (more > 0) { t.ghostAtk = (t.ghostAtk ?? 0) + more; addBonus(b, p, more); }
}
const mySummons = (b: Battle, p: number): Summon[] => (b.summons ?? []).filter(m => m.owner === p);
/** 召喚獣の、いまの攻撃（ほかの召喚獣の分と、持ち主のパッシブを入れた数。画面にも、これを出す） */
export const summonAtk = (b: Battle, m: Summon): number => (m.a > 0 ? (m.a + (m.pack ?? 0) * Math.max(0, (b.summons?.length ?? 0) - 1) + pv(b, m.owner, "summonA")) * Math.max(1, pv(b, m.owner, "summonMult")) : 0);
/** 召喚獣の1回の行動：敵を攻撃し（狙いは e。無ければ、生きている最初の敵）、毒を付け、一番傷ついた人を回復する。守りは番の始まりに付くので、ここには入れない。返すのは、攻撃が当たった敵 */
function summonAct(b: Battle, m: Summon, e?: number): PetHit[]
{
    const hits = !defeated(b) && m.a > 0 ? petHurt(b, m.aoe ? liveFoes(b) : [pickFoe(b, e)], summonAtk(b, m)) : [];
    if (!defeated(b) && m.poison) addPoison(b, m.owner, pickFoe(b, e), m.poison);
    const up = alive(b);
    if (m.h > 0 && up.length > 0) healBy(b, m.owner, up.reduce((x, k) => ((b.hp[k] ?? 0) < (b.hp[x] ?? 0) ? k : x), up[0] as number), m.h);
    return hits;
}
/** 番の終わりの、召喚獣の番。1体ずつ行動し、番数が尽きた獣は去る。hits＝攻撃する獣ごとの、当たった敵（もう敵がいなければ空）、bye＝去るときのダメージ */
function petsAct(b: Battle): { hits: PetHit[][]; bye: PetHit[] }
{
    const hits: PetHit[][] = [];
    for (const m of b.summons ?? []) { const was = foeHpList(b), to = summonAct(b, m); tallyKills(b, m.owner, was); if (m.a > 0) hits.push(to); m.turns--; }
    const gone = (b.summons ?? []).filter(m => m.turns <= 0);
    if (b.summons) b.summons = b.summons.filter(m => m.turns > 0);
    return { hits, bye: gone.flatMap(m => { const was = foeHpList(b), hit = farewell(b, m); tallyKills(b, m.owner, was); return hit; }) };
}
/**
 * いま番が終わったら、召喚獣が、どの敵の体力をいくつ減らすか。won＝それで、敵がみんな倒れるか。
 * 画面が、霊の向かう先と数字を、このあと本当に起きるとおりに出すため（変更前は、画面が同じ計算を写していて、毒で先に倒れる敵や、去るときのダメージ、敵の守りや強みで減らなかった分が合わなかった）
 */
export function previewPets(b: Battle): { hits: PetHit[][]; bye: PetHit[]; won: boolean }
{
    const c = JSON.parse(JSON.stringify(b)) as Battle;
    foeDots(c);
    const { hits, bye } = petsAct(c);
    return { hits, bye, won: hits.some(l => l.length > 0) && defeated(c) };
}

/** 同じ戦いにいる人みんなの攻撃の＋（作戦会議）。あとから入った仲間にも効くように、そのつど数える */
const auraAtk = (b: Battle): number => b.ps.reduce((n, q) => n + pv(b, q, "auraAtk"), 0);

/** 戦いの中で増えた攻撃と守り（武器・防具・レリックで、はじめから付いている分は入れない。作戦会議の分は入れる） */
const grownAtk = (b: Battle, p: number): number => Math.max(0, (b.bonus?.[p]?.a ?? 0) - (b.st[p]?.pst?.a0 ?? 0) + auraAtk(b));
const grownDef = (b: Battle, p: number): number => Math.max(0, (b.bonus?.[p]?.g ?? 0) - (b.st[p]?.pst?.g0 ?? 0));

/** 追い打ち・追撃の強さ（体力が減るほど強く・2倍）。もとが0でも、体力の分だけは働く */
function followAtk(b: Battle, p: number, base: number): number
{
    const per = pv(b, p, "followLostPer");
    return (base + (per ? Math.floor(Math.max(0, maxHpIn(b, p) - (b.hp[p] ?? 0)) / per) : 0)) * Math.max(1, pv(b, p, "followMult"));
}
/** 仲間（1人のときは自分）が攻撃するたびに出る、この人の追撃の強さ。追撃が無い人は0。画面の札にも出す */
export function assistOf(b: Battle, p: number): number
{
    const o = b.st[p]?.pwx, n = (o?.assist ?? 0) + (o?.assistT ?? 0) + pv(b, p, "assist");
    return n > 0 ? followAtk(b, p, n) : 0;
}

/** 「手札が全部攻撃なら」のカード（剣の山）が、そのときに出す攻撃。強くした分も同じ割合で増える。ほかのカードは undefined */
export function allAttackOf(c: Card): number | undefined
{
    const def = effDef(c);
    return def?.allAttackA && (def.a ?? 0) > 0 ? Math.floor(c.a * def.allAttackA / (def.a as number)) : undefined;
}

/** 画面のカードに出す、いま出したときの数。a・g＝攻撃・守り（武器・防具などの＋は入れない。画面が足す）、rev＝反転回復のダメージ（敵ごとに違う刻印と毒の分は入れない）、heal＝回復カードの回復の増え方、pct＝運まかせの成功率（運まかせでなければ、無い） */
export interface CardNow { a: number; g: number; rev: number; heal: HealUp; pct?: number }
/** カード c を、いま出したときの数。画面のカードに出す数を、実際とそろえるため。hand＝そのときの手札（c も入れる）。合成のできあがり（まだ手札に無いカード）にも使う */
export function cardNow(b0: Battle, p: number, c: Card, hand: readonly Card[]): CardNow
{
    const b = asPlayed(b0, p), d = effDef(c), heal = healUp(b, p, d);
    return { a: attackNow(b, p, c, hand), g: c.g + countGuard(b, p, c, d), rev: revOf(b, p, d) * heal.times, heal, ...(d?.gamble ? { pct: chanceNow(b, p, c) } : {}) };
}
/** 次の運まかせの1回だけ、成功率に足す数（％）。幸運の鈴など＋二度目の正直（はずれたあと）。画面の札にも出す */
export const nextLuckOf = (b: Battle, p: number): number => { const t = b.st[p]?.pst; return (t?.luckNext ?? 0) + (t?.missed ? pv(b, p, "missLuck") : 0); };
/**
 * 運まかせのカード c の、いまの成功率（％。運まかせでなければ100）。実際に振るときも、画面に出すときも、これを使う（変更前は、上乗せがどこにも出ず、カードには、もとの数しか書いていなかった）。
 * sure＝必ず成功するパッシブ（必中の一撃）が効くか。構えている間は、画面にも100と出す
 */
export function chanceNow(b: Battle, p: number, c: Card, sure = b.st[p]?.pst?.arm.includes("actHit") ?? false): number
{
    const d = effDef(c), t = b.st[p]?.pst, v = (k: PassiveFx): number => pv(b, p, k);
    if (!d?.gamble || sure) return 100;
    const low = isLow(b, p), base = d.gamble.pct + (low ? d.lowPct ?? 0 : 0) + (d.growPct ?? 0) * c.n + (d.pctPerMiss ?? 0) * (t?.missN ?? 0);
    return Math.max(0, Math.min(LUCK_CAP + v("luckCap"), base + luckOf(b, p) + nextLuckOf(b, p) + (low ? v("lowLuck") : 0)));
}
/**
 * 手札にある、捨て札から戻すカード（弔いの静けさ）を、いま出したら、手札に戻ってくるカード（戻る順）。name＝そのカードの名前。持っていなければ null。
 * 手札の上限で入りきらない分は、戻らない（変更前は、画面が枚数だけで数えていて、手札がいっぱいに近いと、戻らないカードまで書いていた）
 */
export function backCards(b: Battle, p: number): { name: string; cards: Card[] } | null
{
    const s = b.st[p], d = (s?.hand ?? []).map(c => effDef(c)).reduce<CardDef | undefined>((x, y) => ((y?.fromDisc ?? 0) > (x?.fromDisc ?? 0) ? y : x), undefined);
    if (!s || !d?.fromDisc) return null;
    const n = Math.min(d.fromDisc, s.disc.length, P.handMax - (s.hand.length - 1));      // 出したカードの分は、手札が空く
    return { name: d.name, cards: s.disc.slice(s.disc.length - Math.max(0, n)).reverse() };
}
/** 回復カード d の回復が、いくつ増えて、何倍になるか。d を省くと、いつも増える分だけ（まだ手札に無いカードの一覧のため） */
export function healUp(b: Battle, p: number, d?: CardDef): HealUp
{
    const s = b.st[p];
    return { plus: passiveSum(s?.pas, "healPlus"), times: isHealCard(d) && s?.pst?.arm.includes("actHeal2") ? 2 : 1 };
}
/** カードを出した瞬間の状態。やけどの間と、かがり火の巨像の燃える床では、効果の前に体力が減り、体力で強くなるカードの攻撃や成功率が変わる。手札の数もそうなるように、先に減らした写しで数える */
function asPlayed(b: Battle, p: number): Battle
{
    const burn = (b.st[p]?.ail?.burn ?? 0) + floorHurt(b);
    if (!burn) return b;
    const c = JSON.parse(JSON.stringify(b)) as Battle;
    loseHp(c, p, burn);
    return c;
}
/** 手札の i 枚目の、いま出したときの攻撃 */
export const handAttack = (b: Battle, p: number, i: number): number => { const hand = b.st[p]?.hand ?? [], c = hand[i]; return c ? attackNow(asPlayed(b, p), p, c, hand) : 0; };
function attackNow(b: Battle, p: number, c: Card, hand: readonly Card[]): number
{
    const s = b.st[p], d = effDef(c);
    if (!s || !isAttack(c)) return 0;
    const guard = guardsFirst(d) && c.g > 0 && !s.noBlock ? guardOf(s, c.g + countGuard(b, p, c, d) + grdBonus(b, p) + (d?.growG ?? 0) * c.n) : 0;      // 盾撃ちなど：このカードで得る守りも足してから殴る
    const bo = atkBonus(b, p), h = hitBase(b, p, c, d, hand, s.block + guard, chanceNow(b, p, c), hitsOf(b, p, c, d ?? {}, hand, s.energy), (s.played ?? 0) === 0);
    if (d?.xSum) h.flat = c.a + bo;                                          // 星降ろし：文が「使った1につき」なので、1つ分の数を出す。1回しか足さない分（ためた力・次の攻撃の＋）は入れず、倍率だけかける
    return hitDamage(h) - bo;                                                // 攻撃の＋は、画面が足す
}
/** 守りの数で殴る・守りが要るカードか。先に守りを得てから殴る */
const guardsFirst = (d: Partial<CardDef> | undefined): boolean => !!d?.blockAtk || !!d?.needBlock;
/** 反撃か受け流しを得ている番に、強くなるカード（先の先）で、いま、そうなっているか */
const stands = (b: Battle, p: number, d: Partial<CardDef>): boolean => !!d.ifStance && ((b.counter?.[p] ?? 0) > 0 || parries(b, p));
/** 当てる回数。hand＝手札（c が入っていても、いなくてもよい）、x＝X のカードで使うエネルギー */
function hitsOf(b: Battle, p: number, c: Card, d: Partial<CardDef>, hand: readonly Card[], x: number): number
{
    const v = (k: PassiveFx): number => passiveSum(b.st[p]?.pas, k), rest = hand.filter(h => h !== c);
    let n = d.hpHits ? Math.max(0, (b.hp[p] ?? 0) - 1) : d.discardHits ? rest.length : d.untilMiss ? d.untilMiss
        : (d.xHits && !d.xSum ? d.xHits * x : d.hits ?? 1) + (d.handHits ?? 0) * rest.filter(isAttack).length + (d.growHits ?? 0) * c.n + (stands(b, p, d) ? d.ifStance?.hits ?? 0 : 0);
    if (!isAttack(c)) return n;
    if (c.n > 0 || d.mergeOnly) n += v("mergedHits");
    return n >= 2 ? n + v("multiHits") : n;
}
/**
 * 1回当てるときの、敵によらない分。flat＝足す数の合計、times＝倍率、rates＝％の倍率（端数は、1つかけるたびに四捨五入）。
 * 実際のダメージと、手札に出す数の、両方がこれを使う（変更前は別々の式で、手札の数に入っていない物があった。豹変や連勝の勢いでは、カードに 60 と出て、150 当たっていた）。
 * 入らないのは、敵ごとに違う分（毒・出血・とどめ など）と、強運のような、出してみないと分からない分
 */
interface HitBase { flat: number; times: number; rates: number[] }
function hitBase(b: Battle, p: number, c: Card, d: CardDef | undefined, hand: readonly Card[], block: number, pct: number, hits: number, first: boolean): HitBase
{
    const s = b.st[p] as PlayerBattle, t = s.pst, px = s.pwx, v = (k: PassiveFx): number => passiveSum(s.pas, k), low = isLow(b, p);
    const rel = (s.charge ?? 0) * (d?.chargeMult ?? 1), rates: number[] = [];                          // rel＝ためた力
    if (rel && v("chargeDmg")) rates.push(v("chargeDmg"));
    if (d?.gamble && v("luckDmg") && pct >= v("luckDmgMin")) rates.push(100 + v("luckDmg"));           // 大道芸
    if (d?.gamble && v("lowLuckDmg") && low) rates.push(100 + v("lowLuckDmg"));                        // 豹変
    if (isBetCard(d) && v("betDmg")) rates.push(100 + v("betDmg"));                                    // 大胆
    const own = c.a + (d?.blockAtk ? Math.floor(block * d.blockAtk) : 0) + countAttack(b, p, c, d, hand, block);
    return {
        flat: (hand.every(isAttack) ? allAttackOf(c) ?? own : own) + atkBonus(b, p) + (d?.growA ?? 0) * c.n + rel + (px?.nextAtk ?? 0) + (t?.rage ?? 0)
            + (px?.gAtk && block >= px.gAtk.min ? px.gAtk.a : 0) + (hits >= 2 ? v("multiAtk") : 0) + (d?.gamble ? Math.min(v("streakMax"), v("streakAtk") * (t?.streak ?? 0)) : 0),
        times: (d?.lowHpMult && low ? d.lowHpMult : 1) * (d?.firstMult && first ? d.firstMult : 1) * (d?.ifParried && t?.parN ? d.ifParried : 1)      // 瀕死の一撃・先手必勝・残心の太刀
            * (px?.nextMult || 1) * (s.dbl || 1) * (v("quarterMult") && (b.hp[p] ?? 0) * 4 <= maxHpIn(b, p) ? v("quarterMult") : 1),                 // 勝てば倍・狂戦士の咆哮・修羅
        rates
    };
}
/** 1回分のダメージ。more＝敵ごとに違う足し算、mult＝敵ごとに違う倍率 */
function hitDamage(h: HitBase, more = 0, mult = 1): number
{
    let n = h.flat + more;
    if (n <= 0) return n;
    n *= mult * h.times;
    for (const r of h.rates) n = Math.floor((n * r + 50) / 100);
    return n;
}
/**
 * 数えたことで強くなる分：恨みの一撃＝敵に返したダメージ、守りの槍＝かばった回数、勝負どころ＝出したバフカードの数、合わせ技＝この番の追い打ちと追撃、
 * 采配の一突き＝戦いの間に増えた攻撃（1倍の分は atkBonus にもう入っているので、ここでは残りだけ）、
 * あふれる光＝回復した量の合計、光の槍＝この番に回復したか、墓掘りの一撃＝捨て札の数、灯の一打＝手札に「1戦1回」のカードがあるか、
 * 獣の咆哮＝召喚獣の数、弔いの刃＝倒れた仲間か亡霊がいるか（1人の戦いでも働くように、亡霊も数える）、
 * 笑いの大トリ＝成功率の上乗せ、金貨の嵐＝この戦いで増やしたコイン、倍プッシュ＝直前の運まかせが当たっているか（2倍になるのは、カードの数だけ。武器などの＋は1回分）、
 * 猛攻＝手札のほかの攻撃、盾の嵐＝手札のほかの守りカード、死の舞踏・背水の陣＝失った体力、守りなき刃＝守りが0か、隙を突く＝この番、もうだれかが攻撃しているか、鈍い目覚め＝体力を減らすカードを出した回数。
 * hand＝手札（c が入っていても、いなくてもよい）、block＝殴るときの守り
 */
function countAttack(b: Battle, p: number, c: Card, d: CardDef | undefined, hand: readonly Card[], block: number): number
{
    const s = b.st[p], t = s?.pst, rest = hand.filter(h => h !== c);
    return (d?.scaleHand ?? 0) * rest.filter(isAttack).length + (d?.perHandGuard ?? 0) * rest.filter(h => h.g > 0).length + (d?.lostHpAdd ?? 0) * Math.max(0, maxHpIn(b, p) - (b.hp[p] ?? 0))
        + (d?.noBlockBonus && block === 0 ? d.noBlockBonus : 0) + (d?.afterAlly && b.atkd?.length ? d.afterAlly : 0) + (d?.perHurt ?? 0) * (t?.hurtN ?? 0) + Math.min(d?.healSum ?? 0, t?.healSum ?? 0) + (d?.ifHealed && t?.healT ? d.ifHealed : 0) + (d?.perDisc ? Math.floor(discN(s, c) / d.perDisc.n) * d.perDisc.a : 0)
        + (d?.ifOnceHand && hand.some(h => effDef(h)?.once) ? d.ifOnceHand : 0) + Math.floor((t?.back ?? 0) * (d?.backPct ?? 0) / 100) + (d?.perTaunt ?? 0) * (t?.tauntN ?? 0) + (d?.perBuff ?? 0) * (t?.bufN ?? 0) + (d?.followSum && !d.followEach ? t?.fol ?? 0 : 0)
        + (d?.perSummon ?? 0) * (b.summons?.length ?? 0) + (d?.ifDown && (b.down.some(q => q !== p) || b.summons?.some(m => m.ghost)) ? d.ifDown : 0) + (d?.buffMult ? (d.buffMult - 1) * grownAtk(b, p) : 0)
        + Math.floor(luckOf(b, p) * (d?.aByLuck ?? 0) / 100) + (d?.coinSum ? Math.min(d.coinSum.max, d.coinSum.per * (t?.coinUp ?? 0)) : 0) + (d?.ifHitMult && t?.streak ? (d.ifHitMult - 1) * c.a : 0);
}

/** 捨て札の数。画面と同じに、この番に出したカードも数える（c＝いま出しているカード。自分の分は入れない。入れると、手札に出ていた数と、当たる数が変わる） */
const discN = (s: PlayerBattle | undefined, c: Card): number => (s ? s.disc.length + (s.spent?.length ?? 0) - (s.spent?.includes(c) ? 1 : 0) : 0);
/** 数えたことで増える守り：手向けの花＝この戦いで使った「1戦1回」のカードの数、玉乗り＝成功率の上乗せ、堅い一手＝直前の運まかせがはずれているか（2倍になるのは、カードの数だけ） */
function countGuard(b: Battle, p: number, c: Card, d: CardDef | undefined): number
{
    const t = b.st[p]?.pst;
    return (d?.guardPerOnce ? Math.min(d.guardPerOnce.max, d.guardPerOnce.g * (t?.onceN ?? 0)) : 0) + (d?.gByLuck ? Math.floor(luckOf(b, p) / d.gByLuck.per) * d.gByLuck.g : 0)
        + (d?.ifMissedG && t?.missed ? (d.ifMissedG - 1) * c.g : 0);
}

/** 帰して薬にする召喚獣：自分の獣のうち、残り番数が一番少ないもの（獣に薬を） */
const leaver = (b: Battle, p: number): Summon | undefined => mySummons(b, p).reduce<Summon | undefined>((x, y) => (x && x.turns <= y.turns ? x : y), undefined);
/** 反転回復のカードの、いまのダメージ（使った「1戦1回」のカードの数と、帰す獣の攻撃を入れた数。敵ごとに違う刻印と毒の分は入れない）。反転回復でなければ 0 */
function revOf(b: Battle, p: number, d: Partial<CardDef> | undefined): number
{
    const m = d?.sendSummon ? leaver(b, p) : undefined;
    return (d?.revHeal ?? 0) + (d?.revPerOnce ?? 0) * (b.st[p]?.pst?.onceN ?? 0) + (m ? summonAtk(b, m) * (d?.sendSummon ?? 0) : 0);
}

/** 攻撃カードに、いつも足される数（武器・強化・パッシブ）。カードの絵にも、この数を足して出す */
export function atkBonus(b: Battle, p: number): number
{
    let n = (b.bonus?.[p]?.a ?? 0) + auraAtk(b);
    const s = b.st[p], t = s?.pst;
    if (s?.pwx?.lowAtk && isLow(b, p)) n += s.pwx.lowAtk;                        // 装備：体力が半分以下なら
    if (!s || !t || !s.pas?.length) return n;
    const v = (k: PassiveFx): number => passiveSum(s.pas, k), hp = b.hp[p] ?? 0;
    n += v("battleAtk") + Math.min(v("rampMax"), v("rampAtk") * t.atkAll) + Math.min(v("lostAtkMax"), t.lost) + v("summonSelfAtk") * mySummons(b, p).length;
    n += v("chainAtkMax") ? Math.min(v("chainAtkMax"), v("chainAtk") * t.atk) : v("chainAtk") * t.atk;
    if (hp * 2 <= maxHpIn(b, p)) n += v("lowAtk");
    if (v("carryAtk") && t.carried >= v("carryAtkMin")) n += v("carryAtk");
    if (t.last === "g") n += v("altPlus");                                       // ひょうきん：守りの次の攻撃
    if (v("coinAtkPer")) n += Math.min(v("coinAtkMax"), Math.floor(coinNow(b, p) / v("coinAtkPer")));
    return n;
}
/** 守りカードに、いつも足される数 */
export function grdBonus(b: Battle, p: number): number
{
    const g = b.bonus?.[p]?.g ?? 0, half = pv(b, p, "atkToDef");
    return g + pv(b, p, "defCardG") + (b.st[p]?.pst?.last === "a" ? pv(b, p, "altPlus") : 0) + (half ? Math.floor(grownAtk(b, p) * half / 100) : 0);
}
/** 次の攻撃1回だけに足される数（ためた力・受けたダメージの分も入れる）。画面に出す */
export const nextAtkOf = (b: Battle, p: number): number => { const s = b.st[p]; return s ? (s.pwx?.nextAtk ?? 0) + (s.charge ?? 0) + (s.pst?.rage ?? 0) : 0; };

/**
 * そのカードを出すのに要る、いまのエネルギー（パッシブで減った分も入れる）。画面にも、この数を出す。
 * X のカードは、残りの全部。コストが下がるパッシブがあると、その分が手もとに残る（当たる回数は減らない）
 */
export function cardCost(b: Battle, p: number, c: Card, noArm = false): number
{
    const s = b.st[p], d = effDef(c), base = d?.xHits ? s?.energy ?? 0 : d?.cost ?? 1;
    if (!s) return base;
    if (s.free) return 0;
    const t = s.pst;
    if (!t) return base;
    if (t.free1) return 0;
    if (!noArm && t.arm.includes("actFree")) return 0;
    const v = (k: PassiveFx): number => passiveSum(s.pas, k);
    let n = base;
    if (t.atk === 0 && s.pas?.length && isAttack(c)) n -= v("firstAtkCost") + (s.block >= v("guardCostMin") ? v("guardCost") : 0);
    if (t.skillLess && cardKind(c) === "skill") n -= t.skillLess;                                    // すり足
    if (isBuffCard(d)) n -= (t.buf === 0 ? v("firstBuffCost") : 0) + (t.buffLess ?? 0);               // 軍配・指揮棒
    if (isStatusCard(d)) n -= v("statusCost");
    if (t.onceLess && d?.once) n -= t.onceLess;                                                       // 育つ祈り
    if (t.healFree && isHealCard(d)) n = 0;                                                           // 呪いの囁き
    n = Math.max(0, n - (isHealCard(d) ? v("healCost") : 0) - Math.max(isReviveCard(d) ? v("reviveCost") : 0, d?.once ? v("onceCost") : 0));      // 祈りの手・静かな手（「1戦1回」の蘇生カードを、2回は下げない）
    return Math.max(0, n - (isBetCard(d) ? v("betCost") : 0));                                        // 眼鏡の奥（変更前は最低1。体力を賭けるカードは、ほとんどがコスト1なので、効く相手がいなかった）
}

/**
 * 次の1枚だけコストが下がる効果（すり足・指揮棒・育つ祈り・呪いの囁き）のうち、このカードで使った物を消す（呪いの囁きは、合成すると2枚・3枚ぶんになるので、1枚ぶんだけ減らす）。cost＝構えたパッシブが無いときのコスト。
 * 無くてもコストが同じなら、使ったことにしない（もとからコスト0のカードや、ほかの効果で0になったカードで、損をさせないため）
 */
function spendLess(b: Battle, p: number, c: Card, cost: number): void
{
    const t = b.st[p]?.pst, keep: ["skillLess" | "buffLess" | "onceLess" | "healFree", number][] = [];
    if (!t) return;
    for (const k of ["skillLess", "buffLess", "onceLess", "healFree"] as const)
    {
        const n = t[k];
        if (!n) continue;
        delete t[k];
        if (cardCost(b, p, c, true) <= cost) keep.push([k, n]);                    // 消したまま次を見る（2つとも効いているときに、両方とも「使っていない」にならないように）
        else if (k === "healFree" && n > 1) keep.push([k, n - 1]);                 // これだけは枚数なので、1枚分だけ減らす
    }
    for (const [k, n] of keep) t[k] = n;
}

/** いま出せない理由（出せるなら空）。X のカードは、エネルギーが1つも無いと1回も当たらないので、出せないことにする（カードを無駄にしないように） */
export function payLack(b: Battle, p: number, c: Card): string
{
    const s = b.st[p], d = effDef(c);
    if (!s || s.energy < cardCost(b, p, c) || (d?.xHits && s.energy <= 0)) return "エネルギーが足りない";
    if (d?.hpHits && (b.hp[p] ?? 0) <= 1) return "体力が1しかないと、出せない";
    if ((d?.revive || d?.reviveAll) && revivable(b, p).length === 0 && !ghostOf(b, p, d) && !d.noneHurt) return "いま起こせる仲間がいない";      // 1人なら、代わりに亡霊を呼ぶ。命の献上は、代わりに守りを得る
    if (d?.payLuck && luckOf(b, p) < d.payLuck) return "成功率の上乗せが" + d.payLuck + "％ないと、出せない";
    if (d?.payCoin && coinNow(b, p) < d.payCoin) return economy.currency + "が" + d.payCoin + "ないと、出せない";
    if (d?.discardHits && s.hand.length <= 1) return "捨てる手札がないと、出せない";
    return d?.payBlock && s.block < d.payBlock ? "守りが" + d.payBlock + "ないと、出せない" : "";
}
/** エネルギーと、カードに要る守りが足りて、出せるか */
export const canPay = (b: Battle, p: number, c: Card): boolean => payLack(b, p, c) === "";

/**
 * 戦いに入る。途中から入る人も同じ。pas は選んだパッシブ、coin は持っているコイン（コインで強くなるパッシブのため）。
 * 途中参加の人は、いまの番では何もせず（done = true）、次の番の始まりに手札が配られる。
 */
export function joinBattle(b: Battle, p: number, deck: readonly Card[], rng: Rng, hp: number = P.hp, pas: readonly string[] = [], coin = 0): void
{
    if (!b.ps.includes(p)) b.ps.push(p);
    b.hp[p] = hp;
    b.st[p] = { draw: rng.shuffle(deck.map(c => ({ ...c }))), disc: [], hand: [], energy: P.energy, block: 0, done: b.turn > 0 };
    if (pas.length) { const s = b.st[p] as PlayerBattle, g0 = b.bonus?.[p]?.g ?? 0; s.pas = [...pas]; s.pst = { ...newPst(b.bonus?.[p]?.a ?? 0, coin), ...(g0 ? { g0 } : {}) }; }
}

/** この番、どれかの敵が、その敵のいちばん強い攻撃をしてくるか（しびれて動けない敵は数えない）。強さが番ごとに変わる敵（行動が1種類）は、大技になった番 */
const bigHitNow = (b: Battle): boolean => liveFoes(b).some(i =>
{
    const { pat, t } = foeHp(b, i), now = (pat[stepOf(b, i)] as [number, Target])[0], acts = actsOf(b, i);
    return t && pat.length === 1 ? acts.some(a => a.big && a.dmg > 0) : (acts[0]?.dmg ?? 0) > 0 && now === Math.max(...pat.map(x => x[0]));
});

/** p が、この番の敵の攻撃を受け流すか */
const parries = (b: Battle, p: number): boolean => !!b.parry?.includes(p);
/** p が、この番の敵の攻撃を受け流すようにする。turns＝いくつの番つづくか（この番も数える） */
function addParry(b: Battle, p: number, turns = 1): void
{
    b.parry = b.parry ?? [];
    if (!b.parry.includes(p)) b.parry.push(p);
    if (turns <= 1) return;
    const t = pstOf(b.st[p] as PlayerBattle);
    t.parryTurns = Math.max(t.parryTurns ?? 0, turns - 1);
}

/** p に来るこの番の攻撃が、同じ敵の前の番の攻撃と同じ強さか（見切り） */
const sameHitOn = (b: Battle, p: number): boolean => b.turn > 1 && liveFoes(b).some(i =>
{
    const { pat, lateAt, t } = foeHp(b, i), now = stepOf(b, i), was = lateAt === b.turn ? now : (now + pat.length - 1) % pat.length, it = intentOf(b, i);      // 大技を延ばした番は、前の番と同じ行動
    return it.dmg > 0 && it.victims.includes(p) && (t?.did === undefined ? (pat[now] as [number, Target])[0] === (pat[was] as [number, Target])[0] : it.dmg * it.n === t.did);      // 強みのある敵は、出した数を覚えている
});

/** その人の最初の番にだけ起きるパッシブ（体力を払う・敵に毒や出血・最初からいる召喚獣・コイン投げなど） */
function openPassives(b: Battle, p: number, rng: Rng): void
{
    const v = (k: PassiveFx): number => pv(b, p, k);
    if (v("startHurt")) loseHp(b, p, v("startHurt"));
    addLuck(b, p, v("startLuck"));
    if (v("startParry")) addParry(b, p);
    for (const i of liveFoes(b))
    {
        if (v("startPoison")) addPoison(b, p, i, v("startPoison"));
        if (v("startWeak")) { const st = foeSt(b, i); st.weak = Math.max(st.weak ?? 0, v("startWeak")); addTally(b, p, "ailment"); }
        if (v("startBleedDmg")) addBleed(b, p, i, { dmg: v("startBleedDmg"), turns: v("startBleedTurns") });
    }
    for (let k = 0; k < v("startSummon"); k++) addSummon(b, p, PUP);
    if (v("startGhost") && b.ps.length <= 1) callGhost(b, p, { ...SPIRIT, n: v("startGhost") });      // 1人で戦うときだけ（ボス戦では、b.ps に全員が入ってから、最初の番が始まる）
    if (v("flipAtk"))                                                        // 先手の賭け：コイン投げ。どちらが出ても得をする
    {
        const t = pstOf(b.st[p] as PlayerBattle);
        t.flip = rng.int(100) < 50 ? "atk" : "def";
        if (t.flip === "atk") addBonus(b, p, v("flipAtk")); else gainBlock(b, p, v("flipBlock"));
    }
}

/**
 * 装備とレリックの効果を、その人に付ける。joinBattle のすぐあと、最初の番が配られる前に1回だけ呼ぶ。
 * 途中参加の人にも同じように効くように、「最初の番だけ」の分は first に置き、その人の最初の番（beginRound）で使う。
 * 毒・獣・失う体力は、パッシブと同じ道具（addPoison など）を通す。「付ける毒＋」「獣の番数＋」「失った体力だけ攻撃＋」などが、装備の分にも効くように。
 */
export function equipPerks(b: Battle, p: number, k: PerkSum): void
{
    const s = b.st[p];
    if (!s) return;
    if (k.startBlock || k.firstDraw || k.firstEnergy) s.first = { g: k.startBlock, draw: k.firstDraw, e: k.firstEnergy };      // エネルギーは nextEnergy に入れない（「前の番から来たエネルギー」に数えられてしまうので）
    if (k.charge) s.charge = (s.charge ?? 0) + k.charge;
    if (k.splash) s.splash = k.splash;
    if (k.bleed.dmg) s.pwBleed = { dmg: k.bleed.dmg, turns: k.bleed.turns };
    const px: Pwx = {};
    if (k.lowHpAtk) px.lowAtk = k.lowHpAtk;
    if (k.endAtk) px.endAtk = k.endAtk;
    if (k.assist) px.assist = k.assist;
    if (k.counter) px.counter = k.counter;
    if (k.cut) px.cut = k.cut;
    if (k.regen) px.regen = k.regen;
    if (k.last) px.last = true;
    if (k.healDmg) px.healDmg = k.healDmg;
    if (Object.keys(px).length) s.pwx = px;
    if (k.gAll) b.gAll = (b.gAll ?? 0) + k.gAll;
    addLuck(b, p, k.luck);
    if (k.wager && isUp(b, p)) loseHp(b, p, k.wager);
    if (k.startPoison) for (const i of liveFoes(b)) addPoison(b, p, i, k.startPoison);
    if (k.summon.a && (b.summons?.length ?? 0) < 3) addSummon(b, p, k.summon);   // 3体いるときは、カードで呼んだ獣を追い出さない
}

/** 新しい番を始める（手札を配り、エネルギーを戻し、守りを消す）。まだ入っていない人は入れる */
export function beginRound(b: Battle, rng: Rng, decks: Record<number, readonly Card[]>, hps: Record<number, number> = {}): void
{
    b.turn++;
    const was: Record<number, number> = {};                                                                  // 前の番の守り。先に消しておく（守りの数を見て行動を変える敵が、古い守りで決めないように）
    for (const p of b.ps) { const s = b.st[p]; if (s && isUp(b, p)) { was[p] = s.block; s.block = 0; } }
    foesBegin(b);
    spreadSkills(b);
    delete b.taunt; delete b.counter; delete b.counterAll; delete b.parry; delete b.parryVuln; delete b.mult; delete b.parryRet; delete b.atkd;
    if (b.half && --b.half <= 0) delete b.half;
    // 合成した見切り・庇い流しなどは、次の番からも続く。だれの番の始まりより先に決める（先に決めないと、もう受け流しなのに、パッシブの「見切り」が使われてしまう）。
    // 倒れている間も、残りの番は減る（減らさないと、起こしてもらったあとに、カードの文より長く続く）
    for (const p of b.ps)
    {
        const t = b.st[p]?.pst;
        if (!t) continue;
        if (t.parryTurns) { if (isUp(b, p)) addParry(b, p); if (--t.parryTurns <= 0) delete t.parryTurns; }
        if (t.tauntTurns) { if (isUp(b, p)) b.taunt = p; if (--t.tauntTurns <= 0) delete t.tauntTurns; }
    }
    for (let i = 0; i < foeCount(b); i++) { const st = foeSt(b, i); if (st.vulnNext || st.vuln) { st.vuln = st.vulnNext ?? 0; st.vulnNext = 0; } }
    for (const p of b.ps)
    {
        if (!b.st[p]) joinBattle(b, p, decks[p] ?? [], rng, hps[p] ?? P.hp);
        const s = b.st[p] as PlayerBattle;
        if (!isUp(b, p)) { s.done = true; if (s.pst) s.energy = 0; continue; }
        const t = pstOf(s), v = (k: PassiveFx): number => passiveSum(s.pas, k);
        t.turn++;
        const first = t.turn === 1, eq: FirstTurn = s.first ?? { g: 0, draw: 0, e: 0 };                     // eq＝その人の最初の番だけの効果（装備・レリック・イベント）
        delete s.first;
        const carry = first ? 0 : Math.min(passiveMax(s.pas, "carryEnergy"), Math.max(0, s.energy));     // 余ったエネルギー（貯め上手）
        const rest = Math.max(0, (was[p] ?? 0) - t.soak), left = t.keepG ? rest : Math.floor(rest * v("carryBlock") / 100);      // 余った守り（城壁なら全部、受け継ぐ盾なら一部が、次の番へ）
        const rooted = !first && rest > 0 ? s.pwx?.blockEnergy ?? 0 : 0;                                  // 根を張る
        t.carried = carry + Math.max(0, s.nextEnergy ?? 0);
        t.atk = 0; t.buf = 0; t.tu = []; t.soak = 0; delete t.n; delete t.grd; delete t.free1; delete t.last; delete t.guardPct; delete t.skillLess; delete t.calm; delete t.keepG;
        delete t.skl; delete t.buffLess; delete t.hitPoison; delete t.atkGuard; delete t.fol; delete t.folDraw; delete t.echoed;
        delete t.healT; delete t.healDraw; delete t.healG; delete t.healFree; delete t.onceLess; delete t.reroll;
        // 引く分は、敵の大技「よろけ」と、つかまれている分（のど蛙など）
        s.energy = Math.max(0, P.energy + (s.nextEnergy ?? 0) + (s.powerEnergy ?? 0) + carry + (first ? v("firstEnergy") : v("lateEnergy")) + eq.e + rooted - (s.ail?.daze ?? 0) - grabCost(b, p)); s.nextEnergy = 0; s.block = 0; s.done = false; s.dbl = 0; if (s.pwx) { s.pwx.cutUsed = false; s.pwx.assistT = 0; if (s.pwx.counter) addCounter(b, p, s.pwx.counter); } s.free = false; s.noBlock = !first && v("lateNoBlock") > 0;
        if (first) openPassives(b, p, rng);
        if (v("freeFirstPct") && rng.int(100) < v("freeFirstPct")) t.free1 = true;
        if (!first && !parries(b, p) && sameHitOn(b, p) && onceFight(b, p, "readParry")) addParry(b, p);   // 見切り：番の始まりに受け流しになる（守りの代わりに攻撃を選べるように、先に見せる）
        if (eq.c) addCounter(b, p, eq.c);
        if (v("turnCounter")) addCounter(b, p, v("turnCounter"));
        if (v("turnPoison")) for (const i of liveFoes(b)) addPoison(b, p, i, v("turnPoison"));                // 毒の連鎖
        if (v("regen")) healBy(b, p, p, v("regen"));
        gainBlock(b, p, (b.gAll ?? 0) + eq.g + left + (first ? v("startBlock") : 0) + (v("bigHitBlock") && bigHitNow(b) ? v("bigHitBlock") : 0) + t.nextBlock
            + Math.floor(Math.max(0, maxHpIn(b, p) - (b.hp[p] ?? 0)) * v("lostBlock") / 100)
            + (mySummons(b, p).length > 0 ? v("summonBlock") : 0)
            + (v("coinBlockPer") ? Math.min(v("coinBlockMax"), Math.floor(coinNow(b, p) / v("coinBlockPer"))) : 0));
        t.nextBlock = 0;
        if (s.held) { for (const c of s.held) (s.hand.length < P.handMax ? s.hand : s.disc).push(c); delete s.held; }      // 当たった「大当たり」などが戻る。引く前に入れるので、引いた枚数は減らない
        drawN(s, Math.max(0, P.hand + v("turnDraw") + (first ? v("firstDraw") : 0) + eq.draw + t.nextDraw - (s.ail?.snare ?? 0)), rng);     // 引く分は「からめ取り」
        t.nextDraw = 0;
    }
    for (const p of b.ps)                                                                                   // 召喚獣の守り・灯守りの誓い・獣と共に
    {
        const px = (b.st[p] as PlayerBattle).pwx;
        if (px && isUp(b, p)) { addLuck(b, p, px.luckEach ?? 0); addCoin(b, p, px.coinEach ?? 0); }
        if (!px || !isUp(b, p)) continue;
        if (px.rampAtk) { loseHp(b, p, px.rampHurt ?? 0); addBonus(b, p, px.rampAtk); }                       // 修羅道
        if (px.allyRamp) for (const q of alive(b)) addBonus(b, q, px.allyRamp);                               // 軍旗
        for (const q of alive(b))
        {
            if (px.regen) healBy(b, p, q, px.regen);
            if (px.summonG) gainBlock(b, q, px.summonG * (b.summons?.length ?? 0), p);
        }
    }
    for (const sm of b.summons ?? []) if (sm.g > 0) for (const q of alive(b)) gainBlock(b, q, sm.g, sm.owner);
    foesDealt(b, rng, p => drawN(b.st[p] as PlayerBattle, 1, rng));
}

/**
 * 大技が同じ番に重ならないようにする。重なったら1体だけが出し、ほかは直前の行動をもう1回して、次の番へ延ばす。
 * 始まりをずらすだけでは、並びの長さが敵ごとに違うので、いつか重なる。だから番の始めに毎回見る。
 * 出すのは、いちばん多く延ばされてきた敵（同じなら前の敵）。いつも前の敵からにすると、ずっと大技を出せない敵が出る。
 * ボスは、決まった順をくずさないように、いつも先に出す（行動が1種類のボスも。下の calm にはしない）。
 * 行動が1種類で、強さだけが変わる敵は、延ばしても同じことをする。だから、ほかの敵が大技を出す番は、大技ではない、ふつうの攻撃にする（calm。数字は、そのまま）
 */
function spreadSkills(b: Battle): void
{
    const big = liveFoes(b).filter(i => skillNow(b, i) !== null);
    if (big.length < 2) return;
    const flat = (i: number): boolean => foeHp(b, i).t !== undefined && foeHp(b, i).pat.length === 1 && !(b.kind === "boss" && i === 0), late = (i: number): number => foeHp(b, i).late ?? 0;
    const want = big.filter(i => !flat(i)), grown = big.filter(flat);
    const first = want.length === 0 ? grown[b.turn % grown.length] : b.kind === "boss" && want.includes(0) ? 0 : want.reduce((a, i) => (late(i) > late(a) ? i : a));
    for (const i of want) if (i !== first) { const f = foeHp(b, i); f.late = late(i) + 1; f.lateAt = b.turn; }
    for (const i of grown) if (i !== first) (foeHp(b, i).t as FoeState).calm = b.turn;
}
/** 敵の次の行動（i 番目の敵。2つするときは1つ目。全部は traits.ts の actsOf）。dmg＝1回のダメージ、n＝当てる回数、victims＝狙われる人 */
export function intentOf(b: Battle, i: number): { dmg: number; n: number; target: Target; victims: number[] }
{
    const a = actsOf(b, i)[0]!;
    return { dmg: a.dmg, n: a.n, target: a.target, victims: victimsOf(b, i, a) };
}
/** 敵 i の次の行動が大技なら、その大技（名前と効果）。大技でない番・しびれて動けない番・大技を持たない敵は null */
export function skillNow(b: Battle, i: number): Skill | null
{
    const a = actsOf(b, i).find(x => x.big);
    return a ? { name: a.name, at: stepOf(b, i) + 1, ...(a.fx ? { fx: a.fx } : {}) } : null;
}
/** 守り block のうち、大技 fx に効く分（守りくずしの大技には、一部しか効かない） */
const guardLeft = (fx: SkillFx | undefined, block: number): number => (fx?.k === "pierce" ? Math.floor(block * (fx.n ?? 100) / 100) : block);
/** 敵 i の次の攻撃に対して、守り block のうち効く分 */
export const guardAgainst = (b: Battle, i: number, block: number): number => guardLeft(skillNow(b, i)?.fx, block);
/** 大技の効果を、人に付ける。出血と毒は重なり、「次の番だけ」の効果は重ならない（3体に囲まれても、動けなくならないように）。times＝守りをぬけた回数（each の効果だけ、その分重なる） */
function inflict(s: PlayerBattle, fx: SkillFx, times = 1): void
{
    const a = (s.ail = s.ail ?? {}), n = fx.n ?? 0;
    if (fx.k === "snare" && fx.each) { a.snare = Math.min(fx.max ?? n, (a.snare ?? 0) + n * times); return; }
    if (fx.k === "bleed") (a.bleed = a.bleed ?? []).push({ dmg: n, turns: fx.turns ?? 1 });
    else if (fx.k === "poison") a.poison = (a.poison ?? 0) + n;
    else if (fx.k === "weak") a.weak = true;
    else if (fx.k === "daze" || fx.k === "snare" || fx.k === "burn") a[fx.k] = Math.max(a[fx.k] ?? 0, n);
    else if (fx.k === "lull") a.lull = Math.min(a.lull ?? n, n);
}
/** 番の終わり：出血・毒のダメージを受け（体力は1で止まる）、「次の番だけ」の効果を消す。減った体力を返す */
function sufferAil(b: Battle, p: number): number
{
    const s = b.st[p] as PlayerBattle, a = s.ail;
    if (!a) return 0;
    const lost = loseHp(b, p, (a.bleed ?? []).reduce((n, x) => n + x.dmg, 0) + (a.poison ?? 0));
    const bleed = (a.bleed ?? []).map(x => ({ ...x, turns: x.turns - 1 })).filter(x => x.turns > 0), poison = Math.max(0, (a.poison ?? 0) - 1);
    if (bleed.length || poison) s.ail = { ...(bleed.length ? { bleed } : {}), ...(poison ? { poison } : {}) }; else delete s.ail;
    return lost;
}
/** 生きている最初の敵の行動（敵が1体のときは、その敵の行動） */
export const intent = (b: Battle): { dmg: number; n: number; target: Target; victims: number[] } => intentOf(b, liveFoes(b)[0] ?? 0);

function usable(b: Battle, p: number): PlayerBattle | null
{
    const s = b.st[p];
    return s && !s.done && isUp(b, p) && !defeated(b) ? s : null;
}

/** いま、そのカードを出せなくしている、敵の強み。lock＝鍵がかかっている／junk＝じゃまな札／lull＝眠くて、この番はもう出せない／name＝名を刻まれた／lure＝番の最初は、攻撃カードだけ */
export type StopWhy = "lock" | "junk" | "lull" | "name" | "lure";
export function cardStop(b: Battle, p: number, c: Card): StopWhy | null
{
    if (c.lock) return "lock";
    if (isStuck(c)) return "junk";
    const s = b.st[p], n = s?.pst?.n ?? 0;
    if (!s) return null;
    if (s.ail?.lull !== undefined && n >= s.ail.lull) return "lull";
    if (engraved(b, p, c)) return "name";
    // さそい灯：出せる攻撃カードが手札に1枚も無ければ、何を出してもよい（番に何もできなくならないように）
    const can = (h: Card): boolean => isAttack(h) && !isStuck(h) && !engraved(b, p, h) && canPay(b, p, h);
    return n === 0 && !isAttack(c) && lured(b) && s.hand.some(can) ? "lure" : null;
}
/** 糸でつながれた片方を使った：もう片方が、捨て札へ行く。n＝糸の番号（つないだ敵の番号＋1） */
function cutTie(b: Battle, p: number, n: number | undefined): void
{
    const s = b.st[p] as PlayerBattle, c = n === undefined ? undefined : s.hand.find(h => h.tie === n);
    if (!c || n === undefined) return;
    s.hand = s.hand.filter(h => h !== c);
    toDisc(s, [c]);
    say(b, { k: "cut", i: n - 1, p });
}

/** 敵の体力と出血の控え（あとで、どの敵が倒れたかを知るため） */
type FoeSnap = { hp: number; bled: boolean }[];
const foeSnap = (b: Battle): FoeSnap => Array.from({ length: foeCount(b) }, (_, i) => ({ hp: foeHp(b, i).hp, bled: (foeSt(b, i).bleed?.length ?? 0) > 0 }));
/** 控えのあとに倒れた敵について、倒したときのパッシブを働かせる（who＝倒した人。出血・毒で倒れたときは、戦っている全員） */
function onKills(b: Battle, was: FoeSnap, who: readonly number[]): void
{
    was.forEach((w, i) =>
    {
        if (w.hp <= 0 || foeHp(b, i).hp > 0) return;
        const st = foeSt(b, i), next = liveFoes(b)[0];
        if (w.bled || st.bleed?.length) for (const p of who) { const n = pv(b, p, "bleedKillCoin"); if (n) addCoin(b, p, n); }
        if (next === undefined) return;
        const to = foeSt(b, next);
        if (st.bleed?.length && who.some(p => pv(b, p, "bleedMove") > 0)) { to.bleed = (to.bleed ?? []).concat(st.bleed); st.bleed = []; }
        if (st.poison && who.some(p => pv(b, p, "poisonMove") > 0)) { to.poison = (to.poison ?? 0) + st.poison; st.poison = 0; }
        const by = b.dotBy?.[i];
        if (by !== undefined && ((to.poison ?? 0) > 0 || to.bleed?.length)) (b.dotBy ??= {})[next] = by;      // 移した毒・出血で倒れた分も、付けた人に
    });
}

/** 状態異常の敵か（しびれの敵は、そもそも攻撃しないので見なくてよい） */
const isSick = (st: { bleed?: Bleed[]; poison?: number; weak?: number }): boolean => (st.bleed?.length ?? 0) > 0 || (st.poison ?? 0) > 0 || (st.weak ?? 0) > 0;

/** 敵みんなに付いている状態異常の種類の数（出血・毒・弱体・しびれ） */
const statusKinds = (b: Battle): number =>
{
    const l = liveFoes(b).map(i => foeSt(b, i));
    return [l.some(x => x.bleed?.length), l.some(x => x.poison), l.some(x => x.weak), l.some(x => x.stun)].filter(x => x).length;
};

/** 倒れていて、まだ蘇生できる仲間 */
const revivable = (b: Battle, p: number): number[] => b.down.filter(q => q !== p && !(b.noRevive ?? []).includes(q));

/** 1人で戦っているとき、このカードで呼べる亡霊（蘇生カードが、1人だと何もできないカードにならないように）。倒れた仲間がいれば、ふつうに蘇生するので呼ばない */
export const ghostOf = (b: Battle, p: number, d: CardDef | undefined): CardDef["ghost"] => (d?.ghost && alive(b).length <= 1 && revivable(b, p).length === 0 ? d.ghost : undefined);

/** 構えているパッシブのうち、このカードに効くものを使う */
function takeArms(b: Battle, p: number, c: Card, d: CardDef | undefined, paidCost: number): string[]
{
    const t = pstOf(b.st[p] as PlayerBattle);
    const fits = (k: string): boolean => k === "actFree" ? paidCost > 0 : k === "actDouble" ? isAttack(c) : k === "actHit" ? !!d?.gamble : (k === "actHeal2" || k === "actHealAoe") && isHealCard(d);
    const now = t.arm.filter(fits);
    if (now.length) { t.arm = t.arm.filter(k => !now.includes(k)); t.used.push(...now); }
    return now;
}

/**
 * ボタンで使うパッシブ（1戦に1回）。構えるもの（次のカードに効く）は、もう一度押すとやめられる。使えたら true。
 */
export function usePassive(b: Battle, p: number, k: ActiveFx, rng: Rng): boolean
{
    const s = usable(b, p), n = pv(b, p, k);
    if (!s || n <= 0) return false;
    const t = pstOf(s);
    if (t.used.includes(k)) return false;
    if (!isInstant(k)) { t.arm = t.arm.includes(k) ? t.arm.filter(x => x !== k) : t.arm.concat(k); return true; }
    const was = foeHpList(b);                                                // 召喚獣を増やすと、いちばん古い亡霊が去るときに攻撃することがある
    if (k === "actRedraw")
    {
        if (s.hand.length === 0) return false;
        redrawHand(s, rng);
    }
    else                                                                     // 召喚獣の残り番数を戻し、n 体までふやす（いなければ、子狼を呼ぶ）
    {
        for (const m of mySummons(b, p)) m.turns = Math.max(m.turns, m.max ?? m.turns);
        while (mySummons(b, p).length < n && (b.summons?.length ?? 0) < 3)
        {
            const m = mySummons(b, p)[0];
            if (m) (b.summons as Summon[]).push({ ...m, turns: Math.min(m.turns, 3), max: Math.min(m.max ?? m.turns, 3) }); else addSummon(b, p, PUP);   // 増えた1体は3番まで（戦いの間ずっといる召喚獣が、そのまま2体になると強すぎる）
        }
    }
    tallyKills(b, p, was);
    t.used.push(k);
    return true;
}

/**
 * カードを出す。出せたら true。効果つきのカード（id あり）は、cards.json の定義の効果も行う。
 * 乱数が要る効果（引く・運まかせ）は rng を渡したときだけ働く（渡さなければ、引かない・運まかせは当たる）
 */
export function playCard(b: Battle, p: number, idx: number, rng?: Rng, e?: number): boolean
{
    const s = usable(b, p), c = s?.hand[idx];
    if (!s || !c || cardStop(b, p, c)) return false;
    const def = effDef(c), cost = cardCost(b, p, c), x = s.energy;                             // x＝X のカードの「使ったエネルギー」。払う前の全部を数える
    if (!canPay(b, p, c)) return false;
    delete b.news;
    const own = cardCost(b, p, c, true);                                     // 構えたパッシブ（軍師の知恵）が無いときのコスト。指揮棒などだけで0になるなら、パッシブのほうは使わずに残る
    spendLess(b, p, c, own);
    const armed = takeArms(b, p, c, def, own);
    if (s.pst) { delete s.pst.free1; delete s.pst.crit; delete s.pst.auto; delete s.pst.full; delete s.pst.redo; }
    s.hand.splice(idx, 1);
    cutTie(b, p, c.tie);
    s.energy -= cost;
    if (def?.payBlock) s.block -= def.payBlock;                              // 踏みとどまる
    if (def?.payLuck) addLuck(b, p, -def.payLuck);                           // 笑いの渦
    if (s.ail?.burn) loseHp(b, p, s.ail.burn);                               // やけど：カードを使うたびに（体力は1で止まる）
    if (!def?.once) (s.spent ??= []).push(c);                                // 出したカードは、番の終わりまで脇に置く（その番のうちに引き直せると、引くカードとエネルギーのカードで、番が終わらなくなる）。「1戦1回」のカードは、この戦いの間は消える
    const first = (s.played ?? 0) === 0; s.played = (s.played ?? 0) + 1;
    const hurtWas = s.pst?.hurtN ?? 0;                                       // 体力を減らしたかは、効果のあとに、この数が増えたかで分かる
    const was = foeSnap(b), grave = def?.once ? s.pwx?.onceAoe ?? 0 : 0;     // 墓標：出す前に見る（墓標そのものを出したときは、まだ働かない）
    shown(b, p, c);
    resolveCard(b, p, c, def, first, armed, rng, e, x);
    if (armed.includes("actDouble") && !defeated(b) && isUp(b, p)) resolveCard(b, p, c, def, first, armed, rng, e, x);   // 狂気の連打：もう1回
    if (def?.payCoin) addCoin(b, p, -def.payCoin);                           // コインを払うのは、効果のあと。先に払うと、「持っているコイン10につき攻撃＋1」（大儲け）が下がって、手札に出ていた数より弱くなる
    countPlayed(b, p, c, def, rng);
    if (grave) for (const q of liveFoes(b)) hurtFoe(b, q, grave, "card", p);
    onKills(b, was, [p]);
    if (isUp(b, p)) cardDone(b, p, c);
    tallyKills(b, p, was.map(w => w.hp));
    if ((s.pst?.hurtN ?? 0) > hurtWas) addTally(b, p, "hurtCard");           // 解放の数えは、手で出したカード1枚につき1回（連打で2回働いても1回）
    if (def?.parry || def?.parryAll) addTally(b, p, "parryCard");
    if (isHealCard(def)) addTally(b, p, "healCard");
    return true;
}
/** カードを1枚出したことを、敵の強みが数える（効果の前）。勝手に出たカード（狂乱）も、手で出したのと同じに数える */
function shown(b: Battle, p: number, c: Card): void
{
    const t = pstOf(b.st[p] as PlayerBattle);
    t.n = (t.n ?? 0) + 1;
    noteCard(b, p, c);
}

/** 出したカードの数で働く、強化カードとパッシブ */
function countPlayed(b: Battle, p: number, c: Card, def: CardDef | undefined, rng?: Rng): void
{
    const s = b.st[p] as PlayerBattle, t = pstOf(s), v = (k: PassiveFx): number => passiveSum(s.pas, k), atk = isAttack(c);
    if (atk)
    {
        t.atk++; t.atkAll++;
        if (v("atkCountN") && t.atk === v("atkCountN")) s.energy += v("atkCountEnergy");
        if (v("atkCountNextN") && t.atk === v("atkCountNextN")) s.nextEnergy = (s.nextEnergy ?? 0) + v("atkCountNextEnergy");
        if (rng && v("atkDrawN") && t.atkAll % v("atkDrawN") === 0) drawN(s, v("atkDraw"), rng);
        const px = s.pwx;
        if (px?.atkDraw)                                                     // 残影の型：強化を出したあとの攻撃だけを数える（番をまたいで続く）
        {
            px.atkDrawK = (px.atkDrawK ?? 0) + 1;
            if (px.atkDrawK >= px.atkDraw) { px.atkDrawK = 0; if (rng) drawN(s, px.atkDrawN ?? 1, rng); }
        }
        gainBlock(b, p, v("atkBlock") + (t.atkGuard ?? 0));                  // 横に立つ・背中を預ける
    }
    if (cardKind(c) === "skill") t.skl = (t.skl ?? 0) + 1;
    if (def?.once) t.onceN = (t.onceN ?? 0) + 1;
    if (c.g > 0)
    {
        t.grd = (t.grd ?? 0) + 1;
        if (t.grd === v("guardCountN")) gainBlock(b, p, v("guardCountBlock"));
    }
    if (isBuffCard(def))
    {
        t.buf++; t.bufN = (t.bufN ?? 0) + 1;
        if (v("buffCountN") && t.buf === v("buffCountN")) s.energy += v("buffCountEnergy");
        if (v("buffNextAtk")) { const px = pwxOf(s); px.nextAtk = (px.nextAtk ?? 0) + v("buffNextAtk"); }
    }
    if (v("altPlus") && (atk || c.g > 0)) t.last = atk ? "a" : "g";
}

/**
 * 山札の上から、攻撃カードを1枚、そのまま出す（狂乱）。エネルギーは要らない。手で出した攻撃と同じに数える。狙う敵は、乱数で決める。
 * 山札に攻撃が無ければ、捨て札を混ぜてから探す。体力が1になるカード（千本桜）は、勝手に出すと負けにつながるので、選ばない
 */
function autoPlay(b: Battle, p: number, rng: Rng): void
{
    const s = b.st[p] as PlayerBattle, fits = (x: Card): boolean => isAttack(x) && !effDef(x)?.hpHits && !engraved(b, p, x);      // 敵に名を刻まれたカードは、勝手にも出ない
    if (defeated(b) || !isUp(b, p)) return;
    if (!s.draw.some(fits) && s.disc.some(fits)) { s.draw = rng.shuffle(s.draw.concat(s.disc)); s.disc = []; }
    let i = s.draw.length - 1;                                               // 山札の上は、配列の最後
    while (i >= 0 && !fits(s.draw[i] as Card)) i--;
    if (i < 0) return;
    const c = s.draw.splice(i, 1)[0] as Card, def = effDef(c), t = pstOf(s);
    if (!def?.once) (s.spent ??= []).push(c);
    (t.auto ??= []).push(c);
    shown(b, p, c);
    resolveCard(b, p, c, def, false, [], rng, rng.pick(liveFoes(b)), Math.max(1, s.energy));      // X のカードは、いまのエネルギーの分だけ当たる（払わない）。0のときも、1つ分は当てる
    countPlayed(b, p, c, def, rng);
    if (isUp(b, p)) cardDone(b, p, c);
}

/** カードの効果を1回ぶん行う（費用と手札の動きは、呼ぶ側で済ませてある）。x＝X のカードで使ったエネルギー */
function resolveCard(b: Battle, p: number, c: Card, def0: CardDef | undefined, first: boolean, armed: readonly string[], rng?: Rng, e?: number, x = 0): void
{
    const s = b.st[p] as PlayerBattle, t = pstOf(s), v = (k: PassiveFx): number => passiveSum(s.pas, k);
    const def: Partial<CardDef> = def0 ?? {};                                 // ふつうのカードは、効果が何も無いカードとして扱う
    const downed = revivable(b, p), ghost = ghostOf(b, p, def0), max = maxHpIn(b, p), hp0 = b.hp[p] ?? 0;
    const tgt = pickFoe(b, e), ts = foeSt(b, tgt);
    const targets = def.aoe ? liveFoes(b) : [tgt];                           // 全体攻撃なら、生きている敵みんな
    const grd = c.g > 0 ? c.g + countGuard(b, p, c, def0) + grdBonus(b, p) + (def.growG ?? 0) * c.n : 0;
    const giveGuard = (): void =>
    {
        if (def.guardAll) { for (const q of alive(b)) gainBlock(b, q, q === p && v("guardAllSelf") ? roundHalfUp(grd * v("guardAllSelf") / 100) : grd, p); }
        else gainBlock(b, p, grd);
    };
    const guardFirst = guardsFirst(def);
    if (guardFirst) giveGuard();
    const atk = isAttack(c) && !(def.needBlock && s.block < def.needBlock);   // 守りが足りなくて当たらなかった攻撃では、ためた力などを使わない
    const px = pwxOf(s), alone = alive(b).length <= 1, bo = atkBonus(b, p), hits = hitsOf(b, p, c, def, s.hand, x), stance = stands(b, p, def);
    // 運まかせの成功率（上乗せ込み）
    const pct = chanceNow(b, p, c, armed.includes("actHit"));
    if (def.gamble && !armed.includes("actHit")) delete t.luckNext;           // 幸運の鈴は、次の1回だけ（必ず成功する「必中の一撃」のときは、使わずに残す）
    const bet = isBetCard(def0);
    // ダメージ：足す数を全部足してから、倍率をかける。敵ごとに違う分（出血・毒など）があるので、敵ごとに出す
    const base = hitBase(b, p, c, def0, s.hand, s.block, pct, hits, first);
    if (def.xSum) base.flat += (c.a + bo) * (x - 1);                          // 星降ろし：使ったエネルギーの分だけ、ダメージと攻撃の＋を足して、1回で当てる（次の攻撃の＋・ためた力は、1回分だけ）
    if (atk && s.charge) { s.charge = 0; s.energy += v("chargeUseEnergy"); }  // ためた力は、次の攻撃で使い切る
    if (def.discardHits) { toDisc(s, s.hand); s.hand = []; }                  // 破れかぶれ：手札を全部捨てて、その数だけ当てる
    const mine = (n: number): number => (s.ail?.weak ? weaken(n) : n);       // 弱体（敵の大技）：自分のカードの攻撃が弱まる
    if (rng && atk && !def.gamble && v("critPct") && rng.int(100) < v("critPct")) { base.rates.push(v("critDmg")); t.crit = true; }   // 強運：運まかせでない攻撃も、ときどき大当たり
    const dmgTo = (q: number, more = 0): number =>
    {
        if (!atk) return 0;
        const f = foeHp(b, q), st = foeSt(b, q), bled = st.bleed?.length ?? 0;
        const own = more + (def.perBleed ?? 0) * bled + (def.ifPoison && st.poison ? def.ifPoison : 0) + (bled ? v("vsBleed") : 0) + (st.poison ? v("vsPoison") : 0) + (st.weak || st.stun ? v("vsWeak") : 0);      // 痺れ薬（パッシブ）は、弱体の敵にも効く（変更前は、しびれだけ。しびれるカードは1枚しか無く、めったに働かなかった）
        return mine(hitDamage(base, own, def.halfMult && f.hp * 2 <= f.max ? def.halfMult : 1));      // とどめ
    };
    const dmgs: Record<number, number> = {};
    for (const q of targets) dmgs[q] = dmgTo(q);
    /** n 回当てるときの、1回ずつのダメージ。当たるたびに強くなるカードは、1回ずつ倍率までかける */
    const eachOf = (q: number, n: number): number[] => Array.from({ length: n }, (_, k) => (def.hitsRise ? dmgTo(q, def.hitsRise * k) : dmgs[q] as number));
    const sumOf = (q: number, n: number): number => eachOf(q, n).reduce((m, x) => m + x, 0);
    const dmg = def.aoe ? Math.max(0, ...targets.map(q => dmgs[q] as number)) : dmgs[tgt] as number;
    if (dmg > 0) px.nextMult = 0;
    if (atk) { px.nextAtk = 0; t.rage = 0; }
    /** 1体に当てる（強化の出血・ほかの敵への飛び火も）。each＝1回ずつのダメージ。まとめて引かないのは、1回ごとに働く敵の強みがあるため */
    const strike = (q: number, ...each: number[]): void =>
    {
        const f = foeHp(b, q), before = f.hp, sum = each.reduce((n, x) => n + x, 0), vuln = sum > 0 ? foeSt(b, q).vuln ?? 0 : 0;      // 隙を作る（vuln）は、何回当てても1度だけ
        each.forEach((n, k) => hurtFoe(b, q, k === 0 ? n + vuln : n, "card", p));
        if (def.chain && before > 0 && f.hp < 0) { const nx = liveFoes(b).find(k => k !== q); if (nx !== undefined) hurtFoe(b, nx, -f.hp, "card", p); }   // 倒したら、余りが次の敵へ
        if (s.pwBleed) addBleed(b, p, q, s.pwBleed);
        if (s.splash && !def.aoe) for (const k of liveFoes(b)) if (k !== q) hurtFoe(b, k, Math.floor((sum + vuln) * s.splash / 100), "card", p);
    };
    /** 追い打ち・追撃を1回当てる（q＝持ち主）。出た分は、持ち主が数える（合わせ技）。足並みそろえを出していれば、持ち主が引く */
    const followHit = (q: number, n: number): void =>
    {
        if (n <= 0 || liveFoes(b).length === 0) return;
        strike(pickFoe(b, tgt), n);
        const o = b.st[q] as PlayerBattle, ot = pstOf(o);
        ot.fol = (ot.fol ?? 0) + n;
        if (!ot.folDraw || !rng) return;
        if (--ot.folDraw <= 0) delete ot.folDraw;
        if (o.done) ot.nextDraw++; else drawN(o, 1, rng);                    // もう番を終えていたら、次の番に多く引く
    };
    /** 1回の攻撃のあと：自分の追い打ちと、仲間（1人のときは自分）の追撃。剣の舞は、2人以上でも自分の追撃が出る */
    const followUps = (): void =>
    {
        if (v("followUp") || v("followLostPer")) followHit(p, followAtk(b, p, v("followUp")));
        for (const q of alive(b)) if (q !== p || alone || def.followEach) followHit(q, assistOf(b, q));
    };
    if (def.drawPerFollow) t.folDraw = (t.folDraw ?? 0) + def.drawPerFollow;  // 足並みそろえ・毒塗りの剣は、このカードの攻撃から働く
    if (def.poisonPerHit) t.hitPoison = (t.hitPoison ?? 0) + def.poisonPerHit;
    let paid = 0;                                                            // このカードで、自分が減らした体力
    const back: [number, number][] = [];                                     // 賭けた体力（人と量）。戻すパッシブのため
    const pay = (q: number, n: number): void => { const l = loseHp(b, q, n); if (q === p) paid += l; back.push([q, l]); };
    if (def.hpHits) pay(p, hp0 - 1);                                          // 千本桜：1回ごとに体力－1、最後は1
    const rolls = def.gamble && hits > 1 ? hits : 1, won = (): boolean => !def.gamble || !rng || rng.int(100) < pct;
    /** 複数回の賭けは、1回ずつ当たりはずれ。はずれるまで続くカードは、はずれたらそこで終わる。from＝もう当たった数 */
    const roll = (from = 0): number => { let n = from; for (let k = from; k < rolls; k++) if (won()) n++; else if (def.untilMiss) break; return n; };
    let succ = roll();
    while (succ === 0 && t.reroll && rng) { if (--t.reroll <= 0) delete t.reroll; t.redo = true; succ = roll(); }      // イカサマ札：はずれたら、残りの回数だけ振り直す（変更前は、「2回」でも、1枚につき1回だけだった）
    if (succ === 0 && onceFight(b, p, "flipMiss")) succ = def.untilMiss ? roll(1) : rolls;      // 悪運の逆転
    const hit = succ > 0, eff = def.gamble && hits > 1 ? succ : hits;
    if (hit && dmg > 0)
    {
        for (const q of targets)
        {
            const f = foeHp(b, q), d = dmgs[q] as number;
            if (def.killEnergy && f.hp > 0 && f.hp - wouldLose(b, q, d, p) <= 0 && !wouldStand(b, q)) s.energy += def.killEnergy;   // 1回で倒せたら
            strike(q, ...eachOf(q, eff));
        }
    }
    if (def.gamble)
    {
        if (hit && def.onHit)
        {
            if (def.onHit.draw && rng) drawN(s, def.onHit.draw, rng);
            if (def.onHit.charge) s.charge = (s.charge ?? 0) + def.onHit.charge;
            if (def.onHit.coin) addCoin(b, p, def.onHit.coin);
            if (def.onHit.energy) s.energy += def.onHit.energy;
            if (def.onHit.nextMult) px.nextMult = def.onHit.nextMult;
        }
        if (!hit && def.onMiss)
        {
            if (def.onMiss.g) gainBlock(b, p, def.onMiss.g);
            if (def.onMiss.energy) s.energy += def.onMiss.energy;
            if (def.onMiss.luck) addLuck(b, p, def.onMiss.luck);
            if (def.onMiss.draw && rng) drawN(s, def.onMiss.draw, rng);
        }
        if ((hit ? def.onHit : def.onMiss)?.hold && s.spent?.includes(c)) { s.spent = s.spent.filter(x => x !== c); (s.held ??= []).push(clean(c)); }      // 手札に戻るのは、次の番。すぐ戻すと、当たるたびエネルギーを得るパッシブ（大当たり）で、番が終わらなくなる
        if (hit) { s.energy += v("hitEnergy"); t.streak++; if (px.hitUp) addBonus(b, p, px.hitUp); addTally(b, p, "luckHit"); }
        else
        {
            gainBlock(b, p, v("missBlock")); t.streak = 0; t.missN = (t.missN ?? 0) + 1;
            addLuck(b, p, v("missLuckUp"));
            if (rng && v("missDraw")) drawN(s, v("missDraw"), rng);              // 二度目の正直
            if (px.missEnergy) s.nextEnergy = (s.nextEnergy ?? 0) + px.missEnergy;
        }
        t.missed = !hit;
    }
    if (hit && dmg > 0)
    {
        for (const q of targets)
        {
            if (v("atkPoison")) addPoison(b, p, q, v("atkPoison"));
            if (t.hitPoison) for (let k = 0; k < eff; k++) addPoison(b, p, q, t.hitPoison);              // 毒塗りの剣：当たるたび
            if (v("vulnNext")) { const st = foeSt(b, q); st.vulnNext = (st.vulnNext ?? 0) + v("vulnNext"); }
        }
        if (onceTurn(b, p, "firstBleedDmg")) for (const q of targets) addBleed(b, p, q, { dmg: v("firstBleedDmg"), turns: v("firstBleedTurns") });
        if (px.echo && !t.echoed)                                            // 二人三脚：毎番、最初の攻撃カードのダメージの一部を、もう1回（狙った敵が倒れていたら、次の敵へ）
        {
            t.echoed = true;
            const again = (q: number): number => roundHalfUp(sumOf(q, eff) * (px.echo ?? 0) / 100);
            if (!def.aoe) { if (!defeated(b)) strike(pickFoe(b, tgt), again(tgt)); }
            else for (const q of targets) if (foeHp(b, q).hp > 0) strike(q, again(q));
        }
        for (let k = 0; k < (def.followEach ? eff : 1); k++) followUps();
        if (def.followEach && def.followSum && t.fol && !defeated(b)) strike(pickFoe(b, tgt), t.fol);        // 千の連携：出た分の合計を、最後にもう1回（ダメージに足すと、当たる回数だけ重なるので）
        b.atkd = b.atkd ?? []; if (!b.atkd.includes(p)) b.atkd.push(p);      // この番、もう攻撃した人（隙を突く）
    }
    if (def.vulnNow) for (const q of targets) { const st = foeSt(b, q); st.vuln = (st.vuln ?? 0) + def.vulnNow; }      // 並び立つ：このカードの攻撃が済んだあとから、敵が余分に受ける
    if (def.bleedBurst)
    {
        let sum = 0;
        for (const q of targets) { const st = foeSt(b, q), n = (st.bleed ?? []).reduce((m, x) => m + x.dmg * x.turns, 0); hurtFoe(b, q, n, "dot"); sum += n; st.bleed = []; }
        if (v("bleedLeech")) healHp(b, p, Math.floor(sum * v("bleedLeech") / 100));
    }
    if (def.extendBleed) for (const q of targets) for (const y of foeSt(b, q).bleed ?? []) y.turns += def.extendBleed;
    if (def.bleedUp) for (const q of targets) for (const y of foeSt(b, q).bleed ?? []) y.dmg += def.bleedUp;
    const bp = v("buffPlus"), up = (n: number | undefined): number => (n ? n + bp : 0);                  // バフの数値（指揮の心得で増える）
    if (def.selfAtk) addBonus(b, p, up(def.selfAtk));
    if (def.dbl) s.dbl = Math.max(s.dbl ?? 0, def.dbl);                      // この番の攻撃が何倍か。大きいほうだけ（3倍のあとに、2倍の「修羅の太刀」を出しても、下がらない）
    if (def.free) s.free = true;
    if (def.noBlock) { s.block = 0; s.noBlock = true; }
    if (def.power)
    {
        if (def.power.energy) s.powerEnergy = (s.powerEnergy ?? 0) + def.power.energy;
        if (def.power.bleedOnAttack) s.pwBleed = { ...def.power.bleedOnAttack };
        if (def.power.splash) s.splash = Math.max(s.splash ?? 0, def.power.splash);
        if (def.power.luckEach) px.luckEach = (px.luckEach ?? 0) + def.power.luckEach;
        if (def.power.coinEach) px.coinEach = (px.coinEach ?? 0) + def.power.coinEach;
        if (def.power.last) px.last = true;
        if (def.power.regen) px.regen = (px.regen ?? 0) + def.power.regen;
        if (def.power.healDmg) px.healDmg = (px.healDmg ?? 0) + def.power.healDmg;
        if (def.power.healEcho) px.healEcho = true;
        if (def.power.summonG) px.summonG = (px.summonG ?? 0) + def.power.summonG;
        if (def.power.assist) px.assist = (px.assist ?? 0) + def.power.assist;
        if (def.power.endAtk) px.endAtk = Math.max(px.endAtk ?? 0, def.power.endAtk);
        if (def.power.gAtk) px.gAtk = def.power.gAtk;
        if (def.power.blockEnergy) px.blockEnergy = (px.blockEnergy ?? 0) + def.power.blockEnergy;
        if (def.power.grow) px.grow = def.power.grow;
        if (def.power.counter) { px.counter = (px.counter ?? 0) + def.power.counter; addCounter(b, p, def.power.counter); }      // 出した番から、反撃する（変更前は次の番から。「毎番」と書いてあるのに、出した番だけ働かなかった）
        if (def.power.rage) px.rage = true;
        if (def.power.cut) px.cut = Math.max(px.cut ?? 0, def.power.cut);
        if (def.power.gAll) b.gAll = (b.gAll ?? 0) + up(def.power.gAll);
        if (def.power.atk) addBonus(b, p, up(def.power.atk));
        if (def.power.atkDraw) { px.atkDraw = def.power.atkDraw; px.atkDrawN = (px.atkDrawN ?? 0) + 1; }      // 2枚出したら、引く枚数がふえる
        if (def.power.hurtAoe) px.hurtAoe = (px.hurtAoe ?? 0) + def.power.hurtAoe;
        if (def.power.allyRamp) { const n = up(def.power.allyRamp); px.allyRamp = (px.allyRamp ?? 0) + n; for (const q of alive(b)) addBonus(b, q, n); }      // 軍旗：出した番から増える
        if (def.power.restCharge) px.restCharge = (px.restCharge ?? 0) + def.power.restCharge;
        if (def.power.poisonGuard) px.poisonGuard = (px.poisonGuard ?? 0) + def.power.poisonGuard;
        if (def.power.echo) px.echo = (px.echo ?? 0) + def.power.echo;
        if (def.power.onceAoe) px.onceAoe = (px.onceAoe ?? 0) + def.power.onceAoe;
        if (def.power.hitUp) px.hitUp = (px.hitUp ?? 0) + def.power.hitUp;
        if (def.power.missEnergy) px.missEnergy = (px.missEnergy ?? 0) + def.power.missEnergy;
        if (def.power.hurtG) px.hurtG = (px.hurtG ?? 0) + def.power.hurtG;
        if (def.power.ramp) { px.rampHurt = (px.rampHurt ?? 0) + def.power.ramp.hurt; px.rampAtk = (px.rampAtk ?? 0) + def.power.ramp.atk; }
    }
    if (def.guardToAttack && rng)
    {
        const only = (h: Card): boolean => h.g > 0 && !isAttack(h), gs = s.hand.filter(only);
        s.hand = s.hand.filter(h => !only(h)); toDisc(s, gs);
        drawOnly(s, gs.length, rng, isAttack);
    }
    if (def.drawAttack && rng) drawOnly(s, def.drawAttack, rng, isAttack);
    if (!guardFirst) giveGuard();
    if (isCounterCard(def0)) gainBlock(b, p, v("counterCardG"));
    if (isBuffCard(def0) || isDefBuffCard(def0)) gainBlock(b, p, v("buffG"));      // 守りの号令（パッシブ）。変更前は、守りのバフカードだけ（いまは3枚しか無く、めったに働かなかった）
    if (def.selfG) gainBlock(b, p, def.selfG);
    if (def.othersG) for (const q of alive(b)) if (q !== p) gainBlock(b, q, def.othersG, p);
    if (grd > 0 && px.grow && (px.growN ?? 0) < px.grow) { px.growN = (px.growN ?? 0) + 1; addBonus(b, p, 1); }   // 守りを力に：守りカードを出すたび攻撃＋1（上限あり）
    if (def.useBlock) s.block = 0;                                           // 守りを使い切る（攻撃は、もう済んでいる）
    if (def.guardPct) t.guardPct = Math.max(t.guardPct ?? 100, def.guardPct);
    if (def.keepBlock) t.keepG = true;
    if (def.maxHp) { t.maxUp = (t.maxUp ?? 0) + def.maxHp; healHp(b, p, def.maxHp); }
    if (def.halfFoe) b.half = (b.half ?? 0) + def.halfFoe;
    if (def.calmDraw) t.calm = (t.calm ?? 0) + def.calmDraw;
    if (def.retain) t.keepHand = true;
    if (def.skillLess) t.skillLess = (t.skillLess ?? 0) + def.skillLess;
    if (def.buffLess) t.buffLess = (t.buffLess ?? 0) + def.buffLess;
    if (def.guardPerAtk) t.atkGuard = (t.atkGuard ?? 0) + def.guardPerAtk;
    if (def.guardByCharge) gainBlock(b, p, Math.floor((s.charge ?? 0) * def.guardByCharge / 100));       // 月の帳
    if (def.assist) px.assistT = (px.assistT ?? 0) + def.assist;
    const addNext = (q: number, n: number): void => { const o = pwxOf(b.st[q] as PlayerBattle); o.nextAtk = (o.nextAtk ?? 0) + n; };
    if (def.nextAtkAll) for (const q of alive(b)) addNext(q, up(def.nextAtkAll));
    if (def.nextAtkOthers) for (const q of (alone ? [p] : alive(b).filter(k => k !== p))) addNext(q, up(def.nextAtkOthers));
    if (def.poisonDmg) for (const q of targets) { const st = foeSt(b, q); const n = (st.poison ?? 0) * def.poisonDmg; if (n > 0) strike(q, n); if (def.usePoison) st.poison = 0; }
    if (def.nextAtk) px.nextAtk = (px.nextAtk ?? 0) + def.nextAtk;
    if (def.counterMult) { b.mult = b.mult ?? {}; b.mult[p] = def.counterMult; }
    if (def.parryAll) for (const q of alive(b)) addParry(b, q, def.stay);
    if (def.parryRet) { b.parryRet = b.parryRet ?? []; if (!b.parryRet.includes(p)) b.parryRet.push(p); }
    if (def.lowGuard && isLow(b, p)) { gainBlock(b, p, def.lowGuard); addParry(b, p); }
    if (def.bleed && hit) for (const q of targets) addBleed(b, p, q, def.leech ? { ...def.bleed, by: p, leech: true } : { ...def.bleed });
    if (def.bleedPerHit && hit) for (const q of targets) for (let k = 0; k < eff; k++) addBleed(b, p, q, { ...def.bleedPerHit });
    // 体力を減らす（痛みを知らず・度胸で、減る量が少なくなる。1は必ず減る）
    const less = v("hurtLess") + (bet ? v("betLess") : 0), cut = (n: number): number => (n > 0 && less > 0 ? Math.max(1, n - less) : n);
    if (def.hurtPct) pay(p, cut(Math.floor((b.hp[p] ?? 0) * def.hurtPct / 100)));
    const lucky = isLuckCard(def0) || (!hit && !!def.onMiss?.luck), more = lucky ? v("luckCardPlus") : 0;      // 成功率を上げるカードか。福引きは、はずれて上がったときだけ数える
    addLuck(b, p, (def.luck ?? 0) + (def.luckNext ? 0 : more));
    if (def.luckNext) t.luckNext = (t.luckNext ?? 0) + def.luckNext + more;
    if (def.luckDouble) addLuck(b, p, luckOf(b, p));
    if (def.reroll) t.reroll = (t.reroll ?? 0) + def.reroll;
    if (def.coin) addCoin(b, p, def.coin);
    if (def.coinByLuck) addCoin(b, p, Math.min(def.coinByLuck.max, Math.floor(luckOf(b, p) / def.coinByLuck.per) * def.coinByLuck.n));
    if (def.coinDouble) addCoin(b, p, Math.min(def.coinDouble, t.coinUp ?? 0));
    if (def.hurtAll) for (const q of alive(b)) pay(q, cut(def.hurtAll));
    if (def.hurtOther) { const o = alive(b).filter(q => q !== p).reduce<number | undefined>((m, q) => (m === undefined || (b.hp[q] ?? 0) > (b.hp[m] ?? 0) ? q : m), undefined) ?? p; pay(o, cut(def.hurtOther)); }   // 仲間の命を賭ける
    if (def.gl) { b.gl = b.gl ?? {}; b.gl[p] = (b.gl[p] ?? 0) + def.gl; }
    if (def.gx) { b.gx = b.gx ?? {}; b.gx[p] = true; }
    if (def.hurt) pay(p, cut(def.hurt));
    if (def.noneHurt && downed.length === 0) pay(p, cut(def.noneHurt));       // 命の献上（倒れた仲間がいないとき）
    if (def.cliff)                                                           // 崖っぷち：体力が半分以下なら得をし、そうでなければ体力が減る
    {
        if (isLow(b, p)) { s.energy += def.cliff.energy; if (rng) drawN(s, def.cliff.draw, rng); } else pay(p, cut(def.cliff.hurt));
    }
    if (isHurtCard(def0) || paid > 0)
    {
        t.hurtN = (t.hurtN ?? 0) + 1;                                        // 数えるのは、このカードの攻撃が済んだあと（自分の分は入らない）
        if (px.hurtAoe) for (const q of liveFoes(b)) hurtFoe(b, q, px.hurtAoe, "card", p);               // 痛みの輪
        px.nextAtk = (px.nextAtk ?? 0) + v("hurtNextAtk");
        gainBlock(b, p, Math.floor(paid * v("hurtBlock") / 100) + (px.hurtG ?? 0));
        if (onceTurn(b, p, "hurtEnergy")) s.energy += v("hurtEnergy");
        if (rng && v("hurtDraw")) drawN(s, v("hurtDraw"), rng);
    }
    if (bet)
    {
        const staked = back.reduce((n, [, x]) => n + x, 0);
        gainBlock(b, p, v("betBlock"));                                     // 度胸
        t.nextBlock += paid * v("betNextBlock");                            // 全てを賭ける：賭けた体力の、何倍か
        if (staked > 0 && v(hit ? "betRefund" : "betSafe")) for (const [q, n] of back) healHp(b, q, n);   // 賭けた体力が戻る（不敗は、変更前は1戦に1回だけ）
        if (hit && def.onHit?.heal) for (const [q] of back) healBy(b, p, q, def.onHit.heal);      // 運命の逆転・起死回生：当たれば、体力を賭けた人が回復
        if (hit) addTally(b, p, "betWin");
    }
    if (lucky)
    {
        gainBlock(b, p, v("luckCardBlock"));
        if (onceTurn(b, p, "luckCardEnergy")) s.energy += v("luckCardEnergy");
    }
    // 回復
    const lowest = (): number => alive(b).reduce((m, q) => ((b.hp[q] ?? 0) < (b.hp[m] ?? 0) ? q : m), p);
    const x2 = armed.includes("actHeal2") ? 2 : 1, hv = (n: number | undefined): number => (n ? (n + v("healPlus")) * x2 : 0);
    let given = 0;
    const healTo = (q: number, n: number): void =>
    {
        const before = b.hp[q] ?? 0;
        healBy(b, p, q, n);
        const over = n - Math.max(0, (b.hp[q] ?? 0) - before);
        if (over > 0 && v("overHealBlock")) gainBlock(b, q, over, p);                                 // 満ちる癒し：あふれた分は守りに
        gainBlock(b, q, v("healBlock"), p);
    };
    /** 反転回復：回復の力が、敵へのダメージになる */
    const reverse = (q: number, n: number): void =>
    {
        if (foeHp(b, q).hp <= 0) return;
        strike(q, n + (foeSt(b, q).curse ?? 0) + v("revPoison") * (foeSt(b, q).poison ?? 0));
        if (foeHp(b, q).hp <= 0 && v("revKillHeal")) healBy(b, p, p, v("revKillHeal"));
    };
    if (def.heal)
    {
        const low = lowest();
        healTo(low, hv(def.heal)); given += hv(def.heal);
        if (def.healBuffAtk || def.healBuffDef) addBonus(b, low, up(def.healBuffAtk), up(def.healBuffDef));   // 回復するたびバフ：回復した人に
    }
    if (def.maxHpAll) for (const q of alive(b)) { const u = b.st[q]; if (u) { const w = pstOf(u); w.maxUp = (w.maxUp ?? 0) + def.maxHpAll; } }      // 合成した聖女の奇跡：回復の前に増やす（増えた分も、すぐ回復で埋まるように）
    if (def.healAll) { for (const q of alive(b)) healTo(q, hv(def.healAll)); given += hv(def.healAll); }
    if (def.healHalf)                                                        // 大いなる癒し：減っているほど、たくさん戻る
    {
        const low = lowest(), n = hv(Math.floor(Math.max(0, maxHpIn(b, low) - (b.hp[low] ?? 0)) * def.healHalf / 100));
        if (n > 0) { healTo(low, n); given += n; }
    }
    if (def.healLost) { const n = hv(Math.floor(t.lost * def.healLost / 100)); if (n > 0) { healTo(p, n); given += n; } }      // この戦いで失った体力の一部
    if (def.healIfHurt && alive(b).some(q => (b.hp[q] ?? 0) < maxHpIn(b, q))) { healTo(lowest(), hv(def.healIfHurt)); given += hv(def.healIfHurt); }
    const rev = revOf(b, p, def) * x2, gone = def.sendSummon ? leaver(b, p) : undefined;
    if (gone) { b.summons = (b.summons ?? []).filter(k => k !== gone); farewell(b, gone); }              // 獣に薬を：攻撃の分は、上で数えた
    const sickly = !!def.drawIfPoison && !!ts.poison;                        // 苦い知恵：倒してしまっても引けるように、当てる前に見る
    if (rev) for (const q of targets) reverse(q, rev);
    if (v("flipAll"))                                                                                  // 全反転：回復はダメージにも、反転回復は回復にもなる
    {
        if (given > 0) reverse(pickFoe(b, tgt), given);
        if (rev > 0) healTo(lowest(), Math.floor(rev * v("flipAll") / 100));
    }
    if (isHealCard(def0))
    {
        if (armed.includes("actHealAoe")) for (const q of liveFoes(b)) strike(q, given + rev);            // 禁忌の術
        if (px.healDmg || v("healHit")) strike(pickFoe(b, tgt), (px.healDmg ?? 0) + v("healHit"));          // 呪い返し・呪いの書
        if (px.healEcho) strike(pickFoe(b, tgt), given + rev);                                         // 呪いの本
        px.nextAtk = (px.nextAtk ?? 0) + v("healNextAtk");
        if (v("healAtkAll")) for (const q of alive(b)) addBonus(b, q, v("healAtkAll"));                // 慈愛
        gainBlock(b, p, v("healCardBlock") + (t.healG ?? 0));
        if (t.healDraw && rng) { if (--t.healDraw <= 0) delete t.healDraw; drawN(s, 1, rng); }          // 癒しの連鎖
    }
    // 蘇生。倒れた仲間が立ち上がる。手札は次の番から
    const raise = (q: number, hp: number): void => { b.hp[q] = Math.min(maxHpIn(b, q), hp + v("revivePlus")); b.down = b.down.filter(x => x !== q); gainBlock(b, q, v("reviveBlock"), p); };
    if (def.reviveIf && downed.length > 0) raise(downed[0] as number, def.reviveIf);
    if (def.summon) { addSummon(b, p, def.summon); s.energy += v("summonCardEnergy"); }
    if (ghost) callGhost(b, p, ghost);
    if (def.summonAtk) for (const m of b.summons ?? []) if (m.a > 0) m.a += def.summonAtk;               // 攻撃しない召喚獣（亀・鳥）は、そのまま（変更前は、亀も殴るようになり、画面の動きと合わなかった）
    if (def.summonTurns) for (const m of b.summons ?? []) m.turns += def.summonTurns;
    for (let k = 0; k < (def.actNow ?? 0); k++) for (const m of b.summons ?? []) { summonAct(b, m, tgt); for (const q of alive(b)) gainBlock(b, q, m.g, m.owner); }      // いっせいの合図：亀の守りも、いま付く
    if (def.energyPerSummon) s.energy += Math.min(def.energyPerSummon, b.summons?.length ?? 0);
    if (def.drawPerSummon && rng) drawN(s, Math.min(def.drawPerSummon, b.summons?.length ?? 0), rng);
    if ((def.revive || def.reviveAll) && downed.length > 0)
    {
        for (const q of def.reviveAll ? downed : [downed[0] as number]) raise(q, def.reviveAll ?? def.revive ?? 1);
        if (def.sacrifice) { b.hp[p] = 0; fall(b, p); b.noRevive = [...(b.noRevive ?? []), p]; s.done = true; }                  // 自分を犠牲にする
    }
    if (rng && isReviveCard(def0) && v("reviveDraw")) drawN(s, v("reviveDraw"), rng);
    if (def.draw && rng)
    {
        const had = s.hand.length;
        drawN(s, def.draw, rng);
        if (def.drawIfGamble && s.hand.slice(had).some(h => effDef(h)?.gamble)) drawN(s, def.drawIfGamble, rng);      // ツキの引き
    }
    if (def.energy) s.energy += def.energy;
    if (def.energyPerSkill) s.energy += Math.min(def.energyPerSkill, (t.skl ?? 0) * (def.each ?? 1));                         // 段取り上手（このカード自身は、まだ数えていない）
    if (def.energyIfBig && bigHitNow(b)) s.energy += def.energyIfBig;        // 見切り
    if (def.drawIfBleed && rng && (foeSt(b, tgt).bleed?.length ?? 0) > 0) drawN(s, def.drawIfBleed, rng);      // 攻撃のあとに見る（この攻撃でついた出血も数える）
    if (def.energyIfBleed || def.drawPerBleed)
    {
        const bleeds = liveFoes(b).reduce((n, i) => n + (foeSt(b, i).bleed?.length ?? 0), 0);
        if (bleeds > 0) s.energy += def.energyIfBleed ?? 0;
        if (rng && def.drawPerBleed) drawN(s, Math.min(def.drawPerBleed, bleeds * (def.each ?? 1)), rng);
    }
    if (def.taunt) { b.taunt = p; t.tauntN = (t.tauntN ?? 0) + 1; if (def.stay && def.stay > 1) t.tauntTurns = Math.max(t.tauntTurns ?? 0, def.stay - 1); if (onceTurn(b, p, "tauntEnergy")) s.energy += v("tauntEnergy"); }
    if (def.energyPerHit) s.energy += Math.min(def.energyPerHit, t.hitN ?? 0);
    if (rng)
    {
        if (def.drawIfBlock && s.block >= def.drawIfBlock.min) drawN(s, def.drawIfBlock.n, rng);
        if (def.drawIfHit && t.hitN) drawN(s, def.drawIfHit, rng);
        if (def.drawIfTaunt && b.taunt === p) drawN(s, def.drawIfTaunt, rng);
        if (def.drawGuard) drawOnly(s, def.drawGuard, rng, x => x.g > 0);
        if (def.drawPerBuff) drawN(s, Math.min(def.drawPerBuff, 1 + t.buf), rng);
        if (def.drawPerEnergy) drawN(s, Math.min(def.drawPerEnergy, 1 + s.energy), rng);
        if (def.drawHeal) drawOnly(s, def.drawHeal, rng, x => isHealCard(effDef(x)));
        if (def.drawIfPoison && sickly) drawN(s, def.drawIfPoison, rng);
        if (def.drawIfDisc && discN(s, c) >= def.drawIfDisc.min) drawN(s, def.drawIfDisc.n, rng);
        if (def.drawIfLuck && luckOf(b, p) >= def.drawIfLuck.min) drawN(s, def.drawIfLuck.n, rng);
        if (stance) drawN(s, def.ifStance?.draw ?? 0, rng);
        if (def.drawAll) for (const q of alive(b))
        {
            const o = b.st[q] as PlayerBattle, n = def.drawAll + (alone ? def.drawSolo ?? 0 : 0);
            if (o.done) pstOf(o).nextDraw += n; else drawN(o, n, rng);       // もう番を終えた仲間が引いても、使えずに捨てるだけなので、次の番に回す
        }
    }
    if (def.allyAtk || def.allyDef) for (const q of alive(b)) addBonus(b, q, up(def.allyAtk), up(def.allyDef));
    if (def.doubleBuff) for (const q of alive(b)) addBonus(b, q, grownAtk(b, q), grownDef(b, q));         // 総力戦
    if (def.charge) s.charge = (s.charge ?? 0) + def.charge + v("chargePlus");
    if (def.nextEnergy) s.nextEnergy = (s.nextEnergy ?? 0) + def.nextEnergy;
    if (def.giveEnergy)
    {
        for (const q of alive(b)) if (q !== p || alone) (b.st[q] as PlayerBattle).energy += def.giveEnergy;
        if (v("giveSelf")) s.energy += def.giveEnergy;
    }
    for (let k = 0; k < (def.fromDisc ?? 0) && s.disc.length > 0 && !stopFull(s, () => true); k++) s.hand.push(s.disc.pop() as Card);      // 弔いの静けさ：捨て札の上は、配列の最後。この番に出したカード（spent）は戻さない（エネルギーのカードを何度も出せて、番が終わらなくなる）
    if (def.drawPerHeal) t.healDraw = (t.healDraw ?? 0) + def.drawPerHeal;
    if (def.healCardG) t.healG = (t.healG ?? 0) + def.healCardG;
    if (def.healFree) t.healFree = (t.healFree ?? 0) + def.healFree;
    if (def.onceLess) t.onceLess = (t.onceLess ?? 0) + def.onceLess;
    if (def.curse) for (const q of targets) { const st = foeSt(b, q); st.curse = (st.curse ?? 0) + def.curse; }
    if (def.poison) for (const q of targets) addPoison(b, p, q, def.poison);
    if (def.poisonMult) for (const q of targets) { const st = foeSt(b, q); if (st.poison) st.poison = Math.floor(st.poison * def.poisonMult); }
    if (def.chargeByPoison) s.charge = (s.charge ?? 0) + (foeSt(b, tgt).poison ?? 0) * def.chargeByPoison + v("chargePlus");  // 凶星：このカードで付けた毒も数える
    if (def.weak) for (const q of targets) { const st = foeSt(b, q); st.weak = Math.max(st.weak ?? 0, def.weak + v("weakPlus")); addTally(b, p, "ailment"); }
    const stuns = !!def.stun && b.kind !== "boss";
    if (stuns) for (const q of targets) { const st = foeSt(b, q); st.stun = Math.max(st.stun ?? 0, def.stun as number); }
    if (v("statusCoin") && (((def.bleed || def.bleedPerHit || def.poisonPerHit) && hit) || def.poison || def.weak || stuns)) addCoin(b, p, v("statusCoin"));
    if (def.drawPerStatus && rng) drawN(s, Math.min(def.drawPerStatus, statusKinds(b) * (def.each ?? 1)), rng);             // 薬の調合：このカードの毒を付けてから数える
    if (def.counter) addCounter(b, p, def.counter);
    if (def.counterAll) { b.counterAll = b.counterAll ?? []; if (!b.counterAll.includes(p)) b.counterAll.push(p); }
    if (def.parryVuln) { b.parryVuln = b.parryVuln ?? {}; b.parryVuln[p] = (b.parryVuln[p] ?? 0) + def.parryVuln; }
    if (def.parry) addParry(b, p, def.stay);
    if (def.redraw && rng) redrawHand(s, rng);
    if (rng) for (let k = 0; k < (def.autoplay ?? 0); k++) autoPlay(b, p, rng);
}

/** 山札から、fits に合うカードだけを n 枚引く（無くなったら、捨て札を混ぜる）。手札の上限は drawN と同じ */
function drawOnly(s: PlayerBattle, n: number, rng: Rng, fits: (c: Card) => boolean): void
{
    for (let k = 0; k < n; k++)
    {
        if (stopFull(s, fits)) break;
        if (!s.draw.some(fits) && s.disc.length) { s.draw = rng.shuffle(s.draw.concat(s.disc)); s.disc = []; }
        const i = s.draw.findIndex(fits);
        if (i >= 0) s.hand.push(...s.draw.splice(i, 1));
    }
}

/** ボス戦の合成を記録する。合成したカードをもう一度合成したら、もとのカードを引きつぐ。先読み（tools/balance）が戦いを写して使うので、並びは書き換えずに作り直す */
function noteMerge(b: Battle, p: number, x: Card, y: Card, made: Card): void
{
    const list = (b.merged?.[p] ?? []).slice();
    const from = [x, y].flatMap(c => { const k = list.findIndex(m => sameCard(m.made, c)); return k < 0 ? [{ ...c }] : (list.splice(k, 1)[0] as Merged).from; });
    b.merged = { ...b.merged, [p]: [...list, { from, made: { ...made } }] };
}

/** 手札の2枚を合成する（エネルギーを使う。その戦いの間だけ。ボス戦の分は、勝つと1枚だけ残せる）。できたら true */
export function mergeInHand(b: Battle, p: number, i: number, j: number): boolean
{
    const s = usable(b, p);
    if (!s || i === j || s.energy < P.mergeCost) return false;
    const x = s.hand[i], y = s.hand[j];
    if (!x || !y || !canMerge(x, y)) return false;
    delete b.news;
    s.hand = s.hand.filter((_, k) => k !== i && k !== j);
    const made = mergeCard(x, y);
    s.hand.push(made);
    s.energy -= P.mergeCost;
    if (b.kind === "boss") noteMerge(b, p, x, y, made);
    if (x.tie === undefined || x.tie !== y.tie) for (const c of [x, y]) cutTie(b, p, c.tie);      // つながれた2枚どうしを合わせたら、糸はほどける
    return true;
}

export function endTurn(b: Battle, p: number): void { const s = b.st[p]; if (s && isUp(b, p)) s.done = true; }
/** 戦える人が全員、番を終えたか（戦える人がいなければ true） */
export const allDone = (b: Battle): boolean => alive(b).every(p => (b.st[p] as PlayerBattle).done);
/** 全員が倒れた（負け） */
export const partyDown = (b: Battle): boolean => b.ps.length > 0 && alive(b).length === 0;

/** damage＝敵の攻撃で受けたダメージ、bled＝敵が出血・毒で受けたダメージ、hurt＝人が出血・毒で受けたダメージ、got＝大技で付いた効果、drained＝敵が吸い取って回復した体力の合計、attacked＝敵の攻撃を受けた人（守りで防ぎきった人も） */
export interface RoundResult { damage: Record<number, number>; fallen: number[]; lost: boolean; bled?: number; hurt?: Record<number, number>; got?: Record<number, SkillFx[]>; drained?: number; attacked?: number[] }

/** 敵の出血・毒：番の終わりに、敵が行動する前にダメージ。それで倒れた敵は、行動しない。返すのは、減った体力の合計 */
function foeDots(b: Battle): number
{
    let bled = 0, bleedOnly = 0, ill = 0;                                     // ill＝毒のダメージを受けた敵の数
    const was = foeSnap(b);
    for (let i = 0; i < foeCount(b); i++)
    {
        const f = foeHp(b, i), st = foeSt(b, i);
        if (f.hp <= 0) continue;
        const bl = (st.bleed ?? []).reduce((n, x) => n + x.dmg, 0), d = bl + (st.poison ?? 0);
        if (d <= 0) continue;
        bled += hurtFoe(b, i, d, "dot"); bleedOnly += bl;
        for (const x of st.bleed ?? []) if (x.leech && x.by !== undefined && isUp(b, x.by)) healHp(b, x.by, Math.floor(x.dmg / 2));     // 血を吸う刃
        if (st.poison) { ill++; st.poison = Math.max(0, st.poison - 1); }
        st.bleed = (st.bleed ?? []).map(x => ({ ...x, turns: x.turns - 1 })).filter(x => x.turns > 0);
    }
    for (const p of alive(b)) { const r = pv(b, p, "bleedLeech"); if (r && bleedOnly > 0) healHp(b, p, Math.floor(bleedOnly * r / 100)); }   // 吸血
    if (ill) for (const p of alive(b)) gainBlock(b, p, ill * (b.st[p]?.pwx?.poisonGuard ?? 0));             // 毒見役：敵が動く前なので、この番の攻撃から守れる
    onKills(b, was, alive(b));
    was.forEach((w, i) =>                                                    // 解放の数え：出血・毒で倒れた敵は、最後に付けた人の分（分からなければ、立っている全員の分）
    {
        if (w.hp <= 0 || foeHp(b, i).hp > 0) return;
        const by = b.dotBy?.[i];
        for (const p of by !== undefined ? [by] : alive(b)) addTally(b, p, "kill");
    });
    return bled;
}

/**
 * 番の終わり：敵が行動する。守りで減らしたあとのダメージを体力から引き、手札を捨て札へ送る。
 * 体力が0になった人は down に入る。全員が倒れたら lost。次の番は beginRound で始める（敵が倒れていれば呼ばない）。
 * rng は、番の終わりのさいころ（勝負勘）のため。渡さなければ、振らない
 */
export function endRound(b: Battle, rng?: Rng): RoundResult
{
    const dropHands = (): void =>
    {
        for (const p of b.ps)
        {
            const s = b.st[p] as PlayerBattle, stay = !!s.pst?.keepHand && isUp(b, p);                      // 軽い足取り：残した手札は、次の番も手もとにある
            toDisc(s, (s.spent ?? []).concat(stay ? [] : s.hand)); s.hand = stay ? s.hand.map(clean) : [];
            delete s.spent; delete s.pst?.keepHand;
        }
    };
    delete b.news;
    for (const p of b.ps) { const t = b.st[p]?.pst; if (t) { delete t.dice; delete t.hitN; delete t.parN; } }
    const bled = foeDots(b);
    if (bled > 0 && defeated(b)) { dropHands(); return { damage: {}, fallen: [], lost: false, bled }; }
    petsAct(b);                                                                                             // 召喚獣：持ち主の番の終わりに行動
    for (const p of b.ps)                                                                                   // 鉄壁の拳・盾で殴る：番の終わりに、残った守りの一部を敵に
    {
        const s = b.st[p] as PlayerBattle, rate = (s.pwx?.endAtk ?? 0) + pv(b, p, "endAtk"), keep = pv(b, p, "blockNextAtk");
        if (keep && isUp(b, p)) { const o = pwxOf(s); o.nextAtk = (o.nextAtk ?? 0) + Math.floor(s.block * keep / 100); }   // 鍛えられた腕：残った守りを、次の攻撃に
        if (rate && isUp(b, p) && s.block > 0 && !defeated(b)) { const was = foeHpList(b); hurtFoe(b, pickFoe(b), Math.floor(s.block * rate / 100), "end", p); tallyKills(b, p, was); }
        if (s.pwx?.restCharge && s.energy > 0 && isUp(b, p)) s.charge = (s.charge ?? 0) + s.pwx.restCharge * s.energy + pv(b, p, "chargePlus");      // 時の砂（エネルギーは減らないので、貯め上手とも合わせられる）
        if (!isUp(b, p) || !s.pst || s.pst.turn === 0) continue;                                            // 途中から入ったばかりの人は、まだ番が来ていない
        if (s.pst.atk === 0)                                                  // 母の盾・引き際：守りに専念した
        {
            const up = pv(b, p, "noAtkEnergy"), most = pv(b, p, "noAtkEnergyMax");
            if (up > 0 && (most === 0 || (s.pst.rested ?? 0) < most)) { s.nextEnergy = (s.nextEnergy ?? 0) + up; s.pst.rested = (s.pst.rested ?? 0) + 1; }
            s.pst.nextDraw += s.pst.calm ?? 0;
        }
        if (rng && pv(b, p, "dicePct") && !defeated(b))                                                     // 勝負勘：さいころ
        {
            s.pst.dice = rng.int(100) < pv(b, p, "dicePct");
            if (s.pst.dice) { const was = foeHpList(b); hurtFoe(b, pickFoe(b), pv(b, p, "diceHit"), "end", p); tallyKills(b, p, was); } else s.pst.nextDraw += pv(b, p, "diceDraw");
        }
    }
    if (defeated(b)) { dropHands(); return { damage: {}, fallen: [], lost: false, ...(bled > 0 ? { bled } : {}) }; }
    const hurt: Record<number, number> = {}, got: Record<number, SkillFx[]> = {};
    let drained = 0;
    for (const p of alive(b)) { const n = sufferAil(b, p); if (n > 0) hurt[p] = n; }                       // 人の出血・毒。敵が先に倒れていたら、受けない
    const damage: Record<number, number> = {}, attacked: number[] = [];
    const fallen: number[] = [];
    for (const i of liveFoes(b))
    {
        if (foeHp(b, i).hp <= 0) continue;                                                               // 敵みんなに当たる反撃（反撃の嵐）や、仲間の破裂で、動く前に倒れた
        const acts = actsOf(b, i), st = foeSt(b, i), sick = isSick(st);                                 // 行動は、弱体・しびれの残りを減らす前に決める
        foeWakes(b, i);
        if ((st.stun ?? 0) > 0) st.stun = (st.stun as number) - 1; else if ((st.weak ?? 0) > 0) st.weak = (st.weak as number) - 1;
        for (const [k, a] of acts.entries())
        {
            if (k > 0 && (foeHp(b, i).hp <= 0 || alive(b).length === 0)) break;                         // 2つ目の行動の前に、反撃で倒れた・人がみんな倒れた
            beforeHit(b, i, a);
            for (const p of victimsOf(b, i, a))
            {
                if (!isUp(b, p)) continue;
                const was = foeHpList(b), { d, times } = swing(b, p, i, a, sick), fx = a.fx;
                tallyKills(b, p, was);                                                                   // 反撃・返し技などで倒した分
                damage[p] = (damage[p] ?? 0) + d;
                landed(b, i, p, d, times);
                if (a.dmg > 0 && !attacked.includes(p)) attacked.push(p);
                if (b.hp[p] === 0) { fall(b, p); fallen.push(p); }
                if (!fx || (d <= 0 && !fx.sure)) continue;                                               // 大技の効果は、守りきれなかったときだけ（sure は、守っても付く）
                const foe = foeHp(b, i);
                if (fx.k === "drain") { const h = foe.hp > 0 ? Math.min(foe.max - foe.hp, Math.floor(d * (fx.n ?? 0) / 100)) : 0; foe.hp += h; drained += h; }
                else if (fx.k !== "pierce" && isUp(b, p)) inflict(b.st[p] as PlayerBattle, fx, times);
                if (isUp(b, p)) (got[p] = got[p] ?? []).push(fx);
            }
            afterAct(b, i, a, rng);
        }
        const was = foeHpList(b);
        afterTurn(b, i, acts.reduce((n, a) => n + a.dmg * a.n, 0));
        for (const p of alive(b)) tallyKills(b, p, was);                                                 // とけて、ひとりでに倒れた敵は、立っている全員の分（毒で、付けた人が分からないときと同じ）
    }
    for (const p of alive(b)) { const t = pstOf(b.st[p] as PlayerBattle); if (damage[p] === 0 && t.soak > 0) t.nextDraw += pv(b, p, "fullBlockDraw"); }   // 休まぬ体：全部を守りで防いだ
    dropHands();
    return { damage, fallen, lost: partyDown(b), attacked, ...(bled > 0 ? { bled } : {}), ...(Object.keys(hurt).length ? { hurt } : {}), ...(Object.keys(got).length ? { got } : {}), ...(drained ? { drained } : {}) };
}

/** いま番を終えたら、p が敵ごとに受けるダメージ（敵の番号の順。守り・受け流し・パッシブを入れた数。画面に出す）。戦いの状態は変えない */
export function previewHits(b: Battle, p: number): number[]
{
    const out = Array.from({ length: foeCount(b) }, () => 0);
    if (!isUp(b, p)) return out;
    const c = JSON.parse(JSON.stringify(b)) as Battle;                       // 1戦に1回のものなどを使ってしまわないように、写しで計算する
    gainBlock(c, p, (c.st[p]?.pwx?.poisonGuard ?? 0) * liveFoes(c).filter(i => foeSt(c, i).poison).length);      // 毒見役の守りは、敵が動く前に付く
    for (const i of liveFoes(c)) for (const a of actsOf(c, i))
    {
        if (foeHp(c, i).hp <= 0) break;                                       // 動く前に、反撃で倒れた
        beforeHit(c, i, a);
        if (victimsOf(c, i, a).includes(p)) out[i] = (out[i] as number) + swing(c, p, i, a, isSick(foeSt(c, i))).d;
    }
    return out;
}
/** 敵ぜんぶの分を足したもの */
export const previewHit = (b: Battle, p: number): number => previewHits(b, p).reduce((n, x) => n + x, 0);

/** 敵 i の行動1つを、p が受ける（何回も当てる攻撃なら、その全部。途中で、反撃で敵が倒れたら、そこで止まる）。d＝減った体力の合計、times＝守りをぬけた回数 */
function swing(b: Battle, p: number, i: number, a: FoeAct, sick: boolean): { d: number; times: number }
{
    const pool = { used: 0 }, dig = drillOf(b, i);
    let d = 0, times = 0, more = 0;
    for (let k = 0; k < Math.max(1, a.n) && (b.hp[p] ?? 0) > 0 && (k === 0 || foeHp(b, i).hp > 0); k++)
    {
        const was = pool.used, x = enemyHit(b, p, i, a.dmg + more, sick, a.fx, pool);
        d += x;
        if (x > 0) times++;
        if (pool.used > was) more += dig;                                    // 穴あけ虫：守りに当たるたび、次の1回が強くなる
    }
    return { d, times };
}

/**
 * 敵 i の攻撃を、p が1回受ける（fx＝大技なら、その効果）。守り・受け流し・反撃・パッシブを入れて、体力を減らす。減った量を返す（倒れたかどうかは、体力が0かで分かる）。
 * 守りは、敵の行動1つごとに、まるごと効く。何回も当てる攻撃では、前の回に使った分（pool.used）だけ減っていく。1回ごとに全部効くと、小さい攻撃を何回当てられても痛くないため
 */
function enemyHit(b: Battle, p: number, i: number, dmg: number, sick: boolean, fx: SkillFx | undefined, pool: { used: number }): number
{
    const s = b.st[p] as PlayerBattle, t = pstOf(s), px = s.pwx, v = (k: PassiveFx): number => passiveSum(s.pas, k);
    if (dmg > 0 && t.tu.includes("nullRound")) return 0;                                                   // 完全回避：この番は、もう何も当たらない
    let dm = dmg;
    if (dm > 0)
    {
        dm -= v("hitLess") + (b.taunt === p ? v("tauntLess") : 0) + (sick ? v("statusLess") : 0) + (mySummons(b, p).length > 0 ? v("summonLess") : 0);
        if (s.hand.length >= v("keepHandN")) dm -= v("keepHandLess");                                       // 身軽：手札を残して番を終えた
        dm = Math.max(0, dm);
    }
    if (px?.cut && !px.cutUsed && dm > 0) { dm = Math.max(0, dm - px.cut); px.cutUsed = true; }              // 揺れる羽織：最初の攻撃を弱める
    const parried = parries(b, p), guard = Math.max(0, Math.floor(guardLeft(fx, s.block) * cagedGuard(b, p) / 100) - pool.used);
    let d = parried ? 0 : Math.max(0, dm - guard);                                                        // 受け流しは、ダメージ0
    if (d > 0 && onceFight(b, p, "nullRound")) { t.tu.push("nullRound"); return 0; }
    if (d > 0 && v("halfPct") && s.block >= v("halfMin")) d = Math.floor(d * v("halfPct") / 100);                  // 不動
    if (d > 0 && onceFight(b, p, "nullHit")) d = 0;                                                         // 残像
    if (!parried) { const g = Math.min(dm, guard); t.soak += g; pool.used += g; }
    if (dmg > 0) { t.hitN = (t.hitN ?? 0) + 1; if (parried) t.parN = (t.parN ?? 0) + 1; }
    // やり返す
    const back = (n: number, k = i): void => { if (n > 0) hurtFoe(b, k, n, "back", p); };
    const give = (n: number, k = i): void => { if (n > 0) { back(n, k); t.back = (t.back ?? 0) + n; } };       // 返した分は、数えておく（恨みの一撃）
    if (dmg > 0 && b.counter?.[p])                                                                          // 反撃（殴ってきた敵に。反撃の嵐なら、敵みんなに）
    {
        const n = (b.counter[p] as number) + v("counterPlus") + (isLow(b, p) ? v("lowCounter") : 0);
        if (b.counterAll?.includes(p)) for (const k of liveFoes(b)) give(n, k); else give(n);
        t.nextDraw += v("counterDraw");
        if (onceTurn(b, p, "counterEnergy")) s.nextEnergy = (s.nextEnergy ?? 0) + v("counterEnergy");
    }
    if (dm > 0 && b.mult?.[p]) give(dm * (b.mult[p] as number));                                              // 倍返し
    if (dm > 0 && parried && (b.parryRet?.includes(p) || v("parryReturn"))) give(dm);                          // 返し技
    if (dmg > 0) give(v("thorns"));                                                                        // 痛み返し
    if (d > 0 && v("reflect")) give(Math.floor(d * v("reflect") / 100));                                      // 報復
    if (dm > 0 && px?.rage) addBonus(b, p, 1);                                                             // 怒りの盾
    if (dmg > 0 && t.hitAtk < v("hitAtkMax")) { t.hitAtk += v("hitAtk"); addBonus(b, p, v("hitAtk")); }        // 怒りの鎧
    if (dmg > 0 && parried)                                                                                // 受け流した
    {
        back(v("parryHit"));
        const open = b.parryVuln?.[p] ?? 0, st = foeSt(b, i);
        if (open) st.vulnNext = (st.vulnNext ?? 0) + open;                                                   // 空振り誘い
        s.nextEnergy = (s.nextEnergy ?? 0) + v("parryEnergy");
        if (onceTurn(b, p, "parryDraw")) t.nextDraw += v("parryDraw");
        if (onceTurn(b, p, "parryNextAtk")) { const o = pwxOf(s); o.nextAtk = (o.nextAtk ?? 0) + v("parryNextAtk"); }
    }
    const before = b.hp[p] as number;
    b.hp[p] = Math.max(0, before - d);
    t.lost += before - b.hp[p];
    if (v("rageMax")) t.rage = Math.min(v("rageMax"), t.rage + d);                                          // 怒りの蓄積
    // 倒れる攻撃を受けたとき
    if (b.hp[p] === 0 && onceFight(b, p, "endure")) { b.hp[p] = 1; const g = v("endureBlock"); if (g) { gainBlock(b, p, g); t.nextBlock += g; } }
    if (b.hp[p] === 0 && px?.last) { b.hp[p] = 1; px.last = false; }                                         // 最後の灯：1度だけ立ち上がる
    if (b.hp[p] === 0 && onceFight(b, p, "deathReturn")) { back(d * v("deathReturn")); if (defeated(b)) b.hp[p] = 1; }   // 死の覚悟：それで敵がみんな倒れたら、踏みとどまる（1人で遊ぶときも意味があるように）
    if (b.hp[p] === 0 && onceFight(b, p, "riseHp")) b.hp[p] = v("riseHp");                                    // 生き返りの術
    return d;
}

/**
 * 戦闘で使うアイテムの効果（自分の番のあいだ、何度でも。エネルギーは使わない）。使えたら true。
 * healSelf＝自分の体力を回復（上限まで。倒れた人は起こせない）／buffAtk・buffDef＝この戦いの間、攻撃のダメージ・守りに＋／hitEnemy＝敵にダメージ／energy＝この番のエネルギーを増やす
 */
export function useBattleItem(b: Battle, p: number, use: string, amount: number): boolean
{
    const s = usable(b, p);
    if (!s) return false;
    delete b.news;
    if (use === "healSelf") healBy(b, p, p, amount);
    else if (use === "buffAtk" || use === "buffDef")
    {
        if (use === "buffAtk") addBonus(b, p, amount); else addBonus(b, p, 0, amount);
    }
    else if (use === "hitEnemy") { const was = foeSnap(b); hurtFoe(b, pickFoe(b), amount, "item", p); onKills(b, was, [p]); tallyKills(b, p, was.map(w => w.hp)); }
    else if (use === "energy") s.energy += amount;
    else return false;
    return true;
}
