// 乱数。状態が数値1つなので、保存・再現・通信がしやすい（同じ種なら、どこで動かしても同じ結果）。
// 他の言語へ移すときは、この式をそのまま書き写す（mulberry32）。
export class Rng
{
    constructor(public state: number) {}

    /** 0以上1未満 */
    next(): number
    {
        this.state = (this.state + 0x6d2b79f5) >>> 0;
        let t = this.state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    /** 0以上 n 未満の整数 */
    int(n: number): number { return Math.floor(this.next() * n); }

    pick<T>(a: readonly T[]): T { return a[this.int(a.length)] as T; }

    /** 元の配列は変えず、並べ替えた新しい配列を返す（Fisher-Yates） */
    shuffle<T>(a: readonly T[]): T[]
    {
        const r = [...a];
        for (let i = r.length - 1; i > 0; i--)
        {
            const j = this.int(i + 1);
            [r[i], r[j]] = [r[j] as T, r[i] as T];
        }
        return r;
    }
}
