// プレイヤーの表記。上の帯＝自分、左＝仲間（1人1行）、戦闘の自分＝足もとの体力の棒とエネルギーの玉。
// 置き方は Slay the Spire 2 にならった（2026-12-24 ユーザーの指示）。絵・枠・印は自前で描く。大きさなどの細かい所は仮（調整中）。
// 戦闘の敵の体力も、同じ棒（hpBar）を使う（2026-12-24 ユーザーが選んだ）。
// どの画面でも、同じ部品を使う（画面ごとに形が違うと、自分の体力を探すことになるため）。
import { Battle, battleOf, currencyName, isCaged, ITEM_MAX, maxHpIn, maxHpOf, picking, Run, sceneOf } from "../core";
import floors from "../../data/floors.json";
import { faceHtml } from "./hero";
import { itemArt } from "./itemart";
import { pawnMark } from "./marks";
import { HUD, SKIN } from "./skin";
import { esc } from "./text";
import { shutFace } from "./traitart";
import { uiIcon } from "./uiart";

/** いま何をしているか */
export type Doing = "down" | "carried" | "battle" | "event" | "wait" | "move";
export function doingOf(run: Run, p: number): Doing
{
    const m = run.members[p];
    if (m && m.hp <= 0) return Object.values(run.floor.carrying ?? {}).includes(p) ? "carried" : "down";
    if (sceneOf(run, p) === "battle") return battleOf(run, p)?.st[p]?.done ? "wait" : "battle";
    if (picking(run, p)) return "event";                      // 階の最初の、パッシブ選び
    const st = run.floor.step[p];
    return st === "wait" ? "wait" : st === "event" ? "event" : "move";
}
const WORDS: Record<Doing, string> = { down: "倒れている", carried: "運ばれている", battle: "戦っている…", event: "選んでいる…", wait: "待っている", move: "進行中…" };
const toneOf = (d: Doing): string => d === "down" || d === "carried" ? "dn" : d === "wait" ? "" : "go";

/** 顔。ふちは、地図の駒と同じ色にして、だれの駒か分かるようにする。絵がまだ無いキャラは、駒の形 */
export function face(char: string, p: number, size: number): string
{
    const color = SKIN.allies[p] ?? SKIN.ink;
    return '<i class="face" style="width:' + size + "px;height:" + size + "px;--ring:" + color + '">' +
        (faceHtml(char, size) || '<svg width="' + size * 0.6 + '" height="' + size * 0.8 + '" viewBox="-9 -23 18 25">' + pawnMark(color) + "</svg>") + "</i>";
}

/** 体力の棒。自分・仲間・敵で同じ形にし、敵だけ中を赤くする（foe）。守りがあるときは、左に盾と数字を付け、ふちを青くする。slot＝何番目の敵の棒か（敵が減っても、取りちがえないように） */
export function hpBar(hp: number, max: number, style: string, o: { block?: number; big?: boolean; foe?: boolean; slot?: number } = {}): string
{
    const now = Math.max(0, hp), block = o.block ?? 0, big = o.big ?? false;
    return '<span class="hp' + (big ? " big" : "") + (o.foe ? " foe" : "") + (block > 0 ? " blk" : "") + '"' + (o.slot === undefined ? "" : ' data-slot="' + o.slot + '"') + ' style="' + style + '"><i style="width:' + Math.min(100, now / max * 100) + '%"></i><span>' + now + "／" + max + "</span>" +
        (block > 0 ? '<em title="守り">' + uiIcon("shield", big ? HUD.shield : HUD.shieldMini) + "<b>" + block + "</b></em>" : "") + "</span>";
}

/** エネルギーの玉。カードの費用の丸と同じ形・同じ色にして、つながりが分かるようにする。中の .en i は、増えたときに光が飛んでくる目印（battlefx.ts） */
export function energyOrb(now: number, left: number): string
{
    return '<div class="orb' + (now > 0 ? "" : " none") + '" style="left:' + left + "px;top:" + HUD.orbTop + "px;width:" + HUD.orb + "px;height:" + HUD.orb + 'px"><b class="en"><i>' + now + "／" + floors.player.energy + "</i></b></div>" +
        '<div class="abs orbname" style="left:' + (left - 10) + "px;width:" + (HUD.orb + 20) + "px;top:" + (HUD.orbTop + HUD.orb + 4) + 'px">エネルギー</div>';
}

/** 山札と捨て札の枚数。押すと、中のカードが見られる（data-act=pile）。引く側（山札）はエネルギーの下、使った側（捨て札）はターン終了の下に置く（左きき用の並びでは入れかわる）。mid＝まん中の位置 */
export function pilesHtml(draw: number, disc: number, drawMid: number, discMid: number): string
{
    const one = (icon: string, name: string, tip: string, n: number, mid: number): string =>
        '<button class="pile' + (n > 0 ? "" : " none") + '" data-act="pile" data-i="' + (icon === "draw" ? 0 : 1) + '" data-pile="' + icon + '" title="' + tip + '" style="left:' + (mid - HUD.pileW / 2) + "px;top:" + HUD.pileTop + "px;width:" + HUD.pileW + 'px">' + uiIcon(icon, HUD.pile) + "<small>" + name + "</small><b>" + n + "</b></button>";
    return one("draw", "山札", "これから引くカード。無くなると、捨て札を混ぜて山札にもどす", draw, drawMid) + one("disc", "捨て札", "使ったカードと、番の終わりに手札に残ったカード", disc, discMid);
}

/** いまの体力。戦いの間は、その戦いの中の数（戦いが終わるまで、run の方の数は変わらない） */
export const hpOf = (run: Run, p: number): number => battleOf(run, p)?.hp[p] ?? run.members[p]?.hp ?? 0;
/** 体力の上限。戦いの間は、戦いの間だけ増えた分（聖女の奇跡・体を張る）も入れる（変更前は、ふだんの上限のままで、「52／40」のように出た） */
export const maxOf = (run: Run, p: number): number => { const b = battleOf(run, p); return b?.hp[p] !== undefined ? maxHpIn(b, p) : maxHpOf(run.members[p] ?? {}); };
/** 点検用の値（tools/e2e-*.mjs が読む）。2人の画面の中身が同じかを、見た目の言葉に頼らずに比べる */
const facts = (run: Run, p: number): string => ' data-p="' + p + '" data-hp="' + hpOf(run, p) + '" data-coin="' + (run.members[p]?.coin ?? 0) + '" data-doing="' + doingOf(run, p) + '"';

/** 上の帯：自分 */
function selfStrip(run: Run, me: number, name: string): string
{
    const m = run.members[me];
    if (!m) return "";
    const doing = doingOf(run, me), extra = m.relics.length > HUD.relics ? m.relics.length - (HUD.relics - 1) : 0;
    const slots = Array.from({ length: ITEM_MAX }, (_, i) => '<i class="slot">' + (m.items[i] ? itemArt(m.items[i], HUD.item) : "") + "</i>").join("");
    const relics = m.relics.slice(0, extra ? HUD.relics - 1 : HUD.relics).map(id => itemArt(id, HUD.relic)).join("") + (extra ? "<b>＋" + extra + "</b>" : "");
    return '<div class="pl me"' + facts(run, me) + ">" + face(m.char, me, HUD.face) +
        '<span class="who"><b>★' + esc(name) + '</b><small class="' + toneOf(doing) + '">' + (doing === "move" ? "あなたの番" : WORDS[doing]) + "</small></span>" +
        '<span class="stat" title="体力">' + uiIcon("heart", HUD.stat) + "<b>" + hpOf(run, me) + "</b><small>／" + maxOf(run, me) + "</small></span>" +
        '<span class="stat" title="' + currencyName + '">' + uiIcon("coin", HUD.stat) + "<b>" + m.coin + "</b></span>" +
        '<button class="bagbar" data-act="inv" data-i="' + me + '" title="持ち物を開く">' + slots + '<span class="got">' + relics + "</span></button></div>" +
        '<button class="btn top" data-act="inv" data-i="' + me + '" style="left:600px;width:62px">持ち物</button>' +
        '<button class="btn top" data-act="deck" style="left:668px;width:72px">デッキ ' + m.deck.length + "</button>" +
        '<button class="btn top gear" data-act="set" aria-label="設定" title="設定（Esc）" style="left:750px;width:40px">' + uiIcon("gear", 28) + "</button>";
}

/** 左：仲間の1行。same＝いま画面に出ている戦いに、いっしょにいる */
function mateRow(run: Run, p: number, k: number, name: string, fight: Battle | null): string
{
    const m = run.members[p], st = fight?.st[p], doing = doingOf(run, p), shut = fight !== null && isCaged(fight, p);      // shut＝骨のおりに入れられている（迷宮の大あばら）
    if (!m) return "";
    const line = st && doing === "battle" ? '<small class="go nums"><i class="pip">' + st.energy + "</i>" + uiIcon("card", 15) + st.hand.length + (shut ? "<em>おり</em>" : "枚") + "</small>" : '<small class="' + toneOf(doing) + '">' + WORDS[doing] + "</small>";
    return '<button class="pl mate' + (doing === "down" || doing === "carried" ? " out" : "") + '" data-act="inv" data-i="' + p + '"' + facts(run, p) + ' title="' + esc(name) + ' の持ち物を見る" style="top:' + (HUD.mateTop + k * HUD.mateStep) + 'px">' + face(m.char, p, HUD.faceMate) + (shut ? shutFace(HUD.faceMate) : "") +
        "<b>" + esc(name) + "</b>" + hpBar(hpOf(run, p), maxOf(run, p), "", { block: st?.block ?? 0 }) + line + "</button>";
}

/** 左の行に並ぶ仲間の番号（上から）。me＝上の帯に出ている人 */
export const rowsOf = (run: Run, me: number): number[] => Object.keys(run.members).map(Number).sort((a, b) => a - b).filter(p => p !== me);

/** 仲間の行が終わる高さ。この下に、地図の凡例などを置く */
export const matesBottom = (run: Run): number => HUD.mateTop + (Object.keys(run.members).length - 1) * HUD.mateStep;

/** 全員の表記。fight＝いま画面に出ている戦い（地図などでは null） */
export function hudHtml(run: Run, me: number, nameOf: (p: number) => string, fight: Battle | null): string
{
    const rows = rowsOf(run, me);
    return '<div class="topstrip"></div>' + Object.keys(run.members).map(Number).sort((a, b) => a - b).map(p => p === me ? selfStrip(run, p, nameOf(p)) : mateRow(run, p, rows.indexOf(p), nameOf(p), fight)).join("");
}
