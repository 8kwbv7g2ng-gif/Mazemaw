// 戦いで、いつ、どの動きを出すか（攻撃・魔法・特技・防ぐ・ダメージ・倒れる・蘇生）。画面に頼らない計算だけなので、テスト（tests/client/special.test.ts）からも読める。
// 動きの中身は acts/、出す仕組みは dolls.ts・hero.ts、呼ぶ所は app.ts。
// 特技を出すカードの分け方は、Code の案（仮）。「その人が得意なカードを出したとき」に、その人らしい技が出るようにした
import {
    type Action, type ActiveFx, type Battle, type Card, type CardDef, type Note,
    actsOf, alive, effDef, foeSt, isBetCard, isBuffCard, isHealCard, isHurtCard, isInstant, isLuckCard, isReviveCard, isStatusCard, liveFoes, nextAtkOf, passiveSum, skillNow, victimsOf,
} from "../core";
import { hasReel } from "./fightshow";

// ---------- 自分の番 ----------
/** 出したカードで、敵を攻撃したか（dmg）・狙った敵が、もう出血していたか（bled） */
interface Shown { dmg: boolean; bled: boolean }
/**
 * 特技を出すとき。card＝このカードなら出す、button＝ボタンで使うパッシブ（すぐ効く物は押したとき、構える物は、効くカードを出したとき）。
 * once＝1ターンに1回だけ（敵に当たる長い技。2枚目からは魔法にして、待たせない）
 */
interface Skill { card: (d: CardDef, s: Shown) => boolean; button?: ActiveFx; once?: boolean }

const never = (): boolean => false;
/** 回復・蘇生のカードではない（攻めの人が、もらった回復のカードを出したとき） */
const fights = (d: CardDef): boolean => !isHealCard(d) && !isReviveCard(d);
export const SKILLS: Readonly<Record<string, Skill>> = {
    kiri: { card: (d, s) => !s.dmg && !d.gamble && fights(d) },                                                     // 残像：影走りなどの、構えのカード
    zakuro: { card: (d, s) => s.dmg && s.bled && !!(d.bleed || d.bleedUp || d.perBleed || d.bleedBurst || d.drawIfBleed), once: true },      // 血の宴：もう出血している敵に、出血のカードを当てた
    kanna: { card: (d, s) => !s.dmg && !!(isHurtCard(d) || d.cliff || d.healLost || d.power?.hurtAoe) },               // 痛みの力：体力を減らして、強くなるカード
    zanku: { card: (d, s) => s.dmg && !!(isHurtCard(d) || d.lowHpMult || d.noBlock || d.noBlockBonus || d.autoplay || (d.hits ?? 0) >= 3 || d.handHits || d.growHits || d.xHits), button: "actDouble", once: true },      // 修羅：捨て身と、何度も斬るカード
    noa: { card: never }, dario: { card: never }, rei: { card: never },                                              // 守りの3人の特技は、敵の攻撃を受けたとき（replyOf）
    berta: { card: (d, s) => !s.dmg && !!(d.guardAll || d.othersG || d.taunt || d.halfFoe || d.power?.gAll) },       // みんなの盾
    vio: { card: (d, s) => !s.dmg && isBuffCard(d), button: "actFree" },                                             // 総指揮
    kuroe: { card: (d, s) => !s.dmg && !!(d.charge || d.chargeMult || d.nextEnergy || d.giveEnergy || d.energy || d.power?.energy || d.power?.restCharge), button: "actRedraw" },      // 時をためる
    yohan: { card: (d, s) => (s.dmg ? !!d.usePoison : isStatusCard(d) && (!!d.aoe || !!d.once || (d.cost ?? 1) > 1)) || !!d.power?.poisonGuard },      // 毒を飲んで、毒をまく：敵全体の毒・毒の爆発・珍しい薬・毒見。ふつうの毒は、びんを投げる（魔法）
    tomoe: { card: (d, s) => s.dmg && !!(d.assist || d.nextAtkOthers || d.afterAlly || d.followEach || d.followSum) },      // 阿吽の呼吸：仲間と合わせる攻撃
    yuno: { card: (d, s) => !s.dmg && (isHealCard(d) || !!d.power?.regen), button: "actHeal2" },                     // 奇跡の手
    carlo: { card: d => isReviveCard(d) || !!(d.ghost || d.fromDisc) },                                              // 弔いの輪：倒れた仲間・亡霊・捨てたカードを、呼びもどす
    marin: { card: d => !!(d.summon || d.perSummon || d.summonAtk || d.summonTurns || d.actNow || d.sendSummon), button: "actSummon" },      // 獣を呼ぶ
    nero: { card: d => !!d.revHeal, button: "actHealAoe", once: true },                                              // 回復を、ひっくり返す
    jack: { card: (d, s) => s.dmg && !!d.gamble && !hasReel(d.id), button: "actHit", once: true },                   // 必中の一撃。くじの出る大技は、帽子から大当たり（魔法）
    tobi: { card: (d, s) => !s.dmg && (isLuckCard(d) || !!d.gByLuck) },                                              // 幸運のおどり
    lotta: { card: (d, s) => !s.dmg && !!(d.coin || d.coinByLuck || d.gl || d.gx || d.power?.coinEach) },            // 大もうけ
    noel: { card: (d, s) => s.dmg && isBetCard(d), once: true },                                                     // 全てを賭ける：体力を賭けて、勝ったとき
};
/** 呼んだ獣を、すける霊ではなく、絵の獣のまま見せる人（2027-01-01 ユーザー「あとから精霊が出てこないようにして」）。動きの中で本物の獣が来て、帰っていくので、そのあとに緑の霊が立つと、別の物が出てきたように見える */
export const ownBeasts = (id: string): boolean => id === "marin";
/** マリンの獣は、呼ぶたびに変わる（dolls.ts）。カードの名前に獣の名前があるときだけは、その獣にする（special1＝狼、special2＝鷹、special3＝熊） */
const BEAST: Readonly<Record<string, string>> = { 子狼: "special1", 大鷲: "special2", 天翔ける王: "special2" };
/** 名前で決まっている獣の、特技の動き（決まっていなければ undefined） */
export const beastMove = (name: string): string | undefined => BEAST[name];
/** 呼んだ獣（カルロは、弔いの輪に立つ光の人）が、動きの中に出てきて、終わりに消えるか。召喚獣の霊（beast.ts）は、それが消えてから現れる（いっしょに出ると、重なって、2匹いるように見える） */
export const callsBeast = (id: string, name: string): boolean => (id === "marin" || id === "carlo") && name.startsWith("special");

/** カードを出す・ボタンを押す前の写し。ルールは状態をその場で書きかえるので、動きを選ぶのに要る分だけ、先に覚えておく。arm＝構えていたパッシブ、foe＝狙った敵、bled＝その敵が、もう出血していた、round＝何ラウンドめか、mates＝いっしょに戦っている仲間が持っている物（holdOf） */
export interface Was { card?: Card; skill?: ActiveFx; arm: readonly string[]; foe: number; bled: boolean; round: number; mates: Readonly<Record<number, readonly number[]>> }
/** その人が、いま持っている良い物：体力・守り・エネルギー・手札の枚数・攻撃と守りの＋・次の攻撃の＋・受け流し・成功率の＋・毎番の守り・敵の攻撃が半分になる番 */
function holdOf(b: Battle, q: number): number[]
{
    const s = b.st[q], n = b.bonus?.[q];
    return [b.hp[q] ?? 0, s?.block ?? 0, s?.energy ?? 0, s?.hand.length ?? 0, n?.a ?? 0, n?.g ?? 0, nextAtkOf(b, q), b.parry?.includes(q) ? 1 : 0, b.luck?.[q] ?? 0, b.gAll ?? 0, b.half ?? 0];
}
export function wasOf(b: Battle, me: number, a: Action, foe: number): Was | null
{
    const s = b.st[me], card = a.t === "card" ? s?.hand[a.i] : undefined, skill = a.t === "skill" ? a.k : undefined;
    const mates = Object.fromEntries(b.ps.filter(q => q !== me).map(q => [q, holdOf(b, q)]));
    return card || skill ? { ...(card ? { card } : {}), ...(skill ? { skill } : {}), arm: [...(s?.pst?.arm ?? [])], foe, bled: (foeSt(b, foe).bleed ?? []).length > 0, round: b.turn, mates } : null;
}
/**
 * 効き目をもらった仲間（左の行が光る。hero.ts）。1人だけを回復するカードで、みんなが光ると、だれに効いたか分からなくなるので、前とくらべて、何かが増えた人だけにする。
 * かばうカードと、毎番みんなを回復するカードは、出したときには数が増えないが、みんなのための物なので全員。トモエ（阿吽の呼吸）は、この番に先に攻撃していた人の刃を合わせるので、その人も
 */
function giftsOf(id: string, was: Was, now: Battle | null, me: number): number[]
{
    if (!now) return [];
    const d = effDef(was.card), all = !!(d?.taunt || d?.power?.regen);
    return alive(now).filter(q => q !== me && (all || (id === "tomoe" && !!now.atkd?.includes(q)) || holdOf(now, q).some((n, i) => n > (was.mates[q]?.[i] ?? 0))));
}

/** 自分の番にする動き。name＝動きの名前（""＝動かない）、foes＝当てる敵の番号、hits＝敵に当たる（ダメージの数字などを、当たる瞬間に出す）、once＝1ターンに1回だけの特技を使った、gifts＝特技の光をもらう仲間 */
export interface Own { name: string; foes: number[]; hits: boolean; once: boolean; gifts: number[] }
const STILL: Own = { name: "", foes: [], hits: false, once: false, gifts: [] };

/** 出したカードと、その結果から、自分の番の動きを選ぶ。was＝出す前の写し（アイテムなら無し）、now＝出したあとの戦い（終わっていれば null）、spent＝この番に、もう1ターンに1回の特技を使った */
export function ownMove(id: string, was: Was | null, now: Battle | null, me: number, fx: Note["fx"], spent: boolean): Own
{
    if (now && (now.hp[me] ?? 0) <= 0) return STILL;                    // 命の献上：自分が倒れる（倒れる動きは hero.ts が始める）
    const skill = SKILLS[id], hit = fx?.act ? fx.foes ?? [] : [], on = fx?.side === "enemy" || hit.length > 0;      // hit＝攻撃した敵。敵にかわされても、守りで全部止められても入っている（core の watchBlow）ので、当たったときと同じ動きで斬りかかる。くじがはずれたときは、入っていない
    if (!was) return on ? { ...STILL, name: fx?.act === "cast" ? "cast" : "attack", foes: hit, hits: hit.length > 0 } : STILL;      // 敵に当てるアイテム
    const d = effDef(was.card), s: Shown = { dmg: hit.length > 0, bled: was.bled };
    if (was.skill) return skill?.button === was.skill && isInstant(was.skill) ? { ...STILL, name: "special", gifts: giftsOf(id, was, now, me) } : STILL;      // 構えるだけのボタンでは、まだ動かない
    // 毒などを付けただけのカードは、付けた敵に向ける
    const ail = !!d && !s.dmg && isStatusCard(d), foes = s.dmg ? hit : ail ? [was.foe, ...(d.aoe && now ? liveFoes(now).filter(i => i !== was.foe) : [])] : [], hits = foes.length > 0;
    const armed = !!skill?.button && was.arm.includes(skill.button) && (now ? !(now.st[me]?.pst?.arm ?? []).includes(skill.button) : s.dmg);
    if (armed || (d && skill?.card(d, s) && !(skill.once && spent))) return { name: (id === "marin" && BEAST[d?.summon?.name ?? ""]) || "special", foes, hits, once: !armed && !!skill?.once, gifts: giftsOf(id, was, now, me) };
    return on || ail ? { ...STILL, name: d ? "cast" : "attack", foes, hits } : STILL;
}

// ---------- 敵の番 ----------
/** 敵の番の前の用意。敵の番が終わると消えてしまうので、見せる前に覚えておく（battlediff.ts の Drawn） */
export interface Ready
{
    foes: number[];                       // この人を攻撃してくる敵の番号
    big: boolean;                         // 大技か、何体もの攻撃が来る
    wall: boolean;                        // 「不動」：守りが多く、受けるダメージが半分になる
    parry: boolean; ret: boolean;         // 受け流す／受け流して、力を返す
    back: boolean;                        // やり返す（反撃・倍返し・痛み返しなど）
    chip: boolean;                        // 番の終わりに、自分の攻撃が出る（鉄壁の拳・さいころ）
    cover: number[];                      // かばっている仲間（「不動」の盾のうしろ。左の行が光る）
    used: readonly string[]; last: boolean;      // もう使った「1戦に1回」のパッシブと、まだ残っている「最後の灯」
}
export function readyOf(b: Battle, who: number): Ready
{
    const s = b.st[who], v = (k: Parameters<typeof passiveSum>[1]): number => passiveSum(s?.pas, k), foes = liveFoes(b).filter(i => actsOf(b, i).some(a => a.dmg > 0 && victimsOf(b, i, a).includes(who)));      // 1つの番に2回行動する敵もいる
    const parry = !!b.parry?.includes(who), counter = (b.counter?.[who] ?? 0) > 0, ret = parry && (!!b.parryRet?.includes(who) || v("parryReturn") > 0 || v("parryHit") > 0 || counter);
    return {
        foes, big: foes.length > 1 || foes.some(i => skillNow(b, i) !== null), wall: v("halfPct") > 0 && (s?.block ?? 0) >= v("halfMin"), parry, ret,
        back: ret || counter || (b.mult?.[who] ?? 0) > 0 || v("thorns") > 0 || v("reflect") > 0, chip: v("endAtk") > 0 || (s?.pwx?.endAtk ?? 0) > 0 || v("dicePct") > 0, cover: b.taunt === who ? alive(b).filter(q => q !== who) : [],
        used: [...(s?.pst?.used ?? [])], last: !!s?.pwx?.last,
    };
}

export type Reply = "" | "guard" | "damage" | "special" | "revive" | "fall";
/** 敵の攻撃を受けたときの動き。took＝防ぎきった・体力が減った、now＝敵の番のあとの戦い（終わっていれば null）、hp＝残った体力 */
export function replyOf(id: string, was: Ready, now: Battle | null, who: number, took: "" | "guard" | "damage", hp: number): Reply
{
    if (hp <= 0) return "fall";
    const s = now?.st[who], fresh = (k: string): boolean => !was.used.includes(k) && (s?.pst?.used.includes(k) ?? false);
    if (["endure", "deathReturn", "riseHp"].some(fresh) || (was.last && s?.pwx?.last === false)) return "revive";      // 倒れる攻撃を受けたが、立ち上がった
    if (!took) return "";
    if (id === "kiri" && took === "guard" && (fresh("nullHit") || fresh("nullRound"))) return "special";                 // 残像：斬られたのは、影だけ
    if (id === "noa" && (was.wall || (took === "guard" && was.big))) return "special";                                  // 不動
    if (id === "dario" && was.back) return "special";                                                                   // 倍返し
    if (id === "rei" && was.ret) return "special";                                                                      // 力を、そのまま返す
    return took;
}
