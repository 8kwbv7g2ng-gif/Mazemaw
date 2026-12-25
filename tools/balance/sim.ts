/**
 * 強さの試算（カード・パッシブ・敵）。本物のルールで、機械にたくさん遊ばせる。
 *   npm run balance -- runs  [--players 1,2,3,4] [--skill mid,good] [--n 400] [--foe 100]   最初から最後まで遊んだときのクリア率（--chars でキャラごと、--only kiri,jack でそのキャラだけ）
 *   npm run balance -- cards [--n 60] [--only k1,k2]                                        カード1枚ごとの強さ（ふつうの攻撃カードなら何点ぶんか）
 *   npm run balance -- passives [--n 120]                                                   パッシブ1つごとの強さ
 *   npm run balance -- engine [--n 60]                                                      引く・エネルギーのカードばかり集めて、1番が終わらなくなるか
 * どれも --patch ファイル で「数値を変えたら」を試せる（data/ は変えない）。--out ファイル で、細かい結果を JSON に書く。
 * 種が決まっているので、同じ指定なら、いつも同じ結果になる。
 */
import { fork } from "node:child_process";
import { cpus } from "node:os";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SKILLS, fight } from "./bot";
import { Rating, RunLog, playRun, rate } from "./run";
import { applyPatch, readPatch } from "./patch";
import {
    Battle, CARD_DEFS, CHARACTERS, Card, CardDef, PASSIVES, Rng, beginRound, cardCost, cardDef, cardsForChar, charDef, effDef, endRound, endTurn, enemiesFor, floorEnemy, joinBattle, newBattle, newBossBattle, newSoloBattle, passiveOptions,
    playCard, recipeFor, roleCardIds, roundHalfUp, starterDeck, upgradeCard,
} from "../../src/core/index";

const argv = process.argv.slice(2), cmd = argv[0] ?? "runs";
const opt = (k: string, d: string): string => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] ?? d : d; };
const num = (k: string, d: number): number => Number(opt(k, String(d)));
const SCALE = [1, 1.4, 1.8];
const RATING_FILE = "tools/balance/rating.json";
const rating: Rating = existsSync(RATING_FILE) ? JSON.parse(readFileSync(RATING_FILE, "utf8")) as Rating : {};
const mean = (l: number[]): number => l.reduce((n, x) => n + x, 0) / Math.max(1, l.length);

// ---- 挑戦を最初から最後まで ----
interface RunJob { t: "run"; players: number; skill: string; seed: number; chars?: string[] }
// ---- 1つの戦いだけで比べる ----
/** 比べるための戦いの条件。階・役割・相手・種が同じなら、足すカード／パッシブ以外は、すべて同じになる */
interface FightJob { t: "fight"; key: string; floor: number; char: string; mate: string; boss: boolean; seed: number; add: Card[]; pas?: string; bare?: boolean; patch?: { id: string; set: Record<string, unknown> } }
type Job = RunJob | FightJob;

const PICKS = [3, 8, 13], WEAPON = [0, 2, 3], ARMOR = [0, 1, 2], UPS = [1, 3, 5], HP = [34, 32, 32];   // その階に来たころの、おおよその持ち物（通しの試算の平均から）
function deckFor(char: string, floor: number, rng: Rng): Card[]
{
    const d = starterDeck(charDef(char)?.role);
    for (let k = 0; k < (PICKS[floor] as number); k++)
    {
        const f = k < 3 ? 0 : k < 8 ? Math.min(1, floor) : floor, sc = SCALE[f] as number;
        const o = cardsForChar(char, 3, sc, rng).sort((x, y) => rate(y, rating, sc) - rate(x, rating, sc));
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
    const b = j.boss ? newBossBattle(j.floor, 2, ps) : newSoloBattle(j.floor, 0, list.length ? rng.pick(list) : floorEnemy(j.floor, "solo"));
    b.bonus = {};
    for (const p of ps)
    {
        const c = p === 0 ? j.char : j.mate, deck = deckFor(c, j.floor, rng), pas: string[] = [];
        for (let f = 1; f <= j.floor + 1; f++) { const id = rng.pick(passiveOptions(c, f)).id; if (p !== 0 || (!j.bare && (f <= j.floor || j.pas === undefined))) pas.push(id); }
        if (p === 0) { deck.push(...j.add); if (j.pas) pas.push(j.pas); }
        b.bonus[p] = { a: WEAPON[j.floor] as number, g: ARMOR[j.floor] as number };
        joinBattle(b, p, deck, new Rng(j.seed + p * 77), Math.max(HP[j.floor] as number, 0), pas.filter(x => x), 30);
    }
    return score(b, fight(b, SKILLS.test!, j.seed));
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
        const out = jobs.map(j => (j.t === "run" ? playRun(j.seed, { players: j.players, skill: SKILLS[j.skill]!, rating, ...(j.chars ? { chars: j.chars } : {}) }) : j.patch ? withPatch(j.patch, () => oneFight(j)) : oneFight(j)));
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
    for (const players of opt("players", "1,2,3,4").split(",").map(Number)) for (const skill of opt("skill", "mid,good").split(",")) for (let s = 1; s <= n; s++)
    {
        // --only kiri,jack：そのキャラだけを、1人あたり n 回測る（仲間は、種ごとに変わる）
        const seed = s + num("seed", 0), mate = (i: number): string => CHARACTERS[(seed * (5 + 2 * i) + 3 * i) % CHARACTERS.length]!.id;
        if (only.length) for (const c of only) jobs.push({ t: "run", players, skill, seed, chars: [c, ...Array.from({ length: players - 1 }, (_, i) => mate(i + 1))] });
        else jobs.push({ t: "run", players, skill, seed });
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
    if (argv.includes("--chars"))
    {
        const by: Record<string, { n: number; w: number }> = {}, ps: Record<string, { n: number; w: number }> = {};
        for (const { r } of all) r.chars.forEach((c, p) => { if (only.length && p > 0) return; const x = by[c] ??= { n: 0, w: 0 }; x.n++; x.w += +r.won; for (const q of r.passives[p] ?? []) { const y = ps[q] ??= { n: 0, w: 0 }; y.n++; y.w += +r.won; } });
        console.log("キャラごとのクリア率：" + Object.entries(by).sort((x, y) => y[1].w / y[1].n - x[1].w / x[1].n).map(([c, x]) => CHARACTERS.find(d => d.id === c)!.name + Math.round(100 * x.w / x.n)).join(" "));
    }
    save(all);
}

/** カードを持たせるキャラ：専用カードなら、その役割の4人を順に。合成でできるカードは、材料のカードの役割 */
function ownersOf(d: CardDef): string[]
{
    if (d.by) return [d.by];
    const roles = [...new Set(CHARACTERS.map(c => c.role))];
    let r = roles.filter(x => roleCardIds(x).includes(d.id) || starterDeck(x).some(c => c.id === d.id));
    if (!r.length) r = roles.filter(x => { const ids = roleCardIds(x); return ids.some(a => ids.some(b => recipeFor({ a: 0, g: 0, n: 0, id: a }, { a: 0, g: 0, n: 0, id: b }) === d.id)); });
    return CHARACTERS.filter(c => r.includes(c.role)).map(c => c.id);
}
const PLAIN = [[8, 0], [0, 8], [5, 5], [10, 0], [0, 10]];                           // 効果のない、ふつうのカード（data/cards.json の chestPool）
/** 測るカード1つ。patch は「数字をこう変えたら」（tune の候補）。無ければ、いまの数字のまま */
interface Trial { key: string; def: CardDef; patch?: Record<string, unknown> }
const REF = [2, 6, 10, 15, 21, 30, 45];                                          // ものさし：ふつうの攻撃カード（1階での数値）
interface Row { key: string; id: string; name: string; cost: number; once: boolean; merge: boolean; eq: number[]; avg: number; raw: number[] }
async function measure(trials: Trial[], n: number): Promise<{ rows: Row[]; ref: Record<string, number[][]> }>
{
    const jobs: FightJob[] = [], copies = num("copies", 2);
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
        push(key, o, f => ({ a: roundHalfUp(a * (SCALE[f] as number)), g: roundHalfUp(g * (SCALE[f] as number)), n: 0, id: d.id }), patch ? { id: d.id, set: patch } : undefined);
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

/** 引く・エネルギーのカードだけを狙って集め、1つの番が終わらなくならないか・1番の最大ダメージを見る */
function engine(): void
{
    applyPatch(readPatch(argv.includes("--patch") ? opt("patch", "") : undefined));
    const n = num("n", 60), want = (c: Card): number => { const d = cardDef(c.id); return d ? (d.draw ?? 0) + (d.drawAttack ?? 0) * 0.9 + 1.1 * ((d.energy ?? 0) + (d.giveEnergy ?? 0) - (d.cost ?? 1)) + (d.free ? 3 : 0) : 0; };
    let worst = 0;
    for (const ch of CHARACTERS)
    {
        let inf = 0, most = 0;
        for (let s = 0; s < n; s++)
        {
            const rng = new Rng(s * 31 + 7), deck = starterDeck(ch.role);
            for (let k = 0; k < num("picks", 20); k++) deck.push(cardsForChar(ch.id, 3, 1.4, rng).sort((x, y) => want(y) - want(x))[0] as Card);
            const b = newBattle("boss", { name: "的", max: 1e7, pat: [[1, "one"]] }, [0]);
            joinBattle(b, 0, deck, rng, 40, [1, 2, 3].map(f => rng.pick(passiveOptions(ch.id, f)).id)); beginRound(b, rng, {});
            for (let t = 0; t < 8; t++)
            {
                let k = 0;
                for (; k < 300; k++)
                {
                    const st = b.st[0]!, c = st.hand.map((x, i) => ({ i, x, v: want(x), cost: cardCost(b, 0, x) })).filter(x => x.cost <= st.energy && !effDef(x.x)?.hpHits).sort((x, y) => y.v - y.cost * 0.5 - x.v + x.cost * 0.5)[0];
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

if (!PART) { if (cmd === "runs") await runs(); else if (cmd === "cards") await cards(); else if (cmd === "trials") await trials(); else if (cmd === "passives") await passives(); else if (cmd === "engine") engine(); else throw new Error("知らない指定：" + cmd); }
