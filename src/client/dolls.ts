// 人形（puppet.ts）で動く人の、絵と数字を読みこんで、動かせる形にする。
// ファイルは src/client/art/puppet/（作り方は Tools/puppet/README.md）。1人ぶんが大きいので、JS には入れず、要る人の分だけを読む
import index from "./art/puppet/index.json";
import { CASTS } from "./acts";
import { type Foe, type Moves, Puppet, type Sheet } from "./puppet";

/** id → 中身のしるし（Tools/puppet/bake.mjs が書く）。しるしを URL に付けて、作り直したときに、古い物が残らないようにする */
const INDEX = index as Record<string, string>;
const url = (id: string, end: string): string => "assets/puppet/" + id + end + "?v=" + INDEX[id];
/** 画面の側の呼び名と、動きの名前がちがう物 */
const NAMES: Record<string, string> = { cast: "magic" };

interface Kit { art: HTMLImageElement; sheet: Sheet; moves: Moves }
const kits = new Map<string, Kit | null>();                        // null＝読みこみ中
const failed = new Set<string>();
// 画面（WebGL）は1つだけ作って、みんなで使い回す。1人ずつ作ると、キャラを選ぶ画面で20人を見て回ったとき、ブラウザが持てる数（16くらい）を超えて、古い物から止められる
let canvas: HTMLCanvasElement | null = null, doll: Doll | null = null;

export const hasDoll = (id: string): boolean => id in CASTS && id in INDEX && !failed.has(id);

/** 絵と数字を読んでおく。done＝読めたとき（読めなかったときも）に呼ぶ */
export function loadDoll(id: string, done: () => void): void
{
    if (kits.has(id) || !hasDoll(id)) return;
    kits.set(id, null);
    const art = new Image(), json = async (end: string): Promise<unknown> => { const r = await fetch(url(id, end)); if (!r.ok) throw new Error(url(id, end)); return r.json(); };
    art.src = url(id, ".webp");
    Promise.all([art.decode(), json("_rig.json"), json("_moves.json")]).then(([, sheet, moves]) => { kits.set(id, { art, sheet: sheet as Sheet, moves: moves as Moves }); }, () => { failed.add(id); }).finally(done);
}

/** 1人ぶんの人形。id＝いまだれか */
export class Doll extends Puppet
{
    constructor(readonly id: string, cv: HTMLCanvasElement, kit: Kit) { super(cv, CASTS[id] as (typeof CASTS)[string], kit.sheet, kit.moves, kit.art); }
    override has(name: string): boolean { return super.has(NAMES[name] ?? name); }
    override play(name: string, foes: readonly Foe[] = []): void { super.play(NAMES[name] ?? name, foes); }
    /** 始めてから当たるまでの秒数。その動きが無ければ undefined */
    hit(name: string): number | undefined { return this.hits[NAMES[name] ?? name]; }
}

/** 人形を用意する。"wait"＝読みこみ中、null＝作れない（1枚の絵に切りかえる）。lost＝端末が、描画の資源を取り上げたとき */
export function dollOf(id: string, lost: () => void): Doll | "wait" | null
{
    if (!hasDoll(id)) return null;
    if (doll?.id === id) return doll;
    const kit = kits.get(id);
    if (!kit) return "wait";
    if (!canvas)
    {
        canvas = document.createElement("canvas");
        canvas.addEventListener("webglcontextlost", () => { for (const k of Object.keys(CASTS)) failed.add(k); doll = null; lost(); });
    }
    doll?.dispose(); doll = null;
    try { doll = new Doll(id, canvas, kit); } catch { failed.add(id); }
    return doll;
}
