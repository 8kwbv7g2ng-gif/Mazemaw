import floors from "../../data/floors.json";
import { cardsForChar, charDef, defaultChar } from "./characters";
import { FoeDef, bossOf, enemiesFor, enemyIds, groupRule, pickPack } from "./enemies";
import { RELICS, RelicDef } from "./relic";
import { maxHpOf, passiveOptions, passiveSum } from "./passives";
import { battlePerks, bonusOf, perkSum } from "./gear";
import { MERCHANTS } from "./merchant";
import { enemyPercent } from "./pressure";
import { Battle, EnemySpec, Foe, Merged, Target, foeCount, foeHp, beginRound, equipPerks, floorEnemy, joinBattle, newBossBattle, newSoloBattle, setBossLeft, soloHpPercent } from "./battle";
import { Card, chestCards, canUpgrade, partnersOf, rarityWeight, roundHalfUp, sameCard, starterDeck, upgradeAt, weightedOrder, without } from "./cards";
import { FloorState, newFloorState } from "./floor";
import { Rng } from "./rng";
import { NextFx, applyNext } from "./nextfx";
import type { EventStep } from "./events";
import type { CountKey, Tally } from "./unlock";

/**
 * 1回の挑戦（階・位置・デッキ・体力・報酬・乱数）。ただのデータ（JSON にできる）で、保存・通信・照合に使う。
 *
 * セーブの版（SAVE_VERSION）：
 *  1 …… 最初の形（2026-12-22）。戦いは battle 1つだけ。
 *  2 …… 仲間と遊ぶため、戦いを「ひとりの戦い solo（人ごと）」と「みんなのボス戦 boss」に分け、
 *        人ごとの出来事 ev（宝箱・休憩・罠・ご褒美の選びかけ）と、階の終わりの「次へ」の返事 ready を足した。
 *        （1 → 2 の変換：battle が boss なら boss に、小鬼なら solo[その人] に移す。ev は空、ready は空）
 *  3 …… 通貨と商人を足した。各人に coin（持っている通貨）。地図のマスに商人 shop と、その在庫 stock（最初に入ったとき作る）が増えた。
 *  4 …… 持ち物と装備を足した。各人に weapon・armor（装備中の id か null）と items（アイテムの id の並び。3個まで）。商品の形も増えた（kind が weapon/armor/item の商品）。
 *  5 …… レリックを足した。各人に relics（持っているレリックの id の並び）。商品に kind が relic のものが増えた。
 *        （4 → 5 の変換：全員の relics を空にする）
 *  6 …… キャラを足した。各人に char（キャラの id）。宝箱・ご褒美・商人のカードは、そのキャラの役割で変わる。
 *        （5 → 6 の変換：人の番号から、仮のキャラ（defaultChar）を割り当てる）
 *  7 …… パッシブを足した。各人に passives（選んだパッシブの id の並び）。挑戦に picks（人ごとの、まだパッシブを選んでいない階の番号。1から）。
 *        （6 → 7 の変換：passives を空にし、いまの階までの分を、まとめて選べるように picks に入れる。戦いの途中なら、その戦いが終わってから選ぶ）
 *        （3 → 4 の変換：全員の weapon・armor を null、items を空にする。stock は古い形のままで読める）
 *        （2 → 3 の変換：全員の coin を 0 にする。マスの stock は、無ければ入ったときに作られるので、変換は要らない）
 *  8 …… ボスに負けても挑戦が続くようになり（2026-12-24 ユーザー決定）、地図の状態（floor）に bossHp（ボスの残り体力。まだ負けていなければ項目ごと無い）が増えた。
 *        （7 → 8 の変換：版の番号だけ。bossHp が無ければ、ボスは満タンから）
 *  9 …… 敵の大技に効果を付けた（2026-12-24）。戦いの敵に id（大技を引くため）、戦っている人に ail（付いている効果）、群れの敵に late・lateAt（大技をずらすために延ばした回数と、最後に延ばした番）が増えた。どれも、無ければ項目ごと無い。
 *        （8 → 9 の変換：戦っている最中の敵に、名前から id を付ける。ail と late は無いままで読める）
 * 10 …… ご褒美の画面に「手に入れた物」を出すため、戦いのご褒美（ev の reward）に coin（もらったコイン）と relic（落ちたレリックの id。無ければ項目も無い）を足した。
 *        （9 → 10 の変換：版の番号だけ。選びかけの古いご褒美には記録が無いので、画面にはカードだけを出す）
 * 11 …… 地図のマスに trod（そのマスに来たことのある人の番号）を足した。離れた所から一度に行けるのは、自分が踏んだマスだけなので、誰が踏んだかが要る。
 *        （10 → 11 の変換：誰が踏んだかの記録が無いので、見えているマスは、全員が踏んだことにする）
 * 12 …… 商人を5種類にした。店のマスに mer（商人の id）と fav（得意な品の段）、安くなった品物に was（もとの値段）が増えた。
 *        （11 → 12 の変換：もう開いている店に、重ならないように商人を割り当てる。並んでいる品物と値段は、そのまま）
 * 13 …… イベント（data/events.json・ties.json）の新しい効果のための項目を足した。各人に hpPlus（体力の上限の増減）・next（次の戦いだけの効果）。
 *        挑戦に used（もう起きたイベントの id）と after（人ごとの、このあと続けて起きる出来事）。
 *        無くてもよい項目として、マスに known（見えただけのマス）と met（同じ番に着いた人）、出来事に extra（ごほうびの画面に出す文）、戦いに prize・hpPlus が増えた。
 *        （12 → 13 の変換：hpPlus は 0、next・after は空の表、used は空の並びにする）
 * 14 …… 強くするカードを、自分で選ぶようにした。イベントの続き（ev・after）に、種類 upgrade（選んでいるところ）が増えた。
 *        （13 → 14 の変換：版の番号だけ。前の版では、その場で自動で強くしていたので、選びかけは無い）
 *        続きには、錬金の釜でカードを選んでいるところ（merge）も増えた。地図の？イベントのマスには、はじめから eid（錬金の釜）が入ることがある。
 *        （前の版のセーブでは、いまの階に釜が無い。次の階から出る）
 * 15 …… ボスに勝つと、その戦いで合成したカードを1枚だけデッキに残せるようにした（2026-12-25 ユーザー決定）。挑戦に keep（人ごとの、残すカードの候補。選んだら消える）、
 *        戦いに merged（ボス戦で合成したカードの記録。無くてもよい項目）が増えた。
 *        （14 → 15 の変換：keep を空の表にする。ボス戦の途中のセーブは、読んだあとに合成した分から記録する）
 * 16 …… 攻めのカードを見直した（2026-12-25）。形は同じで、数字の基本が変わった17枚を、いまの効果に合う数字へ直す。戦っている人の pst に、項目 hurtN（体力を減らすカードを出した回数）・auto（勝手に出たカード）が増えた。
 *        無くてもよい項目なので、無ければ 0 と空で読める。やめたカード（data/cards.json の retired）は、もう出てこないが、持っている分はそのまま使える。
 *        （15 → 16 の変換：デッキ・戦いの手札や山札・宝箱・ご褒美・店のカード・残すカードの候補を、強くなった割合のまま、新しい基本の数字に置きかえる）
 * 17 …… 守りのカードを見直した（2026-12-26）。形は同じで、数字の基本が変わった守りのカードを、いまの効果に合う数字へ直す。無くてもよい項目として、戦いに counterAll・parryVuln と、half（敵の攻撃が半分になる残りの番の数）、
 *        戦っている人の pst に、守りの新しい効果の印（keepG・keepHand・calm・guardPct・skillLess など）が増えた。やめたカードは、版16と同じで、持っている分はそのまま使える。
 *        （16 → 17 の変換：版16と同じ所をたどって直す。攻撃と守りが入れかわったカードもあるので、前の数字がどれだけ強くなっていたか（割合）を、新しい攻撃と守りの両方に掛ける）
 * 18 …… 補助のカードを見直した（2026-12-26）。形は同じで、数字の基本が変わった補助のカードを、いまの効果に合う数字へ直す。無くてもよい項目として、戦っている人の pst に、
 *        戦いの始まりの守りの＋ g0・出したバフカードの数 bufN と、番の間だけの印（buffLess・hitPoison・atkGuard・fol・folDraw など）、pwx に allyRamp・restCharge・poisonGuard・echo が増えた。
 *        やめたカードは、版16・17と同じで、持っている分はそのまま使える。
 *        （17 → 18 の変換：版17と同じ直し方。g0・bufN が無い、戦いの途中のセーブは、0 として読む）
 * 19 …… 回復のカードを見直した（2026-12-27）。形は同じで、数字の基本が変わった回復のカードを、いまの効果に合う数字へ直す。無くてもよい項目として、敵に curse（呪いの刻印）、召喚獣に aoe・pack・poison・burst、
 *        戦っている人の pst に onceN（使った「1戦1回」のカードの数）・healSum（回復した量の合計）と、番の間だけの印（healT・healDraw・healG・healFree・onceLess）、pwx に onceAoe が増えた。やめたカードは、版16〜18と同じで、持っている分はそのまま使える。
 *        （18 → 19 の変換：版17と同じ直し方。onceN・healSum が無い、戦いの途中のセーブは、0 として読む。いま出ている召喚獣は、前の強さのまま、番が終わるまで戦う）
 * 20 …… 運まかせのカードを見直した（2026-12-27）。形は同じで、数字の基本が変わった運まかせのカードを、いまの効果に合う数字へ直す。無くてもよい項目として、戦っている人に held（次の番の始まりに、手札に戻るカード）、
 *        pst に coinUp（この戦いで増やしたコインの合計）・missN（はずれた運まかせの数）・luckNext（次の1回だけの成功率＋）と、番の間だけの印（reroll・redo）、pwx に hitUp・missEnergy・hurtG が増えた。やめたカードは、版16〜19と同じで、持っている分はそのまま使える。
 *        カードで増えたコインは、勝ったときではなく、その場で財布に入れるようにした（戦いの coinGain は、操作のあとに空になる）。
 *        （19 → 20 の変換：版17と同じ直し方。戦いの途中のセーブの coinGain にたまっているコインは、次の操作のときに、財布に入る）
 * 21 …… 数字の無いカード34枚を、合成で強くなるようにした（2026-12-28）。合成したカードは、いままでどおり「合成した回数」だけを持つので、もう合成してあるカードも、読んだときから強くなる。
 *        戦っている人の dbl（この番の攻撃が2倍）が、「はい・いいえ」から「何倍か」の数になった。無くてもよい項目として、pst に parryTurns・tauntTurns（受け流し・かばうが続く、残りの番の数）が増えた。
 *        （20 → 21 の変換：戦いの途中の dbl を、2倍なら2、そうでなければ0にする）
 * 22 …… キャラの解放の数え（2027-01-02）。Member に tally（この挑戦で、その人がした事の数）と fell1（1階で一度でも倒れた）を、Run に id（挑戦の見分け）を、戦いの状態に tally と dotBy（毒・出血を付けた人）を足した。どれも、無くてもよい。
 *        （21 → 22 の変換：1階の途中のセーブは、倒れたことがあるかが分からないので、全員を fell1 にする。倒れずに1階をクリアする条件は、この版より後の挑戦から数える）
 * 23 …… 1階と2階の敵を、1体ずつ強みのある30体ずつと、ボス3体ずつ（挑戦ごとに1体）に入れかえた（2026-12-26・27 ユーザー決定）。戦いの敵に block（敵の守り）・pw（攻撃の上がり下がり）・t（強みの、いまの数）・
 *        ate（飲みこんだカード）・gone（くっついて、いなくなった）、戦いに news（直前の操作で起きたこと）、カードに lock（鍵がかかっている）・tie（糸でつながれている）、
 *        人の ail に lull（眠くて、出せる枚数が減る）、pst に n（この番に出した枚数）が増えた。どれも、無ければ項目ごと無い。じゃまな札（id が junk）が、山札にまざることもある。
 *        （22 → 23 の変換：版の番号だけ。前の版で戦っていた敵は、data/enemies.json の old にあるので、その戦いは最後まで続けられる。ボスは、次にいどむときから新しい3体の1体になる。
 *         前に負けて減っていたボスの体力 bossHp は、そのまま使う。新しいボスの体力より多ければ、満タンから）
 * 24 …… 攻撃や守りの数字が増えないカードも、休憩・イベントの「強くする」で強くできるようにした（2027-01-02 ユーザー決定）。カードに up（そうして強くした印）が増えた。無くてもよい項目で、合成すると外れる。
 *        （23 → 24 の変換：版の番号だけ。n が1で up の無い、効果だけのカードは、前の版で合成したカードなので、合成した強さのまま読む）
 * 形を変えるときは、版を上げ、MIGRATIONS に「1つ前の版 → この版」の変換を足し、何が変わったかをここに書く（CLAUDE.md ルール4）。
 * 版を上げるのは、ほかの変更とまとめて1回にする。
 */
export const SAVE_VERSION = 24;

export interface Member { deck: Card[]; hp: number; coin: number; weapon: string | null; armor: string | null; items: string[]; relics: string[]; char: string; passives: string[]; hpPlus: number; next: NextFx; gl?: number; gx?: boolean; tally?: Tally; fell1?: boolean }
export type RunStatus = "playing" | "won" | "lost";
export type EventType = "chest" | "reward" | "rest" | "trap" | "shop" | "mystery" | "upgrade" | "merge";
/** upgrade：イベントでもらった「カードを1枚強くする」を、選んでいるところ（マスではなく、イベントの続き）。1枚ごとに1つ */
/** その人が、いま選んでいる最中の出来事。back は、引き返すときに戻る場所 */
/** at：出来事のマスの場所（宝箱は、中身をそのマスから読む） */
/** coin・relic：戦いのご褒美で、もう受け取った物。画面に出すための記録で、受け取りは勝ったときに済んでいる（選ぶ途中で通信が切れても、失わないように）。extra：イベントの戦いで、足してもらった物の文 */
export interface PendingEvent { type: EventType; choices: Card[]; back: [number, number]; at?: [number, number]; eid?: string; coin?: number; relic?: string; extra?: string }

export interface Run
{
    v: number;
    seed: number;
    id?: number;                            // 挑戦の見分け（キャラの解放の数えを、2回足さないため）。seed と違い、仲間にも配る。ゲームを動かす側の画面が、乱数で決める（core では決めない）
    rngState: number;                       // 乱数の状態（数値1つ）。続きから遊んでも同じ並びになる
    players: number;
    floorIndex: number;                     // 0 から。3階建てなら 0〜2
    floor: FloorState;
    members: Record<number, Member>;
    solo: Record<number, Battle>;           // ひとりで戦っている最中（人ごと）
    boss: Battle | null;                    // みんなで戦っているボス戦
    ev: Record<number, PendingEvent>;       // 出来事を選んでいる最中（人ごと）
    ready: number[];                        // 階を倒したあと「次へ」と返事をした人
    picks: Record<number, number[]>;        // まだパッシブを選んでいない階（人ごと。階は1から）。空になるまで、その人は歩けない
    used: string[];                         // この挑戦で、もう起きたイベントの id（同じイベントは1度だけ）
    keep: Record<number, Merged[]>;         // ボスに勝ったあと、デッキに残すカードを選んでいる人の候補（人ごと。選ぶまで、次の階へ進めない）
    after: Record<number, PendingEvent[]>;  // いまの出来事が済んだら、続けて起きる出来事（人ごと。2人のイベントが重なったとき）
    status: RunStatus;
}

const P = floors.player;
export const MAX_FLOOR = floors.floors.length;

/** chars：人ごとに選んだキャラ（番号順）。選んでいない人は、番号から決まるキャラになる */
export function newRun(seed: number, players: number, chars: readonly (string | undefined)[] = []): Run
{
    const rng = new Rng(seed);
    const members: Record<number, Member> = {};
    for (let p = 0; p < players; p++)
    {
        const char = chars[p] ?? defaultChar(p);
        members[p] = { deck: starterDeck(charDef(char)?.role), hp: P.hp, coin: 0, weapon: null, armor: null, items: [], relics: [], char, passives: [], hpPlus: 0, next: {} };
    }
    const floor = newFloorState(rng, players);
    return { v: SAVE_VERSION, seed: seed >>> 0, rngState: rng.state, players, floorIndex: 0, floor, members, solo: {}, boss: null, ev: {}, ready: [], picks: Object.fromEntries(Object.keys(members).map(p => [p, [1]])), used: [], keep: {}, after: {}, status: "playing" };
}

/** その人が、いま選ぶパッシブの階（1から）。選び終わっていれば undefined */
export const pendingFloor = (run: Run, p: number): number | undefined => run.picks[p]?.[0];

/** パッシブを1つ選ぶ。いま選ぶ階の、そのキャラの3つのどれかだけ。選んだら変えられない。体力の上限が増えるものは、いまの体力も同じだけ増える */
export function pickPassive(run: Run, p: number, id: string): boolean
{
    const m = run.members[p] as Member, floor = pendingFloor(run, p);
    if (floor === undefined || !passiveOptions(m.char, floor).some(d => d.id === id)) return false;
    m.passives.push(id);
    if (m.hp > 0) m.hp = Math.min(maxHpOf(m), m.hp + passiveSum([id], "hpMax"));
    (run.picks[p] as number[]).shift();
    return true;
}

/** 乱数を使う処理を、状態の保存つきで包む（呼ぶ側が rngState を戻し忘れないように） */
export function withRng<T>(run: Run, f: (rng: Rng) => T): T
{
    const rng = new Rng(run.rngState);
    const r = f(rng);
    run.rngState = rng.state;
    return r;
}

// ---- 戦い ----

/** その人がいま戦っている戦い（ボス戦に入っていればボス戦、でなければひとりの戦い） */
export function battleOf(run: Run, p: number): Battle | null
{
    if (run.boss && run.boss.ps.includes(p)) return run.boss;
    return run.solo[p] ?? null;
}

/**
 * 通常の戦いを始める（その階の敵から、ランダムに）。手札は最初の番の分まで配る。prize は、勝ったときに、いつものごほうびに足すもの（イベントの戦い）。
 * only は、出す敵を決めておくとき（試し・テスト用）。乱数は、選んだときと同じだけ進める（手札の並びが変わらないように）
 */
export function startSoloBattle(run: Run, p: number, group = false, prize: EventStep[] = [], only?: EnemySpec): Battle
{
    const list = enemiesFor(run.floorIndex);
    const pick = list.length ? withRng(run, rng => rng.pick(list)) : undefined, spec = only ?? pick;      // その階の敵から、ランダムに1体
    const b = spec ? newSoloBattle(run.floorIndex, p, spec) : newSoloBattle(run.floorIndex, p);
    if (group && list.length)                                  // 敵が複数：2体・3体の群れ（体力も攻撃も、1体のときより少なめ）
    {
        const g = groupRule(), lead = spec as FoeDef, more = withRng(run, rng => pickPack(lead, list, rng));
        if (more.length)
        {
            const cut = (v: number, percent: number): number => Math.floor((v * percent + 50) / 100), attack = more.length > 1 ? g.threeAttackPercent : g.twoAttackPercent;
            const mk = (sp: EnemySpec): Foe => { const m = cut(sp.max, g.hpPercent); return { ...(sp.id !== undefined ? { id: sp.id } : {}), name: sp.name, max: m, hp: m, pw: attack, pat: sp.pat.map(x => [cut(x[0] as number, attack), x[1] as Target] as [number, Target]) }; };
            const first = mk(lead);
            b.enemy.name = first.name; b.enemy.max = first.max; b.enemy.hp = first.hp; b.enemy.pat = first.pat; b.enemy.pw = attack;
            b.mobs = more.map(mk);
            const names = [b.enemy.name, ...b.mobs.map(m => m.name)];
            names.forEach((nm, i) => { if (names.filter(x => x === nm).length > 1) { const lab = "ＡＢＣ"[names.slice(0, i + 1).filter(x => x === nm).length - 1]; (i === 0 ? b.enemy : (b.mobs as Foe[])[i - 1] as Foe).name = nm + lab; } });
        }
    }
    const byParty = soloHpPercent(run.players);                 // 人数が多いほど分かれて動けて有利なので、ふつうの敵も、人数に合わせて体力だけ増やす（攻撃は変えない。戦うのは1人なので、一撃で倒れやすくなる）
    if (byParty !== 100)
        for (let i = 0; i < foeCount(b); i++) { const f = foeHp(b, i); f.max = Math.floor((f.max * byParty + 50) / 100); f.hp = f.max; }
    const pct = enemyPercent(run.floor.round);                  // 階が長引くと、小鬼は強くなる（ボスは変わらない）
    if (pct !== 100)
    {
        for (let i = 0; i < foeCount(b); i++)
        {
            const f = foeHp(b, i);
            f.max = Math.floor((f.max * pct + 50) / 100); f.hp = f.max;
            f.pat = f.pat.map(([d, t]) => [d > 0 ? Math.floor((d * pct + 50) / 100) : d, t] as [number, Target]);
            f.pw = Math.floor(((f.pw ?? 100) * pct + 50) / 100);
        }
    }
    if (prize.length) b.prize = prize;
    openBattle(run, b, [p]);
    run.solo[p] = b;
    return b;
}

/** この階で待っているボスの名前と id。3体のうち1体が、挑戦ごとに決まる（2026-12-26 ユーザー決定）。まだ3体いない階は、floors.json のボス */
export const bossSpec = (run: Run): EnemySpec => bossOf(run.seed, run.floorIndex) ?? floorEnemy(run.floorIndex, "boss");

/** ボスの戦いを始める（見つけた人から。体力は、パーティの人数で決まる。前に負けた戦いがあれば、残った体力から。2026-12-24 ユーザー決定） */
export function startBossBattle(run: Run, finder: number): Battle
{
    const b = newBossBattle(run.floorIndex, run.players, [finder], bossSpec(run));
    if (run.floor.bossHp !== undefined) setBossLeft(b, run.floor.bossHp);
    openBattle(run, b, [finder]);
    run.boss = b;
    return b;
}

function openBattle(run: Run, b: Battle, ps: number[]): void
{
    b.noRevive = [...(run.floor.noRevive ?? [])];
    for (const p of ps) setBonus(run, b, p);
    withRng(run, rng =>
    {
        for (const p of ps) enter(run, b, p, rng);
        beginRound(b, rng, {});
    });
}

/** 1人を戦いに入れる。イベントでもらった「次の戦いだけ」の効果は、ここで使い切る */
function enter(run: Run, b: Battle, p: number, rng: Rng): void
{
    const m = run.members[p] as Member;
    if (m.hpPlus) (b.hpPlus = b.hpPlus ?? {})[p] = m.hpPlus;
    joinBattle(b, p, m.deck, rng, m.hp, m.passives, m.coin);
    equipPerks(b, p, battlePerks(m));
    applyNext(b, p, m.next);
    m.next = {};
}

/** 武器・防具の＋を、戦いに入れる */
function setBonus(run: Run, b: Battle, p: number): void
{
    const bo = bonusOf(run.members[p] as Member);
    if (bo.a || bo.g) (b.bonus = b.bonus ?? {})[p] = bo;
}

/** ボス戦に途中参加する。次の番の始まりに手札が配られる */
export function joinRunBattle(run: Run, p: number): void
{
    const b = run.boss;
    if (!b) return;
    setBonus(run, b, p);
    withRng(run, rng => enter(run, b, p, rng));
}

/** 次の番を始める（全員が番を終え、敵が行動したあとに呼ぶ） */
export function nextBattleRound(run: Run, b: Battle): void
{
    withRng(run, rng => beginRound(b, rng, {}));
}

/**
 * 戦いの中で増えた・払ったコインを、財布に入れる。操作のたびに呼ぶ（actions.ts の applyAction）。
 * 戦いの中の「持っているコイン」も、ここで財布とそろえる：戦っている間に、仲間からコインをもらうこともあるため。
 * 変更前は、カードで増えたコインを戦いの間ためておき、勝ったときにだけ渡した。コインを払うカードができたので、いま使える数が、いつも財布に出るようにした。
 */
export function settleCoin(run: Run, b: Battle): void
{
    for (const p of b.ps)
    {
        const m = run.members[p], t = b.st[p]?.pst;
        if (!m) continue;
        m.coin = Math.max(0, m.coin + (b.coinGain?.[p] ?? 0));
        if (t) t.coin = m.coin;
    }
    delete b.coinGain;
}

/** 挑戦の数え（キャラの解放に使う）を足す */
export function addTallyTo(m: Member, k: CountKey, n = 1): void
{
    m.tally = m.tally ?? {};
    m.tally[k] = (m.tally[k] ?? 0) + n;
}
/** 戦いの中で数えた分を、その人の記録に足す。操作のたびに呼ぶ（コインと同じ） */
export function settleTally(run: Run, b: Battle): void
{
    for (const p of b.ps)
    {
        const m = run.members[p], t = b.tally?.[p];
        if (m && t) for (const k of Object.keys(t) as CountKey[]) addTallyTo(m, k, t[k] as number);
    }
    delete b.tally;
}
/** 1階で倒れた人を覚える（倒れずに1階をクリアする条件のため）。操作のたびに呼ぶ */
export function markFell1(run: Run): void
{
    if (run.floorIndex !== 0) return;
    for (const [key, m] of Object.entries(run.members))
    {
        const p = Number(key);
        if (m.hp <= 0 || battleOf(run, p)?.down.includes(p)) m.fell1 = true;
    }
}

/**
 * 戦いの結果を、挑戦の状態に書き戻す。
 * 勝ち：体力をそのまま書き戻す。**倒れた人（体力0）は倒れたまま**で、休憩のマスか、次の階の始まりの回復で戻る（2026-12-22 ユーザー決定）。
 * 負け：戦っていた人が倒れるだけ。全員が倒れたら、挑戦が終わる（status = "lost"。ひとりで遊んでいるときは、負け＝全員）。どちらも、その戦いを閉じる。
 * ボス戦も同じ（2026-12-24 ユーザー決定。変更前：ボス戦の全滅は、ほかに元気な仲間がいても終わり）。ボス戦の間、済んだ仲間は歩けず加勢できないので、見つけた人の負けだけで終わると理不尽なため。
 */
export function settleBattle(run: Run, b: Battle, won: boolean): void
{
    settleCoin(run, b);
    settleTally(run, b);
    for (const p of b.ps) { const m = run.members[p]; if (m) m.hp = Math.min(maxHpOf(m), b.hp[p] ?? m.hp); }      // 戦いの間だけ上限が増えるカード（体を張る）があるので、もとの上限にもどす
    if (run.boss === b) run.boss = null;
    else for (const p of b.ps) if (run.solo[p] === b) delete run.solo[p];
    if ((!won && run.players === 1) || allDown(run)) run.status = "lost";
}

/** その戦いに勝つと、合成したカードを1枚残せるか。ボス戦だけ。最後の階では、残しても使う所が無い */
export const keepsMerged = (run: Run, b: Battle): boolean => b.kind === "boss" && run.floorIndex + 1 < MAX_FLOOR;

/**
 * ボスに勝った：その戦いで合成したカードから、残せるものを人ごとに並べる（強い順。同じカードは1つにまとめる）。
 * もとのカードが、いまのデッキに全部あるものだけ
 */
export function offerKeep(run: Run, b: Battle): void
{
    run.keep = {};
    if (!keepsMerged(run, b)) return;
    for (const p of b.ps)
    {
        const deck = run.members[p]?.deck ?? [];
        const list = (b.merged?.[p] ?? []).filter((m, i, all) => without(deck, m.from) !== null && all.findIndex(x => sameCard(x.made, m.made)) === i);
        if (list.length) run.keep[p] = list.sort((x, y) => y.made.a + y.made.g - x.made.a - x.made.g);
    }
}

/** 候補の i 番を、デッキに残す（もとのカードは、デッキから無くなる）。null なら、何も残さない。残したカードを返す。できなければ false */
export function keepMerged(run: Run, p: number, i: number | null): Card | null | false
{
    const list = run.keep[p], m = run.members[p];
    if (!list || !m) return false;
    if (i === null) { delete run.keep[p]; return null; }
    const pick = list[i], rest = pick && without(m.deck, pick.from);
    if (!pick || !rest) return false;
    m.deck = [...rest, pick.made];
    delete run.keep[p];
    return pick.made;
}

/** 全員が倒れた（体力0）か */
export const allDown = (run: Run): boolean => run.floor.players.every(p => ((run.members[p] as Member | undefined)?.hp ?? 0) <= 0);

// ---- 報酬・イベント ----

/** ご褒美に出る3枚の候補、または宝箱の中身（n 枚。階ごとに強くなる） */
export function rewardChoices(run: Run, n = 3, p?: number): Card[]
{
    const scale = (floors.floors[run.floorIndex] as { cardScale: number }).cardScale;
    if (p !== undefined) return withRng(run, rng => cardsForChar((run.members[p] as Member).char, n, scale, rng));     // そのキャラ向けのカード
    return withRng(run, rng => chestCards(scale, pool => weightedOrder(pool, rarityWeight, rng).slice(0, n)));
}

export function addCard(run: Run, p: number, c: Card): void { (run.members[p] as Member).deck.push({ ...c }); }

/** まだ持っていないレリックを、ランダムに1つ手に入れる（同じレリックは、1人1つまで）。全部持っていたら undefined */
export function gainRelic(run: Run, p: number): RelicDef | undefined
{
    const m = run.members[p] as Member, left = RELICS.filter(r => !m.relics.includes(r.id));
    if (!left.length) return undefined;
    const r = withRng(run, rng => rng.shuffle(left))[0] as RelicDef;
    m.relics.push(r.id);
    return r;
}

/** 戦える人か。倒れている人（体力0）は、戦いを始めたり、ボスの戦いに入ったりできない。マスを歩いたり、休憩や宝箱を使ったりはできる */
export const canFight = (run: Run, p: number): boolean => (run.members[p] as Member).hp > 0;

/** 休憩で回復する量（レリックとパッシブを入れた数。画面にも、これを出す） */
export const restAmount = (m: Member): number => P.heal + perkSum(m, "restPlus") + passiveSum(m.passives, "restPlus");

/** 投資（パッシブ）：休憩で、コインを払って回復できるか。できるなら、払う額と回復の量 */
export function restPay(m: Member): { coin: number; heal: number } | null
{
    const coin = passiveSum(m.passives, "restPayCoin"), heal = passiveSum(m.passives, "restPayHeal");
    return coin > 0 && m.coin >= coin && m.hp > 0 && m.hp < maxHpOf(m) ? { coin, heal } : null;
}

export function restHeal(run: Run, p: number): number
{
    const m = run.members[p] as Member;
    if (m.hp <= 0 && (run.floor.noRevive ?? []).includes(p)) return 0;        // 命の献上をした人は、この階では蘇生できない
    const before = m.hp;
    m.hp = Math.min(maxHpOf(m), m.hp + restAmount(m));
    return m.hp - before;
}

/** 休憩・イベント：デッキの i 番目のカードを、25% 強くする（変更前は、いちばん弱い攻撃カードを自動で。2026-12-25 ユーザー決定）。攻撃や守りの数字が増えないカードは、効果が強くなる（cards.ts の upgraded）。強くしたカード、できなければ null */
export const restUpgrade = (run: Run, p: number, i: number): Card | null => upgradeAt((run.members[p] as Member).deck, i);

/** イベントで「カードを n 枚強くする」をもらった：いまの出来事のすぐあとに、選ぶ画面を1枚ごとに足す。返すのは、足した数（強くできるカードが足りなければ、その分だけ） */
export function queueUpgrades(run: Run, p: number, n: number): number
{
    const list = run.after[p] ?? [], waiting = list.filter(e => e.type === "upgrade").length;
    const add = Math.max(0, Math.min(n, (run.members[p] as Member).deck.filter(c => canUpgrade(c)).length - waiting));
    const at = run.floor.pos[p] as [number, number];
    if (add) run.after[p] = [...Array.from({ length: add }, (): PendingEvent => ({ type: "upgrade", choices: [], back: [...at] })), ...list];      // 2人のイベントなどが続くときも、先に選ぶ
    return add;
}

/** 錬金の釜：いまの出来事のすぐあとに、合成する2枚を選ぶ画面を足す。合わせられる2枚が無ければ false */
export function queueMerge(run: Run, p: number): boolean
{
    const d = (run.members[p] as Member).deck;
    if (!d.some((_, i) => partnersOf(d, i).length)) return false;
    run.after[p] = [{ type: "merge", choices: [], back: [...(run.floor.pos[p] as [number, number])] }, ...(run.after[p] ?? [])];
    return true;
}

/** 罠：体力を失う。ただし、これで倒れはしない（1は残る）。すでに倒れている人は、何も起きない */
export function trapHit(run: Run, p: number): number
{
    const m = run.members[p] as Member;
    if (m.hp <= 0) return 0;
    const before = m.hp;
    const dmg = Math.ceil(P.trap * Math.max(0, 100 - perkSum(m, "trapHalf")) / 100);      // 幸運の硬貨・地図裏地の藍外套で、減る
    m.hp = Math.max(1, m.hp - dmg);
    return before - m.hp;
}

// ---- 階の進み ----

/** 次の階へ。全員が体力を少し回復する（倒れていた人もこれで戻る）。最後の階なら、挑戦に勝つ */
export function nextFloor(run: Run): void
{
    if (run.floorIndex + 1 >= MAX_FLOOR) { run.status = "won"; return; }
    run.floorIndex++;
    for (const [p, m] of Object.entries(run.members))
    {
        addTallyTo(m, run.floorIndex === 1 ? "reach2" : "reach3");      // 着いた階（解放の条件。階は3つ）
        m.hp = Math.min(maxHpOf(m), m.hp + P.floorHeal);
        (run.picks[Number(p)] = run.picks[Number(p)] ?? []).push(run.floorIndex + 1);      // 新しい階のパッシブを選ぶ
    }
    run.after = {};
    run.floor = withRng(run, rng => newFloorState(rng, run.players));
}

// ---- セーブ ----

/** 版16で基本の数字を変えたカード（id → 前の攻撃・守り、新しい攻撃・守り）。古いセーブを直すときだけに使うので、このあと data/cards.json の数字を変えても、ここは直さない */
const RENEWED16 = new Map<string, readonly [number, number, number, number]>([
    ["k16", [51, 0, 0, 0]],      // 狂乱
    ["k22", [18, 0, 20, 0]],      // 深い傷
    ["k60", [8, 0, 6, 0]],      // 血を吸う刃
    ["k61", [0, 5, 0, 4]],      // 止まらぬ出血
    ["k68", [0, 5, 0, 4]],      // 攻撃の構え
    ["k69", [30, 0, 40, 0]],      // 無防備の一撃
    ["k74", [0, 5, 0, 4]],      // 血の流儀
    ["k78", [2, 0, 4, 0]],      // 百裂拳
    ["k81", [14, 0, 15, 0]],      // 守りなき刃
    ["k91", [51, 0, 62, 0]],      // 大破断
    ["k92", [7, 0, 9, 0]],      // 死の舞踏
    ["k93", [17, 0, 23, 0]],      // 連鎖斬り
    ["k292", [0, 5, 0, 4]],      // 影走り
    ["k294", [0, 7, 0, 4]],      // 紅の導き
    ["k296", [13, 0, 15, 0]],      // 鈍い目覚め
    ["k297", [0, 5, 0, 7]],      // 狂い咲き
    ["k298", [13, 0, 17, 0]]      // 暴走の昂ぶり
]);

/** 版17で数字の基本が変わったカード：id → [前の攻撃, 前の守り, 新しい攻撃, 新しい守り] */
const RENEWED17 = new Map<string, readonly [number, number, number, number]>([
    ["k3", [0, 4, 0, 3]],      // 皆の盾
    ["k12", [0, 10, 0, 3]],      // 盾役
    ["k28", [0, 5, 0, 4]],      // 受け流し
    ["k30", [0, 18, 0, 10]],      // 城壁
    ["k101", [0, 3, 0, 2]],      // 盾撃ち
    ["k103", [0, 6, 12, 6]],      // 重い一撃
    ["k108", [0, 5, 0, 6]],      // 城壁の砲撃
    ["k110", [0, 4, 0, 5]],      // 守りを力に
    ["k111", [6, 0, 9, 0]],      // 盾の嵐
    ["k113", [0, 5, 0, 10]],      // 反撃の嵐
    ["k114", [0, 5, 0, 6]],      // とげの盾
    ["k115", [0, 3, 0, 2]],      // 倍返し
    ["k116", [0, 3, 0, 6]],      // 怒りの盾
    ["k118", [9, 0, 12, 0]],      // 逆襲
    ["k120", [0, 0, 0, 3]],      // とげの王
    ["k121", [0, 5, 0, 7]],      // 団結の盾
    ["k123", [0, 6, 0, 8]],      // 身代わり
    ["k124", [6, 5, 7, 6]],      // 守護の咆哮
    ["k126", [0, 12, 0, 0]],      // 母なる壁
    ["k127", [0, 3, 0, 2]],      // 守りの輪
    ["k129", [5, 0, 0, 0]],      // 見切り
    ["k133", [6, 0, 0, 6]],      // 空振り誘い
    ["k137", [0, 5, 0, 6]],      // 育つ盾
    ["k138", [0, 5, 0, 6]],      // 変幻の盾
    ["k235", [0, 5, 0, 8]],      // 城塞の鉄槌
    ["k236", [0, 5, 0, 8]],      // 崩城
    ["k237", [0, 12, 0, 14]],      // 針山の城
    ["k238", [0, 4, 0, 5]],      // 因果応報
    ["k239", [0, 6, 0, 8]],      // 結びの盾
    ["k300", [0, 2, 0, 4]],      // 重ね着
    ["k301", [0, 3, 0, 5]],      // 反撃の算段
    ["k302", [0, 3, 0, 2]],      // 怒りの呼吸
    ["k303", [0, 2, 0, 5]],      // 皆の備え
    ["k304", [0, 3, 0, 2]]      // 世話焼き
]);

/** 版18で数字の基本が変わったカード：id → [前の攻撃, 前の守り, 新しい攻撃, 新しい守り] */
const RENEWED18 = new Map<string, readonly [number, number, number, number]>([
    ["k20", [8, 0, 9, 0]],      // 速攻
    ["k32", [0, 6, 0, 0]],      // 守りの号令
    ["k140", [7, 0, 10, 0]],      // 作戦指示
    ["k144", [0, 5, 0, 12]],      // 総力戦
    ["k145", [7, 0, 10, 0]],      // 指揮棒
    ["k146", [0, 6, 0, 7]],      // 完璧な布陣
    ["k147", [6, 0, 9, 0]],      // 戦術眼
    ["k148", [15, 0, 20, 0]],      // 勝負どころ
    ["k149", [0, 5, 0, 0]],      // 号令一下
    ["k150", [0, 0, 0, 3]],      // 星読み
    ["k155", [0, 4, 0, 7]],      // 天啓
    ["k156", [12, 0, 17, 0]],      // 流星の一撃
    ["k158", [8, 0, 11, 0]],      // 予言の矢
    ["k160", [3, 0, 4, 0]],      // 毒針
    ["k161", [3, 0, 0, 0]],      // 弱化の薬
    ["k163", [0, 0, 0, 3]],      // 毒の霧
    ["k164", [4, 0, 0, 0]],      // 混合薬
    ["k166", [0, 5, 0, 6]],      // 毒爆発
    ["k167", [8, 0, 10, 0]],      // 蝕む刃
    ["k168", [7, 0, 10, 0]],      // 援護射撃
    ["k169", [7, 0, 0, 7]],      // 並び立つ
    ["k170", [0, 4, 0, 7]],      // 追い風
    ["k171", [4, 0, 6, 0]],      // 剣の舞
    ["k172", [8, 0, 10, 0]],      // 隙を突く
    ["k173", [12, 0, 23, 0]],      // 合わせ技
    ["k174", [0, 4, 0, 7]],      // 背中を預ける
    ["k177", [0, 6, 0, 5]],      // 総司令の采配
    ["k178", [15, 0, 20, 0]],      // 決戦の合図
    ["k180", [0, 6, 0, 5]],      // 夜明けの祝福
    ["k181", [7, 0, 8, 0]],      // 致死の毒
    ["k183", [0, 6, 0, 7]],      // 共鳴する刃
    ["k184", [6, 0, 8, 0]],      // 千の連携
    ["k308", [0, 2, 0, 4]],      // 戦況分析
    ["k314", [6, 0, 0, 8]]      // 足並みそろえ
]);

/** 版19で数字の基本が変わったカード：id → [前の攻撃, 前の守り, 新しい攻撃, 新しい守り] */
const RENEWED19 = new Map<string, readonly [number, number, number, number]>([
    ["k39", [0, 0, 0, 6]],      // 癒しの雨
    ["k42", [0, 0, 0, 28]],      // 命の献上
    ["k187", [0, 0, 0, 4]],      // 大いなる癒し
    ["k194", [8, 0, 10, 0]],      // 光の槍
    ["k195", [0, 0, 0, 5]],      // 癒しの連鎖
    ["k201", [14, 0, 12, 0]],      // 墓掘りの一撃
    ["k202", [21, 0, 13, 0]],      // 弔いの刃
    ["k203", [0, 5, 0, 6]],      // 最後の灯
    ["k204", [0, 7, 0, 5]],      // 弔い火
    ["k205", [0, 0, 0, 5]],      // 灯守りの誓い
    ["k212", [13, 0, 12, 0]],      // 獣の咆哮
    ["k214", [0, 4, 0, 5]],      // 獣と共に
    ["k216", [0, 5, 0, 3]],      // 呼び寄せ
    ["k221", [7, 0, 9, 0]],      // 毒を含む薬
    ["k222", [0, 4, 0, 6]],      // 呪い返し
    ["k225", [0, 6, 0, 7]],      // 反転の盾
    ["k226", [0, 5, 0, 8]],      // 呪いの本
    ["k228", [0, 6, 0, 10]],      // 慈雨の園
    ["k229", [0, 4, 0, 0]],      // 魂の帰還
    ["k230", [42, 0, 28, 0]],      // 葬送の刃
    ["k234", [0, 3, 0, 12]],      // 逆さの福音
    ["k316", [0, 0, 0, 4]],      // 心を落ち着けて
    ["k320", [0, 0, 0, 4]],      // 獣の勘
    ["k322", [4, 0, 0, 0]]      // 呪いの囁き
]);

/** 版20で数字の基本が変わったカード：id → [前の攻撃, 前の守り, 新しい攻撃, 新しい守り] */
const RENEWED20 = new Map<string, readonly [number, number, number, number]>([
    ["k13", [29, 0, 36, 0]],      // 賭けの一撃
    ["k244", [13, 0, 16, 0]],      // 二度打ち
    ["k248", [65, 0, 75, 0]],      // 大当たり
    ["k250", [17, 0, 20, 0]],      // ツキの流れ
    ["k251", [138, 0, 145, 0]],      // 乾坤一擲
    ["k254", [0, 5, 0, 4]],      // 願掛け
    ["k255", [10, 0, 34, 0]],      // 福引き
    ["k256", [0, 8, 0, 5]],      // 四つ葉の祈り
    ["k257", [0, 0, 0, 4]],      // 道化の踊り
    ["k258", [0, 8, 0, 7]],      // 幸運の鈴
    ["k259", [17, 0, 22, 0]],      // 手品
    ["k260", [0, 8, 0, 7]],      // 笑う運命
    ["k262", [24, 0, 30, 0]],      // 運命のいたずら
    ["k263", [0, 8, 0, 7]],      // へそくり
    ["k264", [5, 0, 7, 0]],      // 小銭拾い
    ["k265", [18, 0, 26, 0]],      // 金貨の嵐
    ["k269", [0, 6, 0, 10]],      // 賭場の常連
    ["k271", [26, 0, 30, 0]],      // 金のさいころ
    ["k274", [55, 0, 66, 0]],      // 血を賭ける
    ["k275", [55, 0, 50, 0]],      // 仲間の命を賭ける
    ["k276", [121, 0, 160, 0]],      // 全員の運命
    ["k277", [0, 6, 0, 8]],      // 命の天秤
    ["k278", [28, 0, 14, 0]],      // 背水の陣
    ["k279", [43, 0, 60, 0]],      // 勝てば倍
    ["k280", [194, 0, 190, 0]],      // 運命の逆転
    ["k281", [48, 0, 60, 0]],      // 死中に活
    ["k282", [13, 0, 19, 0]],      // 破れかぶれ
    ["k283", [154, 0, 185, 0]],      // 天運の一閃
    ["k284", [14, 0, 17, 0]],      // 幸運の五連
    ["k287", [42, 0, 50, 0]],      // 黄金の賭場
    ["k288", [0, 9, 0, 12]],      // 賭場の女王
    ["k289", [179, 0, 230, 0]],      // 全員の賭け
    ["k290", [244, 0, 260, 0]],      // 起死回生
    ["k323", [0, 8, 0, 3]],      // ツキの引き
    ["k325", [0, 0, 0, 3]],      // 道化の種明かし
    ["k326", [0, 6, 0, 0]],      // 笑いの渦
    ["k328", [0, 6, 0, 2]],      // 金の匂い
    ["k329", [0, 6, 0, 4]],      // 静かな思案
    ["k330", [0, 8, 0, 0]]      // 運命の読み
]);

/**
 * セーブの中の、数字が変わったカードを直す。カードは、デッキのほかに、戦いの手札・山札、宝箱、ご褒美、店の品物の中にもある。
 * 書き並べると、もれが出るので、全部たどって、カードの形をしたものを直す（fix が、直したカードを返す。直さないカードなら null）。
 * left＝あとどれだけ深く見るか（壊れたセーブで、終わらなくならないように。いちばん深い店の品物で8）
 */
function renewCards(x: unknown, fix: (id: string, a: number, g: number) => { a: number; g: number } | null, left = 12): unknown
{
    if (left === 0) return x;
    if (Array.isArray(x)) return x.map(v => renewCards(v, fix, left - 1));
    if (!isObj(x)) return x;
    const to = typeof x.id === "string" && typeof x.a === "number" && typeof x.g === "number" ? fix(x.id, x.a, x.g) : null;
    return to ? { ...x, ...to } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, renewCards(v, fix, left - 1)]));
}

/** 版16：階や合成で強くなった割合は、攻撃は攻撃、守りは守りで、そのまま新しい数字に掛ける */
const renew16 = (old: unknown): unknown => renewCards(old, (id, a, g) =>
{
    const to = RENEWED16.get(id);
    return to ? { a: to[0] > 0 ? roundHalfUp(a * to[2] / to[0]) : a, g: to[1] > 0 ? roundHalfUp(g * to[3] / to[1]) : g } : null;
});

/** 版17から：攻撃のカードが守りのカードに変わったもの（空振り誘いなど）もあるので、前の数字のどちらかから「何倍に強くなっていたか」を出し、新しい攻撃と守りの両方に掛ける */
const renewBy = (table: ReadonlyMap<string, readonly [number, number, number, number]>) => (old: unknown): unknown => renewCards(old, (id, a, g) =>
{
    const to = table.get(id);
    if (!to) return null;
    const up = to[0] > 0 ? a / to[0] : to[1] > 0 ? g / to[1] : 1;      // 前は数字が無かったカードは、強くなった割合が分からないので、もとの数字にする
    return { a: roundHalfUp(to[2] * up), g: roundHalfUp(to[3] * up) };
});
const renew17 = renewBy(RENEWED17), renew18 = renewBy(RENEWED18), renew19 = renewBy(RENEWED19), renew20 = renewBy(RENEWED20);

/** 「版 n の形 → 版 n+1 の形」の変換。いまは版1だけなので空。例：MIGRATIONS[1] = (old) => ({ ...old, v: 2, 新しい項目: 既定値 }) */
export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Record<number, Migration> = {
    1: old =>
    {
        const { battle, ...rest } = old as { battle?: { kind?: string; ps?: number[] } | null } & Record<string, unknown>;
        const solo: Record<number, unknown> = {};
        let boss: unknown = null;
        if (battle) { if (battle.kind === "boss") boss = battle; else for (const p of battle.ps ?? [0]) solo[p] = battle; }
        return { ...rest, v: 2, solo, boss, ev: {}, ready: [] };
    },
    2: old =>
    {
        const members: Record<string, unknown> = {};
        for (const [k, m] of Object.entries((old.members ?? {}) as Record<string, Record<string, unknown>>)) members[k] = { ...m, coin: 0 };
        return { ...old, v: 3, members };
    },
    6: old =>
    {
        const members: Record<string, unknown> = {}, picks: Record<string, number[]> = {};
        const upTo = Math.min(MAX_FLOOR, (typeof old.floorIndex === "number" ? old.floorIndex : 0) + 1);
        for (const [k, m] of Object.entries((old.members ?? {}) as Record<string, Record<string, unknown>>)) { members[k] = { ...m, passives: [] }; picks[k] = Array.from({ length: upTo }, (_, i) => i + 1); }
        return { ...old, v: 7, members, picks };
    },
    7: old => ({ ...old, v: 8 }),
    8: old =>
    {
        const ids = new Map(enemyIds()), named = (f: unknown): unknown => { const x = f as { name?: string }, id = ids.get((x?.name ?? "").replace(/[ＡＢＣ]$/, "")); return id ? { id, ...x } : f; };      // 末尾のＡＢＣは、群れの印
        const solo: Record<string, unknown> = {};
        for (const [k, b] of Object.entries((old.solo ?? {}) as Record<string, { enemy?: unknown; mobs?: unknown[] }>)) solo[k] = { ...b, enemy: named(b.enemy), ...(b.mobs ? { mobs: b.mobs.map(named) } : {}) };
        return { ...old, v: 9, solo };
    },
    14: old => ({ ...old, v: 15, keep: {} }),
    13: old => ({ ...old, v: 14 }),
    15: old => ({ ...(renew16(old) as Record<string, unknown>), v: 16 }),
    16: old => ({ ...(renew17(old) as Record<string, unknown>), v: 17 }),
    17: old => ({ ...(renew18(old) as Record<string, unknown>), v: 18 }),
    18: old => ({ ...(renew19(old) as Record<string, unknown>), v: 19 }),
    19: old => ({ ...(renew20(old) as Record<string, unknown>), v: 20 }),
    20: old =>
    {
        const fight = (b: unknown): unknown => !isObj(b) || !isObj(b.st) ? b : { ...b, st: Object.fromEntries(Object.entries(b.st).map(([k, s]) => [k, isObj(s) ? { ...s, dbl: s.dbl === true ? 2 : 0 } : s])) };
        const solo: Record<string, unknown> = {};
        for (const [k, b] of Object.entries((old.solo ?? {}) as Record<string, unknown>)) solo[k] = fight(b);
        return { ...old, v: 21, solo, boss: fight(old.boss) };
    },
    21: old => ({
        ...old, v: 22,
        members: old.floorIndex === 0 && isObj(old.members)
            ? Object.fromEntries(Object.entries(old.members).map(([k, m]) => [k, isObj(m) ? { ...m, fell1: true } : m]))
            : old.members,
    }),
    22: old => ({ ...old, v: 23 }),
    23: old => ({ ...old, v: 24 }),
    12: old =>
    {
        const members: Record<string, unknown> = {};
        for (const [k, m] of Object.entries((old.members ?? {}) as Record<string, Record<string, unknown>>)) members[k] = { ...m, hpPlus: 0, next: {} };
        return { ...old, v: 13, members, used: [], after: {} };
    },
    11: old =>
    {
        const floor = old.floor as { map?: { tiles?: Record<string, unknown>[][] } } | undefined;
        if (!Array.isArray(floor?.map?.tiles)) return { ...old, v: 12 };      // 壊れたセーブは、ここでは直さない（このあとの validate に任せる）
        let k = 0;
        const tiles = floor.map.tiles.map(row => !Array.isArray(row) ? row : row.map(t => isObj(t) && t.stock ? { ...t, mer: (MERCHANTS[k++ % MERCHANTS.length] as { id: string }).id } : t));
        return { ...old, v: 12, floor: { ...floor, map: { ...floor.map, tiles } } };
    },
    5: old =>
    {
        const members: Record<string, unknown> = {};
        for (const [k, m] of Object.entries((old.members ?? {}) as Record<string, Record<string, unknown>>)) members[k] = { ...m, char: defaultChar(Number(k)) };
        return { ...old, v: 6, members };
    },
    4: old =>
    {
        const members: Record<string, unknown> = {};
        for (const [k, m] of Object.entries((old.members ?? {}) as Record<string, Record<string, unknown>>)) members[k] = { ...m, relics: [] };
        return { ...old, v: 5, members };
    },
    3: old =>
    {
        const members: Record<string, unknown> = {};
        for (const [k, m] of Object.entries((old.members ?? {}) as Record<string, Record<string, unknown>>)) members[k] = { ...m, weapon: null, armor: null, items: [] };
        return { ...old, v: 4, members };
    },
    9: old => ({ ...old, v: 10 }),
    10: old =>
    {
        const all = Array.from({ length: typeof old.players === "number" ? Math.min(4, old.players) : 0 }, (_, p) => p);      // 人数がおかしいセーブは、あとの validate が断る
        const floor = old.floor as { map?: { tiles?: { type?: string; seen?: boolean }[][] } } | undefined, tiles = floor?.map?.tiles;
        if (!Array.isArray(tiles)) return { ...old, v: 11 };
        return { ...old, v: 11, floor: { ...floor, map: { ...floor?.map, tiles: tiles.map(row => !Array.isArray(row) ? row : row.map(t => isObj(t) && t.seen && t.type !== "wall" ? { ...t, trod: all } : t)) } } };
    },
};

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export type LoadResult = { ok: true; run: Run } | { ok: false; reason: string };

/** セーブを読む。古い版は変換して読み、新しすぎる版や壊れたものは、理由つきで断る（落とさない） */
export function parseSave(text: string, migrations: Record<number, Migration> = MIGRATIONS, current: number = SAVE_VERSION): LoadResult
{
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return { ok: false, reason: "セーブが壊れている（読めない）" }; }
    if (!isObj(raw) || typeof raw.v !== "number") return { ok: false, reason: "セーブが壊れている（版が無い）" };
    if (raw.v > current) return { ok: false, reason: "新しい版のセーブ（ゲームを更新してください）" };
    let cur: Record<string, unknown> = raw;
    for (let v = raw.v; v < current; v++)
    {
        const m = migrations[v];
        if (!m) return { ok: false, reason: "版 " + v + " のセーブを読む変換が無い" };
        cur = m(cur);
    }
    const run = validate(cur);
    return run ? { ok: true, run } : { ok: false, reason: "セーブが壊れている（中身が合わない）" };
}

export const serialize = (run: Run): string => JSON.stringify(run);

/** 最低限の形の確認（相手や古いデータを信用しない）。ここを通ったものだけが Run になる */
function validate(x: Record<string, unknown>): Run | null
{
    const num = (k: string): boolean => typeof x[k] === "number" && Number.isFinite(x[k] as number);
    if (!num("v") || !num("seed") || !num("rngState") || !num("players") || !num("floorIndex")) return null;
    const players = x.players as number, fi = x.floorIndex as number;
    if (!Number.isInteger(players) || players < 1 || players > 4) return null;
    if (!Number.isInteger(fi) || fi < 0 || fi >= MAX_FLOOR) return null;
    if (x.status !== "playing" && x.status !== "won" && x.status !== "lost") return null;
    if (!isObj(x.members) || !isObj(x.floor)) return null;
    const map = x.floor.map;      // 地図のマスが欠けていると、読めたあとに、地図の画面で止まる
    if (!isObj(map) || !Array.isArray(map.tiles) || map.tiles.length !== map.h) return null;
    for (const row of map.tiles) if (!Array.isArray(row) || row.length !== map.w || row.some(t => !isObj(t) || typeof t.type !== "string")) return null;
    const bh = x.floor.bossHp;
    if (bh !== undefined && !(typeof bh === "number" && bh > 0)) return null;      // 0 以下だと、倒れたボスとの戦いが始まって進めなくなる
    const card = (c: unknown): boolean => isObj(c) && typeof c.a === "number" && typeof c.g === "number" && typeof c.n === "number";
    for (let p = 0; p < players; p++)
    {
        const m = (x.members as Record<string, unknown>)[String(p)];
        if (!isObj(m) || typeof m.hp !== "number" || typeof m.coin !== "number" || !Array.isArray(m.items) || !Array.isArray(m.relics) || typeof m.char !== "string" || !Array.isArray(m.passives) || !Array.isArray(m.deck)) return null;
        if (typeof m.hpPlus !== "number" || !isObj(m.next)) return null;
        if (!m.deck.every(card)) return null;
    }
    if (!isObj(x.solo) || !isObj(x.ev) || !Array.isArray(x.ready) || !Array.isArray(x.used) || !isObj(x.after)) return null;
    if (!isObj(x.keep) || Object.values(x.keep).some(l => !Array.isArray(l) || l.some(k => !isObj(k) || !card(k.made) || !Array.isArray(k.from) || !k.from.every(card)))) return null;
    if (!isObj(x.picks) || Object.values(x.picks).some(l => !Array.isArray(l) || l.some(n => !Number.isInteger(n)))) return null;
    if (x.boss !== null && !isObj(x.boss)) return null;
    return x as unknown as Run;
}
