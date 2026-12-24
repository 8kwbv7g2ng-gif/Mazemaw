// 宝箱と、戦いのご褒美の画面（2026-12-24 ユーザーが、店と同じ絵にそろえると決めた）。
// 宝箱（または戦利品の袋）から、カードが浮かび上がったように並べる。押すとそのままもらえるのは、前と同じ。
// 店と違って品書きを出さないのは、選ぶ枚数が少なく（1〜4枚）、説明までカードに書いて見くらべられるため。
import { Card, Member } from "../core";
import { Shape, artUrl } from "./inkart";
import { SKIN, WARES as W } from "./skin";
import { bigCard, cardFace } from "./wares";

/** who＝選んでいる人の名前（自分なら null。観戦のときは、見るだけにする） */
export interface LootScene { from: "chest" | "reward"; cards: readonly Card[]; me: Member; who: string | null; party: boolean }

// 絵の升目は 240×176。上の 60 ほどは、カードの後ろに隠れるので、口と金貨が見えるように、箱も袋も低く描く
const D = SKIN.dark;
const coins = (at: readonly (readonly [number, number])[]): Shape[] => at.flatMap(([x, y]) => [{ d: "O " + x + " " + y + " 11 6", c: SKIN.gold }, { d: "O " + x + " " + y + " 6 3", w: 1.2, ink: W.goldDark }]);
const rivets = (at: readonly (readonly [number, number])[]): Shape[] => at.map(([x, y]) => ({ d: "O " + x + " " + y + " 2.5 2.5", c: SKIN.steel, flat: true, w: 0 }));
const CHEST: readonly Shape[] = [
    { d: "O 122 165 112 9", c: D, flat: true, w: 0, a: 0.55 },
    // ふた（開いて、内側が見えている）
    { d: "M26 92 Q26 22 76 14 L164 14 Q214 22 214 92 Z", c: W.wood }, { d: "M40 90 Q42 36 82 28 L158 28 Q198 36 200 90 Z", c: W.leatherDark }, { d: "M44 72 Q120 64 196 72 M52 52 Q120 44 188 52", w: 1.4 },
    { d: "M64 16 L80 14 L86 90 L70 90 Z", c: W.iron }, { d: "M160 14 L176 16 L170 90 L154 90 Z", c: W.iron },
    // 中の光と、あふれそうな金貨
    { d: "M26 106 L42 78 L198 78 L214 106 Z", c: SKIN.fire, flat: true }, { d: "M50 106 L66 84 L174 84 L190 106 Z", c: W.light, flat: true, w: 0, a: 0.6 },
    ...coins([[84, 90], [156, 90], [120, 86], [62, 99], [178, 99], [102, 96], [139, 96], [120, 101]]),
    // 箱の前
    { d: "M28 108 L212 108 L206 163 L34 163 Z", c: W.wood }, { d: "M31 132 Q120 136 209 132", w: 1.6 }, { d: "M88 122 L100 123 M140 148 L156 147 M92 150 L104 151 M188 122 L200 121", w: 1.1 },
    { d: "M56 108 L74 108 L76 163 L60 163 Z", c: W.iron }, { d: "M166 108 L184 108 L180 163 L164 163 Z", c: W.iron }, ...rivets([[65, 124], [68, 152], [175, 124], [172, 152]]),
    { d: "M22 102 L218 102 L216 115 L24 115 Z", c: W.bronze }, { d: "M103 104 L137 104 L135 131 Q120 140 105 131 Z", c: SKIN.gold }, { d: "O 120 117 4 4", c: D, flat: true, w: 0 }, { d: "M120 119 L120 127", w: 3.2, ink: D },
    ...coins([[20, 164], [224, 160], [207, 169]]),
];
const SPOILS: readonly Shape[] = [
    { d: "O 122 165 106 9", c: D, flat: true, w: 0, a: 0.55 },
    // 袋からのぞく剣の柄
    { d: "M92 98 L46 82 L43 90 L88 108 Z", c: SKIN.steel }, { d: "M51 70 L57 73 L43 104 L37 101 Z", c: SKIN.gold }, { d: "M45 80 L20 71 L17 79 L42 89 Z", c: W.leather }, { d: "O 15 74 6 6", c: SKIN.gold },
    // 袋
    { d: "M76 100 Q34 126 44 160 Q120 172 196 160 Q208 126 164 100 Z", c: W.sack }, { d: "M88 116 Q70 134 70 154 M120 120 Q116 142 120 162 M152 116 Q172 134 172 154", w: 1.6 },
    { d: "M136 132 L160 128 L164 150 L140 154 Z", c: W.leather }, { d: "M133 138 L140 137 M135 147 L142 146 M158 133 L165 132 M160 144 L167 143 M145 126 L146 133 M154 124 L155 131", w: 1.5 },
    // 口と、あふれる金貨
    { d: "M70 100 Q52 78 76 70 Q120 58 164 70 Q188 78 170 100 Q120 116 70 100 Z", c: W.sack }, { d: "O 120 87 43 13", c: W.leatherDark, flat: true },
    ...coins([[104, 80], [137, 80], [90, 88], [151, 88], [120, 84], [106, 92], [135, 92]]),
    { d: "M74 104 Q120 122 166 104 L166 113 Q120 131 74 113 Z", c: W.rope }, { d: "M160 110 Q178 116 178 132 M158 112 Q166 124 160 138", w: 2.4, ink: W.rope },
    ...coins([[34, 164], [54, 170], [210, 163]]),
];

const ART = { chest: CHEST, reward: SPOILS } as const;
const WORDS = {
    chest: { title: "宝箱を見つけた！", say: (n: number): string => "中にはカードが " + n + " 枚。1人1枚だけ持っていける。取ったカードは、もう無くなる。" },
    reward: { title: "戦いのご褒美", say: (): string => "戦利品から、カードを1枚えらぼう。" },
} as const;

/** 宝箱・戦利品の袋の絵（width は 240 の升目に対する表示の幅） */
export const lootImg = (from: LootScene["from"], width: number, style = ""): string =>
    '<img class="abs" alt="" draggable="false" src="' + artUrl("loot:" + from, ART[from], 240, 176, 2, 2) + '" style="width:' + width + "px;pointer-events:none;" + style + '">';

/** カードを並べる範囲。仲間がいるときは、左の仲間の行（hud.ts）を避けて、右へ寄せる */
const WIDE = { x: 0, w: 800 }, BESIDE = { x: 152, w: 640 } as const;
const CHEST_W = 240;

/** status＝体力・デッキ・装備の欄（ほかの出来事の画面と同じもの） */
export function lootHtml(s: LootScene, status: string): string
{
    const area = s.party ? BESIDE : WIDE, n = s.cards.length, gap = n > 3 ? 12 : 20, w = Math.min(n > 3 ? 164 : 180, Math.floor((area.w - (n - 1) * gap) / n)), left = area.x + Math.round((area.w - n * w - (n - 1) * gap) / 2), word = WORDS[s.from];
    const line = '<div class="abs" style="left:' + area.x + "px;width:" + area.w + "px;text-align:center;";
    return '<div class="abs lamp loot" style="--mid:' + (area.x + area.w / 2) + 'px"></div>' + lootImg(s.from, CHEST_W, "left:" + (area.x + (area.w - CHEST_W) / 2) + "px;top:240px") +
        line + 'top:66px;font-family:var(--font-head);font-size:26px;line-height:1.2;color:var(--gold)">' + word.title + "</div>" +
        line + 'top:99px;font-size:13px;line-height:1.3">' + word.say(n) + "</div>" +
        s.cards.map((c, i) => bigCard(cardFace(c, s.me), s.who ? "noop" : "pick", i, "left:" + (left + i * (w + gap)) + "px;top:124px;width:" + w + "px")).join("") + status +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (s.who ? s.who + " が選んでいる所を観戦中（見るだけ）" : "カードを押すと、デッキに入って、地図にもどります。選びなおしはできません。") + "</div>" +
        (s.who ? '<button class="btn go" data-act="unwatch" style="left:598px;top:344px;width:190px;height:44px;font-size:14px">観戦をやめて地図にもどる</button>' : "");
}
