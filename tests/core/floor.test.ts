import { describe, expect, it } from "vitest";
import { Rng, allWaiting, canJoinBoss, canMove, finishBoss, finishEvent, joinBoss, move, moves, newFloorState, nextRound, publicView, retreat, spectators, visible, FloorState } from "../../src/core";

const fresh = (players = 2, seed = 3): FloorState => newFloorState(new Rng(seed), players);

/** 指定の種類のマスの隣へ、人を置く（テスト用）。そのマスの座標を返す */
function placeNext(fs: FloorState, p: number, type: string): [number, number]
{
    for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++)
        if (fs.map.tiles[y]![x]!.type === type)
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
                if (fs.map.tiles[y + b]?.[x + a] && fs.map.tiles[y + b]![x + a]!.type !== type) { fs.pos[p] = [x + a, y + b]; return [x, y]; }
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
    it("動けるのは、上下左右の隣のマスだけ（斜め・2マス先・地図の外は不可）", () =>
    {
        const fs = fresh(); const [sx, sy] = fs.map.start;
        expect(canMove(fs, 0, sx + 1, sy)).toBe(true);
        expect(canMove(fs, 0, sx, sy - 1)).toBe(true);
        expect(canMove(fs, 0, sx + 1, sy - 1)).toBe(false);
        expect(canMove(fs, 0, sx + 2, sy)).toBe(false);
        expect(canMove(fs, 0, sx - 1, sy)).toBe(false);
        expect(moves(fs, 0).length).toBe(2);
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
            expect(fs.step[0]).toBe("wait"); expect(fs.map.tiles[y]![x]!.cleared).toBe(true);
        }
    });
    it("空のマスと、来たことのあるマスは、片づけることが無く、そのまま wait", () =>
    {
        const fs = fresh(2, 5); const [x, y] = placeNext(fs, 0, "empty");
        const e = move(fs, 0, x, y)!;
        expect(e.event).toBe(false); expect(fs.step[0]).toBe("wait");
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
        const fs = fresh(3); const [sx, sy] = fs.map.start; move(fs, 0, sx + 1, sy);
        const v = publicView(fs);
        expect(v.map.boss).toEqual([-1, -1]);
        for (let y = 0; y < v.map.h; y++) for (let x = 0; x < v.map.w; x++)
            if (!v.map.tiles[y]![x]!.seen) expect(v.map.tiles[y]![x]!.type).toBe("empty");
        // 元は変わらない
        expect(fs.map.boss[0]).toBeGreaterThanOrEqual(0);
    });
    it("同じ種なら、同じ階になる", () => expect(fresh(4, 9)).toEqual(fresh(4, 9)));
});
