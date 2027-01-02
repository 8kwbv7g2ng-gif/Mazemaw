// 動きの緩急。敵（foe.ts・foes.ts・foe-moves.ts）の、姿勢から姿勢への移り方。画面の部品には頼らない（テストから動きの表を読めるように）
export type Ease = "in" | "out" | "both" | "line" | "snap" | "swing";

export const EASES: Record<Ease, (x: number) => number> = {
    in: x => x * x * x, out: x => 1 - (1 - x) ** 3, both: v => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); }, line: x => x, swing: x => x * x,     // swing＝大技の振り。in より、終わりが速すぎない（大きな武器が、こまの間を飛んで見えない）
    snap: x => 1 - (1 - x) ** 5 * Math.cos(x * 5),     // 一気に出て、少し行きすぎて止まる
};
