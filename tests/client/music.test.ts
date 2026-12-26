import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import lens from "../../src/client/music/lens.json";
import { levelOf, placeIn, trackOf, volumeOf } from "../../src/client/music";
import { START } from "../../src/client/settings";

describe("どの画面で、どの曲か", () =>
{
    it("遊び始める前と、終わったあとは、タイトルの曲", () =>
    {
        for (const s of ["title", "guide", "credits", "menu", "lobby", "chars", "end"]) expect(trackOf(s, false, false)).toBe("title");
    });
    it("見えている物（戦闘・店）に合わせる。ほかは地図の曲", () =>
    {
        expect(trackOf("battle", true, false)).toBe("battle");
        expect(trackOf("event", false, true)).toBe("shop");
        for (const s of ["map", "event", "passive", "floorclear", "result"]) expect(trackOf(s, false, false)).toBe("map");
    });
    it("仲間の戦いや店を観戦しているとき（自分の画面は地図）は、見ている場所の曲", () =>
    {
        expect(trackOf("map", true, false)).toBe("battle");
        expect(trackOf("map", false, true)).toBe("shop");
    });
});

describe("音の大きさと、曲の中の場所", () =>
{
    it("「全体の音」と「音楽」の、どちらかが 0 なら流れない。両方いっぱいで 1", () =>
    {
        expect(volumeOf({ ...START, master: 0 })).toBe(0);
        expect(volumeOf({ ...START, bgm: 0 })).toBe(0);
        expect(volumeOf({ ...START, master: 10, bgm: 10 })).toBe(1);
    });
    it("曲ごとの大きさは、その曲だけに効く。はじめは、戦いの曲がほかより小さい", () =>
    {
        const p = { ...START, bgmBattle: 0 };
        expect(levelOf(p, "battle")).toBe(0);
        for (const t of ["title", "map", "shop"] as const)
        {
            expect(levelOf(p, t)).toBe(1);
            expect(levelOf(START, "battle")).toBeLessThan(levelOf(START, t));
        }
    });
    it("終わりまで来たら、頭へ戻る", () =>
    {
        expect(placeIn(5, 30)).toBe(5);
        expect(placeIn(65, 30)).toBe(5);
        expect(placeIn(30, 30)).toBe(0);
    });
});

describe("曲のファイル", () =>
{
    it("長さの表（lens.json）と、曲の実際の長さが合っている（曲だけ差しかえると、つなぎ目で音が切れる）", () =>
    {
        for (const [name, len] of Object.entries(lens))
        {
            const sec = statSync("src/client/music/" + name + ".mp3").size / 14000;      // 1秒 112キロビット＝14000バイト
            expect(Math.abs(sec - (len + 0.5))).toBeLessThan(0.15);      // 前後の余りが 0.25 秒ずつ
        }
    });
});
