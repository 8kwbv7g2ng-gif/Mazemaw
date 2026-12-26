// 戦いの状態から、敵の絵の見せ方（構え・かくす部品・次の番の動き）を決める。画面に頼らない計算だけなので、テストで確かめられる（tests/foelook.test.ts）。
// 絵そのもの（部品・動き）は foe.ts と foes.ts。部品の名前は tools/enemy/floor1.mjs の parts と合わせる。
import { actsOf, type Battle, type Foe, foeHp, headsOf, hiddenNow, traitOf } from "../core";

/** 敵1体の、いまの見せ方。stance＝待っている間の構え、hide＝見せない部品、act＝次の番の動き（attack＝ふだんの攻撃、skill＝大技、act＝攻撃でない行動。何もしないなら空）、call＝帯に出す大技の名前 */
export interface FoeLook { stance: string; hide: string[]; act: "" | "attack" | "skill" | "act"; call: string }

/** 番号の付いた部品（base＋番号）のうち、from〜to 番 */
const parts = (base: string, from: number, to: number): string[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => base + (from + k));

/** 強みの状態で、見せない部品（眠っている間は目、消えた火、いなくなったねずみ、外れた錠 など） */
function hidden(f: Foe): string[]
{
    const tr = traitOf(f), t = f.t ?? {}, dead = f.hp <= 0, n = tr?.n ?? 0;
    switch (tr?.k)
    {
        case "sleep": return dead || (t.sleep ?? tr.turns ?? 0) > 0 ? ["eyes"] : ["lids"];
        case "flames": return parts("fire", 1, dead ? n : n - (t.fire ?? n));                // こちらに近い火から消える
        case "eat": return parts("card", 1 + (f.ate?.length ?? 0), 2);                       // 口からはみ出したカードは、2枚まで見せる
        case "lock": return (t.lock ?? 0) >= 3 ? ["lock"] : [];
        case "swarm": return parts("rat", 1 + Math.max(1, headsOf(f)), n);                   // 列の後ろから減る。先頭の1匹は体（torso）なので、いつも残る
        case "fires": return parts("fire", 1 + (dead ? 0 : t.fire ?? 0), n);
        default: return [];
    }
}

/** 敵 i の、いまの見せ方。けむりで行動が見えない番は、構えで分かってしまわないように、ふつうの立ち姿にする */
export function lookOf(b: Battle, i: number): FoeLook
{
    const f = foeHp(b, i), acts = f.hp > 0 ? actsOf(b, i) : [], big = acts.find(a => a.big), secret = hiddenNow(b);
    const asleep = traitOf(f)?.k === "sleep" && (f.t?.sleep ?? 0) > 0, wide = acts.some(a => a.do === "open");
    return {
        hide: hidden(f), call: big?.name ?? "",
        stance: asleep ? "sleep" : secret ? "idle" : big ? "ready" : wide ? "wide" : "idle",
        act: big ? "skill" : acts.some(a => a.dmg > 0) ? "attack" : acts.some(a => !a.rest) ? "act" : "",
    };
}
