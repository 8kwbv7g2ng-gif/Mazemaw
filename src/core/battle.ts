import floors from "../../data/floors.json";
import { Card, mergeCard } from "./cards";
import { Rng } from "./rng";

export type Target = "self" | "one" | "all";
/** pat は [ダメージ, 狙い方] の並び。JSON から読んだものをそのまま渡せるように、型はゆるくしてある */
export interface EnemySpec { name: string; max: number; pat: readonly (readonly (number | string)[])[] }
export interface PlayerBattle { draw: Card[]; disc: Card[]; hand: Card[]; energy: number; block: number; done: boolean }
export interface Battle
{
    kind: "solo" | "boss";
    enemy: { name: string; max: number; hp: number; pat: [number, Target][] };
    ps: number[];                       // 戦っている人（プレイヤー番号）
    turn: number;                       // 1から。敵の次の行動は pat[(turn-1) % 長さ]
    st: Record<number, PlayerBattle>;
}

const P = floors.player;

export function newBattle(kind: "solo" | "boss", spec: EnemySpec, ps: number[], hpScale = 1): Battle
{
    return {
        kind,
        enemy: { name: spec.name, max: Math.floor(spec.max * hpScale + 0.5), hp: Math.floor(spec.max * hpScale + 0.5), pat: spec.pat.map(x => [x[0] as number, x[1] as Target] as [number, Target]) },
        ps: [...ps], turn: 0, st: {},
    };
}

export function bossHpScale(players: number): number { return floors.bossHpScale.base + floors.bossHpScale.perPlayer * players; }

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

/** 途中から戦いに入る人を足す（次の番の始まりに手札が配られる） */
export function joinBattle(b: Battle, p: number, deck: readonly Card[], rng: Rng): void
{
    if (!b.ps.includes(p)) b.ps.push(p);
    b.st[p] = { draw: rng.shuffle(deck.map(c => ({ ...c }))), disc: [], hand: [], energy: P.energy, block: 0, done: false };
}

/** 新しい番を始める（手札を配り、エネルギーを戻し、守りを消す） */
export function beginRound(b: Battle, rng: Rng, decks: Record<number, readonly Card[]>): void
{
    b.turn++;
    for (const p of b.ps)
    {
        if (!b.st[p]) joinBattle(b, p, decks[p] ?? [], rng);
        const s = b.st[p] as PlayerBattle;
        s.energy = P.energy; s.block = 0; s.done = false;
        drawN(s, P.hand, rng);
    }
}

export function intent(b: Battle): { dmg: number; target: Target; victims: number[] }
{
    const [dmg, target] = b.enemy.pat[(b.turn - 1) % b.enemy.pat.length] as [number, Target];
    const victims = target === "all" ? [...b.ps] : target === "self" ? [b.ps[0] as number] : [b.ps[(b.turn - 1) % b.ps.length] as number];
    return { dmg, target, victims };
}

/** カードを出す。出せたら true */
export function playCard(b: Battle, p: number, idx: number): boolean
{
    const s = b.st[p];
    if (!s || s.done || s.energy < 1) return false;
    const c = s.hand[idx];
    if (!c) return false;
    s.hand.splice(idx, 1);
    s.energy -= 1; b.enemy.hp -= c.a; s.block += c.g; s.disc.push(c);
    return true;
}

/** 手札の2枚を合成する（エネルギーを使う。その戦いの間だけ）。できたら true */
export function mergeInHand(b: Battle, p: number, i: number, j: number): boolean
{
    const s = b.st[p];
    if (!s || s.done || i === j || s.energy < P.mergeCost) return false;
    const x = s.hand[i], y = s.hand[j];
    if (!x || !y) return false;
    s.hand = s.hand.filter((_, k) => k !== i && k !== j);
    s.hand.push(mergeCard(x, y));
    s.energy -= P.mergeCost;
    return true;
}

export function endTurn(b: Battle, p: number): void { const s = b.st[p]; if (s) s.done = true; }
export const allDone = (b: Battle): boolean => b.ps.every(p => (b.st[p] as PlayerBattle).done);
export const defeated = (b: Battle): boolean => b.enemy.hp <= 0;

/** 敵の行動。守りで減らしたあとのダメージを人ごとに返す（体力を減らすのは呼ぶ側） */
export function enemyAct(b: Battle): Record<number, number>
{
    const { dmg, victims } = intent(b);
    const out: Record<number, number> = {};
    for (const p of victims) out[p] = Math.max(0, dmg - (b.st[p] as PlayerBattle).block);
    for (const p of b.ps) { const s = b.st[p] as PlayerBattle; s.disc = s.disc.concat(s.hand); s.hand = []; }
    return out;
}
