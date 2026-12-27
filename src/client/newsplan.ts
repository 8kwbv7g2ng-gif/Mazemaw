// 敵の強みが起こしたことの知らせ：何を、どの順番で、だれの上に出すかを決める（画面には頼らない。置くのは newsfx.ts、言葉は traitview.ts の newsOf）。
import { type Battle, foeHps } from "../core";
import { NEWS } from "./skin";
import { newsOf } from "./traitview";

/** 前に知らせたこと。where＝どこの戦いか、stamp＝何が起きたところまで知らせたか */
export interface Told { where: string; stamp: string }
/** 浮かべる言葉1つ。i＝敵の番号（自分の上なら ME_SIDE）、row＝同じ相手に続けて出すときの、上から何番目か、order＝出す順番（0 から） */
export interface Float { i: number; text: string; good: boolean; row: number; order: number }
export const ME_SIDE = -1;

/** 知らせの、1回ごとの印。画面は、何かを押すたび・仲間が動くたびに作り直されるので、同じ知らせなら、もう出さない */
const stampOf = (b: Battle): string => JSON.stringify([b.turn, b.ps.map(p => { const s = b.st[p]; return [s?.played, s?.energy, s?.hand.length, b.hp[p]]; }), foeHps(b), b.news ?? []]);

/** まだ知らせていないことが起きたか（起きていれば、知らせたことにする）。戦いが始まったとき・観戦を始めたときは、それより前に起きたことを知らせない */
export function isFresh(told: Told, b: Battle, place: string): boolean
{
    const stamp = stampOf(b), fresh = place === told.where && stamp !== told.stamp;
    told.where = place; told.stamp = stamp;
    return fresh;
}

/** 同じ相手の上に重ならないように、上から順に並べる。1つの相手に出すのは NEWS.max 個まで */
function stack(list: readonly Omit<Float, "row">[]): Float[]
{
    const rows = new Map<number, number>();
    return list.map(f => { const row = rows.get(f.i) ?? 0; rows.set(f.i, row + 1); return { ...f, row }; }).filter(f => f.row < NEWS.max);
}

/** 浮かべる言葉。who＝見ている人（減った体力の数は、その人の画面にだけ出す） */
export function floatsOf(b: Battle, who: number, whoOf: (p: number) => string): Float[]
{
    const list: Omit<Float, "row">[] = [];
    let order = 0;
    for (const x of b.news ?? [])
    {
        const t = newsOf(b, x, whoOf), n = t.hurt ?? 0, mine = n > 0 && (x.p === undefined || x.p === who);
        if (t.float) list.push({ i: t.i, text: t.float, good: t.good, order });
        if (mine) list.push({ i: ME_SIDE, text: "－" + n, good: false, order });
        if (t.float || mine) order += 1;
    }
    return stack(list);
}

/** 最後の敵（i 番）が、倒れるときにはじけた（ふくれ胞子）。戦いの記録はもう無いので、結果（Note の boom＝減った体力）から作る */
export const boomFloats = (i: number, n: number): Float[] => stack([{ i, text: "はじけた", good: false, order: 0 }, ...(n > 0 ? [{ i: ME_SIDE, text: "－" + n, good: false, order: 0 }] : [])]);
/** 飛んで逃げた敵（slots 番）で、戦いが終わった。はじけたときと同じく、結果（Note の fled）から作る */
export const fledFloats = (slots: readonly number[]): Float[] => slots.map(i => ({ i, text: "逃げた", good: false, row: 0, order: 0 }));

/** 知らせの文のうち、下の帯に足す分。長いと帯からはみ出すので、入るところまで。次にすることが変わる知らせ（must。つかまれたなど）を、先に入れる */
export function newsLine(b: Battle, before: string, whoOf: (p: number) => string): string
{
    const list = (b.news ?? []).map(x => newsOf(b, x, whoOf));
    let s = before;
    for (const { line } of [...list.filter(t => t.must), ...list.filter(t => !t.must)]) if (line && s.length + line.length < NEWS.bar) s += (s ? "　" : "") + line;
    return s;
}
