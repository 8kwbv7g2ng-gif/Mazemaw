// 効果音の表（src/client/cues.ts）と、音のファイル（src/client/sfx。tools/make-sfx.py が作る）が、20人の動きの表と合っているか
import { readdirSync, readFileSync, statSync } from "node:fs";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import data from "../../data/characters.json";
import { CUES, herdCues, ringsFor, ringsOf, seVolume, skipOf, SOUNDS, soundsOf, split } from "../../src/client/cues";
import { START } from "../../src/client/settings";

interface Move { len: number; hit?: number; take?: number; down?: number }
const ids = data.characters.map(c => c.id), dir = "src/client/sfx/", names = Object.keys(SOUNDS).sort();
const moves = Object.fromEntries(ids.map(id => [id, (JSON.parse(readFileSync("src/client/art/puppet/" + id + "_moves.json", "utf-8")) as { moves: Record<string, Move> }).moves])) as Record<string, Record<string, Move>>;
const each = ids.flatMap(id => Object.entries(CUES[id] ?? {}).map(([move, cues]) => ({ who: id + " " + move, move, cues, m: moves[id]?.[move] as Move })));

describe("効果音のファイル", () =>
{
    it("表（sfx.json）にある音が、ぜんぶあって、余分な物は無い", () => expect(readdirSync(dir).filter(f => f.endsWith(".mp3")).map(f => f.slice(0, -4)).sort()).toEqual(names));
    it("中身のしるし（v）が、いまの音に合っている（ちがうと、ブラウザに古い音が残る。tools/make-sfx.py を流し忘れている）", () =>
    {
        for (const [name, s] of Object.entries(SOUNDS)) expect(crc32(readFileSync(dir + name + ".mp3")).toString(16).padStart(8, "0"), name).toBe(s.v);
    });
    it("軽い（1つ20KBまで、全部で750KBまで）", () =>
    {
        const size = names.map(n => statSync(dir + n + ".mp3").size);
        expect(Math.max(...size)).toBeLessThan(20000); expect(size.reduce((a, b) => a + b, 0)).toBeLessThan(750000);
    });
    it("動きに合わせる所は、音の頭より後ろで、音の中にある", () => { for (const [name, s] of Object.entries(SOUNDS)) { expect(s.at, name).toBeGreaterThanOrEqual(Math.floor(s.first * 1000) / 1000); expect(s.at, name).toBeLessThan(s.len); } });
    it("使っていない音は無い", () => expect(Array.from(new Set(ids.flatMap(soundsOf))).sort()).toEqual(names));
});

describe("20人の動きの、音の表", () =>
{
    it("20人ぜんぶの、攻撃・魔法・防ぐ・ダメージ・特技・蘇生に音がある。待機には付けない。動きの表に無い名前は無い", () =>
    {
        expect(Object.keys(CUES).sort()).toEqual([...ids].sort());
        for (const id of ids) expect(Object.keys(CUES[id] ?? {}).sort(), id).toEqual(Object.keys(moves[id] ?? {}).filter(k => k !== "idle" && k !== "herd").sort());
    });
    it("どの音も、動きの間に鳴る。大きさと高さは、ほどほど", () =>
    {
        for (const { who, cues, m } of each) for (const [sec, name, vol = 1, rate = 1] of cues)
        {
            expect(sec, who + " " + name).toBeGreaterThan(0); expect(sec, who + " " + name).toBeLessThan(m.len);
            expect(vol, who + " " + name).toBeGreaterThanOrEqual(0.3); expect(vol, who + " " + name).toBeLessThanOrEqual(1.3);
            expect(rate, who + " " + name).toBeGreaterThanOrEqual(0.6); expect(rate, who + " " + name).toBeLessThanOrEqual(1.5);
        }
    });
    it("当たる瞬間（攻撃・魔法・特技）、受ける瞬間（防ぐ・ダメージ）に、音がある", () =>
    {
        for (const { who, cues, m } of each) if (m.hit !== undefined) expect(Math.min(...cues.map(c => Math.abs(c[0] - (m.hit as number)))), who).toBeLessThan(0.04);
        for (const { who, cues, m } of each) if (m.take) expect(Math.min(...cues.map(c => Math.abs(c[0] - (m.take as number)))), who + "（受ける）").toBeLessThan(0.06);
    });
    it("蘇生は、倒れるときと、起き上がるときの両方に音がある", () =>
    {
        for (const { who, move, cues, m } of each) if (move === "revive") { expect(cues.some(c => c[0] < (m.down ?? 0)), who).toBe(true); expect(cues.some(c => c[0] > (m.down ?? 0) + 0.2), who).toBe(true); }
    });
    it("防ぐ・ダメージは、全員同じ1つの音。倒れるときの音も同じ。足音は無い", () =>
    {
        const strip = (cues: readonly (readonly unknown[])[]): string => JSON.stringify(cues.map(c => c.slice(1)));
        for (const id of ids)
        {
            const guard = CUES[id]?.guard ?? [], damage = CUES[id]?.damage ?? [];
            expect(strip(guard), id).toBe(strip([[0, "guard"]])); expect(guard[0]?.[0], id).toBe(moves[id]?.guard?.hit);
            expect(damage, id).toEqual(CUES.kiri?.damage); expect(CUES[id]?.revive?.[0], id).toEqual(damage[0]);
        }
        expect(names).not.toContain("step");
    });
    it("マリンの獣は、来た順に、当たる瞬間に鳴る", () =>
    {
        const cues = herdCues([{ kind: "wolf", sec: 0.62 }, { kind: "hawk", sec: 0.9 }, { kind: "bear", sec: 1.2 }]);
        for (const sec of [0.62, 0.9, 1.2]) expect(cues.some(c => c[0] === sec)).toBe(true);
        expect(ringsFor("marin", "herd", [{ kind: "bear", sec: 1 }]).map(r => r.name)).toEqual(["bear", "slam"]);
    });
});

describe("鳴らす時間の計算", () =>
{
    it("音のいちばん大きい所が、書いた秒に来るように、その分だけ早く鳴らし始める。高くした音は、早く山が来る分だけ、遅く始める", () =>
    {
        const lead = SOUNDS.flame.at - SOUNDS.flame.first, [a, b] = ringsOf([[1, "flame"], [1, "flame", 1, 2]]);
        expect(a?.start).toBeCloseTo(1 - lead); expect(b?.start).toBeCloseTo(1 - lead / 2);
    });
    it("少し先の音まで鳴らし、残りは取っておく。倒れて止まっている間は、その先の音を鳴らさない", () =>
    {
        const rings = ringsOf([[0.5, "wood"], [1.2, "fall"], [2, "wood"]]), names = (q: readonly { at: number }[]): number[] => q.map(r => r.at);
        expect(names(split(rings, 0.45, 0.07, Infinity).due)).toEqual([0.5]); expect(names(split(rings, 0.45, 0.07, Infinity).later)).toEqual([1.2, 2]);
        expect(names(split(rings, 1.19, 0.07, 1.1).due)).toEqual([0.5]);      // 1.1 秒で止まっている
    });
    it("始めるのが遅れたら、頭をとばして、いちばん大きい所を合わせる。そこも過ぎていたら、大きい所から鳴らす", () =>
    {
        const [r] = ringsOf([[1, "flame"]]), q = r as NonNullable<typeof r>, lead = q.at - q.start;
        expect(skipOf(q, q.start - 0.05)).toBe(0); expect(skipOf(q, q.start + 0.03)).toBeCloseTo(0.03); expect(skipOf(q, q.at + 0.2)).toBeCloseTo(lead);
    });
    it("大きさは「全体の音」×「効果音」", () => { expect(seVolume(START)).toBeCloseTo(0.64); expect(seVolume({ ...START, se: 0 })).toBe(0); expect(seVolume({ ...START, master: 10, se: 10 })).toBe(1); });
});
