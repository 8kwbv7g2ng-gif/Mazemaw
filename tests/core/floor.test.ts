import { describe, expect, it } from "vitest";
import { shown, isDoneFor, markTrod } from "../../src/core";
import type { Tile, TileType } from "../../src/core";
import { Rng, allWaiting, canJoinBoss, canMove, farMoves, finishBoss, finishEvent, joinBoss, move, moves, newFloorState, nextRound, publicView, retreat, spectators, visible, FloorState } from "../../src/core";

const fresh = (players = 2, seed = 3): FloorState => newFloorState(new Rng(seed), players);

/** 指定の種類のマスの隣へ、人を置く（テスト用）。そのマスの座標を返す */
function placeNext(fs: FloorState, p: number, type: string): [number, number]
{
    for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++)
        if (fs.map.tiles[y]![x]!.type === type)
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
                if (fs.map.tiles[y + b]?.[x + a] && fs.map.tiles[y + b]![x + a]!.type !== type && fs.map.tiles[y + b]![x + a]!.type !== "wall") { fs.pos[p] = [x + a, y + b]; return [x, y]; }
    throw new Error("無い：" + type);
}

describe("floor（1マスずつ進む）", () =>
{
    it("最初は全員スタートにいて、動ける番", () =>
    {
        const fs = fresh(3);
        for (const p of fs.players) { expect(fs.step[p]).toBe("move"); expect(fs.pos[p]).toEqual(fs.map.start); }
        expect(fs.round).toBe(1);
    });
    it("動けるのは、上下左右の隣の通路だけ（斜め・踏んでいない2マス先・壁・地図の外は不可）", () =>
    {
        const fs = fresh(); const [sx, sy] = fs.map.start;
        const t = (x: number, y: number) => fs.map.tiles[y]?.[x];
        const walk = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => t(sx + a!, sy + b!) && t(sx + a!, sy + b!)!.type !== "wall");
        expect(walk.length).toBeGreaterThanOrEqual(1);
        expect(moves(fs, 0).length).toBe(walk.length);
        for (const [a, b] of walk) expect(canMove(fs, 0, sx + a!, sy + b!)).toBe(true);
        expect(canMove(fs, 0, sx + 1, sy - 1)).toBe(false);
        expect(canMove(fs, 0, sx + 2, sy)).toBe(false);
        expect(canMove(fs, 0, sx - 1, sy)).toBe(false);
        // 壁へは、隣でも動けない
        for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++) if (t(x, y)!.type === "wall") expect(canMove(fs, 0, x, y)).toBe(false);
    });
    it("動いたら、その番は動けない。済んだ人は wait", () =>
    {
        const fs = fresh(); const [sx, sy] = fs.map.start;
        expect(move(fs, 0, sx + 1, sy)).not.toBeNull();
        expect(fs.step[0]).not.toBe("move");
        expect(move(fs, 0, sx + 2, sy)).toBeNull();
        expect(moves(fs, 0)).toEqual([]);
    });
    it("マスに入ると、そのマスが見える（霧が晴れる）。他のマスは見えないまま", () =>
    {
        const fs = fresh(); const [sx, sy] = fs.map.start;
        expect(visible(fs, sx + 1, sy)).toBe("fog");
        const e = move(fs, 0, sx + 1, sy)!;
        expect(visible(fs, sx + 1, sy)).toBe(e.tile);
        expect(visible(fs, sx + 3, sy)).toBe("fog");
        expect(e.first).toBe(true);
    });
});

/** 横1列の道（左はしがスタート）に、指定の種類のマスを並べる。全部、もう踏んで片づいた所にする（テスト用） */
function corridor(types: TileType[]): FloorState
{
    const fs = fresh(2), n = types.length;
    const row = types.map(type => ({ type, seen: true, cleared: type !== "shop", trod: [0, 1] }));
    const wall = (): Tile[] => types.map(() => ({ type: "wall" as const, seen: false, cleared: false }));
    fs.map = { w: n, h: 3, start: [0, 1], boss: [-1, -1], tiles: [wall(), row, wall()] };
    fs.pos = { 0: [0, 1], 1: [0, 1] };
    return fs;
}

describe("floor（踏んだマスへ、飛ばして行く）", () =>
{
    const xs = (fs: FloorState): number[] => farMoves(fs, 0).map(m => m.at[0]);
    it("離れた踏んだマスへ、一度に行ける。続けて進める", () =>
    {
        const fs = corridor(["start", "empty", "fight", "shop", "empty"]);
        expect(xs(fs)).toEqual([2, 3, 4]);                                                  // 隣（1）は moves の分。商人は飛ばしてよい
        expect(move(fs, 0, 4, 1)!.event).toBe(false);
        expect(fs.pos[0]).toEqual([4, 1]); expect(fs.step[0]).toBe("move");
        expect(canMove(fs, 0, 0, 1)).toBe(true);
    });
    it("自分が踏んでいないマスと壁は、行き先にも、通り道にもできない（仲間だけが踏んだマスも同じ）", () =>
    {
        const fs = corridor(["start", "empty", "empty", "empty", "empty"]);
        fs.map.tiles[1]![3]!.trod = [1]; expect(xs(fs)).toEqual([2]); expect(farMoves(fs, 1).map(m => m.at[0])).toEqual([2, 3, 4]);
        delete fs.map.tiles[1]![1]!.trod; expect(xs(fs)).toEqual([]);
        fs.map.tiles[1]![1]!.trod = [0]; fs.map.tiles[1]![2]!.type = "wall"; expect(xs(fs)).toEqual([]);
    });
    it("曲がった先へも行ける。道がつながっていない踏んだマスへは行けない。1つ手前のマスも分かる", () =>
    {
        const fs = corridor(["start", "empty", "empty", "wall", "empty"]);
        fs.map.tiles[0]![2] = { type: "empty", seen: true, cleared: true, trod: [0, 1] };
        expect(farMoves(fs, 0)).toEqual([{ at: [2, 1], prev: [1, 1] }, { at: [2, 0], prev: [2, 1] }]);
        expect(canMove(fs, 0, 2, 0)).toBe(true); expect(canMove(fs, 0, 4, 1)).toBe(false);
    });
    it("片づいていないマスがふさいでいても、回り道があれば行ける", () =>
    {
        const fs = corridor(["start", "fight", "empty"]);
        fs.map.tiles[1]![1]!.cleared = false; expect(xs(fs)).toEqual([]);
        for (let x = 0; x < 3; x++) fs.map.tiles[0]![x] = { type: "empty", seen: true, cleared: true, trod: [0, 1] };
        expect(canMove(fs, 0, 2, 1)).toBe(true);
    });
    it("取っていない宝箱と、使っていない休憩所は飛び越えられる（仲間を運んでいるときも）。着いたときは、ふつうに入る", () =>
    {
        for (const type of ["chest", "rest"] as const)
        {
            const fs = corridor(["start", type, "empty", type]);
            for (const x of [1, 3]) fs.map.tiles[1]![x]!.cleared = false;
            expect(xs(fs)).toEqual([2, 3]);
            fs.carrying = { 0: 1 }; expect(xs(fs)).toEqual([2, 3]);
            expect(move(fs, 0, 3, 1)!.event).toBe(true); expect(farMoves(fs, 0)).toEqual([]);
        }
    });
    it("罠とイベントは、済むまで飛び越えられない（行き先にはできる）", () =>
    {
        for (const type of ["trap", "mystery"] as const)
        {
            const fs = corridor(["start", "empty", type, "empty"]), t = fs.map.tiles[1]![2]!;
            t.cleared = false; t.done = [1];
            expect(xs(fs)).toEqual([2]); expect(farMoves(fs, 1).map(m => m.at[0])).toEqual([2, 3]);
        }
    });
    it("戦闘とボスが残っているマスへは、離れた所からは入れない。隣からなら入れる", () =>
    {
        for (const type of ["fight", "boss"] as const)
        {
            const fs = corridor(["start", "empty", type, "empty"]);
            fs.map.tiles[1]![2]!.cleared = false;
            expect(xs(fs)).toEqual([]); expect(canMove(fs, 0, 2, 1)).toBe(false);
            move(fs, 0, 1, 1); expect(canMove(fs, 0, 2, 1)).toBe(true);
        }
    });
});

describe("floor（マスの中身）", () =>
{
    it("戦闘・宝箱・休憩・罠・ボスのマスは event になり、片づけると済みになる", () =>
    {
        for (const type of ["fight", "chest", "rest", "trap"] as const)
        {
            const fs = fresh(2, 5); const [x, y] = placeNext(fs, 0, type);
            const e = move(fs, 0, x, y)!;
            expect(e.tile).toBe(type); expect(e.event).toBe(true); expect(fs.step[0]).toBe("event");
            finishEvent(fs, 0);
            expect(fs.step[0]).toBe("wait");
            expect(isDoneFor(fs, x, y, 0)).toBe(true);
            // 戦闘は、みんなで共有（済み）。宝箱・休憩・罠は、取った本人だけが済み
            expect(fs.map.tiles[y]![x]!.cleared).toBe(type === "fight");
            expect(isDoneFor(fs, x, y, 1)).toBe(type === "fight");
        }
    });
    it("宝箱・休憩・罠は人ごとに取れる：1人が取っても、もう1人は取れる。同じ人は2回取れない", () =>
    {
        for (const type of ["chest", "rest", "trap"] as const)
        {
            const fs = fresh(2, 5); const [x, y] = placeNext(fs, 0, type); placeNext(fs, 1, type);
            const back1 = [...fs.pos[1]!] as [number, number];
            move(fs, 0, x, y); finishEvent(fs, 0);
            fs.pos[1] = back1; 
            const e1 = move(fs, 1, x, y)!;
            expect(e1.event).toBe(true);                                                // 2人目も、取れる
            finishEvent(fs, 1);
            expect(fs.map.tiles[y]![x]!.done).toEqual([0, 1]);
            // 取った人が、もう一度入っても、何も起きない
            fs.pos[0] = [...back1] as [number, number]; fs.step[0] = "move";
            expect(move(fs, 0, x, y)!.event).toBe(false);
        }
    });
    it("空のマスと、来たことのあるマスは、片づけることが無く、番が終わらない（続けて進める）", () =>
    {
        const fs = fresh(2, 5); const [x, y] = placeNext(fs, 0, "empty");
        const e = move(fs, 0, x, y)!;
        expect(e.event).toBe(false); expect(fs.step[0]).toBe("move"); expect(moves(fs, 0).length).toBeGreaterThan(0);
        // 済みになった戦闘のマスに、別の人が入っても何も起きない
        const fs2 = fresh(2, 5); const [fx, fy] = placeNext(fs2, 0, "fight"); placeNext(fs2, 1, "fight");
        move(fs2, 0, fx, fy); finishEvent(fs2, 0);
        fs2.pos[1] = [fx + (canMoveTo(fs2, fx + 1, fy) ? 1 : -1), fy]; fs2.step[1] = "move";
        const e2 = move(fs2, 1, fx, fy);
        expect(e2?.event).toBe(false);
    });
    it("引き返すと、マスは未済のまま、元の場所へ戻って wait", () =>
    {
        const fs = fresh(2, 5); const [x, y] = placeNext(fs, 0, "trap"); const back = [...fs.pos[0]!] as [number, number];
        move(fs, 0, x, y); retreat(fs, 0, back);
        expect(fs.pos[0]).toEqual(back); expect(fs.step[0]).toBe("wait"); expect(fs.map.tiles[y]![x]!.cleared).toBe(false);
    });
});

function canMoveTo(fs: FloorState, x: number, y: number): boolean { return !!fs.map.tiles[y]?.[x]; }

describe("floor（全員待ち・観戦）", () =>
{
    it("全員が済むまで次の一歩は始まらない。先に済んだ人は観戦できる", () =>
    {
        const fs = fresh(3); const [sx, sy] = fs.map.start;
        move(fs, 0, sx + 1, sy);
        // 0番が空マスで済んだ場合に備え、テストでは強制的に済みにする
        fs.step[0] = "wait";
        expect(nextRound(fs)).toBe(false);
        expect(spectators(fs)).toEqual([0]);
        fs.step[1] = "wait"; fs.step[2] = "wait";
        expect(allWaiting(fs)).toBe(true); expect(spectators(fs)).toEqual([]);
        expect(nextRound(fs)).toBe(true);
        expect(fs.round).toBe(2);
        for (const p of fs.players) expect(fs.step[p]).toBe("move");
    });
});

describe("floor（ボス）", () =>
{
    it("最初にボスのマスに入った人が、見つけた人になる", () =>
    {
        const fs = fresh(3, 8); const [x, y] = placeNext(fs, 1, "boss"); placeNext(fs, 2, "boss");
        move(fs, 1, x, y);
        expect(fs.bossFinder).toBe(1);
        move(fs, 2, x, y);
        expect(fs.bossFinder).toBe(1);
    });
    it("見つかったあと、仲間は戦いに途中参加できる（見つけた人本人や、イベント中の人は不可）", () =>
    {
        const fs = fresh(3, 8); const [x, y] = placeNext(fs, 1, "boss");
        expect(canJoinBoss(fs, 0)).toBe(false);          // まだ見つかっていない
        move(fs, 1, x, y);
        expect(canJoinBoss(fs, 1)).toBe(false);
        expect(canJoinBoss(fs, 0)).toBe(true);
        expect(joinBoss(fs, 0)).toBe(true);
        expect(fs.step[0]).toBe("event"); expect(fs.pos[0]).toEqual([x, y]);
        expect(joinBoss(fs, 0)).toBe(false);             // 二重に入れない
        fs.step[2] = "event";
        expect(canJoinBoss(fs, 2)).toBe(false);
    });
    it("ボスを倒すと階が終わり、全員が済みになる。次の一歩は始まらない", () =>
    {
        const fs = fresh(3, 8); const [x, y] = placeNext(fs, 1, "boss");
        move(fs, 1, x, y); joinBoss(fs, 0);
        finishBoss(fs);
        expect(fs.cleared).toBe(true);
        for (const p of fs.players) expect(fs.step[p]).toBe("wait");
        expect(nextRound(fs)).toBe(false);
        expect(moves(fs, 0)).toEqual([]);
    });
});

describe("floor（保存・通信）", () =>
{
    it("JSON にして戻しても同じ", () =>
    {
        const fs = fresh(3); const [sx, sy] = fs.map.start; move(fs, 0, sx + 1, sy);
        expect(JSON.parse(JSON.stringify(fs))).toEqual(fs);
    });
    it("通信で配る地図には、まだ見ていないマスの種類とボスの位置が入らない", () =>
    {
        const fs = fresh(3); const [fx, fy] = moves(fs, 0)[0]!; move(fs, 0, fx, fy);
        const v = publicView(fs);
        expect(v.map.boss).toEqual([-1, -1]);
        for (let y = 0; y < v.map.h; y++) for (let x = 0; x < v.map.w; x++)
            if (!v.map.tiles[y]![x]!.seen) expect(v.map.tiles[y]![x]!.type).toBe(fs.map.tiles[y]![x]!.type === "wall" || fs.map.tiles[y]![x]!.type === "rest" ? fs.map.tiles[y]![x]!.type : "empty");   // 壁と休憩所は、そのまま
        // 元は変わらない
        expect(fs.map.boss[0]).toBeGreaterThanOrEqual(0);
    });
    it("同じ種なら、同じ階になる", () => expect(fresh(4, 9)).toEqual(fresh(4, 9)));
});

describe("floor（見える範囲）", () =>
{
    it("最初に描くのは、スタートと、その隣の通路だけ。遠いマスは描かない", () =>
    {
        const fs = fresh(); const [sx, sy] = fs.map.start;
        let n = 0;
        for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++) if (shown(fs, x, y)) n++;
        const rests = fs.map.tiles.flat().filter(t => t.type === "rest" && !t.seen).length;     // 休憩所は、はじめから見える
        const restNear = moves(fs, 0).filter(([a, b]) => fs.map.tiles[b]![a]!.type === "rest").length;
        expect(n).toBe(1 + moves(fs, 0).length + rests - restNear);
        expect(shown(fs, sx, sy)).toBe(true);
        const far = [fs.map.boss[0], fs.map.boss[1]] as [number, number];
        expect(shown(fs, far[0], far[1])).toBe(false);
    });
    it("一度見えた隣は、離れても残る。中身は秘密のまま。仲間に配る地図でも同じ（#80）", () =>
    {
        for (let seed = 1; seed <= 20; seed++)
        {
            const rng = new Rng(seed), fs = fresh(2, seed), was = new Set<string>();
            for (let i = 0; i < 12; i++)
            {
                for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++) if (shown(fs, x, y)) was.add(x + "," + y);
                const [x, y] = rng.pick(moves(fs, 0)); move(fs, 0, x, y); fs.step[0] = "move"; markTrod(fs);
                const v = publicView(fs);
                for (const k of was)
                {
                    const [a, b] = k.split(",").map(Number) as [number, number];
                    expect(shown(fs, a, b)).toBe(true); expect(shown(v, a, b)).toBe(true); expect(visible(v, a, b)).toBe(visible(fs, a, b));
                    if (visible(fs, a, b) === "fog") expect(v.map.tiles[b]![a]!.type).toBe("empty");
                }
            }
        }
    });
    it("進むと、見たマスは残り、新しい隣が増える。壁は描かない", () =>
    {
        const fs = fresh(); const [fx, fy] = moves(fs, 0)[0]!; move(fs, 0, fx, fy);
        expect(shown(fs, fs.map.start[0], fs.map.start[1])).toBe(true);
        expect(shown(fs, fx, fy)).toBe(true);
        for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++) if (fs.map.tiles[y]![x]!.type === "wall") expect(shown(fs, x, y)).toBe(false);
    });
});
