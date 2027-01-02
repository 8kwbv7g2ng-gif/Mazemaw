// 1人の戦いを、手札・山札・敵を決めて作る道具（カードの効果のテストで使う）
import { Action, Battle, Card, Rng, Run, applyAction, beginRound, cardDef, endRound, endTurn, foeHp, newRun } from "../../src/core";
import { plainFight } from "./fights";

export type Put = { id?: string; a?: number; g?: number; n?: number };
export const card = (x: Put): Card => ({ a: x.a ?? cardDef(x.id)?.a ?? 0, g: x.g ?? cardDef(x.id)?.g ?? 0, n: x.n ?? 0, ...(x.id ? { id: x.id } : {}) });
/** ふつうの攻撃カードと、ふつうの守りカード */
export const HIT: Put = { a: 5 }, WALL: Put = { g: 5 };

export interface Fight { b: Battle; s: NonNullable<Battle["st"][number]>; play: (i?: number) => string; fails: (i?: number) => string; next: () => void }
/** 1人の戦い。敵は体力300で、ほとんど痛くない（pat で変えられる）。hand＝手札、draw＝山札（最後のカードから引く）、block＝はじめの守り。next＝番を終えて、次の番へ */
export function fight(hand: Put[], o: { draw?: Put[]; disc?: Put[]; energy?: number; hp?: number; mobs?: number; pas?: string[]; block?: number; pat?: [number, "one" | "all" | "self"][] } = {}): Fight & { r: Run; merge: (x: number, y: number) => void }
{
    const r = newRun(3, 1), b = plainFight(r, 0), pat = o.pat ?? [[1, "self"]];
    b.enemy.hp = b.enemy.max = 300; b.enemy.pat = pat;
    if (o.mobs) b.mobs = Array.from({ length: o.mobs }, () => ({ name: "的", max: 300, hp: 300, pat })); else delete b.mobs;
    b.hp[0] = r.members[0]!.hp = o.hp ?? 40;
    const s = b.st[0]!; s.hand = hand.map(card); s.draw = (o.draw ?? []).map(card); s.disc = (o.disc ?? []).map(card); s.energy = o.energy ?? 3; s.block = o.block ?? 0; s.pas = o.pas ?? [];
    const act = (a: Action): ReturnType<typeof applyAction> => applyAction(r, 0, a);
    return {
        r, b, s,
        play: (i = 0) => { const res = act({ t: "card", i }); if (!res.ok) throw new Error(res.reason); return res.note.msg; },
        fails: (i = 0) => { const res = act({ t: "card", i }); return res.ok ? "" : res.reason; },
        merge: (x, y) => { const res = act({ t: "merge", a: x, b: y }); if (!res.ok) throw new Error(res.reason); },
        next: () => { endTurn(b, 0); endRound(b, new Rng(1)); beginRound(b, new Rng(1), {}); },
    };
}
/** 敵 i が、いままでに受けたダメージ */
export const lost = (b: Battle, i = 0): number => 300 - foeHp(b, i).hp;
