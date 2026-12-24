import floors from "../../data/floors.json";
import { Card, canMerge, cardDef, effDef, mergeCard } from "./cards";
import { Rng } from "./rng";
import { Skill, SkillFx, skillById, weaken } from "./skills";

/** 出血・毒・弱体・しびれは、敵ごとに持つ（1体目の分は、昔どおり Battle に持つ） */
export interface Bleed { dmg: number; turns: number; by?: number; leech?: boolean }
/** id は enemies.json の敵の id（大技を引くのに使う。ボスと、仮の敵には無い）。late は、ほかの敵と大技が重ならないように、行動を後ろへ延ばした回数（無ければ 0） */
export interface Foe { id?: string; late?: number; name: string; max: number; hp: number; pat: [number, Target][]; bleed?: Bleed[]; poison?: number; weak?: number; stun?: number }
export type Target = "self" | "one" | "all";
/** pat は [ダメージ, 狙い方] の並び。JSON から読んだものをそのまま渡せるように、型はゆるくしてある */
export interface EnemySpec { id?: string; name: string; max: number; pat: readonly (readonly (number | string)[])[] }
/** 守りの強化カード（Guardian）の、その戦いの間の効果 */
export interface Pwx { endAtk?: number; gAtk?: { min: number; a: number }; grow?: number; growN?: number; counter?: number; rage?: boolean; cut?: number; cutUsed?: boolean; nextAtk?: number; assist?: number; assistT?: number; last?: boolean; regen?: number; healDmg?: number; healEcho?: boolean; summonG?: number; hg?: number; nextMult?: number; luckEach?: number; coinEach?: number }
/** 召喚獣：持ち主の番の終わりに行動する。敵には狙われない。turns は残りの番数 */
export interface Summon { name: string; a: number; g: number; h: number; turns: number; owner: number }
/**
 * 敵の大技で、人に付いた効果（戦いが終わると消える）。bleed・poison は番の終わりのダメージ。
 * あとの4つは「次の番だけ」：付いた次の番に効き、その番の終わりに消える。daze＝減るエネルギー、snare＝減る手札、burn＝カード1枚ごとのダメージ
 */
export interface Ail { bleed?: { dmg: number; turns: number }[]; poison?: number; daze?: number; snare?: number; weak?: boolean; burn?: number }
export interface PlayerBattle { ail?: Ail; pwx?: Pwx; splash?: number; draw: Card[]; disc: Card[]; hand: Card[]; energy: number; block: number; done: boolean; charge?: number; nextEnergy?: number; played?: number; dbl?: boolean; free?: boolean; noBlock?: boolean; powerEnergy?: number; pwBleed?: { dmg: number; turns: number } }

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
    down: number[];                     // 体力が0になった人（手札を出せず、狙われない）
    bleed?: Bleed[];   // 敵の出血（番の終わりごとにダメージ。重なる）
    luck?: Record<number, number>;      // 運まかせの成功率の上乗せ（％。人ごと）
    coinGain?: Record<number, number>;  // 勝ったときにもらえる、カードで増えたコイン（人ごと）
    noRevive?: number[];                // この階では蘇生できない人（命の献上をした人）
    poison?: number;                    // 敵の毒（番の終わりごとにその数だけダメージ。1ずつ減る）
    weak?: number;                      // 敵の攻撃が弱まる残り回数
    stun?: number;                      // 敵が動けない残り回数（ボスには効かない）
    counter?: Record<number, number>;   // この番、敵に攻撃されたら敵に返すダメージ（人ごと）
    parry?: number[];                   // この番、敵の攻撃を受け流す人
    gl?: Record<number, number>;        // ギャンブルマスで勝てる確率の上乗せ（勝ったあと、その人に残る）
    gx?: Record<number, boolean>;       // 次のギャンブルマスの報酬が2倍（勝ったあと、その人に残る）
    summons?: Summon[];                 // 召喚獣（最大3体）
    atkd?: number[];                    // この番、もう攻撃した人（アシストの条件）
    mult?: Record<number, number>;      // この番、受けたダメージを何倍で返すか（倍返し）
    parryRet?: number[];                // この番、受け流した攻撃を敵に返す人（返し技）
    gAll?: number;                      // 毎番、全員の守りに足す数（守りの輪）
    taunt?: number;                     // 「かばう」を出した人。この番、敵の攻撃（1人狙い）を引き受ける
    bonus?: Record<number, { a: number; g: number }>;   // 武器・防具の＋（攻撃のダメージに a、守りに g。無ければ 0）
}

const P = floors.player;

export function bossHpScale(players: number): number { return floors.bossHpScale.base + floors.bossHpScale.perPlayer * players; }

/**
 * ボスの体力の倍率を、整数のパーセントで返す（人数2 → 100、4 → 130）。
 * 小数のまま掛けると 0.7+0.15*4 が 1.2999… になり、丸めが他の言語とずれるので、整数で計算する。
 */
export function bossHpPercent(players: number): number { return Math.round(bossHpScale(players) * 100); }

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

/** ボス戦を作る。体力は人数で増える。人数は最初に戦いに入る人数ではなく、パーティの人数 */
export function newBossBattle(floorIndex: number, partySize: number, ps: number[]): Battle
{
    return newBattle("boss", floorEnemy(floorIndex, "boss"), ps, bossHpPercent(partySize));
}

export function newSoloBattle(floorIndex: number, p: number, spec: EnemySpec = floorEnemy(floorIndex, "solo")): Battle
{
    return newBattle("solo", spec, [p]);
}

const isUp = (b: Battle, p: number): boolean => b.hp[p] !== undefined && b.hp[p] > 0 && !b.down.includes(p);
// ---- 敵が複数のとき：0 が1体目（Battle.enemy）、1以降が Battle.mobs ----
export const foeCount = (b: Battle): number => 1 + (b.mobs?.length ?? 0);
export const foeHp = (b: Battle, i: number): Foe => (i === 0 ? b.enemy : (b.mobs as Foe[])[i - 1] as Foe);
/** 出血・毒・弱体・しびれの入れもの（1体目は Battle 自身） */
export const foeSt = (b: Battle, i: number): { bleed?: Bleed[]; poison?: number; weak?: number; stun?: number } => (i === 0 ? b : (b.mobs as Foe[])[i - 1] as Foe);
export const liveFoes = (b: Battle): number[] => Array.from({ length: foeCount(b) }, (_, i) => i).filter(i => foeHp(b, i).hp > 0);
/** 狙う敵：指定があって生きていればその敵、でなければ生きている最初の敵 */
export const pickFoe = (b: Battle, e?: number): number => (e !== undefined && e >= 0 && e < foeCount(b) && foeHp(b, e).hp > 0 ? e : (liveFoes(b)[0] ?? 0));
/** 敵全員の残り体力の合計 */
export const totalFoeHp = (b: Battle): number => Array.from({ length: foeCount(b) }, (_, i) => Math.max(0, foeHp(b, i).hp)).reduce((n, x) => n + x, 0);

/** 戦える人（入っていて、倒れていない） */
export const alive = (b: Battle): number[] => b.ps.filter(p => isUp(b, p));

function drawN(s: PlayerBattle, n: number, rng: Rng): void
{
    for (let i = 0; i < n; i++)
    {
        if (s.draw.length === 0) { s.draw = rng.shuffle(s.disc); s.disc = []; }
        const c = s.draw.pop();
        if (!c) break;
        s.hand.push(c);
    }
}

/**
 * 戦いに入る。途中から入る人も同じ。
 * 途中参加の人は、いまの番では何もせず（done = true）、次の番の始まりに手札が配られる。
 */
export function joinBattle(b: Battle, p: number, deck: readonly Card[], rng: Rng, hp: number = P.hp): void
{
    if (!b.ps.includes(p)) b.ps.push(p);
    b.hp[p] = hp;
    b.st[p] = { draw: rng.shuffle(deck.map(c => ({ ...c }))), disc: [], hand: [], energy: P.energy, block: 0, done: b.turn > 0 };
}

/** 新しい番を始める（手札を配り、エネルギーを戻し、守りを消す）。まだ入っていない人は入れる */
export function beginRound(b: Battle, rng: Rng, decks: Record<number, readonly Card[]>, hps: Record<number, number> = {}): void
{
    b.turn++;
    spreadSkills(b);
    delete b.taunt; delete b.counter; delete b.parry; delete b.mult; delete b.parryRet; delete b.atkd;
    for (const p of b.ps)
    {
        if (!b.st[p]) joinBattle(b, p, decks[p] ?? [], rng, hps[p] ?? P.hp);
        const s = b.st[p] as PlayerBattle;
        if (!isUp(b, p)) { s.done = true; continue; }
        s.energy = Math.max(0, P.energy + (s.nextEnergy ?? 0) + (s.powerEnergy ?? 0) - (s.ail?.daze ?? 0)); s.nextEnergy = 0; s.block = b.gAll ?? 0; s.done = false; s.dbl = false; if (s.pwx) { s.pwx.cutUsed = false; s.pwx.assistT = 0; if (s.pwx.counter) { b.counter = b.counter ?? {}; b.counter[p] = (b.counter[p] ?? 0) + s.pwx.counter; } } s.free = false; s.noBlock = false;
        drawN(s, Math.max(0, P.hand - (s.ail?.snare ?? 0)), rng);
    }
    for (const p of b.ps)                                                                                   // 召喚獣の守り・灯守りの誓い・獣と共に
    {
        const px = (b.st[p] as PlayerBattle).pwx;
        if (px) px.hg = 0;
        if (px?.luckEach && isUp(b, p)) { b.luck = b.luck ?? {}; b.luck[p] = (b.luck[p] ?? 0) + px.luckEach; }
        if (px?.coinEach && isUp(b, p)) { b.coinGain = b.coinGain ?? {}; b.coinGain[p] = (b.coinGain[p] ?? 0) + px.coinEach; }
        if (!px || !isUp(b, p)) continue;
        for (const q of alive(b))
        {
            const sq = b.st[q] as PlayerBattle;
            if (px.regen) b.hp[q] = Math.min(P.hp, (b.hp[q] ?? 0) + px.regen);
            if (px.summonG) sq.block += px.summonG * (b.summons?.length ?? 0);
        }
    }
    for (const sm of b.summons ?? []) if (sm.g > 0) for (const q of alive(b)) (b.st[q] as PlayerBattle).block += sm.g;
}

/** 敵 i が、いま行動の並び pat の何番目にいるか（0から） */
function stepOf(b: Battle, i: number): number
{
    const f = foeHp(b, i), n = f.pat.length;
    return (((b.turn - 1 - (f.late ?? 0)) % n) + n) % n;     // 1番目の番から延ばすと負になるので、並びの最後へ回す
}
/**
 * 大技が同じ番に重ならないようにする。重なったら1体だけが出し、ほかは直前の行動をもう1回して、次の番へ延ばす。
 * 始まりをずらすだけでは、並びの長さが敵ごとに違うので、いつか重なる。だから番の始めに毎回見る。
 * 出すのは、いちばん多く延ばされてきた敵（同じなら前の敵）。いつも前の敵からにすると、ずっと大技を出せない敵が出る
 */
function spreadSkills(b: Battle): void
{
    const late = (i: number): number => foeHp(b, i).late ?? 0, want = liveFoes(b).filter(i => skillNow(b, i) !== null);
    if (want.length < 2) return;
    const first = want.reduce((a, i) => (late(i) > late(a) ? i : a));
    for (const i of want) if (i !== first) foeHp(b, i).late = late(i) + 1;
}
/** 敵の次の行動（i 番目の敵）。victims は狙われる人。「one」は、番ごとに生きている人を順に狙う（敵ごとに1人ずつずらす） */
export function intentOf(b: Battle, i: number): { dmg: number; target: Target; victims: number[] }
{
    const f = foeHp(b, i), st = foeSt(b, i);
    const [base, target] = f.pat[stepOf(b, i)] as [number, Target];
    const dmg = (st.stun ?? 0) > 0 ? 0 : (st.weak ?? 0) > 0 ? weaken(base) : base;     // 麻痺＝動けない／弱体＝弱まる
    const up = alive(b);
    if (up.length === 0) return { dmg, target, victims: [] };
    let victims = target === "all" ? [...up] : target === "self" ? [up[0] as number] : [up[(b.turn - 1 + i) % up.length] as number];
    if (target !== "all" && dmg > 0 && b.taunt !== undefined && up.includes(b.taunt)) victims = [b.taunt];     // かばう：1人を狙う攻撃は、かばった人が受ける
    return { dmg, target, victims };
}
/**
 * 敵 i の次の行動が大技なら、その大技。大技でない番・しびれて動けない番・大技を持たない敵は null。
 * 大技は、いちばん強い攻撃の番に付けた名前と効果で、ダメージは pat のまま
 */
export function skillNow(b: Battle, i: number): Skill | null
{
    const f = foeHp(b, i), s = skillById(f.id);
    return s && stepOf(b, i) === s.at - 1 && intentOf(b, i).dmg > 0 ? s : null;
}
/** 敵 i の次の攻撃に対して、守り block のうち効く分（守りくずしの大技には、一部しか効かない） */
export function guardAgainst(b: Battle, i: number, block: number): number
{
    const fx = skillNow(b, i)?.fx;
    return fx?.k === "pierce" ? Math.floor(block * (fx.n ?? 100) / 100) : block;
}
/** 大技の効果を、人に付ける。出血と毒は重なり、「次の番だけ」の効果は重ならない（3体に囲まれても、動けなくならないように） */
function inflict(s: PlayerBattle, fx: SkillFx): void
{
    const a = (s.ail = s.ail ?? {}), n = fx.n ?? 0;
    if (fx.k === "bleed") (a.bleed = a.bleed ?? []).push({ dmg: n, turns: fx.turns ?? 1 });
    else if (fx.k === "poison") a.poison = (a.poison ?? 0) + n;
    else if (fx.k === "weak") a.weak = true;
    else if (fx.k === "daze" || fx.k === "snare" || fx.k === "burn") a[fx.k] = Math.max(a[fx.k] ?? 0, n);
}
/** 番の終わり：出血・毒のダメージを受け（体力は1で止まる）、「次の番だけ」の効果を消す。減った体力を返す */
function sufferAil(b: Battle, p: number): number
{
    const s = b.st[p] as PlayerBattle, a = s.ail, hp = b.hp[p] as number;
    if (!a) return 0;
    b.hp[p] = Math.max(1, hp - (a.bleed ?? []).reduce((n, x) => n + x.dmg, 0) - (a.poison ?? 0));
    const bleed = (a.bleed ?? []).map(x => ({ ...x, turns: x.turns - 1 })).filter(x => x.turns > 0), poison = Math.max(0, (a.poison ?? 0) - 1);
    if (bleed.length || poison) s.ail = { ...(bleed.length ? { bleed } : {}), ...(poison ? { poison } : {}) }; else delete s.ail;
    return hp - (b.hp[p] as number);
}
/** 生きている最初の敵の行動（敵が1体のときは、その敵の行動） */
export const intent = (b: Battle): { dmg: number; target: Target; victims: number[] } => intentOf(b, liveFoes(b)[0] ?? 0);

function usable(b: Battle, p: number): PlayerBattle | null
{
    const s = b.st[p];
    return s && !s.done && isUp(b, p) && !defeated(b) ? s : null;
}

/**
 * カードを出す。出せたら true。効果つきのカード（id あり）は、cards.json の定義の効果も行う。
 * 乱数が要る効果（引く・運まかせ）は rng を渡したときだけ働く（渡さなければ、引かない・運まかせは当たる）
 */
export function playCard(b: Battle, p: number, idx: number, rng?: Rng, e?: number): boolean
{
    const s = usable(b, p);
    const c0 = s?.hand[idx], def0 = effDef(c0), cost = s?.free ? 0 : (def0?.cost ?? 1);
    if (def0?.hpHits && (b.hp[p] ?? 0) <= 1) return false;                                   // 体力が1しかないと出せない
    if (!s || s.energy < cost) return false;
    const c = s.hand[idx];
    if (!c) return false;
    const downed = b.down.filter(q => q !== p && !(b.noRevive ?? []).includes(q));
    if ((def0?.revive || def0?.reviveAll) && downed.length === 0) return false;                  // 蘇生する仲間がいない
    s.hand.splice(idx, 1);
    const bo = b.bonus?.[p];
    const def = effDef(c);
    const tgt = pickFoe(b, e), tf = foeHp(b, tgt), ts = foeSt(b, tgt);
    const targets = def?.aoe ? liveFoes(b) : [tgt];                          // 全体攻撃なら、生きている敵みんな
    s.energy -= cost;
    if (s.ail?.burn) b.hp[p] = Math.max(1, (b.hp[p] ?? 0) - s.ail.burn);      // やけど：カードを使うたびに（体力は1で止まる）
    if (!def?.once) s.disc.push(c);                                          // 「1戦1回」のカードは、捨て札に行かず、この戦いの間は消える
    const first = (s.played ?? 0) === 0; s.played = (s.played ?? 0) + 1;
    const others = s.hand.filter(h => h.a > 0).length;                       // 手札に残っている、ほかの攻撃カード
    const rel = c.a > 0 ? (s.charge ?? 0) * (def?.chargeMult ?? 1) : 0;                               // ためた力は、次の攻撃で使い切る
    if (rel) s.charge = 0;
    const addBlock = (q: PlayerBattle, n: number): void => { if (!q.noBlock) q.block += n; };
    const grd = c.g > 0 ? c.g + (bo?.g ?? 0) + (def?.growG ?? 0) * c.n : 0;
    const px = (s.pwx = s.pwx ?? {});
    const dnCount = b.down.filter(q => q !== p).length, alone = alive(b).length <= 1, atkdMe = (b.atkd ?? []).includes(p), atkdOthers = (b.atkd ?? []).some(q => q !== p);
    const extraA = (px.gAtk && s.block >= px.gAtk.min ? px.gAtk.a : 0) + (px.nextAtk ?? 0) + (def?.perHandGuard ?? 0) * s.hand.filter(h => h.g > 0).length
        + (def?.perSummon ?? 0) * (b.summons?.length ?? 0) + (def?.perDown ?? 0) * dnCount + (def?.ifDown && dnCount > 0 ? def.ifDown : 0)
        + (def?.ifPoison && ts.poison ? def.ifPoison : 0)
        + ((def?.afterAlly && (atkdOthers || (alone && atkdMe))) ? def.afterAlly : 0) + ((def?.bothAtk && atkdMe && (atkdOthers || alone)) ? def.bothAtk : 0);
    let baseA = c.a + ((def?.noBlockBonus ?? 0) > 0 && s.block === 0 ? def!.noBlockBonus! : 0);
    if (def?.allAttackA && def.a > 0 && s.hand.every(h => h.a > 0)) baseA = Math.floor(c.a * def.allAttackA / def.a);    // 手札が全部攻撃カード
    let dmg = c.a > 0 ? baseA + (bo?.a ?? 0) + (def?.scaleHand ?? 0) * others + (def?.perBleed ?? 0) * (ts.bleed?.length ?? 0) + (def?.lostHpAdd ?? 0) * Math.max(0, P.hp - (b.hp[p] ?? 0)) + (def?.growA ?? 0) * c.n + rel + extraA : 0;
    if (dmg > 0 && def)
    {
        if (def.lowHpMult && (b.hp[p] ?? 0) * 2 <= P.hp) dmg *= def.lowHpMult;
        if (def.halfMult && tf.hp * 2 <= tf.max) dmg *= def.halfMult;
        if (def.firstMult && first) dmg *= def.firstMult;
    }
    if (def?.hpMax && (b.hp[p] ?? 0) > def.hpMax) dmg = 0;                    // 死中に活：体力が低いときだけ当たる
    if (dmg > 0 && px.nextMult) { dmg *= px.nextMult; px.nextMult = 0; }       // 勝てば倍
    if (c.a > 0) px.nextAtk = 0;
    if (dmg > 0 && s.dbl) dmg *= 2;                                          // 狂戦士の咆哮：この番の攻撃は2倍
    const mine = (n: number): number => (s.ail?.weak ? weaken(n) : n);       // 弱体：自分のカードの攻撃が弱まる
    dmg = mine(dmg);
    const strike = (q: number, total: number): void =>                       // 1体に当てる（強化の出血・ほかの敵への飛び火も）
    {
        const f = foeHp(b, q), before = f.hp;
        f.hp -= total;
        if (def?.chain && before > 0 && f.hp <= 0) { const nx = liveFoes(b).find(k => k !== q); if (nx !== undefined) foeHp(b, nx).hp += f.hp; }   // 倒したら、余りが次の敵へ
        if (s.pwBleed) { const st = foeSt(b, q); st.bleed = st.bleed ?? []; st.bleed.push({ ...s.pwBleed }); }
        if (s.splash && !def?.aoe) for (const k of liveFoes(b)) if (k !== q) foeHp(b, k).hp -= Math.floor(total * s.splash / 100);
    };
    const assistHit = (): void =>                                            // アシスト：仲間（一人のときは自分）の攻撃のたびに追撃。攻撃した人も覚える
    {
        for (const q of alive(b))
        {
            const o = (b.st[q] as PlayerBattle).pwx, n = (o?.assist ?? 0) + (o?.assistT ?? 0);
            if (n > 0 && (q !== p || alone) && liveFoes(b).length > 0) strike(pickFoe(b, tgt), n);
        }
        b.atkd = b.atkd ?? []; if (!b.atkd.includes(p)) b.atkd.push(p);
    };
    if (!def) { if (dmg > 0) { strike(tgt, dmg); assistHit(); } addBlock(s, grd); return true; }
    const hits = def.hpHits ? Math.max(0, (b.hp[p] ?? 0) - 1) : (def.hits ?? 1) + (def.handHits ?? 0) * others + (def.growHits ?? 0) * c.n;
    if (def.hpHits) b.hp[p] = 1;                                                              // 千本桜：1回ごとに体力－1、最後は1
    const basePct = def.gamble && def.lowPct && (b.hp[p] ?? 0) * 2 <= P.hp ? def.lowPct : (def.gamble?.pct ?? 100);
    const pct = def.gamble ? Math.min(95, basePct + (b.luck?.[p] ?? 0)) : 100;       // 成功率（運の上乗せ込み）
    let succ = 0;
    for (let k = 0, rolls = def.gamble && hits > 1 ? hits : 1; k < rolls; k++) if (!def.gamble || !rng || rng.int(100) < pct) succ++;   // 複数回の賭けは、1回ずつ当たりはずれ
    const hit = succ > 0, eff = def.gamble && hits > 1 ? succ : hits;
    if (hit && dmg > 0)
    {
        for (const q of targets)
        {
            const f = foeHp(b, q);
            if (def.killEnergy && f.hp > 0 && f.hp - dmg <= 0) s.energy += def.killEnergy;   // 1回で倒せたら
            strike(q, dmg * eff);
        }
    }
    if (def.gamble)
    {
        if (hit && def.onHit)
        {
            if (def.onHit.draw && rng) drawN(s, def.onHit.draw, rng);
            if (def.onHit.charge) s.charge = (s.charge ?? 0) + def.onHit.charge;
            if (def.onHit.coin) { b.coinGain = b.coinGain ?? {}; b.coinGain[p] = (b.coinGain[p] ?? 0) + def.onHit.coin; }
            if (def.onHit.nextMult) px.nextMult = def.onHit.nextMult;
        }
        if (!hit && def.onMiss) { if (def.onMiss.g) addBlock(s, def.onMiss.g); if (def.onMiss.energy) s.energy += def.onMiss.energy; }
    }
    if (hit && dmg > 0) assistHit();
    if (def.bleedBurst) for (const q of targets) { const st = foeSt(b, q); foeHp(b, q).hp -= (st.bleed ?? []).reduce((n, x) => n + x.dmg * x.turns, 0); st.bleed = []; }
    if (def.extendBleed) for (const q of targets) for (const x of foeSt(b, q).bleed ?? []) x.turns += def.extendBleed;
    if (def.selfAtk) { b.bonus = b.bonus ?? {}; const x = b.bonus[p] ?? { a: 0, g: 0 }; x.a += def.selfAtk; b.bonus[p] = x; }
    if (def.dbl) s.dbl = true;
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
        if (def.power.endAtk) px.endAtk = def.power.endAtk;
        if (def.power.gAtk) px.gAtk = def.power.gAtk;
        if (def.power.grow) px.grow = def.power.grow;
        if (def.power.counter) px.counter = (px.counter ?? 0) + def.power.counter;
        if (def.power.rage) px.rage = true;
        if (def.power.cut) px.cut = Math.max(px.cut ?? 0, def.power.cut);
        if (def.power.gAll) b.gAll = (b.gAll ?? 0) + def.power.gAll;
        if (def.power.atk) { b.bonus = b.bonus ?? {}; const x = b.bonus[p] ?? { a: 0, g: 0 }; x.a += def.power.atk; b.bonus[p] = x; }
    }
    if (def.guardToAttack && rng)
    {
        const gs = s.hand.filter(h => h.g > 0 && h.a === 0);
        s.hand = s.hand.filter(h => !(h.g > 0 && h.a === 0)); s.disc.push(...gs);
        for (let k = 0; k < gs.length; k++)
        {
            if (!s.draw.some(x => x.a > 0) && s.disc.length) { s.draw = rng.shuffle(s.draw.concat(s.disc)); s.disc = []; }
            const i = s.draw.findIndex(x => x.a > 0);
            if (i >= 0) s.hand.push(...s.draw.splice(i, 1));
        }
    }
    if (def.drawAttack && rng)
    {
        for (let k = 0; k < def.drawAttack; k++)
        {
            if (!s.draw.some(x => x.a > 0) && s.disc.length) { s.draw = rng.shuffle(s.draw.concat(s.disc)); s.disc = []; }
            const i = s.draw.findIndex(x => x.a > 0);
            if (i >= 0) s.hand.push(...s.draw.splice(i, 1));
        }
    }
    if (def.guardAll) { for (const q of alive(b)) addBlock(b.st[q] as PlayerBattle, grd); } else addBlock(s, grd);
    if (def.selfG) addBlock(s, def.selfG);
    if (def.othersG) for (const q of alive(b)) if (q !== p) addBlock(b.st[q] as PlayerBattle, def.othersG);
    if (grd > 0 && px.grow && (px.growN ?? 0) < px.grow) { px.growN = (px.growN ?? 0) + 1; b.bonus = b.bonus ?? {}; const x = b.bonus[p] ?? { a: 0, g: 0 }; x.a += 1; b.bonus[p] = x; }   // 守りを力に：守りカードを出すたび攻撃＋1（上限あり）
    if (def.blockAtk) { const tot = mine(Math.floor(s.block * def.blockAtk)); if (tot > 0) for (const q of targets) strike(q, tot); if (def.useBlock) s.block = 0; }   // 守りを攻撃に変える
    if (def.gate && s.block >= def.gate.min) for (const q of targets) strike(q, mine(def.gate.a));
    if (def.assist) px.assistT = (px.assistT ?? 0) + def.assist;
    if (def.nextAtkAll) for (const q of alive(b)) { const o = ((b.st[q] as PlayerBattle).pwx = (b.st[q] as PlayerBattle).pwx ?? {}); o.nextAtk = (o.nextAtk ?? 0) + def.nextAtkAll; }
    if (def.nextAtkOthers) for (const q of (alone ? [p] : alive(b).filter(k => k !== p))) { const o = ((b.st[q] as PlayerBattle).pwx = (b.st[q] as PlayerBattle).pwx ?? {}); o.nextAtk = (o.nextAtk ?? 0) + def.nextAtkOthers; }
    if (def.poisonDmg) for (const q of targets) { const st = foeSt(b, q); const n = (st.poison ?? 0) * def.poisonDmg; if (n > 0) strike(q, n); if (def.usePoison) st.poison = 0; }
    if (def.healGuard) px.hg = (px.hg ?? 0) + def.healGuard;
    if (def.nextAtk) px.nextAtk = (px.nextAtk ?? 0) + def.nextAtk;
    if (def.counterMult) { b.mult = b.mult ?? {}; b.mult[p] = def.counterMult; }
    if (def.parryAll) { b.parry = b.parry ?? []; for (const q of alive(b)) if (!b.parry.includes(q)) b.parry.push(q); }
    if (def.parryRet) { b.parryRet = b.parryRet ?? []; if (!b.parryRet.includes(p)) b.parryRet.push(p); }
    if (def.lowGuard && (b.hp[p] ?? 0) * 2 <= P.hp) { addBlock(s, def.lowGuard); b.parry = b.parry ?? []; if (!b.parry.includes(p)) b.parry.push(p); }
    if (def.bleed && hit) for (const q of targets) { const st = foeSt(b, q); st.bleed = st.bleed ?? []; st.bleed.push(def.leech ? { ...def.bleed, by: p, leech: true } : { ...def.bleed }); }
    if (def.hurtPct) b.hp[p] = Math.max(1, (b.hp[p] ?? 0) - Math.floor((b.hp[p] ?? 0) * def.hurtPct / 100));
    if (def.luck) { b.luck = b.luck ?? {}; b.luck[p] = (b.luck[p] ?? 0) + def.luck; }
    if (def.coin) { b.coinGain = b.coinGain ?? {}; b.coinGain[p] = (b.coinGain[p] ?? 0) + def.coin; }
    if (def.hurtAll) for (const q of alive(b)) b.hp[q] = Math.max(1, (b.hp[q] ?? 0) - def.hurtAll);
    if (def.hurtOther) { const o = alive(b).filter(q => q !== p).reduce<number | undefined>((m, q) => (m === undefined || (b.hp[q] ?? 0) > (b.hp[m] ?? 0) ? q : m), undefined) ?? p; b.hp[o] = Math.max(1, (b.hp[o] ?? 0) - def.hurtOther); }   // 仲間の命を賭ける
    if (def.gl) { b.gl = b.gl ?? {}; b.gl[p] = (b.gl[p] ?? 0) + def.gl; }
    if (def.gx) { b.gx = b.gx ?? {}; b.gx[p] = true; }
    if (def.hurt) b.hp[p] = Math.max(1, (b.hp[p] ?? 0) - def.hurt);
    const healTo = (q: number, n: number): void => { b.hp[q] = Math.min(P.hp, (b.hp[q] ?? 0) + n); const hg = (b.st[q] as PlayerBattle).pwx?.hg; if (hg) (b.st[q] as PlayerBattle).block += hg; };
    if (def.heal)
    {
        const low = alive(b).reduce((m, q) => ((b.hp[q] ?? 0) < (b.hp[m] ?? 0) ? q : m), p);
        healTo(low, def.heal);
        if (def.healBuffAtk || def.healBuffDef)                                                      // 回復するたびバフ：回復した人に
        {
            b.bonus = b.bonus ?? {}; const x = b.bonus[low] ?? { a: 0, g: 0 };
            x.a += def.healBuffAtk ?? 0; x.g += def.healBuffDef ?? 0; b.bonus[low] = x;
        }
    }
    if (def.healAll) for (const q of alive(b)) healTo(q, def.healAll);
    if (def.healIfHurt && alive(b).some(q => (b.hp[q] ?? 0) < P.hp)) healTo(alive(b).reduce((m, q) => ((b.hp[q] ?? 0) < (b.hp[m] ?? 0) ? q : m), p), def.healIfHurt);
    if (def.revHeal) for (const q of targets) strike(q, def.revHeal);                                  // 反転回復：回復の力が敵へのダメージになる
    if (def.heal || def.healAll || def.revHeal || def.healIfHurt)
    {
        if (px.healDmg) strike(pickFoe(b, tgt), px.healDmg);                                           // 呪い返し
        if (px.healEcho) strike(pickFoe(b, tgt), (def.heal ?? 0) + (def.healAll ?? 0) + (def.revHeal ?? 0));   // 呪いの本
    }
    if (def.reviveIf && downed.length > 0) { const q = downed[0] as number; b.hp[q] = def.reviveIf; b.down = b.down.filter(x => x !== q); }
    if (def.ifDownG && dnCount > 0) addBlock(s, def.ifDownG);
    if (def.summon)
    {
        b.summons = b.summons ?? []; b.summons.push({ name: def.summon.name, a: def.summon.a ?? 0, g: def.summon.g ?? 0, h: def.summon.h ?? 0, turns: def.summon.turns, owner: p });
        if (b.summons.length > 3) b.summons.shift();
    }
    if (def.summonAtk) for (const m of b.summons ?? []) m.a += def.summonAtk;
    if (def.summonTurns) for (const m of b.summons ?? []) m.turns += def.summonTurns;
    if (def.summonEnergy && (b.summons?.length ?? 0) > 0) s.energy += def.summonEnergy;
    if (def.revive || def.reviveAll)
    {
        const targets = def.reviveAll ? downed : [downed[0] as number];
        for (const q of targets) { b.hp[q] = def.reviveAll ?? def.revive ?? 1; b.down = b.down.filter(x => x !== q); }          // 倒れた仲間が立ち上がる。手札は次の番から
        if (def.sacrifice) { b.hp[p] = 0; b.down.push(p); b.noRevive = [...(b.noRevive ?? []), p]; s.done = true; }                  // 自分を犠牲にする
    }
    if (def.draw && rng) drawN(s, def.draw, rng);
    if (def.energy) s.energy += def.energy;
    if (def.taunt) b.taunt = p;
    if (def.allyAtk || def.allyDef) { b.bonus = b.bonus ?? {}; for (const q of alive(b)) { const x = b.bonus[q] ?? { a: 0, g: 0 }; x.a += def.allyAtk ?? 0; x.g += def.allyDef ?? 0; b.bonus[q] = x; } }
    if (def.charge) s.charge = (s.charge ?? 0) + def.charge;
    if (def.nextEnergy) s.nextEnergy = (s.nextEnergy ?? 0) + def.nextEnergy;
    if (def.giveEnergy) for (const q of alive(b)) if (q !== p || alone) (b.st[q] as PlayerBattle).energy += def.giveEnergy;
    if (def.poison) for (const q of targets) { const st = foeSt(b, q); st.poison = (st.poison ?? 0) + def.poison; }
    if (def.weak) for (const q of targets) { const st = foeSt(b, q); st.weak = Math.max(st.weak ?? 0, def.weak); }
    if (def.stun && b.kind !== "boss") for (const q of targets) { const st = foeSt(b, q); st.stun = Math.max(st.stun ?? 0, def.stun); }
    if (def.counter) { b.counter = b.counter ?? {}; b.counter[p] = (b.counter[p] ?? 0) + def.counter; }
    if (def.parry) { b.parry = b.parry ?? []; if (!b.parry.includes(p)) b.parry.push(p); }
    return true;
}

/** 手札の2枚を合成する（エネルギーを使う。その戦いの間だけ）。できたら true */
export function mergeInHand(b: Battle, p: number, i: number, j: number): boolean
{
    const s = usable(b, p);
    if (!s || i === j || s.energy < P.mergeCost) return false;
    const x = s.hand[i], y = s.hand[j];
    if (!x || !y || !canMerge(x, y)) return false;
    s.hand = s.hand.filter((_, k) => k !== i && k !== j);
    s.hand.push(mergeCard(x, y));
    s.energy -= P.mergeCost;
    return true;
}

export function endTurn(b: Battle, p: number): void { const s = b.st[p]; if (s && isUp(b, p)) s.done = true; }
/** 戦える人が全員、番を終えたか（戦える人がいなければ true） */
export const allDone = (b: Battle): boolean => alive(b).every(p => (b.st[p] as PlayerBattle).done);
export const defeated = (b: Battle): boolean => liveFoes(b).length === 0;
/** 全員が倒れた（負け） */
export const partyDown = (b: Battle): boolean => b.ps.length > 0 && alive(b).length === 0;

/** damage＝敵の攻撃で受けたダメージ、bled＝敵が出血・毒で受けたダメージ、hurt＝人が出血・毒で受けたダメージ、got＝大技で付いた効果、drained＝敵が吸い取って回復した体力の合計 */
export interface RoundResult { damage: Record<number, number>; fallen: number[]; lost: boolean; bled?: number; hurt?: Record<number, number>; got?: Record<number, SkillFx[]>; drained?: number }

/**
 * 番の終わり：敵が行動する。守りで減らしたあとのダメージを体力から引き、手札を捨て札へ送る。
 * 体力が0になった人は down に入る。全員が倒れたら lost。次の番は beginRound で始める（敵が倒れていれば呼ばない）。
 */
export function endRound(b: Battle): RoundResult
{
    // 敵の出血・毒：番の終わりに、敵が行動する前にダメージ。それで倒れた敵は、行動しない
    let bled = 0;
    for (let i = 0; i < foeCount(b); i++)
    {
        const f = foeHp(b, i), st = foeSt(b, i);
        if (f.hp <= 0) continue;
        const d = (st.bleed ?? []).reduce((n, x) => n + x.dmg, 0) + (st.poison ?? 0);
        if (d <= 0) continue;
        bled += d; f.hp -= d;
        for (const x of st.bleed ?? []) if (x.leech && x.by !== undefined && isUp(b, x.by)) b.hp[x.by] = Math.min(P.hp, (b.hp[x.by] ?? 0) + Math.floor(x.dmg / 2));     // 血を吸う刃
        if (st.poison) st.poison = Math.max(0, st.poison - 1);
        st.bleed = (st.bleed ?? []).map(x => ({ ...x, turns: x.turns - 1 })).filter(x => x.turns > 0);
    }
    if (bled > 0 && defeated(b))
    {
        for (const p of b.ps) { const s = b.st[p] as PlayerBattle; s.disc = s.disc.concat(s.hand); s.hand = []; }
        return { damage: {}, fallen: [], lost: false, bled };
    }
    for (const sm of b.summons ?? [])                                                                       // 召喚獣：持ち主の番の終わりに行動
    {
        if (!defeated(b) && sm.a > 0) foeHp(b, pickFoe(b)).hp -= sm.a;
        if (sm.h > 0 && alive(b).length > 0) { const q = alive(b).reduce((m, k) => ((b.hp[k] ?? 0) < (b.hp[m] ?? 0) ? k : m), alive(b)[0] as number); b.hp[q] = Math.min(P.hp, (b.hp[q] ?? 0) + sm.h); }
        sm.turns--;
    }
    if (b.summons) b.summons = b.summons.filter(m => m.turns > 0);
    for (const p of b.ps)                                                                                   // 鉄壁の拳：番の終わりに、残った守りの一部を敵に
    {
        const s = b.st[p] as PlayerBattle;
        if (s.pwx?.endAtk && isUp(b, p) && s.block > 0 && !defeated(b)) foeHp(b, pickFoe(b)).hp -= Math.floor(s.block * s.pwx.endAtk / 100);
    }
    if (defeated(b))
    {
        for (const p of b.ps) { const s = b.st[p] as PlayerBattle; s.disc = s.disc.concat(s.hand); s.hand = []; }
        return { damage: {}, fallen: [], lost: false, ...(bled > 0 ? { bled } : {}) };
    }
    const hurt: Record<number, number> = {}, got: Record<number, SkillFx[]> = {};
    let drained = 0;
    for (const p of alive(b)) { const n = sufferAil(b, p); if (n > 0) hurt[p] = n; }                       // 人の出血・毒。敵が先に倒れていたら、受けない
    const damage: Record<number, number> = {};
    const fallen: number[] = [];
    for (const i of liveFoes(b))
    {
        const { dmg, victims } = intentOf(b, i), st = foeSt(b, i), fx = skillNow(b, i)?.fx;
        const guards = victims.map(p => guardAgainst(b, i, (b.st[p] as PlayerBattle).block));      // 弱体・しびれの残りを減らす前に決める
        if ((st.stun ?? 0) > 0) st.stun = (st.stun as number) - 1; else if ((st.weak ?? 0) > 0) st.weak = (st.weak as number) - 1;
        for (const [k, p] of victims.entries())
        {
            if (!isUp(b, p)) continue;
            const px = (b.st[p] as PlayerBattle).pwx;
            let dm = dmg;
            if (px?.cut && !px.cutUsed && dm > 0) { dm = Math.max(0, dm - px.cut); px.cutUsed = true; }          // 揺れる羽織：最初の攻撃を弱める
            const d = b.parry?.includes(p) ? 0 : Math.max(0, dm - (guards[k] as number));          // 受け流しは、ダメージ0
            if (dmg > 0 && b.counter?.[p]) foeHp(b, i).hp -= b.counter[p] as number;
            if (dm > 0 && b.mult?.[p]) foeHp(b, i).hp -= dm * (b.mult[p] as number);                           // 倍返し
            if (dm > 0 && b.parry?.includes(p) && b.parryRet?.includes(p)) foeHp(b, i).hp -= dm;               // 返し技
            if (dm > 0 && px?.rage) { b.bonus = b.bonus ?? {}; const x = b.bonus[p] ?? { a: 0, g: 0 }; x.a += 1; b.bonus[p] = x; }   // 怒りの盾                          // 反撃（殴ってきた敵に）
            damage[p] = (damage[p] ?? 0) + d;
            b.hp[p] = Math.max(0, (b.hp[p] as number) - d);
            if (b.hp[p] === 0 && px?.last) { b.hp[p] = 1; px.last = false; }                                  // 最後の灯：1度だけ立ち上がる
            if (b.hp[p] === 0) { b.down.push(p); fallen.push(p); delete (b.st[p] as PlayerBattle).ail; }
            if (!fx || d <= 0) continue;                                                                     // 大技の効果は、守りきれなかったときだけ
            const foe = foeHp(b, i);
            if (fx.k === "drain") { const h = foe.hp > 0 ? Math.min(foe.max - foe.hp, Math.floor(d * (fx.n ?? 0) / 100)) : 0; foe.hp += h; drained += h; }
            else if (fx.k !== "pierce" && isUp(b, p)) inflict(b.st[p] as PlayerBattle, fx);
            if (isUp(b, p)) (got[p] = got[p] ?? []).push(fx);
        }
    }
    for (const p of b.ps) { const s = b.st[p] as PlayerBattle; s.disc = s.disc.concat(s.hand); s.hand = []; }
    return { damage, fallen, lost: partyDown(b), ...(bled > 0 ? { bled } : {}), ...(Object.keys(hurt).length ? { hurt } : {}), ...(Object.keys(got).length ? { got } : {}), ...(drained ? { drained } : {}) };
}

/**
 * 戦闘で使うアイテムの効果（自分の番のあいだ、何度でも。エネルギーは使わない）。使えたら true。
 * healSelf＝自分の体力を回復（上限まで。倒れた人は起こせない）／buffAtk・buffDef＝この戦いの間、攻撃のダメージ・守りに＋／hitEnemy＝敵にダメージ／energy＝この番のエネルギーを増やす
 */
export function useBattleItem(b: Battle, p: number, use: string, amount: number): boolean
{
    const s = usable(b, p);
    if (!s) return false;
    if (use === "healSelf") b.hp[p] = Math.min(P.hp, (b.hp[p] ?? 0) + amount);
    else if (use === "buffAtk" || use === "buffDef")
    {
        b.bonus = b.bonus ?? {};
        const bo = b.bonus[p] ?? { a: 0, g: 0 };
        if (use === "buffAtk") bo.a += amount; else bo.g += amount;
        b.bonus[p] = bo;
    }
    else if (use === "hitEnemy") foeHp(b, pickFoe(b)).hp -= amount;
    else if (use === "energy") s.energy += amount;
    else return false;
    return true;
}
