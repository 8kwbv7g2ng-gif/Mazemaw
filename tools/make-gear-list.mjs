// 武器・防具の一覧（docs/gear.md）を、data/gear.json から作る。中身を直すのは data/gear.json のほう。
// 使い方：node tools/make-gear-list.mjs
import { readFileSync, writeFileSync } from "node:fs";
const read = f => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf-8"));
const gear = read("gear.json"), chars = new Map(read("characters.json").characters.map(c => [c.id, c.name]));
const fill = (t, n) => t.replaceAll("{n}", n).replaceAll("{wagerAtk}", n * gear.battle.wagerRate).replaceAll("{bleedTurns}", gear.battle.bleedTurns).replaceAll("{summonTurns}", gear.battle.summon.turns);
const all = [...gear.weapons.map(g => ({ ...g, kind: "武器", plus: "攻撃" })), ...gear.armors.map(g => ({ ...g, kind: "防具", plus: "守り" }))];
const order = [...chars.keys()];
const out = [
    "# 武器・防具の一覧（仮）", "",
    "この表は `node tools/make-gear-list.mjs` で作る。直すときは `data/gear.json` を直して、作り直す。名前・数値・文は仮。", "",
    "- だれでも装備できる。武器は攻撃カードのダメージに＋、防具は守りカードの守りに＋",
    "- 「手がかり」はゲームの中で読める。「もとの持ち主」は**ゲームには出さない**（考える楽しみのため）",
    "- もとの持ち主が装備すると、武器なら攻撃＋" + gear.owner.weapon + "、防具なら守り＋" + gear.owner.armor + " が、さらに付く。持ち主だったことは、装備したときに分かる（「よくなじむ」と出る）",
    "- 商人に並ぶ割合（" + gear.tiers.join("・") + "）：" + gear.tierPercent.map((p, i) => i + 1 + "階＝" + p.join("・") + "％").join("／"),
];
gear.tiers.forEach((name, t) =>
{
    const list = all.filter(g => (g.tier ?? 1) === t + 1 && g.from).sort((a, b) => order.indexOf(a.from[0]) - order.indexOf(b.from[0]));
    out.push("", "## " + name + "（" + list.length + "種）", "", "| もとの持ち主 | 名前 | 種類 | 値段 | 効果 | 手がかり |", "|---|---|---|---|---|---|");
    for (const g of list) out.push("| " + [g.from.map(c => chars.get(c)).join("・"), g.name, g.kind, g.price, [g.plus + "＋" + g.bonus, ...(g.effects ?? []).map(e => fill(gear.effects[e.effect].text, e.amount))].join("<br>"), g.hint].join(" | ") + " |");
});
const plain = all.filter(g => !g.from);
out.push("", "## 前からある、持ち主のいない品（" + plain.length + "種）", "", plain.map(g => g.name + "（" + g.plus + "＋" + g.bonus + "・" + g.price + "コイン）").join("／"), "");
writeFileSync(new URL("../docs/gear.md", import.meta.url), out.join("\n"));
