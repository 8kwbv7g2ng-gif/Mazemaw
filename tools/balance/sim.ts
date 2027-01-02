/**
 * 強さの試算（カード・パッシブ・敵）。本物のルールで、機械にたくさん遊ばせる。
 *   npm run balance -- runs  [--players 1,2,3,4] [--skill mid,good] [--n 400] [--foe 100]   最初から最後まで遊んだときのクリア率（--chars でキャラごと、--only kiri,jack でそのキャラだけ。--until 1 で、1階だけを速く。--foes で、1階で会った相手ごとの結果。--wear w5,a6 で、全員がはじめから武器 w5・防具 a6 を着け、買い替えない。無しは -）
 *   npm run balance -- cards [--n 60] [--only k1,k2]                                        カード1枚ごとの強さ（ふつうの攻撃カードなら何点ぶんか）。--plus 1 なら、1回合成した形で、--up なら、休憩で強くした形で測る（山札に足す枚数は --copies。もとは2枚）。--runs 100 なら、それを1枚はじめから持って、最初から最後まで遊んだときのクリア率
 *   npm run balance -- passives [--n 120]                                                   パッシブ1つごとの強さ
 *   npm run balance -- gear [--n 120] [--only w15,a13]                                      武器・防具1つごとの強さ（ふつうの「攻撃＋」なら、いくつ分か）。--runs 300 なら、それだけを着けて、最初から最後まで遊んだときのクリア率
 *   npm run balance -- foes [--n 40] [--floor 1] [--skill mid] [--group] [--old]           敵1体ごとの手ごわさ（--group で、その敵が入った群れ。--old で、入れかえる前の1・2階の敵）
 *   npm run balance -- bosses [--n 60] [--floor 2] [--players 1,2,3,4] [--only z21] [--cache f]   ボス1体ごとの手ごわさ。通しで遊んで、その階のボスに会った所の状態を集め、そこから、どのボスとも1回ずつ戦う（--cache で、集めた状態をファイルに取っておくと、数値を変えながら速く測れる）
 *   npm run balance -- engine [--n 60]                                                      引く・エネルギーのカードばかり集めて、1番が終わらなくなるか（--plus 2 なら、全部を2回合成した形で）
 * runs・cards に --build self を付けると、そのキャラのビルド（data/characters.json の build）のカードを先に取って、デッキを組む（--build kiri なら、だれでもキリのビルドを組む）。
 * どれも --patch ファイル で「数値を変えたら」を試せる（data/ は変えない）。--out ファイル で、細かい結果を JSON に書く。
 * 種が決まっているので、同じ指定なら、いつも同じ結果になる。
 */
import floors from "../../data/floors.json";
import { fork } from "node:child_process";
import { cpus } from "node:os";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SKILLS, fight } from "./bot";
import { BUILD_FIRST, FightLog, Rating, RunLog, buildSet, playRun, rate } from "./run";
import { applyPatch, readPatch } from "./patch";
import {
    Battle, CARD_DEFS, CHARACTERS, Card, CardDef, PASSIVES, Rng, beginRound, canPay, cardCost, cardDef, cardsForChar, charDef, effDef, endRound, endTurn, enemiesFor, floorEnemy, bossesFor, foeDef, joinBattle, newBattle, newBossBattle, newSoloBattle, passiveOptions, mergeCard,
    GearDef, allFoeDefs, battlePerks, bonusOf, effectText, newRun, type Run, startBossBattle, startSoloBattle, bossOf, equipPerks, gearDef, gearList, tierOf, playCard, recipeFor, roleCardIds, roundHalfUp, starterDeck, upgradeCard, canUpgrade, upgraded,
} from "../../src/core/index";

const argv = process.argv.slice(2), cmd = argv[0] ?? "runs";
const opt = (k: string, d: string): string => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] ?? d : d; };
const num = (k: string, d: number): number => Number(opt(k, String(d)));
const SCALE = [1, 1.4, 1.8];
const RATING_FILE = "tools/balance/rating.json";
const rating: Rating = existsSync(RATING_FILE) ? JSON.parse(readFileSync(RATING_FILE, "utf8")) as Rating : {};
/** --build：そのキャラのビルドのカードを、先に取る（self＝自分のビルド、kiri など＝そのキャラのビルド）。ビルドで組んだときの強さを見るため */
const BUILD = opt("build", "");
const mean = (l: number[]): number => l.reduce((n, x) => n + x, 0) / Math.max(1, l.length);

// ---- 挑戦を最初から最後まで ----
interface RunJob { t: "run"; players: number; skill: string; seed: number; chars?: string[]; wear?: (string | null)[]; gift?: Card[]; until?: number }
// ---- 1つの戦いだけで比べる ----
/** 比べるための戦いの条件。階・役割・相手・種が同じなら、足すカード／パッシブ以外は、すべて同じになる */
interface FightJob { t: "fight"; key: string; floor: number; char: string; mate: string; boss: boolean; seed: number; add: Card[]; pas?: string; bare?: boolean; patch?: { id: string; set: Record<string, unknown> }; wear?: Wear }
/** 測る武器・防具。id が無ければ、効果のない「＋plus」の物（ものさし） */
interface Wear { slot: "weapon" | "armor"; id?: string; plus?: number }
/** 敵1体ずつの手ごわさ：その階に来たころの持ち物の1人が、その敵と戦う。group＝その敵が先頭の群れ（本物の出方で、いっしょに出る敵を選ぶ） */
interface FoeJob { t: "foe"; id: string; floor: number; char: string; skill: string; seed: number; group: boolean; players: number }
interface FoeLog { win: boolean; lost: number; turns: number; big: number }
/** その階のボスに会った所まで遊んで、そのときの状態を返す（着けなければ null） */
interface ReachJob { t: "reach"; players: number; skill: string; seed: number; floor: number }
/** 集めた状態から、ボス id と戦う */
interface BossJob { t: "boss"; state: string; id: string; floor: number; skill: string; seed: number }
interface BossLog { win: boolean; lost: number; turns: number; n: number }
type Job = RunJob | FightJob | FoeJob | ReachJob | BossJob;

const PICKS = [3, 8, 13], WEAPON = [0, 2, 3], ARMOR = [0, 1, 2], UPS = [1, 3, 5], HP = [34, 32, 32];   // その階に来たころの、おおよその持ち物（通しの試算の平均から）
function deckFor(char: string, floor: number, rng: Rng): Card[]
{
    const d = starterDeck(charDef(char)?.role), want = buildSet(char, BUILD), v = (c: Card, sc: number): number => rate(c, rating, sc) + (c.id !== undefined && want.has(c.id) ? BUILD_FIRST : 0);
    for (let k = 0; k < (PICKS[floor] as number); k++)
    {
        const f = k < 3 ? 0 : k < 8 ? Math.min(1, floor) : floor, sc = SCALE[f] as number;
        const o = cardsForChar(char, 3, sc, rng).sort((x, y) => v(y, sc) - v(x, sc));
        d.push(o[rng.int(4) ? 0 : 1] as Card);
    }
    for (let k = 0; k < (UPS[floor] as number); k++) upgradeCard(d);
    return d;
}
/** 戦いの出来：勝てば残った体力（平均）、負ければ敵の残りの分だけ引く。コインも少し足す */
function score(b: Battle, r: ReturnType<typeof fight>): number
{
    const coin = Math.min(40, b.coinGain?.[0] ?? 0) * 0.15;
    return r.win ? mean(r.hp) + coin : -12 - 40 * r.foe;
}
function oneFight(j: FightJob): number
{
    const rng = new Rng(j.seed * 7919 + j.floor * 101 + (j.boss ? 13 : 0)), ps = j.boss ? [0, 1] : [0], list = enemiesFor(j.floor);
    const bosses = bossesFor(j.floor), b = j.boss ? newBossBattle(j.floor, 2, ps, bosses.length ? rng.pick(bosses) : floorEnemy(j.floor, "boss")) : newSoloBattle(j.floor, 0, list.length ? rng.pick(list) : floorEnemy(j.floor, "solo"));
    if (j.wear && !j.boss)                                                     // 装備は、敵の群れで効きが変わる（ほかの敵にも・みんなに毒）ので、本物の出方（1〜3体）に合わせる
    {
        const r = newRun(j.seed * 31 + j.floor, 1); r.floorIndex = j.floor;
        const g = startSoloBattle(r, 0, true); b.enemy = g.enemy; if (g.mobs) b.mobs = g.mobs;
    }
    b.bonus = {};
    for (const p of ps)
    {
        const c = p === 0 ? j.char : j.mate, deck = deckFor(c, j.floor, rng), pas: string[] = [];
        for (let f = 1; f <= j.floor + 1; f++) { const id = rng.pick(passiveOptions(c, f)).id; if (p !== 0 || (!j.bare && (f <= j.floor || j.pas === undefined))) pas.push(id); }
        if (p === 0) { deck.push(...j.add); if (j.pas) pas.push(j.pas); }
        const w = p === 0 ? j.wear : undefined, on = { weapon: w?.slot === "weapon" ? w.id ?? null : null, armor: w?.slot === "armor" ? w.id ?? null : null, items: [] }, bo = bonusOf(on);
        b.bonus[p] = { a: (w?.slot === "weapon" ? w.plus ?? 0 : WEAPON[j.floor] as number) + bo.a, g: (w?.slot === "armor" ? w.plus ?? 0 : ARMOR[j.floor] as number) + bo.g };
        joinBattle(b, p, deck, new Rng(j.seed + p * 77), Math.max(HP[j.floor] as number, 0), pas.filter(x => x), 30);
        if (w?.id) equipPerks(b, p, battlePerks(on));
    }
    const r = fight(b, SKILLS.test!, j.seed);
    return score(b, r) + (j.wear?.id && r.win ? outside(gearDef(j.wear.slot, j.wear.id), j) : 0);
}
function foeFight(j: FoeJob): FoeLog
{
    const rng = new Rng(j.seed * 7919 + j.floor * 101), r = newRun(j.seed * 31 + j.floor, j.players); r.floorIndex = j.floor;
    const spec = foeDef(j.id), g = startSoloBattle(r, 0, j.group, [], spec), b = newBattle("solo", g.enemy, [0]);
    b.enemy = g.enemy; if (g.mobs) b.mobs = g.mobs;                            // 人数の分の体力も入った、本物の出方
    const f = j.floor, hp = HP[f] as number, pas: string[] = [];
    for (let k = 1; k <= f + 1; k++) pas.push(rng.pick(passiveOptions(j.char, k)).id);
    b.bonus = { 0: { a: WEAPON[f] as number, g: ARMOR[f] as number } };
    joinBattle(b, 0, deckFor(j.char, f, rng), new Rng(j.seed), hp, pas, 30);
    const x = fight(b, SKILLS[j.skill]!, j.seed);
    return { win: x.win, lost: hp - (x.hp[0] as number), turns: x.turns, big: 0 };
}
function reach(j: ReachJob): string | null
{
    let s: string | null = null; const there = (r: Run): boolean => r.floorIndex === j.floor && r.boss !== null;
    playRun(j.seed, { players: j.players, skill: SKILLS[j.skill]!, rating, until: j.floor + 1, stop: there, onEnd: r => { if (there(r)) s = JSON.stringify(r); } });
    return s;
}
function bossFight(j: BossJob): BossLog
{
    const run = JSON.parse(j.state) as Run, finder = run.boss?.ps[0] ?? 0;
    let k = 0; while (bossOf(k, j.floor)?.id !== j.id) k++;                    // どのボスかは、挑戦の種で決まる。種だけを入れかえて、同じ持ち物のまま、ほかのボスと戦わせる
    run.seed = k; run.boss = null; delete run.floor.bossHp; startBossBattle(run, finder);
    const f = playRun(j.seed, { players: run.players, skill: SKILLS[j.skill]!, rating, from: run, until: j.floor + 1, stop: (_, l) => l.fights.some(x => x.kind === "boss") }).fights.find(x => x.kind === "boss");
    return { win: f?.win ?? false, lost: f?.lost ?? 40, turns: f?.turns ?? 0, n: f?.n ?? 1 };
}
/** 1回の挑戦で、1人が戦う・宝箱を開ける・休む・罠を踏む・コインを使う回数（通しの試算の平均から） */
const PER = { solo: 8.7, boss: 3.2, chest: 5.8, heal: 4.1, trap: 3, coin: 121 }, COIN = 0.15;      // COIN＝コイン1枚を、体力いくつ分とみるか
/** 戦いの外で効く効果を、1戦あたりの体力に直す */
function outside(d: GearDef | undefined, j: FightJob): number
{
    const trap = floors.player.trap, fights = PER.solo + PER.boss;
    return (d?.effects ?? []).reduce((n, { effect: e, amount: a }) => n + (e === "winHeal" ? (j.boss ? 0 : a) : e === "winCoin" ? (j.boss ? 0 : a * COIN) : e === "chestCoin" ? a * COIN * PER.chest / fights
        : e === "restPlus" ? a * 0.7 * PER.heal / fights : e === "trapHalf" ? trap * a / 100 * PER.trap / fights : e === "shopDiscount" ? PER.coin * a / 100 * COIN / fights : 0), 0);      // 休憩は、満タンで切れる分を3割とみる
}

/** その1戦の間だけ、カードの数字を変える */
function withPatch<T>(p: { id: string; set: Record<string, unknown> }, f: () => T): T
{
    const d = cardDef(p.id) as unknown as Record<string, unknown>, old = { ...d };
    applyPatch({ cards: { [p.id]: p.set } });
    const r = f();
    for (const k of Object.keys(d)) if (!(k in old)) delete d[k];
    Object.assign(d, old);
    return r;
}

// ---- 並べて走らせる ----
const PART = argv.indexOf("--worker") >= 0;
if (PART)
{
    applyPatch(readPatch(argv.includes("--patch") ? opt("patch", "") : undefined));
    const foe = num("foe", 100);
    if (foe !== 100) applyPatch({ soloHp: [foe, foe, foe], soloHit: [foe, foe, foe], bossHp: [foe, foe, foe], bossHit: [foe, foe, foe] });
    process.on("message", (jobs: Job[]) =>
    {
        const out = jobs.map(j => (j.t === "foe" ? foeFight(j) : j.t === "reach" ? reach(j) : j.t === "boss" ? bossFight(j) : j.t === "run" ? playRun(j.seed, { players: j.players, skill: SKILLS[j.skill]!, rating, ...(j.chars ? { chars: j.chars } : {}), ...(j.wear ? { wear: j.wear } : {}), ...(j.gift ? { gift: j.gift } : {}), ...(BUILD ? { build: BUILD } : {}), ...(j.until ? { until: j.until } : {}) }) : j.patch ? withPatch(j.patch, () => oneFight(j)) : oneFight(j)));
        process.send!(out);
    });
}
async function pool<T>(jobs: Job[]): Promise<T[]>
{
    const n = Math.max(1, Math.min(cpus().length, 8)), size = Math.max(1, Math.min(200, Math.ceil(jobs.length / n / 8))), out: T[] = new Array<T>(jobs.length), self = fileURLToPath(import.meta.url);
    let at = 0;
    await Promise.all(Array.from({ length: n }, () => new Promise<void>((done, fail) =>
    {
        const w = fork(self, [...argv, "--worker"]);
        let from = 0, finished = false;
        const next = (): void => { if (at >= jobs.length) { finished = true; w.kill(); done(); return; } from = at; at += size; w.send(jobs.slice(from, from + size)); };
        w.on("message", (r: T[]) => { r.forEach((x, i) => { out[from + i] = x; }); next(); });
        w.on("exit", c => { if (!finished) fail(new Error("試算が途中で止まった " + c)); });
        next();
    })));
    return out;
}
const save = (x: unknown): void => { const f = opt("out", ""); if (f) writeFileSync(f, JSON.stringify(x, null, 1)); };

async function runs(): Promise<void>
{
    const only = opt("only", "").split(",").filter(Boolean), n = num("n", only.length ? 200 : 400), all: { players: number; skill: string; r: RunLog }[] = [], jobs: RunJob[] = [];
    const worn = { ...(argv.includes("--wear") ? { wear: opt("wear", "").split(",").map(x => (x === "-" ? null : x)) } : {}), ...(argv.includes("--until") ? { until: num("until", 1) } : {}) };
    for (const players of opt("players", "1,2,3,4").split(",").map(Number)) for (const skill of opt("skill", "mid,good").split(",")) for (let s = 1; s <= n; s++)
    {
        // --only kiri,jack：そのキャラだけを、1人あたり n 回測る（仲間は、種ごとに変わる）
        const seed = s + num("seed", 0), mate = (i: number): string => CHARACTERS[(seed * (5 + 2 * i) + 3 * i) % CHARACTERS.length]!.id;
        if (only.length) for (const c of only) jobs.push({ t: "run", players, skill, seed, chars: [c, ...Array.from({ length: players - 1 }, (_, i) => mate(i + 1))], ...worn });
        else jobs.push({ t: "run", players, skill, seed, ...worn });
    }
    const res = await pool<RunLog>(jobs);
    jobs.forEach((j, i) => all.push({ players: j.players, skill: j.skill, r: res[i] as RunLog }));
    for (const k of [...new Set(jobs.map(j => j.players + "人 " + j.skill))])
    {
        const l = all.filter(x => x.players + "人 " + x.skill === k).map(x => x.r), pass = [0, 1, 2].map(f => { const at = l.filter(r => r.floor >= f); return Math.round(100 * at.filter(r => r.floor > f || r.won).length / Math.max(1, at.length)); });
        const cell = (f: number, kind: string): string => { const x = l.flatMap(r => r.fights).filter(y => y.floor === f && y.kind === kind); return "減" + mean(x.map(y => y.lost)).toFixed(1) + "・" + mean(x.map(y => y.turns)).toFixed(1) + "番・勝" + Math.round(100 * mean(x.map(y => +y.win))); };
        console.log(k + " クリア " + Math.round(100 * mean(l.map(r => +r.won))) + "%｜階ごとの突破 " + pass.join("/") + "%｜デッキ " + mean(l.map(r => (r.decks[0] as string[]).length)).toFixed(0) + "枚｜1階あたり " + mean(l.flatMap(r => r.rounds)).toFixed(1) + "回｜止まった " + l.filter(r => r.stuck).length + "｜無限 " + l.filter(r => r.loop).length + "｜最長 " + Math.max(...l.flatMap(r => r.fights.map(f => f.turns))) + "番");
        if (!argv.includes("--short")) console.log("   ふつう " + [0, 1, 2].map(f => cell(f, "solo")).join("｜") + "\n   ボス　 " + [0, 1, 2].map(f => cell(f, "boss")).join("｜"));
    }
    if (argv.includes("--foes"))                                              // 1階で会った相手ごと（群れは、まとめて1つ。同じ敵が並んだときの「Ａ・Ｂ」は取る）
    {
        const at = new Map<string, FightLog[]>();
        for (const { r, players } of all) for (const x of r.fights) if (x.floor === num("floor", 1) - 1) { const k = x.kind === "boss" ? "★" + x.foes.split("+")[0] + "・" + players + "人（入ったのは平均{n}人）" : x.foes.includes("+") ? "群れ" + (x.foes.split("+").length) + "体" : x.foes.replace(/[ＡＢＣ]$/, ""); at.set(k, [...(at.get(k) ?? []), x]); }
        for (const [k, l] of [...at].sort((x, y) => mean(x[1].map(z => z.lost)) - mean(y[1].map(z => z.lost)))) console.log("   減 " + mean(l.map(x => x.lost)).toFixed(1).padStart(5) + "　勝 " + (100 * mean(l.map(x => +x.win))).toFixed(0).padStart(3) + "%　" + mean(l.map(x => x.turns)).toFixed(1) + "番　" + k.replace("{n}", mean(l.map(x => x.n)).toFixed(1)) + "（" + l.length + "回）");
    }
    if (argv.includes("--merges"))                                             // どのカードを、何回合成したか（合成しても得にならないカードは、機械が選ばないので、出てこない）
    {
        const name = (k: string): string => k.split("+").map(x => cardDef(x)?.name ?? "ふつうのカード").join("＋");
        for (const [t, of] of [["合成した回数", (r: RunLog) => r.merges], ["「強くする」で強くした回数", (r: RunLog) => r.ups]] as const)
        {
            const n = new Map<string, number>(); for (const { r } of all) for (const [k, v] of Object.entries(of(r))) n.set(k, (n.get(k) ?? 0) + v);
            console.log(t + "（" + all.length + "回の挑戦で）：" + [...n].sort((x, y) => y[1] - x[1]).map(([k, v]) => name(k) + v).join(" "));
        }
    }
    if (argv.includes("--chars"))
    {
        const by: Record<string, { n: number; w: number }> = {}, ps: Record<string, { n: number; w: number }> = {};
        for (const { r } of all) r.chars.forEach((c, p) => { if (only.length && p > 0) return; const x = by[c] ??= { n: 0, w: 0 }; x.n++; x.w += +r.won; for (const q of r.passives[p] ?? []) { const y = ps[q] ??= { n: 0, w: 0 }; y.n++; y.w += +r.won; } });
        console.log("キャラごとのクリア率：" + Object.entries(by).sort((x, y) => y[1].w / y[1].n - x[1].w / x[1].n).map(([c, x]) => CHARACTERS.find(d => d.id === c)!.name + Math.round(100 * x.w / x.n)).join(" "));
    }
    save(all);
}

/** 敵1体ごとの手ごわさ。減った体力の平均が、その敵の重さ。並びは、軽いものから */
async function foesAll(): Promise<void>
{
    const n = num("n", 40), f = num("floor", 1) - 1, group = argv.includes("--group"), only = opt("only", "").split(",").filter(x => x), jobs: FoeJob[] = [];
    const list = (argv.includes("--old") ? allFoeDefs().filter(d => (f ? /^t\d+$/ : /^s\d+$/).test(d.id)) : enemiesFor(f)).filter(d => (!only.length || only.includes(d.id)) && !(group && d.alone));
    for (const d of list) for (const skill of opt("skill", "mid").split(",")) for (const players of opt("players", "1").split(",").map(Number)) for (let s = 0; s < n; s++)
        jobs.push({ t: "foe", id: d.id, floor: f, char: CHARACTERS[s % CHARACTERS.length]!.id, skill, seed: s + 1 + num("seed", 0), group, players });
    const res = await pool<FoeLog>(jobs), rows = list.map(d => { const l = res.filter((_, i) => jobs[i]!.id === d.id), lost = l.map(x => x.lost), m = mean(lost); return { id: d.id, name: d.name, lost: m, se: Math.sqrt(mean(lost.map(x => (x - m) ** 2)) / l.length), win: 100 * mean(l.map(x => +x.win)), turns: mean(l.map(x => x.turns)) }; }).sort((x, y) => x.lost - y.lost);
    for (const r of rows) console.log(r.id.padEnd(5) + "減 " + r.lost.toFixed(1).padStart(5) + " ±" + r.se.toFixed(1) + "　勝 " + r.win.toFixed(0).padStart(3) + "%　" + r.turns.toFixed(1) + "番　" + r.name);
    console.log("平均　減 " + mean(rows.map(r => r.lost)).toFixed(1) + "　勝 " + mean(rows.map(r => r.win)).toFixed(0) + "%　" + mean(rows.map(r => r.turns)).toFixed(1) + "番");
    save(rows);
}

/** ボス1体ごとの手ごわさ。人数ごとに、減った体力（1人あたり）・勝率・番の数・入った人数 */
async function bossesAll(): Promise<void>
{
    const n = num("n", 60), f = num("floor", 1) - 1, skill = opt("skill", "mid"), only = opt("only", "").split(",").filter(x => x), cache = opt("cache", ""), players = opt("players", "1,2,3,4").split(",").map(Number);
    let from: { players: number; seed: number; state: string }[];
    if (cache && existsSync(cache)) from = JSON.parse(readFileSync(cache, "utf8")) as typeof from;
    else
    {
        const jobs = players.flatMap(p => Array.from({ length: n }, (_, s): ReachJob => ({ t: "reach", players: p, skill, seed: s + 1 + num("seed", 0), floor: f }))), got = await pool<string | null>(jobs);
        from = jobs.flatMap((j, i) => { const state = got[i]; return state ? [{ players: j.players, seed: j.seed, state }] : []; });
        if (cache) writeFileSync(cache, JSON.stringify(from));
    }
    const ids = bossesFor(f).map(b => b.id).filter(id => !only.length || only.includes(id)), jobs = ids.flatMap(id => from.map((x): BossJob => ({ t: "boss", state: x.state, id, floor: f, skill, seed: x.seed }))), res = await pool<BossLog>(jobs);
    const cell = (l: BossLog[]): string => "減" + mean(l.map(x => x.lost)).toFixed(1).padStart(5) + "・勝" + (100 * mean(l.map(x => +x.win))).toFixed(0).padStart(3) + "%・" + mean(l.map(x => x.turns)).toFixed(1).padStart(4) + "番";
    for (const id of [...ids, ""]) console.log((id ? id + " " + foeDef(id)!.name : "平均").padEnd(12, "　") + [...new Set(from.map(x => x.players))].map(p => p + "人 " + cell(res.filter((_, i) => (!id || jobs[i]!.id === id) && from[i % from.length]!.players === p))).join("｜"));
    console.log("（会えた回数：" + [...new Set(from.map(x => x.players))].map(p => p + "人 " + from.filter(x => x.players === p).length).join("・") + "）"); save(res);
}

/** カードを持たせるキャラ：専用カードなら、その役割の4人を順に。合成でできるカードは、材料のカードの役割 */
function ownersOf(d: CardDef): string[]
{
    if (d.by) return [d.by];
    if (BUILD) { const mine = CHARACTERS.filter(c => buildSet(c.id, "self").has(d.id)).map(c => c.id); if (mine.length) return mine; }      // ビルドで測るときは、そのカードをビルドに入れているキャラだけに持たせる
    const roles = [...new Set(CHARACTERS.map(c => c.role))];
    let r = roles.filter(x => roleCardIds(x).includes(d.id) || starterDeck(x).some(c => c.id === d.id));
    if (!r.length) r = roles.filter(x => { const ids = roleCardIds(x); return ids.some(a => ids.some(b => recipeFor({ a: 0, g: 0, n: 0, id: a }, { a: 0, g: 0, n: 0, id: b }) === d.id)); });
    return CHARACTERS.filter(c => r.includes(c.role)).map(c => c.id);
}
/** 同じカードを、n 回合成した形（合成すると能力が変わるカードも、数字のあるカードも）。--up なら、休憩の「強くする」で強くした形 */
const UP = argv.includes("--up"), plused = (c: Card, n: number): Card => { let m = UP && canUpgrade(c) ? upgraded(c) : c; for (let k = 0; k < n; k++) m = mergeCard(m, c); return m; };
const PLAIN = [[8, 0], [0, 8], [5, 5], [10, 0], [0, 10]];                           // 効果のない、ふつうのカード（data/cards.json の chestPool）
/** 測るカード1つ。patch は「数字をこう変えたら」（tune の候補）。無ければ、いまの数字のまま */
interface Trial { key: string; def: CardDef; patch?: Record<string, unknown> }
const REF = [2, 6, 10, 15, 21, 30, 45];                                          // ものさし：ふつうの攻撃カード（1階での数値）
interface Row { key: string; id: string; name: string; cost: number; once: boolean; merge: boolean; eq: number[]; avg: number; raw: number[] }
async function measure(trials: Trial[], n: number): Promise<{ rows: Row[]; ref: Record<string, number[][]> }>
{
    const jobs: FightJob[] = [], copies = num("copies", 2), plus = num("plus", 0);
    const push = (key: string, chars: string[], mk: (f: number) => Card, patch?: FightJob["patch"]): void =>
    {
        for (let f = 0; f < 3; f++) for (let s = 0; s < n; s++) for (const boss of [false, true])
        {
            if (boss && s % 2) continue;                                       // ボス戦は遅いので、半分の数
            const char = chars[s % chars.length] as string, mate = CHARACTERS[(s * 7 + 3) % CHARACTERS.length]!.id;
            jobs.push({ t: "fight", key, floor: f, char, mate, boss, seed: s + 1, add: Array.from({ length: copies }, () => mk(f)), ...(patch ? { patch } : {}) });
        }
    };
    const groups = new Map<string, string[]>();
    for (const { key, def: d, patch } of trials)
    {
        const o = ownersOf(d), a = Number(patch?.a ?? d.a), g = Number(patch?.g ?? d.g);
        groups.set(o.join(), o);
        push(key, o, f => plused({ a: roundHalfUp(a * (SCALE[f] as number)), g: roundHalfUp(g * (SCALE[f] as number)), n: 0, id: d.id }, plus), patch ? { id: d.id, set: patch } : undefined);
    }
    for (const [k, o] of groups) for (const a of REF) push("ref:" + a + ":" + k, o, f => ({ a: roundHalfUp(a * (SCALE[f] as number)), g: 0, n: 0 }));
    if (argv.includes("--plain")) for (const [k, o] of groups) for (const [a, g] of PLAIN) push("plain:" + a + "/" + g + ":" + k, o, f => ({ a: roundHalfUp((a as number) * (SCALE[f] as number)), g: roundHalfUp((g as number) * (SCALE[f] as number)), n: 0 }));
    const res = await pool<number>(jobs), at = new Map<string, number[][]>();
    jobs.forEach((j, i) => { const x = at.get(j.key) ?? [[], [], []]; (x[j.floor] as number[]).push(res[i] as number); at.set(j.key, x); });
    /** 階ごとの出来と、最後に3つの階の平均。階ごとの数はばらつくので、強さは平均のほう（last）で決め、階ごとは目安にする */
    const fl = (k: string): number[] => { const l = (at.get(k) as number[][]).map(mean); return [...l, mean(l)]; };
    /** 出来（体力）を、ものさしのカードの数値に直す。ものさしは、小さい数から順に良くなるようにならしてから使う */
    const toRef = (k: string, f: number, v: number): number =>
    {
        const ys = REF.map(a => fl("ref:" + a + ":" + k)[f] as number);
        for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i] as number, (ys[i - 1] as number) + 0.02);
        const i = ys.findIndex(y => y >= v);
        if (i === 0) return (REF[0] as number) - Math.min(12, ((ys[0] as number) - v) * 3);
        if (i < 0) return (REF.at(-1) as number) + Math.min(30, (v - (ys.at(-1) as number)) * 12);
        const lo = ys[i - 1] as number, hi = ys[i] as number;
        return (REF[i - 1] as number) + ((REF[i] as number) - (REF[i - 1] as number)) * (v - lo) / (hi - lo);
    };
    const rows = trials.map(({ key, def: d, patch }) => { const k = ownersOf(d).join(), s = fl(key), e = s.map((v, f) => toRef(k, f, v)); return { key, id: d.id, name: d.name, cost: Number(patch?.cost ?? d.cost ?? 1), once: !!d.once, merge: !!d.mergeOnly, eq: e.slice(0, 3), avg: e[3] as number, raw: s }; }).sort((x, y) => y.avg - x.avg);
    if (argv.includes("--plain")) for (const k of groups.keys()) console.log(k + "：" + PLAIN.map(([a, g]) => a + "/" + g + "＝" + toRef(k, 3, fl("plain:" + a + "/" + g + ":" + k)[3] as number).toFixed(1)).join("　"));
    return { rows, ref: Object.fromEntries([...groups.keys()].map(k => [k, REF.map(a => fl("ref:" + a + ":" + k))])) };
}
async function cards(): Promise<void>
{
    const only = opt("only", "").split(",").filter(x => x), m = await measure(CARD_DEFS.filter(d => !only.length || only.includes(d.id)).map(def => ({ key: def.id, def })), num("n", 60));
    if (!argv.includes("--quiet")) for (const r of m.rows) console.log(r.id.padEnd(5) + (r.merge ? "合" : "　") + "コスト" + r.cost + (r.once ? "①" : "　") + " " + r.avg.toFixed(1).padStart(5) + "  [" + r.eq.map(x => x.toFixed(0)).join(" ") + "] " + r.name);
    save(m);
}
/** --trials ファイル（[{id, set}]）の「数字をこう変えたら」を、まとめて測る */
async function trials(): Promise<void>
{
    const l = JSON.parse(readFileSync(opt("trials", ""), "utf8")) as { key: string; id: string; set?: Record<string, unknown> }[];
    save(await measure(l.map(x => ({ key: x.key, def: cardDef(x.id) as CardDef, ...(x.set ? { patch: x.set } : {}) })), num("n", 40)));
}

async function passives(): Promise<void>
{
    const n = num("n", 120), only = opt("only", "").split(",").filter(x => x), jobs: FightJob[] = [];
    const defs = PASSIVES.filter(d => !only.length || only.some(o => d.id === o || d.char === o));
    for (const d of defs) for (let f = d.floor - 1; f < 3; f++) for (let s = 0; s < n; s++) for (const boss of [false, true])
    {
        if (boss && s % 2) continue;
        for (const pas of [d.id, ""]) jobs.push({ t: "fight", key: d.id + (pas ? "" : ":無"), floor: f, char: d.char, mate: CHARACTERS[(s * 7 + 3) % CHARACTERS.length]!.id, boss, seed: s + 1, add: [], pas });
    }
    const res = await pool<number>(jobs), at = new Map<string, number[]>();
    jobs.forEach((j, i) => { const x = at.get(j.key) ?? []; x.push(res[i] as number); at.set(j.key, x); });
    const rows = defs.map(d => { const u = at.get(d.id) as number[], w = at.get(d.id + ":無") as number[], df = u.map((x, i) => x - (w[i] as number)), m = mean(df); return { id: d.id, name: d.name, text: d.text, gain: m, se: Math.sqrt(mean(df.map(x => (x - m) ** 2)) / df.length) }; }).sort((x, y) => y.gain - x.gain);
    if (!argv.includes("--quiet")) for (const r of rows) console.log(r.id.padEnd(11) + (r.gain >= 0 ? "＋" : "－") + Math.abs(r.gain).toFixed(1) + " ±" + r.se.toFixed(1) + " " + r.name + "：" + r.text);
    save(rows);
}

/** 武器・防具を1つずつ、同じ相手・同じ山札で戦わせて比べる。強さは「攻撃＋いくつ分か」（防具も、同じ体力の得になる「攻撃＋」に直す）。運まかせ（luck）は、運まかせのカードを持つ役割と、全員の平均の両方を出す */
async function gearAll(): Promise<void>
{
    applyPatch(readPatch(argv.includes("--patch") ? opt("patch", "") : undefined));      // 一覧に出す数値も、変えたあとの物にする（戦いは、子のほうで変える）
    const n = num("n", 120), only = opt("only", "").split(",").filter(x => x), jobs: FightJob[] = [], PLUS = [0, 1, 2, 3, 4, 6, 8];
    const push = (key: string, wear: Wear): void =>
    {
        for (let f = 0; f < 3; f++) for (let s = 0; s < n; s++) for (const boss of [false, true])
        {
            if (boss && s % 2) continue;                                       // ボスは、挑戦の中で戦う回数が少ないので、半分の数
            jobs.push({ t: "fight", key, floor: f, char: CHARACTERS[s % CHARACTERS.length]!.id, mate: CHARACTERS[(s * 7 + 3) % CHARACTERS.length]!.id, boss, seed: s + 1, add: [], wear });
        }
    };
    const list = (["weapon", "armor"] as const).flatMap(slot => gearList(slot).filter(d => !only.length || only.includes(d.id)).map(d => ({ slot, d })));
    for (const { slot, d } of list) push(d.id, { slot, id: d.id });
    for (const slot of ["weapon", "armor"] as const) for (const plus of PLUS) push(slot + plus, { slot, plus });
    const res = await pool<number>(jobs), at = new Map<string, number[]>(), who = jobs.filter(j => j.key === "weapon0").map(j => j.char);
    jobs.forEach((j, i) => { const x = at.get(j.key) ?? []; x.push(res[i] as number); at.set(j.key, x); });
    const get = (k: string): number[] => at.get(k) as number[], gainOf = (k: string, slot: string): number[] => get(k).map((x, i) => x - (get(slot + 0)[i] as number));
    /** 体力の得を、効果のない「攻撃＋」に直す（原点を通る直線。＋を増やすほど効きが落ちる分は、ならす） */
    const ys = PLUS.map(p => mean(gainOf("weapon" + p, "weapon")));
    const slope = PLUS.reduce((t, p, i) => t + p * (ys[i] as number), 0) / PLUS.reduce((t, p) => t + p * p, 0);
    const line = (slot: string): string => PLUS.map(p => "＋" + p + "＝" + mean(gainOf(slot + p, slot)).toFixed(1)).join("　");
    console.log("攻撃＋の得（1戦あたりの体力）" + line("weapon") + "\n守り＋の得　　　　　　　　　" + line("armor") + "\n攻撃＋1＝体力" + slope.toFixed(2));
    const rows = list.map(({ slot, d }) =>
    {
        const g = gainOf(d.id, slot), m = mean(g), by: Record<string, number> = {};
        for (const c of CHARACTERS) by[c.id] = mean(g.filter((_, i) => who[i] === c.id)) / slope;
        return { id: d.id, name: d.name, tier: tierOf(d), price: d.price, bonus: d.bonus ?? 0, gain: m, eq: m / slope, se: Math.sqrt(mean(g.map(x => (x - m) ** 2)) / g.length) / slope, by, text: (slot === "weapon" ? "攻撃＋" : "守り＋") + (d.bonus ?? 0) + (d.effects ?? []).map(e => "・" + effectText(e, "short")).join("") };
    }).sort((x, y) => x.tier - y.tier || y.eq - x.eq);
    for (const r of rows) console.log(r.id.padEnd(4) + "段" + r.tier + " " + r.eq.toFixed(1).padStart(5) + " ±" + r.se.toFixed(1) + "　値段" + String(r.price).padStart(3) + "（1つ分 " + (r.price / Math.max(0.1, r.eq)).toFixed(0) + "）　" + r.name + "：" + r.text);
    save({ slope, weapon: ys, armor: PLUS.map(p => mean(gainOf("armor" + p, "armor"))), rows });
}

/**
 * 武器・防具を1つだけ着けて（ほかの装備は買わない）、1人で最初から最後まで遊ばせたときのクリア率。
 * 「1度だけ倒れない」のように、1戦の体力では測れない効果があるので、値段と強さは、こちらの数字で決める。＋と効果が同じ物は、1回だけ測る
 */
async function gearRuns(n: number): Promise<void>
{
    applyPatch(readPatch(argv.includes("--patch") ? opt("patch", "") : undefined));
    const only = opt("only", "").split(",").filter(x => x), same = new Map<string, GearDef[]>();
    for (const slot of ["weapon", "armor"] as const) for (const d of gearList(slot).filter(g => !only.length || only.includes(g.id))) { const k = slot + "/" + d.bonus + JSON.stringify(d.effects ?? []); same.set(k, [...(same.get(k) ?? []), d]); }
    const keys = ["none/", ...same.keys()], jobs: RunJob[] = [];
    for (const k of keys) for (let s = 1; s <= n; s++) { const id = same.get(k)?.[0]?.id ?? null; jobs.push({ t: "run", players: 1, skill: "mid", seed: s + num("seed", 0), wear: k.startsWith("weapon") ? [id, null] : [null, id] }); }
    const res = await pool<RunLog>(jobs), rows = keys.map((k, i) => { const l = same.get(k) ?? [], d = l[0]; return { ids: l.map(x => x.id), price: d?.price ?? 0, tier: tierOf(d), win: Math.round(100 * mean(res.slice(i * n, i * n + n).map(r => +r.won))), text: d ? (k.startsWith("weapon") ? "攻撃＋" : "守り＋") + (d.bonus ?? 0) + (d.effects ?? []).map(e => "・" + effectText(e, "short")).join("") : "何も着けない" }; });
    for (const r of rows.sort((x, y) => x.tier - y.tier || y.win - x.win)) console.log("段" + r.tier + " " + String(r.win).padStart(3) + "%　値段" + r.price + "　" + r.text + "　（" + r.ids.join("・") + "）");
    save(rows);
}

/**
 * カードを1枚だけ、はじめから持たせて（--plus なら、合成した形で）、1人で最初から最後まで遊ばせたときのクリア率。
 * 機械は、同じ特別なカードを2枚そろえることが少ないので、「合成できたら、どれだけ楽になるか」は、こうして持たせないと、クリア率に出てこない
 */
async function cardRuns(n: number): Promise<void>
{
    applyPatch(readPatch(argv.includes("--patch") ? opt("patch", "") : undefined));
    const only = opt("only", "").split(",").filter(x => x), defs = CARD_DEFS.filter(d => !d.retired && !d.starter && (!only.length || only.includes(d.id))), base = new Map<string, number>(), jobs: RunJob[] = [];
    const push = (chars: string[], gift?: Card): number => { const at = jobs.length; for (let s = 1; s <= n; s++) jobs.push({ t: "run", players: 1, skill: "mid", seed: s + num("seed", 0), chars: [chars[s % chars.length] as string], ...(gift ? { gift: [gift] } : {}) }); return at; };
    const at = defs.map(d => { const o = ownersOf(d); if (!base.has(o.join())) base.set(o.join(), push(o)); return push(o, plused({ a: d.a, g: d.g, n: 0, id: d.id }, num("plus", 0))); });
    const res = await pool<RunLog>(jobs), win = (i: number): number => 100 * mean(res.slice(i, i + n).map(r => +r.won));
    const rows = defs.map((d, i) => ({ id: d.id, name: d.name, merge: !!d.mergeOnly, win: win(at[i] as number), none: win(base.get(ownersOf(d).join()) as number) }));      // none＝同じキャラ・同じ種で、何も足さなかったとき
    for (const r of [...rows].sort((x, y) => y.win - y.none - x.win + x.none)) console.log((r.id + "　").slice(0, 5) + r.name + "　" + r.win.toFixed(0) + "%（足さないとき " + r.none.toFixed(0) + "%）");
    console.log("平均　" + mean(rows.map(r => r.win)).toFixed(1) + "%（足さないとき " + mean(rows.map(r => r.none)).toFixed(1) + "%）　" + rows.length + "枚 × " + n + "回");
    save(rows);
}

/** 引く・エネルギーのカードだけを狙って集め、1つの番が終わらなくならないか・1番の最大ダメージを見る */
function engine(): void
{
    applyPatch(readPatch(argv.includes("--patch") ? opt("patch", "") : undefined));
    const n = num("n", 60), want = (c: Card): number => { const d = cardDef(c.id); return d ? (d.draw ?? 0) + (d.drawAttack ?? 0) * 0.9 + (d.drawIfBleed ?? 0) * 0.7 + (d.drawPerBleed ?? 0) * 0.5 + (d.power?.atkDraw ? 2 : 0) + ((d.drawPerBuff ?? 0) + (d.drawPerEnergy ?? 0) + (d.drawPerStatus ?? 0) + (d.drawPerFollow ?? 0) + (d.drawPerHeal ?? 0) + (d.drawPerSummon ?? 0) + (d.drawIfDisc?.n ?? 0) + (d.drawIfPoison ?? 0) + (d.drawIfGamble ?? 0) + (d.drawIfLuck?.n ?? 0) + (d.onHit?.draw ?? 0)) * 0.7 + (d.onMiss?.draw ?? 0) * 0.4 + (d.drawHeal ?? 0) + (d.fromDisc ?? 0) + (d.revive ? 0.5 : 0) + 1.1 * ((d.energy ?? 0) + (d.energyIfBleed ?? 0) + (d.cliff?.energy ?? 0) * 0.5 + (d.giveEnergy ?? 0) + (d.energyPerSkill ?? 0) * 0.7 + ((d.buffLess ?? 0) + (d.onceLess ?? 0) + +!!d.healFree) * 0.5 + ((d.energyPerSummon ?? 0) + (d.onHit?.energy ?? 0)) * 0.7 + (d.onMiss?.energy ?? 0) * 0.4 + (d.power?.missEnergy ?? 0) - (d.cost ?? 1)) + (d.free ? 3 : 0) : 0; };
    let worst = 0;
    for (const ch of CHARACTERS)
    {
        let inf = 0, most = 0;
        for (let s = 0; s < n; s++)
        {
            const rng = new Rng(s * 31 + 7), deck = starterDeck(ch.role);
            for (let k = 0; k < num("picks", 20); k++) deck.push(cardsForChar(ch.id, 3, 1.4, rng).sort((x, y) => want(y) - want(x))[0] as Card);
            if (UP || num("plus", 0)) deck.forEach((c, i) => { deck[i] = plused(c, num("plus", 0)); });
            const b = newBattle("boss", { name: "的", max: 1e7, pat: [[1, "one"]] }, [0]);
            joinBattle(b, 0, deck, rng, 40, [1, 2, 3].map(f => rng.pick(passiveOptions(ch.id, f)).id), 60); beginRound(b, rng, {});      // コイン60＝コインを払うカード（ロッタ）も、出せるように
            for (let t = 0; t < 8; t++)
            {
                let k = 0;
                for (; k < 300; k++)
                {
                    const st = b.st[0]!, c = st.hand.map((x, i) => ({ i, x, v: want(x), cost: cardCost(b, 0, x) })).filter(x => canPay(b, 0, x.x) && !effDef(x.x)?.hpHits).sort((x, y) => y.v - y.cost * 0.5 - x.v + x.cost * 0.5)[0];
                    if (!c || !playCard(b, 0, c.i, rng)) break;
                }
                most = Math.max(most, k);
                if (k >= 300) { inf++; break; }
                endTurn(b, 0);
                if (endRound(b, rng).lost) break;
                beginRound(b, rng, {});
            }
        }
        worst = Math.max(worst, inf);
        console.log(ch.name + "　終わらない番 " + inf + "/" + n + "　1番の最多 " + most + " 枚");
    }
    console.log(worst ? "★ 終わらない番がある" : "終わらない番は、無かった");
}

if (!PART) { if (cmd === "runs") await runs(); else if (cmd === "foes") await foesAll(); else if (cmd === "bosses") await bossesAll(); else if (cmd === "cards") { const n = num("runs", 0); if (n) await cardRuns(n); else await cards(); } else if (cmd === "trials") await trials(); else if (cmd === "passives") await passives(); else if (cmd === "gear") { const n = num("runs", 0); if (n) await gearRuns(n); else await gearAll(); } else if (cmd === "engine") engine(); else throw new Error("知らない指定：" + cmd); }
