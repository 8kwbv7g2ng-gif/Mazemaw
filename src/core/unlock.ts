import { CHARACTERS, canPick, charDef, isPlayable } from "./characters";

/**
 * キャラの解放（条件は 2026-12-22 にユーザーが決めた。data/characters.json の unlock＝画面の文、goal＝数え方）。
 * ルールの側は「この挑戦で、その人がした事の数」（Member.tally）を数えるだけ。何体解放したかは画面の側（端末）が覚えて、observe で足し合わせる。
 */
export type CountKey =
    "kill" | "hurtCard" | "parryCard" | "ailment" | "healCard" | "luckHit" | "betWin"
    | "rest" | "restHeal" | "chest" | "boss" | "boss1" | "clean1" | "reach2" | "reach3";
export type Tally = Partial<Record<CountKey, number>>;
/** count を n 回で解放。with があれば、そのキャラを使っている挑戦の分だけ数える */
export interface Goal { count: CountKey; n: number; with?: string }

/** 端末に覚える中身（版1）。seen＝挑戦（Run.id）ごとの、もう足した数。読み直したり、続きから始めたりしても、同じ分を2回足さないため */
export interface UnlockLog { v: 1; progress: Record<string, number>; done: string[]; seen: [number, Tally][] }
export const emptyLog = (): UnlockLog => ({ v: 1, progress: {}, done: [], seen: [] });
/** 覚えておく挑戦の数（超えたら、古いものから忘れる） */
export const SEEN_MAX = 12;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown): number => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);

/** 保存した文字から読む。読めない・形が違うものは、まっさらにする（記録がこわれても、遊べる） */
export function parseLog(text: string | null): UnlockLog
{
    let raw: unknown;
    try { raw = JSON.parse(text ?? ""); } catch { return emptyLog(); }
    if (!isObj(raw) || raw.v !== 1) return emptyLog();
    const out = emptyLog();
    if (isObj(raw.progress)) for (const [id, n] of Object.entries(raw.progress)) if (charDef(id) && num(n) > 0) out.progress[id] = num(n);
    if (Array.isArray(raw.done)) out.done = raw.done.filter((id): id is string => typeof id === "string" && charDef(id) !== undefined);
    if (Array.isArray(raw.seen)) for (const e of raw.seen.slice(-SEEN_MAX))
        if (Array.isArray(e) && typeof e[0] === "number" && isObj(e[1])) out.seen.push([e[0], e[1] as Tally]);
    return out;
}

/**
 * いまの状態を見て、記録に足す。run＝挑戦の番号（Run.id）、char＝この人のキャラ、tally＝この挑戦の数え、count＝数える（テストプレイ中は false）。
 * 変わらなければ、同じ log を返す。newly＝今回はじめて解放したキャラの id。
 * 知らない挑戦は、いまの数を基準にするだけ（仕組みを入れる前の分や、ほかの人が同じ席で遊んだ分は、数えない）。
 * 自分が使えないキャラ（テストプレイで選んだ物）の分も、数えない
 */
export function observe(log: UnlockLog, run: number, char: string, tally: Tally, count: boolean): { log: UnlockLog; newly: string[] }
{
    const at = log.seen.findIndex(e => e[0] === run), seen: Tally = at < 0 ? { ...tally } : { ...(log.seen[at] as [number, Tally])[1] };
    const delta: Tally = {};
    let moved = at < 0;
    if (at >= 0) for (const k of Object.keys(tally) as CountKey[])
    {
        const now = num(tally[k]), was = num(seen[k]);
        if (now <= was) continue;                                  // 減っていても（戦いの途中で読み直した）、覚えた数は下げない
        delta[k] = now - was; seen[k] = now; moved = true;
    }
    if (!moved) return { log, newly: [] };
    const next: UnlockLog = { v: 1, progress: { ...log.progress }, done: log.done.slice(), seen: log.seen.filter(e => e[0] !== run).concat([[run, seen]]).slice(-SEEN_MAX) };
    const newly: string[] = [];
    if (count && canPick(char, false, log.done)) for (const c of CHARACTERS)
    {
        const goal = c.goal;
        if (!goal || isPlayable(c.id) || next.done.includes(c.id) || (goal.with !== undefined && goal.with !== char)) continue;
        const add = delta[goal.count] ?? 0;
        if (add <= 0) continue;
        const total = Math.min(goal.n, (next.progress[c.id] ?? 0) + add);
        next.progress[c.id] = total;
        if (total >= goal.n) { next.done.push(c.id); newly.push(c.id); }
    }
    return { log: next, newly };
}

/** 画面に出す、条件の文と今の数。条件の中の、まだ使えないキャラの名前は hide（「？？？」）にする。条件の無いキャラは null */
export function goalView(id: string, log: UnlockLog, hide: string): { text: string; now: number; n: number } | null
{
    const c = charDef(id);
    if (!c?.goal || !c.unlock) return null;
    const text = CHARACTERS.filter(o => o.id !== id && !canPick(o.id, false, log.done)).reduce((t, o) => t.split(o.name).join(hide), c.unlock);
    return { text, now: Math.min(c.goal.n, log.progress[id] ?? 0), n: c.goal.n };
}
