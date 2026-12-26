// e2e-keep.mjs 用：ボス戦の途中と、ボスに勝って残すカードを選ぶ画面を開いた状態のセーブを作って、JSON で出す
import { type Battle, type Card, type Run, bossOf, cardDef, joinRunBattle, mergeInHand, newRun, offerKeep, serialize, startBossBattle, starterDeck } from "../src/core/index";
import recipes from "../data/recipes.json";

const pair = (recipes as { recipes: { a: string; b: string; result: string }[] }).recipes[0]!;
const mk = (id: string): Card => { const d = cardDef(id)!; return { a: d.a, g: d.g, n: 0, id }; };
const atk: Card = { a: 6, g: 0, n: 0 }, def: Card = { a: 0, g: 5, n: 0 }, atk8: Card = { a: 8, g: 0, n: 0 };

/** ボスは、挑戦の種で決まる。1回の攻撃で倒せるように、体が1つのボス（かがり火の巨像）になる種を探す */
const SEED = Array.from({ length: 100 }, (_, i) => i + 7).find(s => bossOf(s, 0)?.id === "z13") ?? 7;
/** 1階のボス戦を始めて、手札を決める */
function fight(hand: Card[], players = 1): { r: Run; b: Battle }
{
    const r = newRun(SEED, players);
    r.picks = {};
    for (const m of Object.values(r.members)) m.deck = starterDeck();      // 役割ごとのデッキの数字に左右されないように、みんな共通のデッキにする
    const b = startBossBattle(r, 0);
    for (let p = 1; p < players; p++) joinRunBattle(r, p);
    b.st[0]!.hand = hand.map(c => ({ ...c }));
    for (let p = 0; p < players; p++) r.floor.step[p] = "event";
    return { r, b };
}

/** ボスに勝った直後。k＝合成したカードの数 */
function won(k: number, players = 1): Run
{
    const { r, b } = fight([], players), s = b.st[0]!;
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

const nearly = fight([atk, atk, { a: 60, g: 0, n: 0 }]);      // 合成してから、60の攻撃で倒せる
nearly.b.enemy.hp = 40;
console.log(JSON.stringify({ boss: serialize(nearly.r), keep3: serialize(won(3)), keep6: serialize(won(6)), keep7: serialize(won(7)), mates: [3, 4, 5, 6, 7].map(k => serialize(won(k, 4))) }));
