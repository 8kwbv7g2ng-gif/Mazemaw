import data from "../../data/passives.json";
import floors from "../../data/floors.json";
import type { CardDef } from "./cards";

/**
 * キャラのパッシブ（ずっと効く能力）。中身は data/passives.json にあり、1つのパッシブ＝効果の種類（fx）と数値の組。
 * 階の最初に、そのキャラの A・B・C から1つ選ぶ。選んだものは最後まで残る（3階では3つが働く）。
 * ここには「表の読み方」だけを置く。効かせる場所は battle.ts（戦い）・run.ts・actions.ts・shop.ts・events.ts（戦いの外）。
 *
 * 効果の種類（％と書いたもの以外は、そのままの数）：
 *  攻撃：multiAtk＝2回以上当たる攻撃の1回ごとに＋／chainAtk＝その番に出した攻撃カード1枚ごとに攻撃＋（chainAtkMax まで。無ければ上限なし）／rampAtk＝その戦いで出した攻撃カード1枚ごとに攻撃＋（rampMax まで）
 *    battleAtk＝戦いの間ずっと攻撃＋／auraAtk＝同じ戦いにいる全員の攻撃＋／lowAtk＝体力が半分以下なら攻撃＋／quarterMult＝体力が4分の1以下なら攻撃が何倍
 *    carryAtk＝前の番から来たエネルギーが carryAtkMin 以上なら攻撃＋／lostAtkMax＝この戦いで失った体力だけ攻撃＋（上限）／coinAtkPer＝コインがこの数たまるごとに攻撃＋1（coinAtkMax まで）／coinPlus＝戦いの中でコインが増えるたび、さらに＋
 *    summonSelfAtk＝自分の召喚獣1体ごとに攻撃＋／rageMax＝受けたダメージだけ次の攻撃＋（上限）
 *    vsBleed・vsPoison＝その状態の敵への攻撃＋／vsWeak＝弱体かしびれの敵への攻撃＋／mergedHits＝合成した攻撃カードの回数＋／multiHits＝2回以上の攻撃の回数＋
 *    atkCountN・atkCountEnergy＝1つの番に攻撃を N 枚出したらエネルギー＋／atkCountNextN・atkCountNextEnergy＝同じく、次の番のエネルギー＋／atkDrawN・atkDraw＝攻撃を N 枚出すごとに引く（番をまたいで数える）／atkBlock＝攻撃カードを出すたび守り＋
 *    critPct・critDmg＝運まかせでない攻撃カードが、critPct％で、ダメージ critDmg％になる（大当たり）／altPlus＝同じ番に攻撃と守りを交互に出すと、攻撃・守りの数字＋／dicePct・diceHit・diceDraw＝番の終わりにさいころを振り、dicePct％で敵に diceHit ダメージ、外れたら次の番に diceDraw 枚多く引く
 *    followUp＝自分の攻撃のあとの追い打ち／followMult＝追い打ち・追撃が何倍／followLostPer＝失った体力がこの数になるごとに追い打ち＋1／assist＝仲間（1人のときは自分）の攻撃への追撃／vulnNext＝敵が次の番に受けるダメージ＋
 *  出血・毒など：bleedDmg・bleedTurns＝付ける出血のダメージ・回数＋／firstBleedDmg・firstBleedTurns＝毎番、最初の攻撃で出血／startBleedDmg・startBleedTurns＝戦いの最初に、敵みんなに出血／bleedLeech＝出血ダメージの何％を回復
 *    bleedKillCoin＝出血中の敵が倒れたらコイン＋／bleedMove・poisonMove＝倒れた敵の出血・毒が、ほかの敵へ移る／atkPoison＝攻撃のたび毒／poisonPlus・weakPlus＝付ける毒・弱体＋／startPoison・startWeak＝戦いの最初に、敵みんなに毒・弱体（startWeak には weakPlus が付かない）／turnPoison＝毎番の始めに、敵みんなに毒／statusCoin＝状態異常を付けるたびコイン＋
 *  体力を減らすカード：hurtLess＝減る量－（最低1）／hurtNextAtk＝次の攻撃＋／hurtBlock＝減った量の何％を守りに／hurtEnergy＝エネルギー＋（1番に1回）／hurtDraw＝引く
 *  体力・守り：hpMax＝体力の上限＋／regen＝毎番の回復／endure＝倒れる攻撃を体力1で耐える（1戦に1回）／endureBlock＝耐えたとき守り＋／riseHp＝倒れても、この体力で立ち上がる（1戦に1回）／deathReturn＝倒れる攻撃のダメージを何倍で返す（1戦に1回）
 *    startBlock＝戦いの最初の守り／bigHitBlock＝敵がいちばん強い攻撃をしてくる番の守り／guardCountN・guardCountBlock＝1つの番に守りカードを N 枚出したら守り＋／lostBlock＝失った体力の何％が毎番の守り／carryBlock＝余った守りの何％を次の番へ／coinBlockPer・coinBlockMax＝コインに応じた毎番の守り／summonBlock＝召喚獣がいれば毎番の守り
 *    defCardG・counterCardG＝守り・反撃のカードの守り＋／guardAllSelf＝全体に守りを与えるカードの、自分の分（％）／blockHeal＝1つの番に1回、守りが付くと回復（1戦で blockHealMax まで）／blockNextAtk＝番の終わりに残った守りの何％を、次の攻撃に足す／fullBlockDraw＝攻撃を全部守りで防いだら、次の番に引く／endAtk＝番の終わりに、守りの何％を敵に
 *  受けるダメージ：hitLess＝いつも－／keepHandN・keepHandLess＝手札を N 枚以上残して番を終えたら－／tauntLess＝かばっている番－／statusLess＝状態異常の敵から－／summonLess＝召喚獣がいれば－
 *    halfMin・halfPct＝守りが halfMin 以上なら、受けるダメージが何％になる／nullHit＝1回のダメージを0に（1戦に1回）／nullRound＝その番の攻撃を全部無効（1戦に1回）
 *  反撃：counterPlus・lowCounter＝反撃＋（lowCounter は体力が半分以下のとき）／turnCounter＝毎番の反撃／thorns＝攻撃されるたび敵にダメージ／reflect＝受けたダメージの何％を返す／hitAtk＝攻撃されるたび攻撃＋（hitAtkMax まで）
 *    counterDraw・counterEnergy＝反撃したら、次の番に引く・エネルギー＋（エネルギーは1番に1回）
 *  受け流し：parryHit＝受け流すたび敵にダメージ／parryEnergy＝次の番のエネルギー＋／parryReturn＝受け流した攻撃を返す／parryNextAtk＝次の攻撃＋（1番に1回）／parryDraw＝次の番に引く（1番に1回）／readParry＝前の番と同じ強さの攻撃が来る番に、受け流しの状態になる（1戦に1回）／startParry＝最初の番は、受け流しの状態
 *  エネルギー・手札：firstDraw・turnDraw＝最初の番・毎番の引く枚数＋／firstEnergy・lateEnergy＝最初の番・2番目以降のエネルギー＋／lateNoBlock＝2番目以降は守りが付かない／noAtkEnergy＝攻撃カードを出さなかった番の、次の番のエネルギー＋（1戦に noAtkEnergyMax 回まで）／carryEnergy＝余ったエネルギーをこの数まで次の番へ（いちばん大きい数だけ働く）
 *  コスト（－）：firstAtkCost・firstBuffCost＝毎番、最初の攻撃・バフ／guardCost＝守りが guardCostMin 以上なら、毎番の最初の攻撃／statusCost＝状態異常（ここまで最低0）／healCost・reviveCost・onceCost＝回復・蘇生・「1戦1回」（最低0。変更前は最低1で、回復カードのほとんどがコスト1になり、効かなくなっていた）／betCost＝体力を賭ける（最低0）／freeFirstPct＝毎番、この％で、最初に出すカードがコスト0（番の始まりに決まる）
 *  バフ・ためる：buffPlus＝バフの数値＋／buffNextAtk＝バフを出すたび次の攻撃＋／buffG＝バフを出すたび守り＋／buffCountN・buffCountEnergy＝1つの番にバフを N 枚出したらエネルギー＋／atkToDef＝戦いの中で増えた攻撃の何％を守りにも
 *    chargePlus＝ためる量＋／chargeUseEnergy＝ためた力を使うとエネルギー＋／chargeDmg＝ためた力を使う攻撃のダメージ（％）／giveSelf＝仲間に渡したエネルギーが自分にも入る／tauntEnergy＝かばうを出した番エネルギー＋
 *  回復・蘇生：healPlus＝回復量＋／healBlock＝回復した人に守り／healNextAtk・healCardBlock・healAtkAll・healHit＝回復カードを出すたび次の攻撃＋・守り＋・戦いの間みんなの攻撃＋・敵1体にダメージ／overHealBlock＝あふれた回復が守りになる
 *    revPoison＝反転回復に、毒1つごとに＋／flipAll＝回復と反転回復の両方が起きる（反転回復からの回復は、この％）／revKillHeal＝反転回復で倒すと回復／revivePlus＝蘇生した人の体力＋／reviveBlock＝蘇生した人に守り／reviveDraw＝蘇生カードで引く／allyDownAtk＝仲間が倒れるたび攻撃＋
 *    1人のとき（蘇生カードで亡霊を呼ぶ）：startGhost＝最初からいる亡霊の数（data の spirit）／ghostBlock＝亡霊を呼ぶと自分に守り／ghostAtk＝亡霊を呼ぶたび攻撃＋（ghostAtkMax まで。その戦いの間）
 *  召喚獣：summonA＝攻撃＋／summonMult＝攻撃が何倍／summonLong＝戦う番＋／startSummon＝最初からいる数（data の pup）／summonCardEnergy＝召喚カードでエネルギー＋
 *  運まかせ：missLuck＝外れた次だけ＋／missLuckUp＝外れるたび＋（戦いの間）／lowLuck＝体力が半分以下のとき＋／startLuck＝戦いの最初に＋／coinLuckPer＝いま持っているコインが、この数たまるごとに＋1（coinLuckMax まで）／luckCap＝上限（95％）＋／flipMiss＝外れを成功に（1戦に1回）／flipAtk・flipBlock＝戦いの最初にコイン投げ。表なら戦いの間ずっと攻撃＋、裏なら守り＋
 *    hitEnergy＝成功するたびエネルギー＋／missBlock・missDraw＝外れたら守り・引く／streakAtk＝続けて成功した数ごとにダメージ＋（streakMax まで）／luckDmg＝成功率が luckDmgMin 以上ならダメージ＋％／lowLuckDmg＝体力が半分以下ならダメージ＋％
 *    luckCardPlus・luckCardBlock・luckCardEnergy＝成功率アップのカードの効果・守り・エネルギー＋（エネルギーは1番に1回）
 *    betLess＝賭ける体力－（最低1）／betDmg＝ダメージ＋％／betRefund＝成功すると賭けた体力が戻る／betSafe＝外れても戻る／betBlock＝賭けるカードを出すたび守り＋／betNextBlock＝賭けた体力の何倍かが、次の番の守りに
 *  戦いの外：restPlus＝休憩の回復＋／winHeal・winCoin＝勝つたび回復・コイン＋／winGuardHeal＝守りが残ったまま勝つと回復／chestCoinPct＝宝箱のコイン＋％／shopOff＝商人の値引き％／restPayCoin・restPayHeal＝休憩でコインを払って回復
 *    betTile＝ギャンブルマスの成功率＋／betTile2＝勝つと報酬2倍／betTileBack＝外れても、賭けたコインの何％が戻る
 *  使いどきを自分で決めるもの（1戦に1回。ボタンで構える）：actDouble＝次の攻撃カードを2回出す／actFree＝次のカードがコスト0／actHeal2＝次の回復カードの効果2倍／actHealAoe＝次の回復カードの量を敵みんなにも／actHit＝次の運まかせが必ず成功
 *    すぐ効くもの：actRedraw＝手札を全部引き直す／actSummon＝召喚獣の残り番数を戻し、この数までふやす（ふえた1体は3番まで）
 */
export type PassiveFx =
    | "actDouble" | "actFree" | "actHeal2" | "actHealAoe" | "actHit" | "actRedraw" | "actSummon" | "allyDownAtk" | "altPlus" | "assist" | "atkBlock" | "atkCountEnergy" | "atkCountN" | "atkCountNextEnergy" | "atkCountNextN" | "atkDraw" | "atkDrawN" | "atkPoison" | "atkToDef" | "auraAtk"
    | "battleAtk" | "betBlock" | "betCost" | "betDmg" | "betLess" | "betNextBlock" | "betRefund" | "betSafe" | "betTile" | "betTile2" | "betTileBack" | "bigHitBlock" | "bleedDmg" | "bleedKillCoin" | "bleedLeech" | "bleedMove" | "bleedTurns" | "blockHeal" | "blockHealMax" | "blockNextAtk" | "buffCountEnergy" | "buffCountN"
    | "buffG" | "buffNextAtk" | "buffPlus" | "carryAtk" | "carryAtkMin" | "carryBlock" | "carryEnergy" | "chainAtk" | "chainAtkMax" | "chargeDmg" | "chargePlus" | "chargeUseEnergy" | "chestCoinPct" | "coinAtkMax" | "coinAtkPer" | "coinBlockMax" | "coinBlockPer" | "coinLuckMax" | "coinLuckPer" | "coinPlus" | "counterCardG" | "counterDraw" | "counterEnergy" | "counterPlus"
    | "critDmg" | "critPct" | "deathReturn" | "defCardG" | "diceDraw" | "diceHit" | "dicePct" | "endAtk" | "endure" | "endureBlock" | "firstAtkCost" | "firstBleedDmg" | "firstBleedTurns" | "firstBuffCost" | "firstDraw" | "firstEnergy" | "flipAll" | "flipAtk" | "flipBlock"
    | "flipMiss" | "followLostPer" | "followMult" | "followUp" | "freeFirstPct" | "fullBlockDraw" | "ghostAtk" | "ghostAtkMax" | "ghostBlock" | "giveSelf" | "guardAllSelf" | "guardCost" | "guardCostMin" | "guardCountBlock" | "guardCountN"
    | "halfMin" | "halfPct" | "healAtkAll" | "healBlock" | "healCardBlock" | "healCost" | "healHit" | "healNextAtk" | "healPlus" | "hitAtk" | "hitAtkMax" | "hitEnergy" | "hitLess" | "hpMax" | "hurtBlock" | "hurtDraw" | "hurtEnergy" | "hurtLess" | "hurtNextAtk"
    | "keepHandLess" | "keepHandN" | "lateEnergy" | "lateNoBlock" | "lostAtkMax" | "lostBlock" | "lowAtk" | "lowCounter" | "lowLuck" | "lowLuckDmg" | "luckCap" | "luckCardBlock" | "luckCardEnergy" | "luckCardPlus" | "luckDmg" | "luckDmgMin" | "mergedHits" | "missBlock" | "missDraw" | "missLuck" | "missLuckUp" | "multiAtk"
    | "multiHits" | "noAtkEnergy" | "noAtkEnergyMax" | "nullHit" | "nullRound" | "onceCost" | "overHealBlock" | "parryDraw" | "parryEnergy" | "parryHit" | "parryNextAtk" | "parryReturn" | "poisonMove" | "poisonPlus" | "quarterMult" | "rageMax" | "rampAtk" | "rampMax" | "readParry" | "reflect" | "regen"
    | "restPayCoin" | "restPayHeal" | "restPlus" | "revKillHeal" | "revPoison" | "reviveBlock" | "reviveCost" | "reviveDraw" | "revivePlus" | "riseHp" | "shopOff" | "startBleedDmg" | "startBleedTurns" | "startGhost" | "startBlock" | "startHurt" | "startLuck" | "startParry" | "startPoison" | "startSummon" | "startWeak"
    | "statusCoin" | "statusCost" | "statusLess" | "streakAtk" | "streakMax" | "summonA" | "summonBlock" | "summonCardEnergy" | "summonLess" | "summonLong" | "summonMult" | "summonSelfAtk" | "tauntEnergy" | "tauntLess" | "thorns" | "turnCounter" | "turnDraw" | "turnPoison"
    | "vsBleed" | "vsPoison" | "vsWeak" | "vulnNext" | "weakPlus" | "winCoin" | "winGuardHeal" | "winHeal";

export interface PassiveDef { id: string; char: string; floor: number; slot: string; name: string; text: string; fx: Partial<Record<PassiveFx, number>> }

export const PASSIVES: readonly PassiveDef[] = (data as unknown as { passives: PassiveDef[] }).passives;
/** 最初から召喚獣がいるパッシブで、出てくる召喚獣 */
export const PUP: { name: string; a: number; turns: number } = data.pup;
/** 1人で戦うとき、最初から亡霊がいるパッシブで、出てくる亡霊（墓守の知恵） */
export const SPIRIT: { name: string; a: number; turns: number } = data.spirit;

// 戦いの計算で何度も引くので、はじめに表にしておく
const BY_ID: Record<string, PassiveDef> = Object.fromEntries(PASSIVES.map(p => [p.id, p]));
export const passiveDef = (id: string): PassiveDef | undefined => BY_ID[id];

/** そのキャラが、その階（1から）で選べる3つ */
export const passiveOptions = (char: string, floor: number): PassiveDef[] => PASSIVES.filter(p => p.char === char && p.floor === floor);

/** 持っているパッシブの、その効果の合計 */
export function passiveSum(ids: readonly string[] | undefined, k: PassiveFx): number
{
    let n = 0;
    for (const id of ids ?? []) n += BY_ID[id]?.fx[k] ?? 0;
    return n;
}
/** 足さずに、いちばん大きい数だけが働く効果（エネルギーの持ち越しの上限など） */
export function passiveMax(ids: readonly string[] | undefined, k: PassiveFx): number
{
    let n = 0;
    for (const id of ids ?? []) n = Math.max(n, BY_ID[id]?.fx[k] ?? 0);
    return n;
}

/** 体力の上限（パッシブで増え、イベントで増減する。hpPlus はイベントの分） */
export const maxHpOf = (m: { passives?: readonly string[]; hpPlus?: number }): number => floors.player.hp + (m.hpPlus ?? 0) + passiveSum(m.passives, "hpMax");

/** ボタンで使うパッシブ（1戦に1回）。前の5つは「構える」（次のカードに効く。押し直すとやめられる）、後ろの2つは、すぐ効く */
export const ACTIVES = ["actDouble", "actFree", "actHeal2", "actHealAoe", "actHit", "actRedraw", "actSummon"] as const;
export type ActiveFx = typeof ACTIVES[number];
export const isInstant = (k: ActiveFx): boolean => k === "actRedraw" || k === "actSummon";
/** 持っているパッシブのうち、ボタンで使うもの */
export const activesOf = (ids: readonly string[] | undefined): { def: PassiveDef; k: ActiveFx }[] =>
    (ids ?? []).flatMap(id => { const def = BY_ID[id]; return def ? ACTIVES.filter(k => def.fx[k]).map(k => ({ def, k })) : []; });

// ---- カードの仲間分け（パッシブの文にある「回復カード」「バフカード」などが、どのカードか） ----
type D = CardDef | undefined;
/** 回復カード（反転回復も含む） */
export const isHealCard = (d: D): boolean => !!(d?.heal || d?.healAll || d?.healHalf || d?.healIfHurt || d?.healLost || d?.revHeal);
export const isReviveCard = (d: D): boolean => !!(d?.revive || d?.reviveAll || d?.reviveIf);
/** バフカード：自分や仲間の攻撃・守りを強くするカード */
export const isBuffCard = (d: D): boolean => !!(d?.allyAtk || d?.allyDef || d?.nextAtkAll || d?.nextAtkOthers || d?.selfAtk || d?.healBuffAtk || d?.healBuffDef || d?.power?.atk || d?.power?.ramp || d?.power?.gAll || d?.doubleBuff || d?.power?.allyRamp);
/** 守りのバフ：仲間の守りを強くする・仲間に守りを配るカード */
export const isDefBuffCard = (d: D): boolean => !!(d?.allyDef || d?.healBuffDef || d?.power?.gAll || d?.guardAll || d?.othersG);
export const isCounterCard = (d: D): boolean => !!(d?.counter || d?.counterMult || d?.power?.counter);
/** 状態異常（出血・毒・弱体・しびれ）を付けるカード */
export const isStatusCard = (d: D): boolean => !!(d?.bleed || d?.bleedPerHit || d?.poison || d?.poisonPerHit || d?.weak || d?.stun);
/** 体力を減らすカード（仲間の体力を賭けるカードは、1人のときだけ自分が減るので、ここには入れない） */
export const isHurtCard = (d: D): boolean => !!(d?.hurt || d?.hurtPct || d?.hurtAll || d?.hpHits);
/** 体力を賭けるカード：体力が減る、運まかせのカード */
export const isBetCard = (d: D): boolean => !!(d?.gamble && (d.hurt || d.hurtPct || d.hurtAll || d.hurtOther));
/** 成功率を上げるカード（次の1回だけ上げる・上乗せを2倍にするカードも）。はずれたときにだけ上がるカード（福引き）は、上がったときに battle.ts が数える */
export const isLuckCard = (d: D): boolean => !!(d?.luck || d?.luckNext || d?.luckDouble || d?.power?.luckEach);
