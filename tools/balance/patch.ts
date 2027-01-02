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
    foes?: Record<string, { hp?: number; hit?: number; dmg?: number[]; trait?: Record<string, unknown> }>;      // 敵1体ずつ：体力・攻撃の割合（％）、行動ごとの攻撃の置きかえ（並びの順）、強みの数の置きかえ
    gear?: Record<string, Record<string, unknown>>; gearOnly?: string[];          // 武器・防具の数値を id ごとに変える／店に並ぶ武器・防具を、この id だけにする
}
type Hits = { dmg?: number; up?: number; upAll?: number; ok?: number; ng?: number };
type Spec = { id?: string; max: number; pat: unknown[][]; skill?: { min?: number }; trait?: Hits & { k: string; more?: Hits[]; alone?: Hits; big?: Hits }; parts?: string[] };
const pct = (n: number, p: number): number => (n > 0 ? Math.max(1, Math.round(n * p / 100)) : n);
const grow = (s: Spec, hp: number, hit: number): void =>
{
    s.max = pct(s.max, hp); for (const x of s.pat) x[0] = pct(x[0] as number, hit);
    if (hit === 100) return;
    if (s.skill?.min) s.skill.min = pct(s.skill.min, hit);                    // 強みで決まるダメージも、同じ割合で変える（天井の蝙蝠の up は、受けるダメージの％なので変えない）
    const t = s.trait, put = (o: Hits | undefined, ks: (keyof Hits)[]): void => { if (o) for (const k of ks) if (o[k] !== undefined) o[k] = pct(o[k] as number, hit); };
    if (!t) return;
    put(t, t.k === "perch" ? [] : ["dmg", "up", "upAll", "ok", "ng"]);
    for (const x of [...(t.more ?? []), t.alone, t.big]) put(x, ["dmg"]);
};
/** その階に出る敵みんな（ほかの敵から生まれる敵は、1階だけにいる） */
const bossIds = (enemies.bosses as unknown as Spec[][]).flat().flatMap(b => b.parts ?? []), extra = enemies.extra as unknown as Spec[];
const soloOf = (i: number): Spec[] => [...((enemies.floors as unknown as Spec[][])[i] ?? []), ...(i ? [] : extra.filter(e => !bossIds.includes(e.id as string)))];
const bossOfFloor = (i: number): Spec[] => [...((enemies.bosses as unknown as Spec[][])[i] ?? []), ...(i ? [] : extra.filter(e => bossIds.includes(e.id as string)))];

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
        for (const s of soloOf(i)) grow(s, p.soloHp?.[i] ?? 100, p.soloHit?.[i] ?? 100);
        for (const s of bossOfFloor(i)) grow(s, p.bossHp?.[i] ?? 100, p.bossHit?.[i] ?? 100);
    });
    for (const [id, x] of Object.entries(p.foes ?? {}))
    {
        const s = [0, 1, 2].flatMap(i => [...soloOf(i), ...bossOfFloor(i)]).find(e => e.id === id);
        if (!s) throw new Error("敵がない " + id);
        grow(s, x.hp ?? 100, x.hit ?? 100); if (x.trait) Object.assign(s.trait ?? {}, x.trait);
        x.dmg?.forEach((n, k) => { const a = s.pat[k]; if (a) a[0] = n; });
    }
    Object.assign(enemies.group, p.group ?? {}); Object.assign(pressure, p.pressure ?? {}); Object.assign(floors.player, p.player ?? {}); Object.assign(floors.hpPercentByPlayers.boss, p.hpBoss ?? {}); Object.assign(floors.hpPercentByPlayers.solo, p.hpSolo ?? {}); if (p.bossRecover !== undefined) enemies.boss.recoverPercent = p.bossRecover;
}
export const readPatch = (file: string | undefined): Patch => (file ? JSON.parse(readFileSync(file, "utf8")) as Patch : {});
