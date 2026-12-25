// パッシブを選ぶ画面（階のはじめ）。見た目は、ユーザーが見本から選んだ「焼けた紋章」（Tools/style-samples/passive-look/ の2回目の1番）：
// 闇の中に鉄の紋章が3つ。選ぶと、火の色に焼けて光る。強い金の光は、選んだ物にだけ使う。
// 選んだら変えられないので、押して選びかけにして、下のボタンで決める（押しまちがいを防ぐ）
import { activesOf, PassiveDef } from "../core";
import { sayHtml } from "./cardtext";
import { crestUrl } from "./crest";
import { seeded } from "./mapshape";
import { HUD, SIZE } from "./skin";
import { esc } from "./text";

export interface PassiveScene
{
    opts: readonly PassiveDef[];
    picked: string | null;           // 選びかけの id
    since: number;                   // 選びかけにしてからのミリ秒。仲間の操作で画面を作り直しても、焼ける動きが最初から始まらないようにする
    owned: readonly string[];        // 前の階までに選んだパッシブの名前
    mates: boolean;                  // 左に仲間の行があるか
    room: boolean;                   // みんなで遊んでいるか
}

/**
 * 大きさと置き場所（舞台 800×450）。説明は長いと3行になるので、名前から決めるボタンまでに、その分を空けてある。
 * まだ使えないキャラの zanku-2A・carlo-2B・nero-3A は、仲間がいるときに4行になり、ボタンに重なる（使えるようにするときに、文を短くするか、置き場所を直す）。
 * 押す場所の高さ h は（変更前 176）、決めるボタンの上 ok は（変更前 346）
 */
const PICK = { head: 56, top: 80, crestY: 172, crest: 198, grow: 1.06, name: 186, h: 274, ok: 360, okW: 260, okH: 46, gap: 6, glow: 420, embers: 34, emberX: 104, emberY: 84 } as const;

const loaded = new Map<string, HTMLImageElement>();
/** 押した瞬間に、焼けた絵が遅れて出ないように、先に読んでおく */
export function preloadCrests(ids: readonly string[], looks: readonly ("iron" | "hot")[] = ["iron", "hot"]): void
{
    for (const url of ids.flatMap(id => looks.map(k => crestUrl(id, k))))
    {
        if (loaded.has(url)) continue;
        const im = new Image(); im.src = url; loaded.set(url, im);
    }
}

/** 紋章のまわりに舞う火の粉。同じパッシブなら、いつも同じ散り方。遅れ（--d）を時刻から決めて、画面を作り直しても動きが飛ばないようにする */
function embers(x: number, seed: number, now: number): string
{
    const r = seeded(seed, 77);
    return Array.from({ length: PICK.embers }, () =>
    {
        const a = r() * Math.PI * 2, q = 0.45 + r() * 0.7, size = 1 + r() * r() * 2.6, time = 2.4 + r() * 2.6;
        return '<i class="pasember" style="left:' + (x + Math.cos(a) * PICK.emberX * q).toFixed(1) + "px;top:" + (PICK.crestY + 6 + Math.sin(a) * PICK.emberY * q).toFixed(1) + "px;width:" + size.toFixed(1) + "px;height:" + (size * (1 + r())).toFixed(1) + "px;--o:" + (0.35 + r() * 0.65).toFixed(2) + ";--t:" + time.toFixed(2) + "s;--d:-" + (now / 1000 % time + r() * time).toFixed(2) + 's"></i>';
    }).join("");
}

export function passivePickHtml(s: PassiveScene): string
{
    // 左に仲間の行があるときは、その右に並べる。ひとりのときは、画面のまん中にそろえる
    const x0 = s.mates ? HUD.mateLeft + HUD.mateW + 8 : 12, all = SIZE.stageW - 12 - x0, w = Math.floor(all / 3), mid = (i: number): number => x0 + w * (i + 0.5), cur = s.opts.findIndex(d => d.id === s.picked), btn = w - PICK.gap;
    const pick = (d: PassiveDef, i: number): string =>
    {
        const on = i === cur, size = PICK.crest, at = "left:" + ((btn - size) / 2) + "px;top:" + (PICK.crestY - PICK.top - size / 2) + "px;width:" + size + "px;height:" + size + "px";
        return '<button class="paspick' + (on ? " on" : cur >= 0 ? " off" : "") + '" data-act="pas" data-id="' + d.id + '" aria-pressed="' + on + '" style="left:' + (x0 + i * w + PICK.gap / 2) + "px;top:" + PICK.top + "px;width:" + btn + "px;height:" + PICK.h + "px;padding-top:" + PICK.name + 'px">' +
            '<img class="iron" alt="" draggable="false" src="' + crestUrl(d.id, "iron") + '" style="' + at + '">' + (on ? '<img class="hot" alt="" draggable="false" src="' + crestUrl(d.id, "hot") + '" style="' + at + ";--grow:" + PICK.grow + '">' : "") +
            '<b class="hd' + (d.name.length > 7 ? " long" : "") + '">' + esc(d.name) + '</b><span class="tx">' + sayHtml(d.text) + "</span>" +
            (activesOf([d.id]).length ? '<span class="use">戦闘中に、ボタンで使う</span>' : "") + "</button>";
    };
    const chosen = s.opts[cur], notes = [s.owned.length ? "いまの力：" + s.owned.map(n => "<b>" + esc(n) + "</b>").join("・") : "", "選んだら変えられず、最後まで残ります。", s.room ? "仲間も、それぞれ選びます。" : s.owned.length ? "" : "選び終わったら、地図に出ます。"];
    return (chosen ? '<i class="abs pasglow" style="--s:-' + Math.round(s.since) + "ms;left:" + (mid(cur) - PICK.glow / 2) + "px;top:" + (PICK.crestY - PICK.glow / 2) + "px;width:" + PICK.glow + "px;height:" + PICK.glow + 'px"></i>' : "") +
        '<div class="abs hd pashead" style="left:' + x0 + "px;width:" + all + "px;top:" + PICK.head + 'px">パッシブを1つ選ぼう</div>' +
        '<div style="--s:-' + Math.round(s.since) + 'ms">' + s.opts.map(pick).join("") + "</div>" + (chosen ? embers(mid(cur), cur, performance.now()) : "") +
        '<button class="btn go' + (chosen ? "" : " dim") + '" data-act="pasok" style="left:' + (x0 + Math.floor((all - PICK.okW) / 2)) + "px;top:" + PICK.ok + "px;width:" + PICK.okW + "px;height:" + PICK.okH + 'px">' + (chosen ? "「" + esc(chosen.name) + "」にする" : "どれかを押して選ぶ") + "</button>" +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + notes.filter(Boolean).join("　") + "</div>";
}
