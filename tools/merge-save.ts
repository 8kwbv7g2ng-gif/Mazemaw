// e2e-merge.mjs 用：合成の画面と、残すカードを選ぶ画面を開いた状態のセーブを作って、JSON で出す
import { type Battle, type Card, type Run, cardDef, mergeInHand, newRun, offerKeep, serialize, startBossBattle, startSoloBattle, starterDeck } from "../src/core/index";
import recipes from "../data/recipes.json";

const pair = (recipes as { recipes: { a: string; b: string; result: string }[] }).recipes[0]!;
const mk = (id: string): Card => { const d = cardDef(id)!; return { a: d.a, g: d.g, n: 0, id }; };
const atk: Card = { a: 6, g: 0, n: 0 }, def: Card = { a: 0, g: 5, n: 0 }, atk8: Card = { a: 8, g: 0, n: 0 };

function fight(boss: boolean, hand: Card[]): { r: Run; b: Battle }
{
    const r = newRun(7, 1);
    r.picks = {};
    r.members[0]!.deck = starterDeck();      // 役割ごとのデッキの数字に左右されないように、みんな共通のデッキにする
    const b = boss ? startBossBattle(r, 0) : startSoloBattle(r, 0);
    b.st[0]!.hand = hand.map(c => ({ ...c }));
    r.floor.step[0] = "event";
    return { r, b };
}

/** ボスに勝った直後。k＝合成したカードの数 */
function won(k: number): Run
{
    const { r, b } = fight(true, []), s = b.st[0]!;
    r.members[0]!.deck.push(atk8, atk8, mk(pair.a), mk(pair.b));
    for (const two of [[atk, atk], [mk(pair.a), mk(pair.b)], [atk, atk8], [def, def], [atk, def], [atk8, atk8], [atk8, def]].slice(0, k))
    {
        s.energy = 5;
        s.hand = two.map(c => ({ ...c }));
        mergeInHand(b, 0, 0, 1);
    }
    offerKeep(r, b);
    r.boss = null;
    r.floor.cleared = true;
    return r;
}

console.log(JSON.stringify({
    result: cardDef(pair.result)!.name,
    solo: serialize(fight(false, [atk, atk, def, atk8, mk(pair.a)]).r),
    boss: serialize(fight(true, [mk(pair.a), atk, mk(pair.b), def, atk]).r),
    keep3: serialize(won(3)), keep7: serialize(won(7)),
}));
