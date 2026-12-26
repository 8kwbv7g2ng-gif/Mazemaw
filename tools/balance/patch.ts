// 数値を変えた場合の試算をするための道具。データのファイルは変えず、読み込んだあとの値だけを書き換える（試算の間だけ）。
import { readFileSync } from "node:fs";
import floors from "../../data/floors.json";
import enemies from "../../data/enemies.json";
import gear from "../../data/gear.json";
import pressure from "../../data/pressure.json";
import { CARD_DEFS, PASSIVES } from "../../src/core/index";

/** cards・passives は id ごとに、変える項目だけを書く。値が null の項目は消す。soloPct・bossPct・hitPct は、階ごとの倍率（％） */
export interface Patch
{
    cards?: Record<string, Record<string, unknown>>; passives?: Record<string, Record<string, number | null>>;
    soloHp?: number[]; soloHit?: number[]; bossHp?: number[]; bossHit?: number[]; group?: Partial<typeof enemies.group>; pressure?: Partial<typeof pressure>; player?: Partial<typeof floors.player>; hpBoss?: Record<string, number>; hpSolo?: Record<string, number>; bossRecover?: number;   // 人数ごとの体力の倍率（％）
    gear?: Record<string, Record<string, unknown>>; gearOnly?: string[];          // 武器・防具の数値を id ごとに変える／店に並ぶ武器・防具を、この id だけにする
}
type Spec = { max: number; pat: (number | string)[][] };
const pct = (n: number, p: number): number => (n > 0 ? Math.max(1, Math.round(n * p / 100)) : n);
const grow = (s: Spec, hp: number, hit: number): void => { s.max = pct(s.max, hp); for (const x of s.pat) x[0] = pct(x[0] as number, hit); };

export function applyPatch(p: Patch): void
{
    const put = (o: Record<string, unknown>, x: Record<string, unknown>): void => { for (const [k, v] of Object.entries(x)) if (v === null) delete o[k]; else o[k] = v; };
    for (const [id, x] of Object.entries(p.cards ?? {})) { const d = CARD_DEFS.find(c => c.id === id); if (!d) throw new Error("カードがない " + id); put(d as unknown as Record<string, unknown>, x); }
    for (const [id, x] of Object.entries(p.passives ?? {})) { const d = PASSIVES.find(c => c.id === id); if (!d) throw new Error("パッシブがない " + id); put(d.fx as Record<string, unknown>, x); }
    const wear = [gear.weapons, gear.armors] as { id: string }[][];
    for (const [id, x] of Object.entries(p.gear ?? {})) { const d = wear.flat().find(g => g.id === id); if (!d) throw new Error("装備がない " + id); put(d as unknown as Record<string, unknown>, x); }
    if (p.gearOnly) for (const l of wear) l.splice(0, l.length, ...l.filter(g => p.gearOnly?.includes(g.id)));
    floors.floors.forEach((f, i) =>
    {
        grow(f.solo as Spec, p.soloHp?.[i] ?? 100, p.soloHit?.[i] ?? 100); grow(f.boss as Spec, p.bossHp?.[i] ?? 100, p.bossHit?.[i] ?? 100);
        for (const s of (enemies.floors as Spec[][])[i] ?? []) grow(s, p.soloHp?.[i] ?? 100, p.soloHit?.[i] ?? 100);
    });
    Object.assign(enemies.group, p.group ?? {}); Object.assign(pressure, p.pressure ?? {}); Object.assign(floors.player, p.player ?? {}); Object.assign(floors.hpPercentByPlayers.boss, p.hpBoss ?? {}); Object.assign(floors.hpPercentByPlayers.solo, p.hpSolo ?? {}); if (p.bossRecover !== undefined) enemies.boss.recoverPercent = p.bossRecover;
}
export const readPatch = (file: string | undefined): Patch => (file ? JSON.parse(readFileSync(file, "utf8")) as Patch : {});
