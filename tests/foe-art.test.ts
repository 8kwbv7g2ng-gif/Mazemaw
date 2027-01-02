// 敵のデータ（data/enemies.json）と、部品に分けた絵（src/client/art/foe。tools/make-enemies.mjs が作る）と、動きの表（src/client/foes.ts・foe-moves*.ts）が、そろっているか
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allFoeDefs, foeDef, type FoeDef } from "../src/core";
import { type FoeMotion, landsAt, motionsOf, styleOf } from "../src/client/foes";
import { MORE1 } from "../src/client/foe-moves1";
import { MORE2 } from "../src/client/foe-moves2";

interface Art { name: string; k: number; box: number[]; ground: number[]; parts: { n: string; up: number; at: number[]; end?: number[]; w: number; h: number }[] }
const dir = new URL("../src/client/art/foe/", import.meta.url);
const K = 2.5;                                     // 本番の絵の、舞台の1あたりの画素数（tools/make-enemies.mjs の SCALE）。試し描きの粗い絵が残っていないか
const artOf = (id: string): Art => JSON.parse(readFileSync(new URL(id + ".json", dir), "utf-8")) as Art;
/** 動きに書いてある部品の名前。遅れ（lag）は、共通の一覧を使い回すので見ない */
const partsOf = (m: FoeMotion): string[] => [...m.keys.flatMap(k => Object.keys(k.p)), ...Object.keys(m.base ?? {}), ...Object.keys(m.loose ?? {})];
/** 大技のある敵。かがり火の巨像の大技は、強み（火がそろったとき）のほうに書いてある */
const hasSkill = (e: FoeDef): boolean => e.skill !== undefined || e.trait?.big !== undefined;
const does = (e: FoeDef, k?: string): boolean => e.pat.some(p => k ? p[2]?.do === k : p[2]?.do !== undefined || (p[0] === 0 && p[2] !== undefined));

describe("敵の絵", () =>
{
    const all = allFoeDefs(), own = all.filter(e => !e.art);      // own＝自分の絵がある敵（小こけ玉は、こけ玉の絵を借りる）
    it("どの敵にも、名前の合う絵と、部品の表がある。絵は、本番の細かさで描いてある", () =>
    {
        for (const e of own)
        {
            expect(existsSync(new URL(e.id + ".webp", dir)), e.name).toBe(true);
            expect(artOf(e.id).name).toBe(e.name); expect(artOf(e.id).k, e.name).toBe(K);
        }
        for (const e of all) if (e.art) { expect(foeDef(e.art)?.art, e.name).toBeUndefined(); expect(e.scale, e.name).toBeGreaterThan(0); }
    });
    it("動きを付けるための形：部品の名前が重ならず、親をたどると根元に着く。頭と腕は、体（torso）から出ている", () =>
    {
        for (const e of own)
        {
            const a = artOf(e.id), names = a.parts.map(p => p.n);
            expect(names.length, e.name).toBeGreaterThanOrEqual(2); expect(new Set(names).size, e.name).toBe(names.length); expect(names, e.name).toContain("torso");
            for (const p of a.parts)
            {
                let i = a.parts.indexOf(p), n = 0;
                while ((a.parts[i]?.up ?? -1) >= 0 && n++ < 20) i = a.parts[i]!.up;
                expect(a.parts[i]!.up, e.name + " の " + p.n).toBe(-1);
                if (/^(head|arm|fore|item|grip|thigh|shin|wing)/.test(p.n)) expect(a.parts[i]!.n, e.name + " の " + p.n).toBe("torso");      // 共通の動きは、体を動かせば頭と腕も付いてくる、として書いてある
            }
        }
    });
    it("どの敵にも4つの動きがある。攻撃は0.35秒以内に当たり、立ち姿へ戻る。倒れたら、戻らない", () =>
    {
        for (const e of all)
        {
            const m = motionsOf(e.id);
            for (const n of ["idle", "attack", "hurt", "down"])
            {
                const k = m[n]!.keys, times = k.map(x => x.t);
                expect(times, e.name + " の " + n).toEqual([...times].sort((a, b) => a - b)); expect(times.at(-1)).toBe(m[n]!.len);
                expect(Object.keys(k.at(-1)!.p).length + Object.keys(m[n]!.loose ?? {}).length > 0, e.name + " の " + n).toBe(n === "down");
            }
            expect(m.idle!.loop).toBe(true); expect(m.down!.stay).toBe(true);
            expect(m.attack!.hit).toBeGreaterThan(0); expect(m.attack!.hit).toBeLessThanOrEqual(0.35);
        }
    });
    it("倒れる動きには、体が床に着く秒がある（その瞬間に、音を鳴らす）。床に落ちずに消える白い息だけは、無い", () =>
    {
        expect(all.filter(e => landsAt(motionsOf(e.id).down) === undefined).map(e => e.name)).toEqual(["白い息"]);
        for (const e of all) expect(landsAt(motionsOf(e.id).down) ?? 0, e.name).toBeLessThan(motionsOf(e.id).down!.len);
    });
    it("大技・ためる構え・倒れ方は、1体ずつ専用。大技は0.4〜0.9秒で当たり、光を出して、立ち姿へ戻る", () =>
    {
        const big = all.filter(hasSkill), moves = big.map(e => motionsOf(e.id));
        for (const n of ["ready", "skill"]) expect(new Set(moves.map(m => JSON.stringify(m[n]))).size, n).toBe(big.length);
        expect(new Set(all.map(e => JSON.stringify(motionsOf(e.id).down))).size).toBe(all.length);
        big.forEach((e, i) =>
        {
            const { ready, skill } = moves[i]!, last = skill!.keys.at(-1)!;
            expect(ready!.loop, e.name).toBe(true); expect(ready!.keys.at(-1)!.p, e.name).toEqual(ready!.base);      // くり返しの、終わりと始めが同じ
            expect(skill!.base, e.name).toEqual(ready!.base);                                                      // 構えから、そのまま技へつながる
            expect(skill!.hit, e.name).toBeGreaterThanOrEqual(0.4); expect(skill!.hit, e.name).toBeLessThanOrEqual(0.9);
            expect(last.p, e.name).toEqual({}); expect(last.t).toBe(skill!.len); expect(skill!.fx!.length, e.name).toBeGreaterThan(0);
            const times = skill!.keys.map(k => k.t); expect(times, e.name).toEqual([...times].sort((a, b) => a - b));
        });
    });
    it("強みに合わせた動きがある：攻撃でない行動（act）・口を開けて待つ（wide）・眠る（sleep）・力が抜ける（slump）・飛んで逃げる（away）", () =>
    {
        for (const e of all)
        {
            const m = motionsOf(e.id);
            if (does(e)) { expect(m.act!.keys.at(-1)!.p, e.name).toEqual({}); expect(m.act!.hit, e.name).toBeUndefined(); }
            expect(m.wide !== undefined, e.name).toBe(does(e, "open")); expect(m.sleep !== undefined, e.name).toBe(e.trait?.k === "sleep");
            expect(m.slump !== undefined, e.name).toBe(["janken", "charge", "beat", "march"].includes(e.trait?.k ?? "")); expect(m.away !== undefined, e.name).toBe(e.trait?.k === "thief"); if (m.away) expect(m.away.stay, e.name).toBe(true);
            for (const n of ["wide", "sleep", "slump"]) if (m[n]) { expect(m[n]!.loop, e.name).toBe(true); expect(m[n]!.keys.at(-1)!.p, e.name).toEqual(m[n]!.base); }
        }
    });
    it("専用の動きに書いた部品の名前は、その敵の絵にある（書きまちがえると、動かないまま気づけない）", () =>
    {
        for (const e of all)
        {
            const names = artOf(e.art ?? e.id).parts.map(p => p.n), m = motionsOf(e.id), style = styleOf(e.id), known = new Set(["root", ...names, ...style.feet.map(f => f[2]), ...style.pins.map(p => p[1])]);
            for (const n of ["ready", "skill", "down", "wide", "sleep", "slump", "downLow", "away"]) if (m[n]) for (const part of partsOf(m[n]!)) expect(known.has(part), e.name + " の " + n + "：" + part).toBe(true);
            if ((MORE1[e.id] ?? MORE2[e.id])?.act) for (const part of partsOf(m.act!)) expect(known.has(part), e.name + " の act：" + part).toBe(true);      // 専用でない act は、体の形ごとに使い回すので見ない
            for (const part of style.hide ?? []) expect(names, e.name).toContain(part);
        }
    });
    it("強みで出し入れする部品（まぶた・火・食べたカード・錠・ねずみ・わた・薬・コイン・じゃんけんの指）が、数の分だけ、絵にある", () =>
    {
        for (const e of all)
        {
            const names = artOf(e.art ?? e.id).parts.map(p => p.n), t = e.trait, n = t?.n ?? 0, of = (base: string, from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, k) => base + (from + k));
            const need = t?.k === "sleep" ? ["eyes", "lids"] : t?.k === "flames" || t?.k === "fires" ? of("fire", 1, n) : t?.k === "eat" ? of("card", 1, 2) : t?.k === "lock" ? ["lock"] : t?.k === "swarm" ? of("rat", 2, n)
                : t?.k === "fluff" ? of("wool", 1, n) : t?.k === "medic" ? of("vial", 1, n) : t?.k === "antler" ? of("fire", 1, n) : t?.k === "thief" ? ["coins"] : t?.k === "janken" ? ["up1", "up2", "up34", "fold12", "fold34", "thumb", "thumbOut"] : [];
            for (const part of need) expect(names, e.name).toContain(part);
        }
    });
    it("床に着けておく足は、どの敵も、ももとすねの部品がつながっている", () =>
    {
        for (const e of own)
        {
            const a = artOf(e.id), at = (n: string): number => a.parts.findIndex(p => p.n === n);
            for (const [up, low] of styleOf(e.id).feet) if (at(up) >= 0 && at(low) >= 0) { expect(a.parts[at(low)]!.up, e.name + " の " + low).toBe(at(up)); expect(a.parts[at(low)]!.end, e.name + " の " + low).toHaveLength(2); }
        }
    });
});
