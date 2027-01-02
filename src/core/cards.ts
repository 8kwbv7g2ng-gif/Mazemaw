import cardsData from "../../data/cards.json";
import floors from "../../data/floors.json";
import recipesData from "../../data/recipes.json";
import type { Rng } from "./rng";

/** a=攻撃 g=守り n=合成の回数。lock＝敵の鍵がかかっていて、この番は使えない／tie＝敵の糸で、同じ数の付いたもう1枚とつながれている（片方を使うと、もう片方は捨て札へ行く）。どちらも、番が終わると外れる、戦いの間だけの印。
 * up＝攻撃や守りの数字が増えないカードを「強くする」で強くした印。n は、数字のあるカードと同じ1になるが、中身は合成1回ではなく、CardDef の up（ひかえめな伸び） */
export interface Card { a: number; g: number; n: number; id?: string; lock?: boolean; tie?: number; up?: boolean }

/** 効果つきカードの定義（data/cards.json の cards）。a・g は基本の数値。効果は、出したときに battle.ts が行う */
export interface CardDef { id: string; name: string; a: number; g: number; text: string; hits?: number; guardAll?: boolean; heal?: number; draw?: number; energy?: number; taunt?: boolean; gamble?: { pct: number }; hurt?: number; bleed?: { dmg: number; turns: number }; scaleHand?: number; counter?: number; parry?: boolean; allyAtk?: number; allyDef?: number; charge?: number; nextEnergy?: number; giveEnergy?: number; poison?: number; weak?: number; stun?: number; cost?: number; healAll?: number; revive?: number; reviveAll?: number; sacrifice?: boolean; healBuffAtk?: number; healBuffDef?: number; luck?: number; coin?: number; hurtPct?: number; once?: boolean; power?: { energy?: number; bleedOnAttack?: { dmg: number; turns: number }; atk?: number; splash?: number; endAtk?: number; gAtk?: { min: number; a: number }; grow?: number; counter?: number; rage?: boolean; cut?: number; gAll?: number; assist?: number; last?: boolean; regen?: number; healDmg?: number; healEcho?: boolean; summonG?: number; luckEach?: number; coinEach?: number; hitUp?: number; missEnergy?: number; hurtG?: number; atkDraw?: number; hurtAoe?: number; ramp?: { hurt: number; atk: number }; blockEnergy?: number; allyRamp?: number; restCharge?: number; poisonGuard?: number; echo?: number; onceAoe?: number }; by?: string; lowPct?: number; onHit?: { draw?: number; charge?: number; coin?: number; nextMult?: number; energy?: number; hold?: boolean; heal?: number }; onMiss?: { g?: number; energy?: number; luck?: number; draw?: number; hold?: boolean }; hurtAll?: number; hurtOther?: number; gl?: number; gx?: boolean; summon?: { name: string; a?: number; g?: number; h?: number; turns: number; aoe?: boolean; pack?: number; poison?: number }; ghost?: { name: string; a: number; turns: number; n?: number; burst?: number }; summonAtk?: number; summonTurns?: number; perSummon?: number; revHeal?: number; healIfHurt?: number; reviveIf?: number; ifDown?: number; assist?: number; nextAtkAll?: number; nextAtkOthers?: number; chargeMult?: number; poisonDmg?: number; usePoison?: boolean; ifPoison?: number; afterAlly?: number; blockAtk?: number; useBlock?: boolean; nextAtk?: number; perHandGuard?: number; selfG?: number; othersG?: number; counterMult?: number; parryAll?: boolean; parryRet?: boolean; lowGuard?: number; growG?: number; handHits?: number; killEnergy?: number; bleedBurst?: boolean; perBleed?: number; leech?: boolean; extendBleed?: number; selfAtk?: number; dbl?: number; lowHpMult?: number; free?: boolean; allAttackA?: number; drawAttack?: number; noBlock?: boolean; halfMult?: number; firstMult?: number; growA?: number; growHits?: number; guardToAttack?: boolean; noBlockBonus?: number; hpHits?: boolean; mergeOnly?: boolean; starter?: boolean; pair?: string; aoe?: boolean; chain?: boolean; lostHpAdd?: number; evolve?: { n: number; text: string; set: Partial<CardDef> }[];
    // ここから下は、攻めのカードの見直し（2026-12-25）で足した効果
    hitsRise?: number;          // 2回目から、当たるたびにダメージ＋
    xHits?: number;             // 残りのエネルギーを全部使い、1つにつきこの回数だけ当てる（コストは「X」と出す）
    bleedUp?: number;           // 敵に残っている出血の、ダメージ＋
    bleedPerHit?: { dmg: number; turns: number };          // 当たるたびに出血
    drawIfBleed?: number;       // 当てた敵が出血していれば引く
    energyIfBleed?: number;     // 出血している敵がいれば、エネルギー＋
    drawPerBleed?: number;      // 敵の出血1つにつき1枚引く（この枚数まで。each があれば、1つにつきその枚数）
    perHurt?: number;           // この戦いで、これより前に出した「体力を減らすカード」1枚ごとにダメージ＋
    healLost?: number;          // この戦いで失った体力の、何％を回復するか
    cliff?: { energy: number; draw: number; hurt: number };          // 体力が半分以下なら、エネルギー＋と引く。そうでなければ、体力が減る
    autoplay?: number;          // 山札の上から、攻撃カードをこの枚数、そのまま出す（狙う敵は選べない）
    redraw?: boolean;           // 手札を全部捨てて、同じ枚数を引く
    // ここから下は、守りのカードの見直し（2026-12-26）で足した効果
    needBlock?: number;         // 守りがこの数より少ないと、当たらない（このカードで守りを得たあとに見る）
    payBlock?: number;          // 守りをこの数だけ使う。足りなければ、出せない
    keepBlock?: boolean;        // 番の終わりに残った守りが、次の番の始まりに消えない
    guardPct?: number;          // この番、これから得る守りが、何％になるか
    maxHp?: number;             // この戦いの間、体力の上限＋。同じだけ、体力も回復する
    maxHpAll?: number;          // この戦いの間、立っている人みんなの、体力の上限＋。先に上限を増やしてから、カードの回復をする（合成した聖女の奇跡）
    drawIfBlock?: { min: number; n: number };          // 守りがこの数以上なら引く（このカードで守りを得たあとに見る）
    drawIfHit?: number;         // 前の番に敵の攻撃を受けていれば引く（守りで防ぎきっても、受けたことに数える）
    energyPerHit?: number;      // 前の番に受けた敵の攻撃1回につき、エネルギー1（この数まで）
    drawIfTaunt?: number;       // この番、仲間をかばっていれば引く
    drawAll?: number;           // 全員が引く（もう番を終えた仲間は、次の番に多く引く）
    drawSolo?: number;          // 1人で戦っているとき、さらに引く
    drawGuard?: number;         // 山札から、守りカードだけを引く
    calmDraw?: number;          // 攻撃カードを出さずに番を終えると、次の番に多く引く
    counterAll?: boolean;       // この番の反撃は、敵みんなに当たる
    backPct?: number;           // この戦いで敵に返したダメージ（反撃・倍返しなど）の、何％を足すか
    perTaunt?: number;          // この戦いで、これより前に出した「かばう」カード1枚ごとにダメージ＋
    halfFoe?: number;           // 敵の攻撃が半分になる番の数（出した番も数える）
    energyIfBig?: number;       // 敵が一番強い攻撃をする番なら、エネルギー＋（見切り）
    parryVuln?: number;         // この番に受け流すたび、その敵が次の番に受けるダメージ＋
    ifParried?: number;         // 前の番に受け流していれば、ダメージが何倍か
    ifStance?: { hits: number; draw: number };         // 反撃か受け流しを得ている番なら、当てる回数＋と、引く枚数
    retain?: boolean;           // 残した手札を、この番の終わりに捨てない
    skillLess?: number;         // この番、次に出すスキルカードのコスト－
    // ここから下は、補助のカードの見直し（2026-12-26）で足した効果
    mark?: string;              // 文の下に出す短い印（「バフカード」）。「バフカードを出すたび」などの文が、どのカードを数えるのか、文だけでは分からないため
    perBuff?: number;           // この戦いで、これより前に出したバフカード1枚ごとにダメージ＋
    buffMult?: number;          // 戦いの間に増えた攻撃が、何倍でのるか
    doubleBuff?: boolean;       // 戦いの間に増えた、全員の攻撃と守りを、2倍にする
    drawPerBuff?: number;       // 1枚引き、この番に出したバフカード1枚につき、もう1枚引く（合わせて、この枚数まで）
    buffLess?: number;          // この番、次に出すバフカードのコスト－
    energyPerSkill?: number;    // この番、これより前に出したスキルカード1枚につき、エネルギー1（この数まで。each があれば、1枚につきその数）
    xSum?: boolean;             // X のカードで、使った数だけ当てるのではなく、ダメージを足して1回で当てる（ためた力が、使った数だけ重ならないように）
    drawPerEnergy?: number;     // 1枚引き、残りのエネルギー1につき、もう1枚引く（合わせて、この枚数まで）
    guardByCharge?: number;     // ためた力の、何％の守りを得るか（ためた力は減らない）
    chargeByPoison?: number;    // 次の攻撃に、敵の毒の数の、何倍を足すか（このカードで付けた毒も数える。変更前は、足すかどうかだけ）
    poisonMult?: number;        // 敵の毒を、何倍にするか（このカードで付けた毒も）
    drawPerStatus?: number;     // 敵に付いている状態異常の種類1つにつき、1枚引く（この枚数まで。このカードで付けた分も数える。each があれば、1つにつきその枚数）
    poisonPerHit?: number;      // この番、攻撃が当たるたびに毒（このカードの攻撃も）
    vulnNow?: number;           // この番、敵が受けるダメージ＋
    followEach?: boolean;       // 当たるたびに、自分の追い打ち・追撃も出る（ふつうは、カード1枚につき1回）
    followSum?: boolean;        // この番に出た、自分の追い打ちと追撃の合計を、ダメージに足す
    guardPerAtk?: number;       // この番、攻撃カードを出すたびに守り
    drawPerFollow?: number;     // この番、自分の追い打ち・追撃が出るたびに1枚引く（この枚数まで。このカードの分も）
    // ここから下は、回復のカードの見直し（2026-12-27）で足した効果。summon の aoe＝敵みんなを攻撃／pack＝ほかの召喚獣1体につき攻撃＋／poison＝行動するたびに毒、ghost の burst＝去るとき敵みんなに、power の onceAoe＝「1戦1回」のカードを出すたび敵みんなに
    healHalf?: number;          // 一番傷ついた人の、失った体力の何％を回復するか
    healSum?: number;           // この戦いで回復した量の合計を、ダメージに足す（この数まで。あふれた分も数える）
    ifHealed?: number;          // この番、これより前に回復していれば、ダメージ＋
    drawHeal?: number;          // 山札から、回復カードだけを引く
    drawPerHeal?: number;       // この番、回復カードを出すたびに1枚引く（この枚数まで）
    healCardG?: number;         // この番、回復カードを出すたびに守り
    healFree?: number;          // この番、次に出す回復カードの、何枚のコストが0になるか（変更前は1枚だけ。合成すると増える）
    onceLess?: number;          // この番、次に出す「1戦1回」のカードのコスト－
    ifOnceHand?: number;        // 手札に「1戦1回」のカードがあれば、ダメージ＋
    guardPerOnce?: { g: number; max: number };             // この戦いで使った「1戦1回」のカード1枚につき、守り＋（max まで）
    revPerOnce?: number;        // 同じく、反転回復のダメージ＋
    perDisc?: { n: number; a: number };                    // 捨て札 n 枚につき、ダメージ＋（この番に出したカードも、画面と同じに、捨て札に数える）
    drawIfDisc?: { min: number; n: number };               // 捨て札がこの数以上なら引く
    fromDisc?: number;          // 捨て札のいちばん上から、手札に戻す（この番に出したカードは戻らない）
    noneHurt?: number;          // 蘇生する仲間がいなくても出せる。そのときは、体力を失い、カードの守りだけを得る（命の献上）
    drawPerSummon?: number;     // 召喚獣（亡霊も）1体につき1枚引く（この枚数まで）
    energyPerSummon?: number;   // 召喚獣（亡霊も）1体につき、エネルギー1（この数まで）
    actNow?: number;            // 召喚獣みんなが、いますぐ、この回数だけ行動する
    sendSummon?: number;        // 自分の召喚獣1体（残り番数が一番少ないもの）を帰し、その攻撃の何倍を、反転回復のダメージに足すか
    curse?: number;             // 戦いの間、その敵が反転回復で受けるダメージ＋（呪いの刻印）
    drawIfPoison?: number;      // 当てた敵に毒があれば引く
    // ここから下は、運まかせのカードの見直し（2026-12-27）で足した効果。onHit の energy＝エネルギー／hold＝次の番の始まりに、手札に戻る／heal＝体力を賭けた人が回復、onMiss の luck＝成功率＋／draw＝引く／hold、power の hitUp＝運まかせが当たるたび、戦いの間の攻撃＋／missEnergy＝はずれるたび、次の番のエネルギー＋／hurtG＝体力を減らすカードを出すたび、守り
    growPct?: number;           // 合成するたび、成功率＋
    pctPerMiss?: number;        // この戦いではずれた運まかせのカード1枚につき、成功率＋
    untilMiss?: number;         // はずれるまで、くり返し当てる（この回数まで）
    luckDouble?: boolean;       // 成功率の上乗せを、2倍にする（このカードの luck を足したあと）
    luckNext?: number;          // 次に出す運まかせだけ、成功率＋
    aByLuck?: number;           // 成功率の上乗せの、何％の数を、ダメージに足すか（100 なら、上乗せ1％につき＋1）
    gByLuck?: { per: number; g: number };                  // 成功率の上乗せ per％につき、守り＋g
    coinByLuck?: { per: number; n: number; max: number };  // 成功率の上乗せ per％につき、コイン＋n（max まで）
    drawIfLuck?: { min: number; n: number };               // 成功率の上乗せがこの数以上なら引く
    payLuck?: number;           // 成功率の上乗せを、この数だけ使う。足りなければ、出せない
    payCoin?: number;           // コインを払う。足りなければ、出せない
    coinDouble?: number;        // この戦いで増やしたコインと同じだけ、もう一度もらう（この数まで。このカードの coin を足したあと）
    coinSum?: { per: number; max: number };                // この戦いで増やしたコインの数の per 倍を、ダメージに足す（max まで）
    reroll?: number;            // この番、運まかせがはずれたら、この回数だけ振り直す
    discardHits?: boolean;      // 手札を全部捨てて、1枚につき1回当てる
    ifHitMult?: number;         // 直前の運まかせが当たっていれば、カードのダメージが何倍か
    ifMissedG?: number;         // 直前の運まかせがはずれていれば、カードの守りが何倍か
    drawIfGamble?: number;      // このカードで引いた中に運まかせがあれば、さらに引く
    // ここから下は、合成で強くなるように足した効果（2026-12-28）。evolve の set で使う
    each?: number;              // 「1つにつき」「1枚につき」の数（drawPerBleed・drawPerStatus・energyPerSkill。無ければ1）
    stay?: number;              // このカードの受け流し・かばうが、いくつの番つづくか（出した番も数える。無ければ1）
    /**
     * 攻撃や守りの数字が増えないカードを、休憩・イベントの「強くする」で強くしたときの、中身と文（2027-01-02）。note＝何が変わったか（「回復 10→13」）。
     * evolve（合成）と分けるのは、合成1回は2.5倍で、1枚を強くする伸び（数字のあるカードは1.25倍）としては大きすぎるため。合成1回の中身をそのまま付けると、試算のクリア率が4〜12ポイント上がった（docs/balance.md）
     */
    up?: { set: Partial<CardDef>; text: string; note: string };
    retired?: boolean;          // もう出ないカード。前の版で手に入れた人のデッキに残っているので、中身だけ置いておく
    // 敵の作り直し（2026-12-26）で足した効果
    junk?: number;              // 敵が山札にまぜる、じゃまな札（出せない）。引いたとき、エネルギーがこの数だけ減る
}
export const CARD_DEFS: readonly CardDef[] = (cardsData as unknown as { cards: CardDef[] }).cards;
/** 敵が山札にまぜる、じゃまな札（使えない。引いたとき、エネルギーが junk だけ減る）。手に入るカードではないので、CARD_DEFS（ご褒美・図鑑）には入れない */
const JUNK: CardDef = (cardsData as unknown as { junk: CardDef }).junk;
export const junkCard = (): Card => ({ a: 0, g: 0, n: 0, id: JUNK.id });
const DEF_BY_ID: ReadonlyMap<string, CardDef> = new Map([...CARD_DEFS, JUNK].map(c => [c.id, c]));          // 戦いの計算で何度も引くので、はじめに表にしておく
export const cardDef = (id: string | undefined): CardDef | undefined => (id === undefined ? undefined : DEF_BY_ID.get(id));
/** そのカード（合成した回数 n を含む）の、いまの能力。合成で能力が変わるカード（evolve）は、n に応じて上書きする。「強くする」で強くした印があれば、合成の段ではなく、その中身（up）を使う */
export function effDef(c: Card | undefined): CardDef | undefined
{
    const d = cardDef(c?.id);
    if (d?.up && c?.up) return { ...d, ...d.up.set, text: d.up.text };
    if (!d || !d.evolve || !c) return d;
    let m: CardDef = { ...d };
    for (const st of d.evolve) if (c.n >= st.n) m = { ...m, ...st.set, text: st.text };
    return m;
}

/** 合成のレシピ（data/recipes.json）：この2枚（順番は問わない）を合成すると、新しいカードになる */
export const recipeFor = (x: Card, y: Card): string | undefined =>
    x.id === undefined || y.id === undefined ? undefined
        : (recipesData as { recipes: { a: string; b: string; result: string }[] }).recipes.find(r => (r.a === x.id && r.b === y.id) || (r.a === y.id && r.b === x.id))?.result;
/** そのカードを、いま使えないか（鍵がかかっている・じゃまな札） */
export const isStuck = (c: Card | undefined): boolean => !!c && (!!c.lock || !!cardDef(c.id)?.junk);
/** 手札の i 枚目と、糸でつながっているカードの番号（つながっていなければ -1） */
export const tiedWith = (hand: readonly Card[], i: number): number => { const n = hand[i]?.tie; return n === undefined ? -1 : hand.findIndex((c, k) => k !== i && c.tie === n); };
/** 2枚が合成できるか：同じカードどうし（ふつうのカードどうしも）か、レシピのある組み合わせ。使えないカードは、合成もできない */
export const canMerge = (x: Card, y: Card): boolean => !isStuck(x) && !isStuck(y) && (x.id === y.id || recipeFor(x, y) !== undefined);
/** 手札の i 番目と合成できるカードの番号（画面で光らせるため） */
export const partnersOf = (hand: readonly Card[], i: number): number[] => { const x = hand[i]; return x ? hand.flatMap((y, k) => (k !== i && canMerge(x, y) ? [k] : [])) : []; };
/** 合わない2枚を選んだときの理由 */
export const MERGE_NO = "その2枚は合成できない。合わせられるのは、同じ種類のカードか、◇の相手だけ";

/** 同じカードか（種類・数値・合成した回数・「強くする」の印） */
export const sameCard = (x: Card, y: Card): boolean => x.id === y.id && x.a === y.a && x.g === y.g && x.n === y.n && !x.up === !y.up;

/** 並びから、指定のカードを1枚ずつ抜いた残り。足りなければ null（元の並びは変えない） */
export function without(deck: readonly Card[], cards: readonly Card[]): Card[] | null
{
    const rest = deck.slice();
    for (const c of cards)
    {
        const k = rest.findIndex(d => sameCard(d, c));
        if (k < 0) return null;
        rest.splice(k, 1);
    }
    return rest;
}

/** 四捨五入（.5 は切り上げ）。他の言語の丸めの違いで結果がずれないように自前で書く */
export const roundHalfUp = (x: number): number => Math.floor(x + 0.5);

/** 合成：x が「メイン」、y が「サブ」（最初に選んだほうがメイン）。メインのカードがそのまま強くなる。レシピのある組み合わせは、新しいカードになる */
export function mergeCard(x: Card, y: Card, rate: number = floors.player.mergeRate): Card
{
    const rid = x.id !== y.id ? recipeFor(x, y) : undefined, rd = cardDef(rid);
    if (rd) return { a: rd.a, g: rd.g, n: 0, id: rd.id };
    const a = x.a + y.a;
    const g = x.g + y.g;
    const m: Card = { a: roundHalfUp(a * (a > 0 ? rate : 1)), g: roundHalfUp(g * (g > 0 ? rate : 1)), n: (x.up ? 0 : x.n) + 1 };      // 「強くする」だけで、まだ合成していないカード（up）は、合成0回から数える。1回ぶんの中身のほうが強いので、印は残さない
    if (x.id !== undefined) m.id = x.id;
    return m;
}

/** デッキの i 番目（メイン）と j 番目を合成して、1枚にする（錬金の釜。戦いの中の合成と違って、ずっと残る）。できなければ null */
export function mergeAt(d: Card[], i: number, j: number): Card | null
{
    const x = d[i], y = d[j];
    if (!x || !y || i === j || !canMerge(x, y)) return null;
    const made = mergeCard(x, y);
    d[i] = made; d.splice(j, 1);
    return made;
}

/** 最初のデッキの、攻撃と守りのカード1枚ずつ（あそびかたの説明で、本物と同じ数字を見せるため） */
export function cardsStarter(): { atk: Card; def: Card }
{
    const d = starterDeck(), none: Card = { a: 0, g: 0, n: 0 };
    return { atk: d.find(c => c.a > 0) ?? none, def: d.find(c => c.g > 0) ?? none };
}

/**
 * ダメージも守りも出なかったカードの、下の帯に出す文。{a}・{g} は、数を入れるのが画面の仕事なので、core の文にそのまま出すと記号が見えてしまう。
 * しかも、その文の効果は出ていない（「守りを得られない」の番に守りカードを出した など）ので、出なかったと伝える
 */
export const doneText = (text: string): string => text.split("。").filter(s => s !== "")
    .map(s => (s.includes("{g}") ? "守りは得られなかった" : s.includes("{a}") ? "ダメージは与えられなかった" : s) + "。").join("");

/** 回復カードの回復が、いくつ増えて（癒し手）、何倍になるか（奇跡の手） */
export interface HealUp { plus: number; times: number }
/** 回復カードの文の「N回復する」を、いま出したときの数にする。手札のカードと下の帯とで、同じ数を出すため */
export const healText = (text: string, def: CardDef | undefined, up?: HealUp): string => (up && (def?.heal || def?.healAll) ? text.replace(/\d+(?=回復する)/, m => String((Number(m) + up.plus) * up.times)) : text);

/** 合成の結果のひとこと（x＝メイン、y＝サブ、made＝できたカード）。別のカードになったときと、数字の無いカードは「0 ＋ 0 → 0」では分からないので、名前で言う */
export function mergeText(x: Card, y: Card, made: Card): string
{
    const v = (c: Card): string => (c.a > 0 && c.g > 0 ? c.a + "／" + c.g : String(c.a || c.g));      // 攻撃と守りの両方があるカードは「8／6」
    return made.id !== x.id || (made.a === 0 && made.g === 0) ? "「" + (cardDef(made.id)?.name ?? "") + "＋".repeat(made.n) + "」になった！" : v(x) + " ＋ " + v(y) + " → " + v(made);
}

/** 強くすると、攻撃か守りの数字が増えるか（数字の無いカードと、1 → 1.25 のように増えないカードは false） */
const grows = (c: Card, rate: number): boolean => roundHalfUp(c.a * rate) > c.a || roundHalfUp(c.g * rate) > c.g;

/**
 * 強くしたカード。攻撃も守りも、同じ割合で増える（変更前は攻撃だけ。2026-12-25 ユーザー決定）。効果つきのカードは、効果（id）を残したまま数字だけが増える。
 * 攻撃や守りの数字が増えないカードは、効果の数字が増える（data の up。2027-01-02 ユーザー決定。変更前は、強くできなかった）
 */
export function upgraded(c: Card, rate: number = floors.player.mergeRate): Card
{
    const u: Card = { ...c, a: roundHalfUp(c.a * rate), g: roundHalfUp(c.g * rate), n: 1 };
    return !grows(c, rate) && cardDef(c.id)?.up ? { ...u, up: true } : u;
}

/** 強くできるカードか：まだ合成も強化もしていなくて、数字か効果が強くなるもの（いま出るカードは、全部強くできる。もう出ないカードと、じゃまな札だけが残る） */
export const canUpgrade = (c: Card, rate: number = floors.player.mergeRate): boolean => c.n === 0 && (grows(c, rate) || !!cardDef(c.id)?.up);

/** デッキの i 番目のカードを強くする（休憩・イベントで、本人が選んだもの）。強くできなければ null */
export function upgradeAt(d: Card[], i: number): Card | null
{
    const c = d[i];
    if (!c || !canUpgrade(c)) return null;
    return d[i] = upgraded(c);
}

/** 自動で1枚強くする：いちばん弱い攻撃カードで、攻撃の数字が増えるもの。本人が選べないとき（選ぶ前に、仲間がボスを倒して階が終わった）と、試算の見本のデッキに使う。無ければ null */
export function upgradeCard(d: Card[], rate: number = floors.player.mergeRate): Card | null
{
    let k = -1;
    d.forEach((c, i) => { if (c.a > 0 && c.g === 0 && c.n === 0 && grows(c, rate) && (k < 0 || c.a < (d[k] as Card).a)) k = i; });
    if (k < 0) return null;
    return d[k] = upgraded(d[k] as Card, rate);
}

/** 強くする前と後の数字（「攻撃 6→8」）。攻撃や守りが増えないカードは、効果の変わった所（「回復 10→13」）。画面と知らせの文で、同じものを使う */
export const upgradeText = (b: Card, a: Card): string => a.up ? cardDef(a.id)?.up?.note ?? "" : [b.a ? "攻撃 " + b.a + "→" + a.a : "", b.g ? "守り " + b.g + "→" + a.g : ""].filter(t => t).join("、");

/** 最初のデッキの1行。id があれば、その役割の専用カード */
interface StarterRow { a: number; g: number; count: number; id?: string }
const STARTER_BY_ROLE: Readonly<Record<string, readonly StarterRow[]>> = cardsData.starterByRole;

/** 最初のデッキ。役割ごとに、得意な数字と専用カードが違う（data/cards.json の starterByRole）。役割が決まっていないとき（あそびかたの見本・照合データ）は、みんな共通の数字 */
export function starterDeck(role?: string): Card[]
{
    const d: Card[] = [], rows: readonly StarterRow[] = STARTER_BY_ROLE[role ?? ""] ?? cardsData.starter;
    for (const s of rows) for (let i = 0; i < s.count; i++) d.push(s.id === undefined ? { a: s.a, g: s.g, n: 0 } : { a: s.a, g: s.g, n: 0, id: s.id });
    return d;
}

/** 宝箱・ご褒美に出るカードの候補（階ごとに強くなる） */
export function chestCards(scale: number, pick3: (a: Card[]) => Card[]): Card[]
{
    const pool = cardsData.chestPool.map(([a, g]) => ({ a: roundHalfUp((a as number) * scale), g: roundHalfUp((g as number) * scale), n: 0 }));
    const fx = CARD_DEFS.filter(d => !d.mergeOnly && !d.starter && !d.retired).map(d => ({ a: roundHalfUp(d.a * scale), g: roundHalfUp(d.g * scale), n: 0, id: d.id } as Card));   // 効果つきのカードも混ざる（数値だけ階の強さで増える）
    return pick3([...pool, ...fx]);
}

/** カードの名前（後ろの「＋」を除いたもの）。画面のカードに書く名前と、文に出す名前は、どれもここから取る（変更前は「打・守」で、画面のカードの「斬撃・防御」とちがっていた）。敵に刻まれた名前と、同じかどうかを見るのにも使う（「斬撃」を合成した「強斬」は、別の名前） */
export const baseName = (c: Card): string => cardDef(c.id)?.name ?? (c.a > 0 && c.g > 0 ? "反撃" : c.a > 0 ? (c.n > 0 ? "強斬" : "斬撃") : (c.n > 0 ? "鉄壁" : "防御"));

/** 攻撃カードか。守りの数で殴るカード（盾撃ちなど）は、a が 0 でも攻撃に数える（変更前は数えず、武器の＋や「最初の攻撃のコスト－1」が効かなかった） */
export const isAttack = (c: Card): boolean => c.a > 0 || (effDef(c)?.blockAtk ?? 0) > 0;
/** カードの種類：攻撃（ダメージを与える）／強化（その戦いの間ずっと効く）／スキル（それ以外） */
export const cardKind = (c: Card): "attack" | "skill" | "power" => (effDef(c)?.power ? "power" : isAttack(c) ? "attack" : "skill");

/** カードに書くコスト。残りのエネルギーを全部使うカードは「X」。now＝いまのコスト（パッシブなどで変わった数。省くと、もとの数） */
export const costText = (c: Card, now?: number): string => { const d = effDef(c); return d?.xHits ? "X" : String(now ?? d?.cost ?? 1); };

/** レアリティ：強いカードほど高い（1＝通常・2＝レア・3＝超レア）。コスト3は超レア、コスト2か「1戦1回」はレア、ほかは通常。id の無いふつうのカードは通常 */
export function rarityOf(c: Card | CardDef | undefined): 1 | 2 | 3
{
    const d = c && "name" in c ? c : cardDef(c?.id);
    if (!d || d.starter) return 1;                                              // 最初から持っていて報酬に出ないカードに「レア」と出すと、値打ちを勘違いさせる
    const cost = d.xHits ? 2 : d.cost ?? 1;                                     // X は、番の始まりなら3つ使える。コスト2と同じ「レア」にする
    return cost >= 3 ? 3 : cost === 2 || d.once ? 2 : 1;
}
export const RARITY_NAMES: readonly string[] = (cardsData as unknown as { rarity: { names: string[] } }).rarity.names;
const RARITY_WEIGHTS: readonly number[] = (cardsData as unknown as { rarity: { weights: number[] } }).rarity.weights;
export const rarityWeight = (c: Card): number => RARITY_WEIGHTS[rarityOf(c) - 1] as number;

/** 重みつきで、重ならないように並べる（先頭ほど出やすい）。ご褒美・商人で、強いカードを出にくくする */
export function weightedOrder<T>(items: readonly T[], weight: (x: T) => number, rng: Rng): T[]
{
    const rest = [...items], out: T[] = [];
    while (rest.length)
    {
        const total = rest.reduce((n, x) => n + weight(x), 0);
        let r = rng.int(total), i = 0;
        while (i < rest.length - 1 && r >= weight(rest[i] as T)) { r -= weight(rest[i] as T); i++; }
        out.push(rest.splice(i, 1)[0] as T);
    }
    return out;
}
