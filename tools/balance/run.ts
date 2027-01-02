// 強さの試算：挑戦を最初から最後まで、本物の操作（applyAction）だけで遊ぶ。地図の歩き方・ご褒美・店・休憩の選び方も、ここで決める。
import {
    Act, Skill, makeCtx, playTurn,
} from "./bot";
import {
    Action, Battle, CHARACTERS, Card, Member, Rng, Run, alive, allDone, applyAction, battleOf, cardDef, chestLoot, enemyPercent, eventDef, foeCount, foeHp, gearDef, liveFoes, maxHpOf, moves, newRun, passiveOptions,
    ownerPlus, costOf, passiveSum, rarityOf, tierOf, relicDef, restPay, sceneOf, canUpgrade, mergeCard, partnersOf, upgraded,
} from "../../src/core/index";
import gearRating from "./gear-rating.json";
import characters from "../../data/characters.json";
import floors from "../../data/floors.json";
import { boostFor, choiceBlock, choicesFor, luckFor, type EventStep } from "../../src/core/events";

/** カードの点数（ご褒美・店で選ぶときの目安）。cards の測定結果を渡す。無ければ、珍しさから決める。「守り」は、ふつうのカードの守り1が、攻撃いくつぶんか */
export type Rating = Record<string, number>;
/** そのキャラのビルドで使うカード（data/characters.json の build）。who＝self なら自分の、キャラの id ならそのキャラの、空ならビルドを気にしない */
export const buildSet = (char: string, who: string | undefined): ReadonlySet<string> => new Set(who ? (characters.characters as { id: string; build?: string[] }[]).find(c => c.id === (who === "self" ? char : who))?.build ?? [] : []);
/** ビルドを組む人は、ビルドのカードが出たら、強さより先にそれを取る */
export const BUILD_FIRST = 100;
export const rate = (c: Card, r: Rating, scale: number): number => (c.id === undefined ? (c.a + c.g * (r["守り"] ?? 1)) / scale : r[c.id] ?? 8 + rarityOf(c) * 2);

export interface FightLog { floor: number; kind: "solo" | "boss"; p: number; n: number; foes: string; pct: number; lost: number; win: boolean; turns: number }
export interface RunLog
{
    won: boolean; floor: number; bossSeen: number; rounds: number[]; fights: FightLog[]; plays: number; loop: string | null; stuck: boolean;
    chars: string[]; passives: string[][]; decks: string[][]; coins: number[]; hpAtFloor: number[];
    merges: Record<string, number>;                                        // カードごとの、合成した回数（特別な合成は「k1+k2」。戦いの中と、錬金の釜の両方）
    ups: Record<string, number>;                                           // カードごとの、「強くする」で強くした回数（休憩とイベント。はじめから持っている「斬撃」「防御」のような、番号の無いカードは「-」）
    wear: (string | null)[][]; did: Record<string, number>;               // 終わったときの武器・防具（人ごと）と、全員が宝箱・休憩・罠・買い物をした回数（coin は使ったコイン）
}
export interface RunOpt { players: number; chars?: string[]; skill: Skill; rating: Rating; pick?: (char: string, floor: number, rng: Rng) => string; maxSteps?: number; onEnd?: (run: Run) => void; onEvent?: (id: string) => void; wear?: (string | null)[]; gift?: Card[]; build?: string; until?: number; from?: Run; stop?: (run: Run, log: RunLog) => boolean }      // until＝その階に着いたら終わる（1 なら、1階だけを速く測る）／from＝この途中の状態から始める／stop＝真になったら、そこで終わる

const key = (x: number, y: number): string => x + "," + y;
/** いま進むべき隣のマス。goal に合うマスのうち、いちばん近いものへの最初の一歩 */
function toward(run: Run, p: number, goal: (x: number, y: number) => boolean, avoid: (x: number, y: number) => boolean = () => false): { to: [number, number]; d: number } | null
{
    const fs = run.floor, start = fs.pos[p] as [number, number], seen = new Set([key(...start)]);
    let q = moves(fs, p).map(m => ({ at: m, first: m }));
    for (const x of q) seen.add(key(...x.at));
    for (let d = 1; q.length; d++)
    {
        const hit = q.find(x => goal(...x.at));
        if (hit) return { to: hit.first, d };
        const next: typeof q = [];
        for (const x of q)
        {
            if (avoid(...x.at)) continue;
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
            {
                const u = x.at[0] + a, v = x.at[1] + b, t = fs.map.tiles[v]?.[u];
                if (!t || t.type === "wall" || seen.has(key(u, v))) continue;
                seen.add(key(u, v)); next.push({ at: [u, v], first: x.first });
            }
        }
        q = next;
    }
    return null;
}

/** 地図の1歩：倒れた仲間を休憩所へ運ぶ → 体力が減っていたら休憩所 → ボスが見つかっていたら合流 → まだ見ていない近いマス */
function walk(run: Run, p: number, act: (a: Action) => boolean): void
{
    const fs = run.floor, m = run.members[p] as Member, tile = (x: number, y: number) => fs.map.tiles[y]?.[x];
    const go = (g: { to: [number, number] } | null): boolean => !!g && act({ t: "move", x: g.to[0], y: g.to[1] });
    const restFor = (q: number) => (x: number, y: number): boolean => { const t = tile(x, y); return t?.type === "rest" && !(t.done ?? []).includes(q); };
    const boss = (x: number, y: number): boolean => { const t = tile(x, y); return t?.type === "boss" && t.seen; };
    if (run.boss) { if (go(toward(run, p, (x, y) => tile(x, y)?.type === "boss"))) return; }
    const c = fs.carrying?.[p];
    if (c !== undefined && go(toward(run, p, restFor(c)))) return;
    const lying = fs.players.find(q => q !== p && (run.members[q] as Member).hp <= 0 && !(fs.noRevive ?? []).includes(q) && !Object.values(fs.carrying ?? {}).includes(q));
    if (c === undefined && lying !== undefined && toward(run, p, restFor(p)))
    {
        const at = fs.pos[lying] as [number, number], me = fs.pos[p] as [number, number];
        if (at[0] === me[0] && at[1] === me[1]) { if (act({ t: "carry", to: lying })) return; }
        else if (go(toward(run, p, (x, y) => x === at[0] && y === at[1]))) return;
    }
    if (m.hp < maxHpOf(m) * 0.55) { const r = toward(run, p, restFor(p), boss); if (r && r.d <= 7 && go(r)) return; }
    if (go(toward(run, p, (x, y) => { const t = tile(x, y); return !!t && !t.seen; }, boss))) return;
    if (go(toward(run, p, (x, y) => { const t = tile(x, y); return !!t && !t.seen; }))) return;
    if (go(toward(run, p, boss))) return;
    const any = moves(fs, p)[0];
    if (any) act({ t: "move", x: any[0], y: any[1] });
}

/** 武器・防具の、1戦あたりの体力の得（`npm run balance -- gear --out` で測った値。gear-rating.json）。測っていない物は、段から見積もる。もとの持ち主の分も足す */
const worthOf = (m: Member, kind: "weapon" | "armor", id: string | null): number =>
{
    const d = gearDef(kind, id);
    return d ? ((gearRating as Record<string, number>)[d.id] ?? tierOf(d)) + ownerPlus({ ...m, [kind]: id }, kind) * (kind === "weapon" ? 0.5 : 0.8) : 0;
};
function shopTurn(run: Run, p: number, rating: Rating, act: (a: Action) => boolean, keep: boolean): void
{
    const m = run.members[p] as Member, at = run.ev[p]?.at as [number, number], scale = [1, 1.4, 1.8][run.floorIndex] ?? 1.8;
    for (let k = 0; k < 8; k++)
    {
        const stock = run.floor.map.tiles[at[1]]?.[at[0]]?.stock ?? [];
        const want = stock.map(g =>
        {
            const price = Math.max(1, costOf(m, g));
            if (price > m.coin || (keep && (g.kind === "weapon" || g.kind === "armor"))) return { g, v: -1 };
            if (g.kind === "weapon" || g.kind === "armor") return { g, v: (worthOf(m, g.kind, g.id) - worthOf(m, g.kind, m[g.kind])) * 10 / price };
            if (g.kind === "relic") return { g, v: m.relics.includes(g.id) ? -1 : ({ atkPlus: 16, defPlus: 8, startBlock: 12, firstEnergy: 12, winHeal: 12, restPlus: 6 } as Record<string, number>)[relicDef(g.id)?.effect ?? ""] ?? 3 };
            if (g.kind === "item") return { g, v: m.items.length < 3 && ["healSelf", "hitEnemy", "buffAtk", "energy"].includes(gearDef("item", g.id)?.use ?? "") ? 6 / price : -1 };
            return { g, v: (rate("card" in g ? g.card : { a: 0, g: 0, n: 0 }, rating, scale) - 11) * 1.2 / price };
        }).map(x => (x.g.kind === "relic" && x.v > 0 ? { g: x.g, v: x.v / Math.max(1, costOf(m, x.g)) } : x)).sort((x, y) => y.v - x.v)[0];
        if (!want || want.v <= 0.05 || !act({ t: "buy", sid: want.g.sid })) break;
    }
    act({ t: "event", c: "leave" });
}

/** イベントの効果の、おおよその値打ち（体力1＝1点）。体力が少ないときは、減る選択肢と戦いを避ける */
function stepsWorth(steps: readonly EventStep[], m: Member, luck = 0, gamble = false): number
{
    const v = (k: Parameters<typeof passiveSum>[1]): number => passiveSum(m.passives, k), wins = gamble && (m.gx || v("betTile2")) ? 2 : 1, back = gamble ? v("betTileBack") / 100 : 0;
    const hurt = m.hp < 18, list = (l: readonly EventStep[]): number => l.reduce((n, st) => n + one(st), 0), next: Record<string, number> = { atk: 1.5, def: 1, block: 0.6, draw: 2, energy: 3, counter: 0.5, luck: 0.1, poison: 1, weak: 2, foeAtk: -3 };
    const one = (st: EventStep): number =>
    {
        if ("hp" in st) return st.hp > 0 ? Math.min(st.hp, maxHpOf(m) - m.hp) : hurt ? -99 : st.hp * 0.7;
        if ("hpAll" in st) return st.hpAll > 0 ? st.hpAll * 0.6 : st.hpAll;
        if ("maxHp" in st) return st.maxHp * 1.5;
        if ("coin" in st) return st.coin * 0.3;
        if ("card" in st) return st.card * 5;
        if ("upgrade" in st) return st.upgrade * 4;
        if ("merge" in st) return st.merge * 6;
        if ("relic" in st) return st.relic * 8;
        if ("item" in st) return 3;
        if ("fight" in st) return (hurt ? -30 : -3) + list(st.fight);
        if ("chance" in st)                                                   // 勝率の上乗せ・勝ちの2倍・はずれの戻りも見る（変更前は見ず、ロッタも、ほかの人と同じ選び方をしていた）
        {
            const pct = Math.min(95, st.chance + luck), lose = (st.else ?? []).reduce((n, x) => n + one(x) * ("coin" in x && x.coin < 0 ? 1 - back : 1), 0);
            return (list(st.then) * wins * pct + lose * (100 - pct)) / 100;
        }
        if ("next" in st) return Object.entries(st.next).reduce((n, [k, v]) => n + (typeof v === "number" && next[k] !== undefined ? next[k] * v : 4), 0);
        return 0;
    };
    return list(steps);
}

/**
 * 強くするカードの選び方：いちばん強くなるもの（同じなら前のほう）。無ければ -1。攻撃と守りの数字は、増えた分の合計。
 * 効果だけが強くなるカードは、カードの点（目安）に、数字のあるカードの伸び（1.25倍）と同じ割合を掛けた分とみる（変更前は、強くできなかった）
 */
function bestUpgrade(m: Member, rating: Rating): number
{
    const gain = (c: Card): number => { const u = upgraded(c); return u.up ? rate(c, rating, 1) * (floors.player.mergeRate - 1) : u.a + u.g - c.a - c.g; };
    return m.deck.reduce((k, c, i) => (canUpgrade(c) && (k < 0 || gain(c) > gain(m.deck[k] as Card)) ? i : k), -1);
}

/** 合成の記録の名前：同じカードなら、その id（ふつうのカードは「-」）、特別な合成なら「k1+k2」 */
const mergeKey = (x: Card | undefined, y: Card | undefined): string => (x?.id === y?.id ? x?.id ?? "-" : [x?.id, y?.id].sort().join("+"));
/** 錬金の釜で合成する2枚の選び方：できあがりの点数から、入れた2枚の点数の弱いほうを引いて、いちばん得な組（デッキが1枚へるので、弱い札が消えるのも得に数える） */
function bestMerge(m: Member, o: RunOpt, scale: number): [number, number] | null
{
    let top: [number, number] | null = null, v = -Infinity;
    m.deck.forEach((x, i) => { for (const j of partnersOf(m.deck, i)) { const y = m.deck[j] as Card, made = mergeCard(x, y), w = rate(made, o.rating, scale) - Math.max(rate(x, o.rating, scale), rate(y, o.rating, scale)); if (w > v) { v = w; top = [i, j]; } } });
    return top;
}

function eventTurn(run: Run, p: number, o: RunOpt, rng: Rng, act: (a: Action) => boolean): void
{
    const ev = run.ev[p], m = run.members[p] as Member, scale = [1, 1.4, 1.8][run.floorIndex] ?? 1.8;
    if (!ev) return;
    const want = buildSet(m.char, o.build);
    const best = (l: Card[]): number => l.map((c, i) => ({ i, v: rate(c, o.rating, scale) + (c.id !== undefined && want.has(c.id) ? BUILD_FIRST : 0) + rng.next() })).sort((x, y) => y.v - x.v)[0]?.i ?? 0;
    if (ev.type === "shop") return shopTurn(run, p, o.rating, act, o.wear !== undefined);
    if (ev.type === "chest") { act({ t: "event", c: "pick", i: best(chestLoot(run, ev)) }); return; }
    if (ev.type === "reward") { act({ t: "event", c: "pick", i: best(ev.choices) }); return; }
    if (ev.type === "trap") { act({ t: "event", c: "hit" }); return; }
    if (ev.type === "rest")
    {
        while (m.hp < maxHpOf(m) - 4 && restPay(m) && m.coin >= 10) if (!act({ t: "event", c: "pay" })) break;
        const up = bestUpgrade(m, o.rating);
        act(m.hp < maxHpOf(m) * 0.75 || up < 0 ? { t: "event", c: "heal" } : { t: "event", c: "up", i: up }); return;
    }
    if (ev.type === "upgrade") { const up = bestUpgrade(m, o.rating); act(up < 0 ? { t: "event", c: "skip" } : { t: "event", c: "up", i: up }); return; }
    if (ev.type === "merge") { const two = bestMerge(m, o, scale); act(two ? { t: "event", c: "merge", i: two[0], j: two[1] } : { t: "event", c: "skip" }); return; }
    const def = eventDef(ev.eid);
    if (!def) return;
    // そのキャラに見えている選択肢だけから、いちばん得なものを選ぶ（「〇〇だけ」の選択肢と、パッシブの上乗せも入れる）
    const good = choicesFor(def, m).filter(x => !choiceBlock(m, x.c))
        .map(x => ({ i: x.i, v: stepsWorth([...x.c.steps, ...(boostFor(m, x.c)?.steps ?? [])], m, luckFor(m, x.c, def), def.gamble) })).sort((x, y) => y.v - x.v)[0];
    o.onEvent?.(ev.eid ?? "");
    act({ t: "event", c: "opt", i: good?.i ?? 0 });
}

export function playRun(seed: number, o: RunOpt): RunLog
{
    const brain = new Rng(seed ^ 0x2f6e2b1), log: RunLog = { won: false, floor: 0, bossSeen: 0, rounds: [], fights: [], plays: 0, loop: null, stuck: false, chars: [], passives: [], decks: [], coins: [], hpAtFloor: [], merges: {}, ups: {}, wear: [], did: {} };
    const chars = o.from ? Object.values(o.from.members).map(m => m.char) : o.chars ?? Array.from({ length: o.players }, () => brain.pick(CHARACTERS).id);
    const run = o.from ?? newRun(seed, o.players, chars);                              // 最初のデッキが役割で変わるので、キャラは作るときに渡す（変更前は、あとから入れ替えていた）
    if (o.wear) for (const p of chars.keys()) { const m = run.members[p] as Member; m.weapon = o.wear[0] ?? null; m.armor = o.wear[1] ?? null; }
    if (o.gift) for (const p of chars.keys()) (run.members[p] as Member).deck.push(...o.gift.map(c => ({ ...c })));      // はじめから持たせるカード（合成した形の強さを、クリア率で見るため）
    log.chars = chars;
    const started = new Map<Battle, { hp: Record<number, number>; log: FightLog }>();
    const act = (p: number) => (a: Action): boolean => applyAction(run, p, a).ok;
    const track = (): void =>                                                // 戦いの始まりと終わりを見張って、失った体力を記録する
    {
        const now = new Set<Battle>([...Object.values(run.solo), ...(run.boss ? [run.boss] : [])]);
        for (const b of now) if (!started.has(b)) started.set(b, { hp: { ...b.hp }, log: { floor: run.floorIndex, kind: b.kind, p: b.ps[0] as number, n: b.ps.length, foes: Array.from({ length: foeCount(b) }, (_, i) => foeHp(b, i).name).join("+"), pct: enemyPercent(run.floor.round), lost: 0, win: false, turns: 0 } });
        for (const [b, s] of started) if (!now.has(b))
        {
            s.log.lost = b.ps.reduce((n, p) => n + (s.hp[p] ?? 40) - (b.hp[p] ?? 0), 0) / b.ps.length; s.log.win = liveFoes(b).length === 0; s.log.turns = b.turn; s.log.n = b.ps.length;
            log.fights.push(s.log); started.delete(b);
        }
    };
    let idle = 0, floor = -1;
    const until = o.until ?? 99;
    for (let step = 0; step < (o.maxSteps ?? 6000) && run.status === "playing" && run.floorIndex < until && !o.stop?.(run, log); step++)
    {
        if (run.floorIndex !== floor) { floor = run.floorIndex; log.hpAtFloor.push(run.floor.players.reduce((n, p) => n + (run.members[p] as Member).hp, 0) / o.players); }
        let moved = false;
        for (const p of run.floor.players)
        {
            if (run.status !== "playing" || o.stop?.(run, log)) break;
            const sc = sceneOf(run, p), before = run.rngState + JSON.stringify(run.floor.pos[p]) + sc + run.floor.round + (battleOf(run, p)?.turn ?? "");
            if (sc === "passive")
            {
                const f = (run.picks[p] as number[])[0] as number, c = (run.members[p] as Member).char, l = passiveOptions(c, f);
                act(p)({ t: "passive", id: o.pick ? o.pick(c, f, brain) : brain.pick(l).id });
            }
            else if (sc === "map") { if (moves(run.floor, p).length) walk(run, p, act(p)); }
            else if (sc === "event")
            {
                const kind = run.ev[p]?.type ?? "", m = run.members[p] as Member, coin = m.coin;
                eventTurn(run, p, o, brain, a =>
                {
                    const two = a.t === "event" && a.c === "merge" ? mergeKey(m.deck[a.i ?? 0], m.deck[a.j ?? 0]) : "", up = a.t === "event" && a.c === "up" ? m.deck[a.i ?? 0]?.id ?? "-" : "";
                    const ok = act(p)(a), key = a.t === "buy" ? "buy" : a.t === "event" ? (a.c === "heal" || a.c === "up" ? a.c : kind) : "";
                    if (ok && key) log.did[key] = (log.did[key] ?? 0) + 1;
                    if (ok && two) log.merges[two] = (log.merges[two] ?? 0) + 1;
                    if (ok && up) log.ups[up] = (log.ups[up] ?? 0) + 1;
                    return ok;
                });
                if (kind === "shop") log.did.coin = (log.did.coin ?? 0) + coin - m.coin;
            }
            else if (sc === "keep") { act(p)({ t: "keep", i: 0 }); moved = true; }      // いちばん強いものを残す（候補は強い順）
            else if (sc === "floorclear") { if (!run.ready.includes(p)) { if (!run.ready.length) log.rounds.push(run.floor.round); act(p)({ t: "next" }); moved = true; } }
            else if (sc === "battle")
            {
                const b = battleOf(run, p) as Battle, s = b.st[p];
                track();
                if (s && !s.done && alive(b).includes(p))
                {
                    const c = makeCtx(b), m = run.members[p] as Member;
                    m.items.map((id, i) => ({ u: gearDef("item", id)?.use, i })).reverse().forEach(({ u, i }) =>                 // 持っている薬：ボス戦か、危ないときに使う
                    {
                        const risky = b.kind === "boss" || (b.hp[p] ?? 0) < 16;
                        if (battleOf(run, p) !== b || !risky) return;
                        if (u === "healSelf" ? (b.hp[p] ?? 0) < 20 : u === "buffAtk" || u === "hitEnemy" || u === "energy" || u === "buffDef") act(p)({ t: "use", i });
                    });
                    const n = playTurn(() => (battleOf(run, p) === b ? b : null), p, o.skill, c, brain, (a: Act) =>
                    {
                        const h = b.st[p]?.hand ?? [], key = a.t === "merge" ? mergeKey(h[a.a], h[a.b]) : "", ok = act(p)(a);
                        if (ok && key) log.merges[key] = (log.merges[key] ?? 0) + 1;
                        return ok;
                    });
                    log.plays = Math.max(log.plays, n);
                    if (n >= 80) log.loop = (run.members[p] as Member).deck.map(x => cardDef(x.id)?.name ?? "").filter(x => x).join("・");
                    if (battleOf(run, p) === b && !(b.st[p]?.done)) act(p)({ t: "end" });
                    moved = true;
                }
                else if (allDone(b)) moved = false;
                track();
            }
            if (before !== run.rngState + JSON.stringify(run.floor.pos[p]) + sceneOf(run, p) + run.floor.round + (battleOf(run, p)?.turn ?? "")) moved = true;
        }
        idle = moved ? 0 : idle + 1;
        if (idle > 6) { log.stuck = true; break; }
    }
    if (run.status === "playing" && run.floorIndex < until && !o.stop?.(run, log)) log.stuck = true;
    o.onEnd?.(run);
    log.won = run.status === "won"; log.floor = run.floorIndex; log.bossSeen = run.floor.bossFinder === null ? 0 : 1;
    for (let p = 0; p < o.players; p++) { const m = run.members[p] as Member; log.passives.push(m.passives); log.decks.push(m.deck.map(c => c.id ?? "")); log.coins.push(m.coin); log.wear.push([m.weapon, m.armor]); }
    return log;
}
