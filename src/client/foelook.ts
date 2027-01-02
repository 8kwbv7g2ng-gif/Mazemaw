// 戦いの状態から、敵の絵の見せ方（並ぶ順番・構え・かくす部品・次の番の動き）を決める。画面に頼らない計算だけなので、テストで確かめられる（tests/foelook.test.ts）。
// 絵そのもの（部品・動き）は foe.ts と foes.ts。部品の名前は tools/enemy/floor1.mjs・floor2.mjs の parts と合わせる。
import { actsOf, type Battle, foeCount, foeDef, foeHp, headsOf, hiddenNow, liveFoes, stepOf, type Trait, traitOf } from "../core";
import { FIELD } from "./skin";

/** 敵1体の、いまの見せ方。stance＝待っている間の構え、hide＝見せない部品、act＝次の番の動き（attack＝ふだんの攻撃、skill＝大技、act＝攻撃でない行動、away＝飛んで逃げる。何もしないなら空）、call＝帯に出す大技の名前、size＝絵の大きさ（1＝そのまま。省くと 1） */
export interface FoeLook { stance: string; hide: string[]; act: "" | "attack" | "skill" | "act" | "away"; call: string; size?: number }

/** 番号の付いた部品（base＋番号）のうち、from〜to 番 */
const parts = (base: string, from: number, to: number): string[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => base + (from + k));

/** 骨じゃんけんの手（グー・チョキ・パー）ごとに、見せない指 */
const HANDS = [["up1", "up2", "up34", "thumbOut"], ["fold12", "up34", "thumbOut"], ["fold12", "fold34", "thumb"]] as const;

/** 強みの状態で、見せない部品（眠っている間は目、消えた火、いなくなったねずみ、外れた錠 など） */
function hidden(b: Battle, i: number): string[]
{
    const f = foeHp(b, i), tr = traitOf(f), t = f.t ?? {}, dead = f.hp <= 0, n = tr?.n ?? 0;
    switch (tr?.k)
    {
        case "sleep": return dead || (t.sleep ?? tr.turns ?? 0) > 0 ? ["eyes"] : ["lids"];
        case "flames": return parts("fire", 1, dead ? n : n - (t.fire ?? n));                // こちらに近い火から消える
        case "eat": return parts("card", 1 + (f.ate?.length ?? 0), 2);                       // 口からはみ出したカードは、2枚まで見せる
        case "lock": return (t.lock ?? 0) >= 3 ? ["lock"] : [];
        case "swarm": return parts("rat", 1 + Math.max(1, headsOf(f)), n);                   // 列の後ろから減る。先頭の1匹は体（torso）なので、いつも残る
        case "fires": return parts("fire", 1 + (dead ? 0 : t.fire ?? 0), n);
        case "janken": return [...(HANDS[stepOf(b, i)] ?? HANDS[0])];                         // 次に出す手。勝ち方は、この手で決まる
        case "fluff": return parts("wool", 1 + (t.lv ?? 0), n);
        case "medic": return parts("vial", 1 + (t.lv ?? 0), n);
        case "antler": return parts("fire", 1 + (t.lv ?? 0), n);
        case "thief": return Object.values(t.loot ?? {}).some(x => x > 0) ? [] : ["coins"];   // ぬすむまでは、何もつかんでいない
        default: return [];
    }
}

/** 骨玉の大きさ。体力（ぶつけられたときのダメージ）が大きいほど、大きく見せる */
const sizeOf = (b: Battle, i: number): number => { const f = foeHp(b, i); return traitOf(f)?.k === "orb" ? FIELD.orb + (1 - FIELD.orb) * Math.min(1, Math.max(0, f.hp) / Math.max(1, f.max)) : 1; };

/** 敵 i の、いまの見せ方。けむりで行動が見えない番は、構えで分かってしまわないように、ふつうの立ち姿にする */
export function lookOf(b: Battle, i: number): FoeLook
{
    const f = foeHp(b, i), k = traitOf(f)?.k, acts = f.hp > 0 ? actsOf(b, i) : [], big = acts.find(a => a.big), secret = hiddenNow(b), size = sizeOf(b, i);
    const asleep = k === "sleep" && (f.t?.sleep ?? 0) > 0, wide = acts.some(a => a.do === "open");
    const slump = (k === "janken" || k === "charge" || k === "beat" || (k === "march" && liveFoes(b).length === 1)) && acts.length > 0 && acts.every(a => a.rest);      // じゃんけんに負けた・ころんだ・指揮の休み・かつぎ手がいなくなった棺：いまが攻めどきだと、形で分かるように
    return {
        hide: hidden(b, i), call: big?.name ?? "",
        stance: asleep ? "sleep" : secret ? "idle" : big ? "ready" : wide ? "wide" : slump ? "slump" : "idle",
        act: big ? "skill" : acts.some(a => a.do === "flee") ? "away" : acts.some(a => a.dmg > 0) ? "attack" : acts.some(a => !a.rest) ? "act" : "",
        ...(size !== 1 ? { size } : {}),
    };
}

export const kindOf = (b: Battle, i: number): Trait["k"] | undefined => traitOf(foeHp(b, i))?.k;
/** とむらいの行列（棺が、まだかつがれている間） */
export const isMarch = (b: Battle): boolean => b.kind === "boss" && kindOf(b, 0) === "march";
/** 左（人の側）に立たせる順番。通せんぼする敵がいちばん手前、次が、道具を選ばせる敵（選ぶボタンが、すぐ左に出る） */
const FRONT: Partial<Record<Trait["k"], number>> = { wall: 0, choice: 1 };
/**
 * 画面に出す敵の番号（左から。描く順番も同じ）。くっついていなくなった敵は除く。出てきた敵（骨玉・小さなきのこ・小骨）は、出した敵のすぐ左に立たせる。
 * 行列は、棺を、かつぎ手より手前に描く。棺の主が起きたあとは、倒れたかつぎ手を出さない（主と重なるため）
 */
export function shownFoes(b: Battle): number[]
{
    const all = Array.from({ length: foeCount(b) }, (_, i) => i).filter(i => !foeHp(b, i).gone), bearer = (i: number): boolean => kindOf(b, i) === "bearer";
    if (isMarch(b)) return [...all.filter(i => i > 0), 0];
    if (b.kind === "boss") return all.filter(i => foeHp(b, i).hp > 0 || !bearer(i));
    const child = (i: number): boolean => foeHp(b, i).t?.minion === true, from = (i: number): number[] => all.filter(j => !child(j) && foeDef(foeHp(b, j).id)?.trait?.to === foeHp(b, i).id);
    const parent = (i: number): number | undefined => from(i).find(j => foeHp(b, j).hp > 0) ?? from(i)[0], own = (i: number): boolean => !child(i) || parent(i) === undefined;      // 同じ敵が2体いるときは、生きているほうの前に
    const rank = (i: number): number => { const k = kindOf(b, i); return (k && FRONT[k]) ?? 2; }, line = all.filter(own).sort((x, y) => rank(x) - rank(y) || x - y);
    return line.flatMap(i => [...all.filter(j => !own(j) && parent(j) === i), i]);
}
