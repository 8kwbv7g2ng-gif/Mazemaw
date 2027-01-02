// 人形で動く20人（src/client/acts）の、絵・部品の表・動きの表（src/client/art/puppet。Tools/puppet の道具が作る）が、そろっているか
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../data/characters.json";
import index from "../src/client/art/puppet/index.json";

interface Sheet { parts: { n: string }[] }
interface Move { len: number; hit?: number; at?: number[]; take?: number; down?: number; every?: number; loop?: number; tracks: Record<string, number[]> }
interface Moves { id: string; rest: Record<string, number>; moves: Record<string, Move> }
interface Cast { parts: [string, unknown][]; acts: Record<string, unknown> }

const dir = new URL("../src/client/art/puppet/", import.meta.url), marks = index as Record<string, string>, ids = data.characters.map(c => c.id);
const json = (name: string): unknown => JSON.parse(readFileSync(new URL(name, dir), "utf-8"));
// 付け方の一覧は、画面（WebGL）を使うファイルの型につながっていて、tests の型の点検（画面なし）では読めないので、場所を文字にして読む
const acts = new URL("../src/client/acts/index.ts", import.meta.url).pathname, { CASTS } = await import(/* @vite-ignore */ acts) as { CASTS: Record<string, Cast> };
const all = ids.map(id => ({ id, cast: CASTS[id] as Cast, sheet: json(id + "_rig.json") as Sheet, table: json(id + "_moves.json") as Moves }));
/** 構えに戻ったかを見る所：腰・胸・頭・手首・足首（ひじ・ひざは、ここから決まる。持ち物は、さやに納めた刀のように、手を離れる物がある） */
const BODY = ["hx", "hy", "pa", "ca", "ha", "Rwx", "Rwy", "Lwx", "Lwy", "fRax", "fRay", "fLax", "fLay"];
/** 角度の数字は、1周ちがっても同じ向き */
const apart = (key: string, a: number, b: number): number => { const d = Math.abs(a - b); return /a$/.test(key) ? Math.min(d % 360, 360 - d % 360) : d; };

describe("人形で動く20人の、絵と動きの表", () =>
{
    it("20人ぜんぶに、部品の付け方・絵・動きがある", () =>
    {
        expect(Object.keys(CASTS).sort()).toEqual([...ids].sort()); expect(Object.keys(marks).sort()).toEqual([...ids].sort());
        for (const { id, table } of all) expect(table.id).toBe(id);
    });
    it("中身のしるし（index.json）が、いまの絵と数字に合っている（ちがうと、ブラウザに古い絵が残る。Tools/puppet/bake.mjs を流し忘れている）", () =>
    {
        for (const id of ids)
        {
            const h = createHash("md5");
            for (const end of [".webp", "_rig.json", "_moves.json"]) h.update(readFileSync(new URL(id + end, dir)));
            expect(h.digest("hex").slice(0, 8), id).toBe(marks[id]);
        }
    });
    it("付け方に書いた部品は、その人の絵にある。絵の部品の名前は、重ならない", () =>
    {
        for (const { id, cast, sheet } of all)
        {
            const names = sheet.parts.map(p => p.n);
            expect(new Set(names).size, id).toBe(names.length);
            for (const [name] of cast.parts) expect(names, id).toContain(name);
        }
    });
    it("7つの動き（攻撃・魔法・防ぐ・ダメージ・待機・特技・蘇生）がそろっている。マリンの特技は、獣の3種類と、番の終わりに来る獣（herd）", () =>
    {
        for (const { id, cast, table } of all)
        {
            const names = ["attack", "damage", "guard", "idle", "magic", "revive", ...(id === "marin" ? ["special1", "special2", "special3", "herd"] : ["special"])];
            expect(Object.keys(table.moves).sort(), id).toEqual([...names].sort());
            for (const n of Object.keys(cast.acts)) expect(names, id).toContain(n);      // 光を書いた動きの名前が、表にある（書きまちがえると、光が出ないまま気づけない）
        }
    });
    it("どの動きも、構えから始まって構えへ戻る。こまの番号（1/120秒）は順に並び、動きの長さの中に収まる", () =>
    {
        for (const { id, table } of all) for (const [name, m] of Object.entries(table.moves)) for (const [key, t] of Object.entries(m.tracks))
        {
            const at = id + " の " + name + " の " + key, times = t.filter((_, i) => i % 2 === 0), rest = table.rest[key], first = t[1] as number, last = t[t.length - 1] as number;
            expect(times, at).toEqual([...new Set(times)].sort((a, b) => a - b)); expect(times[times.length - 1], at).toBeLessThanOrEqual(m.len * 120 + 1);
            if (m.loop) expect(apart(key, first, last), at).toBeLessThan(1.5);                    // くり返す待機は、終わりと始めが同じ
            else if (rest !== undefined && BODY.includes(key)) { expect(apart(key, first, rest), at).toBeLessThan(1.5); expect(apart(key, last, rest), at).toBeLessThan(1.5); }
        }
    });
    it("待機は、ときどきする（every）か、ずっとくり返す（loop）かの、どちらか。どちらも無いと、ゲームでは息をするだけで、動かない", () =>
    {
        for (const { id, table } of all)
        {
            const m = table.moves.idle as Move;
            expect(!!m.every !== !!m.loop, id).toBe(true);
            if (m.every) expect(m.every, id).toBeGreaterThan(4);      // 人形を作るとき、布を落ち着かせる4秒（puppet.ts）より長い
        }
    });
    it("押してから当たるまでが長すぎない。攻撃は0.35秒まで（重い2人は0.46秒、つえを高く上げるユノは0.56秒。ユーザーの希望）", () =>
    {
        const slow: Record<string, number> = { noa: 0.46, zanku: 0.46, yuno: 0.56 };
        for (const { id, table: { moves } } of all)
        {
            expect(moves.attack?.hit, id).toBeGreaterThan(0); expect(moves.attack?.hit, id).toBeLessThanOrEqual(slow[id] ?? 0.35);
            expect(moves.magic?.hit, id).toBeLessThanOrEqual(0.9);
            for (const [name, m] of Object.entries(moves)) if (name.startsWith("special")) { expect(m.hit, id).toBeGreaterThan(0); expect(m.hit, id).toBeLessThanOrEqual(1.8); expect(m.len, id).toBeLessThan(3.6); }
        }
    });
    it("敵の攻撃に合わせるための印がある：防ぐ所（at）、蘇生の動きの、やられる瞬間（take）と、倒れきる所（down）", () =>
    {
        for (const { id, table: { moves } } of all)
        {
            expect(moves.guard?.at, id).toHaveLength(2); expect(moves.damage?.hit, id).toBeGreaterThan(0);
            const { take = 0, down = 0, len = 0 } = moves.revive ?? {};
            expect(take, id).toBeGreaterThan(0); expect(down, id).toBeGreaterThan(take); expect(down, id).toBeLessThan(len);
        }
    });
});
