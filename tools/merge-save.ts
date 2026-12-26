// e2e-merge.mjs 用：手札に、同じカード2枚・レシピの2枚・どれとも合わない1枚があって、戦いが始まったところのセーブを作って、JSON で出す
import { CARD_DEFS, Card, canMerge, newRun, recipeFor, serialize, startSoloBattle } from "../src/core/index";
const card = (id: string): Card => { const d = CARD_DEFS.find(c => c.id === id)!; return { a: d.a, g: d.g, n: 0, id }; };
const all = CARD_DEFS.filter(d => !d.mergeOnly).map(d => card(d.id));
let pair: [Card, Card] | null = null;
for (const x of all) for (const y of all) if (!pair && x.id !== y.id && recipeFor(x, y)) pair = [x, y];
if (!pair) throw new Error("レシピが無い");
const base: Card = { a: 6, g: 0, n: 0 }, two = pair, lone = all.find(c => ![base, ...two].some(d => canMerge(c, d))) as Card;
const r = newRun(3, 1, ["zakuro"]); r.picks = {};      // 1階のパッシブは選び終わったことにする
const b = startSoloBattle(r, 0); r.floor.step[0] = "event";
Object.assign(b.st[0]!, { hand: [base, { ...base }, ...two, lone], energy: 3 });
console.log(JSON.stringify({ save: serialize(r) }));
