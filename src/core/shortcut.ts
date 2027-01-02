// 確認用の近道：1階を終えたころの、よくある持ち物で、2階から始める（ページのアドレスに ?floor=2 を付けたときだけ使う。近道を作ることは 2026-12-27 ユーザー決定、配る物は仮）。
// 遊んで直す間だけの物。要らなくなったら、このファイル・data/shortcut.json・tests/core/shortcut.test.ts と、app.ts の SHORTCUT を使う所を消せば無くなるように、ほかのルールからは呼ばない
import gift from "../../data/shortcut.json";
import { type Card, rarityOf } from "./cards";
import { pickGear } from "./gear";
import { maxHpOf } from "./passives";
import { addCard, gainRelic, type Member, nextFloor, rewardChoices, type Run, withRng } from "./run";

/** ご褒美で、候補から1枚を選ぶ代わり：いちばん珍しいもの。同じなら、数字（攻撃＋守り）の大きいもの */
const worth = (c: Card): number => rarityOf(c) * 1000 + c.a + c.g;
const best = (list: readonly Card[]): Card | undefined => list.reduce<Card | undefined>((x, c) => (x !== undefined && worth(x) >= worth(c) ? x : c), undefined);

/** 始まったばかりの挑戦を、2階の始まりへ進める。全員に、1階で手に入るはずの物を配る。パッシブは、1階の分と2階の分を、いつもの画面で選ぶ */
export function skipFirstFloor(run: Run): void
{
    for (const p of run.floor.players)
    {
        const m = run.members[p] as Member;
        for (let k = 0; k < (gift.cards[run.players - 1] ?? 0); k++) { const c = best(rewardChoices(run, gift.of, p)); if (c) addCard(run, p, c); }
        for (let k = 0; k < (gift.relics[run.players - 1] ?? 0); k++) gainRelic(run, p);
        const gear = (kind: "weapon" | "armor"): string | null => withRng(run, rng => pickGear(kind, 1, run.floorIndex, rng))[0]?.id ?? null;
        if (gift.weapon) m.weapon = gear("weapon");
        if (gift.armor) m.armor = gear("armor");
        m.coin += gift.coin;
    }
    nextFloor(run);
    for (const p of run.floor.players) { const m = run.members[p] as Member; m.hp = Math.min(maxHpOf(m), gift.hp); }      // 次の階へ進むと回復するので、そのあとで合わせる
}
