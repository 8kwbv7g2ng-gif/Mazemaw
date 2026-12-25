// 戦闘の動き（仮の見た目）：合成（錬金：錬成陣の上で2枚が溶けて混ざり、1枚になる）、エネルギーが増えた（光が飛んで、丸がともる）、状態異常が付いた（マークがはねる）。
// 何が起きたかは battlediff.ts が状態の差から見つけ、ここは見せるだけ。動いている間も操作は止めない。
// 画面の中身は操作のたびに作り直されるので、飛ぶ絵は消えない1枚の重ね（layer）に置く。作り直された物（手札・丸・マーク）の動きは、始まった時刻を覚えておき、同じ所から続ける（holds）。
import { Battle, mergeText } from "../core";
import { circleSvg, outerSvg } from "./alchemy";
import { calm } from "./backdrop";
import { Merge, Shot, ailsGained, energyGain, mergeOf, playedOf, snap } from "./battlediff";
import { Pt, seeded } from "./mapshape";
import { brush } from "./marks";
import { HUD, SIZE, SKIN } from "./skin";

/**
 * 時間（ミリ秒）。合成は、錬金しているように見せる（2026-12-24 ユーザー。変更前は、2枚が中央でぶつかるだけで、手札に入るまで 1010。5つの見本は Tools/style-samples/merge-look/）。
 * meet で2枚が錬成陣の左右に並び、melt で金に溶けだし、pour で中央に混ざり、hit で新しいカードが生まれ、hold まで見せて、land で手札に入る。end は暗い幕が明けるまで
 */
const MERGE = { meet: 260, melt: 340, pour: 640, hit: 860, hold: 1120, land: 1320, end: 1540 } as const;
/**
 * 特別な合成（レシピで新しいカードができる）は、めったに見られない「レア」に見えるように、ためを長くし、できたカードもゆっくり見せる（2026-12-24 ユーザー）。
 * 名前は MERGE と同じ。pour から hit までが長いのが「ため」。長くても、次の操作をすればそこで終わる
 */
const RARE = { meet: 320, melt: 430, pour: 780, hit: 1240, hold: 2080, land: 2320, end: 2560 } as const;
/** エネルギー：fly＝光が飛ぶ時間、gap＝次の光までの間、pop＝丸がはねる時間、turn＝番の始まりに待つ時間（敵の攻撃の数字と重ならないように） */
const ENERGY = { fly: 400, gap: 90, pop: 300, turn: 450 } as const;
const MARK_POP = 340;
const SPARKS = 6;                       // 1回に飛ばす光の上限（それより多く増えても、数字で分かる）
const CARD: Pt = [104, 136];            // カードの大きさ（style.css の .card）
const MEET: Pt = [400, 216];            // 錬成陣のまん中（手札の上、画面の中央）
const APART = 112;                      // 溶ける前に、2枚が左右に並ぶ幅
const DROPS = 6, BUBBLES = 9;           // 1枚から落ちるしずくの数、煮えている間の泡の数

/** 作り直される要素の動き。画面を作り直すたびに find で探し直して、続きから動かす */
interface Hold { tag: "merge" | "energy" | "mark"; find: () => Element | null | undefined; frames: Keyframe[]; start: number; at: number; ms: number; easing: string }

/** 手札のカードと、その場所。場所は画面にあるうちに測る（作り直されて外れた要素からは、測れない） */
export interface Slot { el: HTMLElement; x: number; y: number }

let last: Shot | null = null, cards: Slot[] = [], layer: HTMLElement | null = null, holds: Hold[] = [];

/**
 * 戦闘の画面を作り直したあとに毎回呼ぶ。前と変わった所があれば、動きを始める。戦闘の外では b を渡さない。
 * hit＝自分の攻撃が当たるまでの秒数（攻撃で付いたもの・増えたものは、当たった瞬間に見せる）。合成を見せたら true（いつもの浮かぶ数字は出さなくてよい）
 */
export function mountBattleFx(stage: HTMLElement, b: Battle | null | undefined, who: number, hit: number): boolean
{
    const prev = last?.who === who ? last : null, old = cards;
    last = b ? snap(b, who) : null;
    cards = b ? Array.from(stage.querySelectorAll<HTMLElement>("#stage>.card[data-i]"), el => ({ el, x: el.offsetLeft, y: el.offsetTop })) : [];
    if (!last || calm()) { layer?.remove(); layer = null; holds = []; return false; }
    if (!layer) { layer = document.createElement("div"); layer.className = "bfx"; layer.inert = true; layer.setAttribute("aria-hidden", "true"); }
    layer.hidden = stage.querySelector(".over,.settings,.ask") !== null;      // 持ち物・設定などの画面を開いている間は、その上にかぶせない
    stage.append(layer);
    const now = last, start = performance.now(), merge = prev ? mergeOf(prev, now, who) : null;
    if (merge || (prev && JSON.stringify(prev.people[who]?.hand) !== JSON.stringify(now.people[who]?.hand))) drop("merge");      // できたカードをすぐ使ったときは、合成の動きをそこで終える
    if (merge && prev) showMerge(prev, now, merge, old, start);
    showEnergy(stage, prev, now, old, start, hit * 1000);
    if (prev) showMarks(stage, prev, now, start, hit * 1000);
    holds = holds.filter(h => start < h.start + h.at + h.ms);
    for (const h of holds) run(h.find(), h.frames, h.start, h.at, h.ms, h.easing);
    return merge !== null;
}

function drop(tag: Hold["tag"]): void
{
    holds = holds.filter(h => h.tag !== tag);
    layer?.querySelectorAll("." + tag).forEach(e => e.remove());
}

// ---------- 合成 ----------
function showMerge(prev: Shot, now: Shot, m: Merge, old: readonly Slot[], start: number): void
{
    const a = old[m.main], b = old[m.sub], made = cards[cards.length - 1], hand = prev.people[now.who]?.hand;
    if (!a || !b || !made || !hand) return;
    const rare = m.recipe, T = rare ? RARE : MERGE, veil = rare ? put("dim merge", MIDDLE) : put("veil merge", [MEET[0], MEET[1] - 24]), left = a.x <= b.x;      // 特別な合成は、画面ぜんぶを暗くする
    play(veil, [{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], start, 0, T.end);
    if (rare) showRare(made, start);
    // 錬成陣：線が順に描かれ（合成モードのシアン）、カードが溶けると金に変わり、新しいカードが生まれると、外へ広がって消える
    const rand = seeded(start), circle = put("circle merge", MEET, circleSvg(rand)), svg = circle.firstElementChild, lines = Array.from(svg?.children ?? []);
    const turn = (deg: number, size: number): string => "rotate(" + deg + "deg) scale(" + size + ")";
    play(circle, [{ transform: turn(-40, 0.94), easing: "ease-out" }, { transform: turn(-8, 1), offset: 0.3, easing: "ease-in" }, { transform: turn(58, 1), offset: T.hit / (T.hit + 300), easing: "ease-out" }, { opacity: 0, transform: turn(84, 1.3) }], start, 0, T.hit + 300);
    run(svg, [SKIN.cyan, ...(rare ? [SKIN.rare[4], SKIN.rare[0]] : []), SKIN.gold].map(color => ({ color })), start, T.melt, rare ? 640 : 220, "ease-in", "both");
    lines.forEach((l, i) => run(l, [{ opacity: 0 }, { opacity: 1 }], start, 30 + i * 11, 70, "linear", "both"));
    // 2枚：手札から持ち上がって陣の左右に並び、金に光って、とろりと溶けて、中央へ流れこむ
    for (const [c, side] of [[a, left ? -1 : 1], [b, left ? 1 : -1]] as const)
    {
        const g = ghost(c, "merge"), at: Pt = [MEET[0] + side * APART, MEET[1] - 4], dx = at[0] - c.x - CARD[0] / 2, dy = at[1] - c.y - CARD[1] / 2, gone = T.melt + 170;
        run(g.firstElementChild, [{ transform: FLAT }], start, 0, T.meet, "ease-out", "both");      // 扇の傾きと、選んで上がっていた分を戻す
        play(g, [
            { transform: "none", filter: golden(0), easing: "cubic-bezier(.2,.8,.3,1)" },
            { transform: move(dx, dy, side * 3), filter: golden(0), offset: T.meet / gone },
            { transform: move(dx, dy, side * 3), filter: golden(.4), offset: T.melt / gone },
            { opacity: 0, transform: move(dx, dy + 3, side * 2), filter: golden(.9) },
        ], start, 0, gone);
        const melt = put("melt merge", at, "<i></i>"), len = T.pour + 40 - T.melt;
        play(melt, [{ opacity: 0, transform: "none" }, { opacity: 0.9, transform: "translate(0px,3px)", offset: 0.32 }, { opacity: 1, transform: "translate(" + side * -6 + "px,14px)", offset: 0.55, easing: "cubic-bezier(.6,0,.9,.6)" }, { transform: "translate(" + -side * APART + "px,4px)" }], start, T.melt, len);
        run(melt.firstElementChild, [
            { borderRadius: "8px 8px 8px 8px/8px 8px 8px 8px", transform: "rotate(" + side * 3 + "deg) scale(1)" },
            { borderRadius: "34px 26px 52px 44px/22px 34px 60px 74px", transform: "rotate(" + side * 2 + "deg) scale(.96,.97)", offset: 0.3 },
            { borderRadius: "56px 46px 50px 54px/84px 78px 54px 50px", transform: "scale(.76,.6)", offset: 0.55 },
            { borderRadius: "52px 52px 52px 52px/68px 68px 68px 68px", transform: "scale(.46,.3)" },
        ], start, T.melt, len, "ease-in", "both");
        for (let i = 0; i < DROPS; i++)      // しずく：カードの下のほうから落ちて、弧をえがいて中央へ
        {
            const from: Pt = [at[0] + (rand() - 0.5) * 80, at[1] + 10 + rand() * 50], x = MEET[0] - from[0], y = MEET[1] - from[1], sag = 34 + rand() * 40, drop = put("drop merge", from), size = 0.6 + rand() * 0.7;
            play(drop, Array.from({ length: 9 }, (_, j) => { const t = j / 8, e = t * t; return { opacity: Math.min(1, t * 5), transform: "translate(" + (x * e).toFixed(1) + "px," + (y * e + Math.sin(Math.PI * Math.sqrt(t)) * sag).toFixed(1) + "px) scale(" + (size * (1 - 0.35 * t)).toFixed(2) + ")" }; }), start, T.melt + 60 + i * 22, 270);
        }
    }
    // 中央：流れこんだ金が、1つの玉になって煮え、縮んでから、はじける
    const boil = T.pour - 70, orb = put("orb merge", MEET, rare ? '<i style="background:' + OPAL + '"></i>' : "<i></i>"), life = T.hit + 90 - boil, when = (t: number): number => (t - boil) / life;
    play(orb, [{ transform: "scale(.15)", easing: "ease-out" }, { transform: "scale(1.15,.9)", offset: when(T.pour + 40) }, { transform: "scale(.94,1.12)", offset: when(T.pour + 95) }, { transform: "scale(1.16,.98)", offset: when(T.pour + 150) }, ...(rare ? [{ transform: "scale(1.02,1.14)", offset: when(T.pour + 210) }, { transform: "scale(1.3)", offset: when(T.hit - 190), easing: "ease-in" }] : []), { transform: rare ? "scale(.1)" : "scale(.6)", offset: when(T.hit - 15), easing: "ease-out" }, { opacity: 0, transform: "scale(2.6)" }], start, boil, life);
    run(orb.firstElementChild, [{ borderRadius: "50%" }, { borderRadius: "58% 42% 46% 54%/48% 56% 44% 52%" }, { borderRadius: "44% 56% 58% 42%/56% 46% 54% 44%" }, { borderRadius: "50%" }], start, boil, life, "linear", "both");
    for (let i = 0; i < BUBBLES * (rare ? 2 : 1); i++)
    {
        const size = 0.5 + rand() * 0.9, x = (rand() - 0.5) * 60;
        play(put("bubble merge", [MEET[0] + x, MEET[1] - 14 - rand() * 14]), [{ opacity: 0, transform: "scale(" + size * 0.3 + ")" }, { opacity: 1, transform: "translate(" + (x * 0.3).toFixed(1) + "px,-22px) scale(" + size + ")", offset: 0.5 }, { opacity: 0, transform: "translate(" + (x * 0.5).toFixed(1) + "px,-52px) scale(" + size * 1.35 + ")" }], start, boil + 20 + i * 24, 280);
    }
    // 生まれるとき：金の光が広がり、筆の線がはじけ、湯気が立つ
    play(put("glow merge", MEET), [{ opacity: 0, transform: "scale(.3)" }, { opacity: 0.55, transform: "scale(.7)", offset: 0.35 }, { opacity: 1, transform: "scale(1.05)", offset: 0.55 }, { opacity: 0, transform: "scale(1.25)" }], start, T.melt + 60, rare ? 1500 : 1000);
    play(put("burst merge", MEET, burst()), [{ opacity: 1, transform: "scale(.45)" }, { opacity: 1, transform: "scale(1)", offset: 0.45 }, { opacity: 0, transform: "scale(1.16)" }], start, T.hit, 400);
    for (const [x, size, late] of [[-58, 1, 0], [52, 1.2, 50], [-16, 0.8, 90], [22, 0.9, 20]] as const)
        play(put("steam merge", [MEET[0] + x, MEET[1] - 20]), [{ opacity: 0, transform: "scale(" + size * 0.5 + ")" }, { opacity: 0.85, transform: "translate(" + x * 0.35 + "px,-34px) scale(" + size + ")", offset: 0.3 }, { opacity: 0, transform: "translate(" + x * 0.8 + "px,-104px) scale(" + size * 1.7 + ")" }], start, T.hit + late, 620, "ease-out");
    // できたカード：大きく出て、少し見せてから、手札の自分の場所へ
    const g = ghost(made, "merge"), dx = MEET[0] - made.x - CARD[0] / 2, dy = MEET[1] + (rare ? 14 : 0) - made.y - CARD[1] / 2, len = T.land - T.hit, at = (t: number): number => (t - T.hit) / len;
    g.style.zIndex = "3";
    run(g.firstElementChild, [{ transform: FLAT, offset: 0 }, { transform: FLAT, offset: at(T.hold) }], start, T.hit, len, "linear", "both");      // 着くときに、扇の傾きになる
    if (rare) shine(g, start);
    play(g, rare ? [      // 光の中から、起き上がるようにこちらを向く。見せている間も、ゆっくり近づく
        { transform: move(dx, dy + 40, 0, 0.3) + deep(-85), filter: golden(1), easing: "cubic-bezier(.1,.7,.3,1)" },
        { transform: move(dx, dy, 0, 1.5) + deep(10), filter: golden(.5), offset: at(T.hit + 260), easing: "ease-in-out" },
        { transform: move(dx, dy, 0, 1.36) + deep(0), filter: golden(0), offset: at(T.hit + 420) },
        { transform: move(dx, dy, 0, 1.42) + deep(0), filter: golden(0), offset: at(T.hold), easing: "cubic-bezier(.5,0,.4,1)" },
        { transform: move(0, 0, 0) + deep(0), filter: golden(0) },
    ] : [
        { transform: move(dx, dy, 0, 0.35), filter: golden(1), easing: "ease-out" },
        { transform: move(dx, dy, 0, 1.26), filter: golden(.4), offset: at(T.hit + 90), easing: "ease-in-out" },
        { transform: move(dx, dy, 0, 1.12), filter: golden(0), offset: at(T.hit + 210) },
        { transform: move(dx, dy, 0, 1.12), filter: golden(0), offset: at(T.hold), easing: "cubic-bezier(.5,0,.4,1)" },
        { transform: "none", filter: golden(0) },
    ], start, T.hit, len);
    const say = put(rare ? "say big merge" : "say merge", [MEET[0], MEET[1] - (rare ? 116 : 104)]);
    say.textContent = mergeText(hand[m.main] ?? m.made, hand[m.sub] ?? m.made, m.made);
    play(say, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.12)", offset: 0.14 }, { opacity: 1, transform: "scale(1)", offset: 0.24 }, { opacity: 1, transform: "scale(1)", offset: 0.8 }, { opacity: 0, transform: "scale(1)" }], start, T.hit + (rare ? 200 : 40), T.end - T.hit - (rare ? 400 : 100));      // 暗い幕より先に消す（後ろの文字と重なって読めなくなるため）
    // 手札：残ったカードは、前の場所から詰まる。できたカードは、絵が着くまで隠す
    const n = cards.length - 1;
    hold("merge", () => cards[n]?.el, [{ opacity: 0 }, { opacity: 0 }], start, 0, T.land);
    m.rest.forEach((from, to) =>
    {
        const x = old[from], y = cards[to];
        if (x && y) hold("merge", () => cards[to]?.el, [{ translate: x.x - y.x + "px " + (x.y - y.y) + "px" }, { translate: "0 0" }], start, 60, 260);
    });
}

/** 特別な合成だけの光：外側の虹の輪、中央へ集まる光、いったん暗くなる「ため」、光の柱と回る後光、舞い散る星 */
function showRare(made: Slot, start: number): void
{
    const T = RARE, rand = seeded(start, 2), beat = T.hit - 190;
    // 外側の輪：本体と逆に回り、ためで縮んで、生まれるときに外へはじける
    play(put("circle merge", MEET, outerSvg(rand, SKIN.rare)), [{ opacity: 0, transform: "rotate(60deg) scale(1.25)", easing: "ease-out" }, { opacity: 1, transform: "rotate(10deg) scale(1)", offset: 0.24 }, { opacity: 1, transform: "rotate(-70deg) scale(1)", offset: beat / (T.hit + 420), easing: "ease-in" }, { opacity: 1, transform: "rotate(-100deg) scale(.86)", offset: T.hit / (T.hit + 420), easing: "ease-out" }, { opacity: 0, transform: "rotate(-150deg) scale(1.7)" }], start, 60, T.hit + 420);
    for (let i = 0; i < 20; i++)      // まわりの光が、中央の玉に集まる（ためているのが分かるように）
    {
        const t = rand() * Math.PI * 2, r = 170 + rand() * 90, x = Math.cos(t) * r, y = Math.sin(t) * r * 0.8, el = put("star merge", [MEET[0] + x, MEET[1] + y], star(5 + rand() * 6, i));
        play(el, [{ opacity: 0, transform: "none", easing: "cubic-bezier(.6,0,.9,.5)" }, { opacity: 1, transform: "translate(" + (-x * 0.12).toFixed(1) + "px," + (-y * 0.12).toFixed(1) + "px)", offset: 0.35, easing: "ease-in" }, { opacity: 0.9, transform: "translate(" + (-x).toFixed(1) + "px," + (-y).toFixed(1) + "px) scale(.3)" }], start, T.pour - 120 + i * 17, 300);
    }
    play(put("dim merge", MIDDLE), [{ opacity: 0, easing: "ease-in" }, { opacity: 0.8, offset: 0.8 }, { opacity: 0 }], start, beat, 230);      // ため：陣も玉も、一瞬だけ沈む
    // 生まれる：光の柱が立ち、虹の後光がカードの後ろで回りつづける
    play(put("flash merge", MIDDLE), [{ opacity: 0.4 }, { opacity: 0 }], start, T.hit, 220, "ease-out");      // まぶしすぎないように、うすく1回だけ
    play(put("pillar merge", [MEET[0], MIDDLE[1]]), [{ opacity: 1, transform: "scaleX(.06)", easing: "cubic-bezier(.1,.8,.3,1)" }, { opacity: 1, transform: "scaleX(1.15)", offset: 0.22 }, { opacity: 0.75, transform: "scaleX(.8)", offset: 0.55 }, { opacity: 0, transform: "scaleX(.1)" }], start, T.hit - 20, 900);
    const halo = '<i style="background:' + RAYS + '"></i>', shown = T.hold + 160 - T.hit;
    for (const [turn, size] of [[70, 1], [-50, 0.72]] as const)
        play(put("rays merge", [MEET[0], MEET[1] + 14], halo), [{ opacity: 0, transform: "rotate(0deg) scale(" + 0.2 * size + ")", easing: "cubic-bezier(.1,.7,.3,1)" }, { opacity: 0.9, transform: "rotate(" + turn * 0.3 + "deg) scale(" + size + ")", offset: 0.25 }, { opacity: 0.8, transform: "rotate(" + turn * 0.85 + "deg) scale(" + size + ")", offset: 0.82 }, { opacity: 0, transform: "rotate(" + turn + "deg) scale(" + 1.1 * size + ")" }], start, T.hit, shown);
    SKIN.rare.forEach((c, i) => { if (i % 2 === 0) wave(MEET, start, T.hit + i * 45, c); });
    for (let i = 0; i < 30; i++)      // 星：勢いよく散ってから、またたきながら、ゆっくり落ちる
    {
        const t = (i + rand()) / 30 * Math.PI * 2, r = 90 + rand() * 210, x = Math.cos(t) * r * 1.25, y = Math.sin(t) * r * 0.7, el = put("star merge", [MEET[0], MEET[1] + 14], star(7 + rand() * 13, i));
        el.style.zIndex = "2";      // カードの後ろ（説明の文字にかぶらないように）
        play(el, [{ opacity: 1, transform: "scale(.2)", easing: "cubic-bezier(.1,.8,.3,1)" }, { opacity: 1, transform: "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(20deg) scale(1)", offset: 0.4 }, { opacity: 0.25, transform: "translate(" + x.toFixed(1) + "px," + (y + 12).toFixed(1) + "px) rotate(35deg) scale(.7)", offset: 0.6 }, { opacity: 1, transform: "translate(" + x.toFixed(1) + "px," + (y + 26).toFixed(1) + "px) rotate(50deg) scale(.95)", offset: 0.76 }, { opacity: 0, transform: "translate(" + x.toFixed(1) + "px," + (y + 50).toFixed(1) + "px) rotate(80deg) scale(.3)" }], start, T.hit + rand() * 90, 900 + rand() * 400);
    }
    // 手札に着いたとき：カードのふちが光って、星がこぼれる
    const to: Pt = [made.x + CARD[0] / 2, made.y + CARD[1] / 2], n = cards.length - 1;
    hold("merge", () => cards[n]?.el, [{ boxShadow: "0 0 0 3px " + SKIN.gold + ",0 0 30px 6px " + SKIN.gold }, { boxShadow: "0 0 0 0 transparent,0 0 0 0 transparent" }], start, T.land, 700);
    for (let i = 0; i < 10; i++)
    {
        const x = (rand() - 0.5) * 150, y = -40 - rand() * 60;
        play(put("star merge", [to[0] + x * 0.5, to[1] - 30], star(6 + rand() * 8, i)), [{ opacity: 1, transform: "scale(.3)", easing: "ease-out" }, { opacity: 1, transform: "translate(" + x * 0.5 + "px," + y + "px) scale(1)", offset: 0.5 }, { opacity: 0, transform: "translate(" + x * 0.6 + "px," + (y + 26) + "px) scale(.3)" }], start, T.land - 20 + rand() * 80, 520);
    }
}

/** 特別な合成のカード：ふちに虹の光をまとわせ、表面を、つやの光が2回すべる */
function shine(g: HTMLElement, start: number): void
{
    const aura = document.createElement("i"), gloss = document.createElement("i");
    aura.className = "aura"; aura.style.background = "conic-gradient(" + [...SKIN.rare, SKIN.rare[0]].join() + ")";
    gloss.className = "gloss"; gloss.innerHTML = "<i></i>";
    g.prepend(aura); g.append(gloss);
    run(aura, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.65, offset: 0.45 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], start, RARE.hit, RARE.land - RARE.hit, "linear", "both");
    for (const at of [380, 800]) run(gloss.firstElementChild, [{ transform: "translateX(-130px) rotate(18deg)" }, { transform: "translateX(150px) rotate(18deg)" }], start, RARE.hit + at, 340, "ease-in-out");
}

/** 4つ角の星（色は、虹の5色を順に） */
const star = (size: number, i: number): string => '<i style="width:' + size.toFixed(1) + "px;height:" + (size * 1.5).toFixed(1) + "px;background:" + (i % 3 ? SKIN.rare[i % SKIN.rare.length] : SKIN.onColor) + '"></i>';
/** 大きく広がる輪 */
function wave(p: Pt, start: number, at: number, color: string): void
{
    const el = put("wave merge", p);
    el.style.borderColor = color;
    play(el, [{ opacity: 1, transform: "scale(.15)", easing: "cubic-bezier(.1,.7,.3,1)" }, { opacity: 0, transform: "scale(1.5)" }], start, at, 620);
}
const MIDDLE: Pt = [SIZE.stageW / 2, SIZE.stageH / 2];
/** 虹色に光る玉 */
const OPAL = "radial-gradient(circle at 38% 32%," + SKIN.onColor + " 14%,transparent 62%),conic-gradient(" + [...SKIN.rare, SKIN.rare[0]].join() + ")";
/** カードの後ろで回る光のすじ */
const RAYS = "conic-gradient(" + Array.from({ length: 15 }, (_, i) => { const a = i * 24, c = SKIN.rare[i % SKIN.rare.length]; return "transparent " + a + "deg," + c + " " + (a + (i % 2 ? 7 : 10)) + "deg,transparent " + (a + (i % 2 ? 13 : 19)) + "deg"; }).join() + ")";
const deep = (deg: number): string => " perspective(700px) rotateY(" + deg + "deg)";

/** 手札のカードの、傾きも上げ下げも無い形（style.css の .card の transform と同じ並び） */
const FLAT = "rotate(0deg) translateY(0px)";
/** カードが金に光る度合い（0＝いつもの色、1＝まぶしい金） */
const golden = (k: number): string => "sepia(" + k + ") saturate(" + (1 + 2.2 * k) + ") brightness(" + (1 + 1.3 * k) + ")";
const move = (x: number, y: number, deg: number, size = 1): string => "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + deg.toFixed(1) + "deg) scale(" + size + ")";

/** はじける筆の線。毎回ちがう向きに散らばる（並びに意味は無いので、時刻を種にする） */
function burst(): string
{
    const rand = seeded(performance.now()), n = 15;
    const rays = Array.from({ length: n }, (_, i) =>
    {
        const t = (i + rand() * 0.7) / n * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), r0 = 74 + rand() * 14, r1 = r0 + 26 + rand() * 44, bend = (rand() - 0.5) * 8;
        const mid = (r0 + r1) / 2, d = brush([[x * r0, y * r0], [x * mid - y * bend, y * mid + x * bend], [x * r1, y * r1]], 4 + rand() * 4, rand, 0.5);
        return '<path d="' + d + '" fill="' + (i % 3 ? SKIN.gold : SKIN.ink) + '"/>';
    }).join("");
    return '<svg width="320" height="320" viewBox="-160 -160 320 320">' + rays + "</svg>";
}

// ---------- エネルギー ----------
function showEnergy(stage: HTMLElement, prev: Shot | null, now: Shot, old: readonly Slot[], start: number, hit: number): void
{
    const who = now.who, turned = prev !== null && prev.turn !== now.turn, played = prev ? playedOf(prev, now, who) : -1, card = old[played];
    const giver = prev && played < 0 ? Object.keys(now.people).map(Number).find(p => p !== who && playedOf(prev, now, p) >= 0) : undefined;
    // 光の出る所：出したカード → カードをくれた仲間の欄 → 番の始まりは自分のキャラ → どれでもなければ、アイテムを使った「持ち物」のボタン
    const from: Pt = card ? [card.x + CARD[0] / 2, card.y + CARD[1] / 2] : giver !== undefined ? frame(stage, giver) : !prev || turned ? [HUD.heroMid, 150] : spotOf(stage, ".bagbar");
    const wait = turned || !prev ? ENERGY.turn : hit, mine = energyGain(prev, now, who);
    if (mine > 0)
    {
        const energy = now.people[who]?.energy ?? 0, dot = (k: number): Element | undefined => { const ds = stage.querySelectorAll(".en i"); return ds[Math.min(k, ds.length - 1)]; }, n = Math.min(SPARKS, mine, energy);
        for (let k = 0; k < n; k++)
        {
            const i = energy - n + k, el = dot(i), at = wait + k * ENERGY.gap;
            if (!el) continue;
            const to = spot(stage, el);
            spark(from, to, start, at, k);
            hold("energy", () => dot(i), [{ opacity: 0.15 }, { opacity: 0.15 }], start, 0, at + ENERGY.fly);
            hold("energy", () => dot(i), [{ scale: "1" }, { scale: "1.3" }, { scale: ".85" }, { scale: "1" }], start, at + ENERGY.fly, ENERGY.pop);
        }
        const end = dot(energy - 1);
        if (end) plus(mine, [spot(stage, end)[0] + (end as HTMLElement).offsetWidth / 2 + 23, spot(stage, end)[1]], start, wait + ENERGY.fly);      // 「● × 7」のように長いときも、右どなりに出す（変更前は、丸1つ分の幅に決めていた）
    }
    // 仲間にあげた分（番の始まりの分は、自分の分だけを見せる）
    if (prev && !turned) for (const p of Object.keys(now.people).map(Number)) if (p !== who)
    {
        const n = energyGain(prev, now, p), to = frame(stage, p);
        if (n <= 0) continue;
        for (let k = 0; k < Math.min(SPARKS, n); k++) spark(from, to, start, wait + k * ENERGY.gap, k);
        plus(n, [to[0], to[1] + 6], start, wait + ENERGY.fly);
    }
}

/** 画面の部品のまん中。見つからなければ、舞台のまん中の上 */
function spotOf(stage: HTMLElement, sel: string): Pt { const el = stage.querySelector(sel); return el ? spot(stage, el) : [400, 40]; }
/** 人 p の表記（自分は上の帯、仲間は左の行。hud.ts）のまん中 */
const frame = (stage: HTMLElement, p: number): Pt => spotOf(stage, '.pl[data-p="' + p + '"]');

/** 光の粒が、山なりに飛んで、着いた所で輪が広がる */
function spark(from: Pt, to: Pt, start: number, at: number, k: number): void
{
    const el = put("spark energy", from), dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, bow = Math.min(60, len * 0.28) * (k % 2 ? -0.6 : 1), frames: Keyframe[] = [];
    for (let i = 0; i <= 14; i++)      // 曲がった道は、細かく区切った点をつないで作る
    {
        const t = i / 14, e = t * t * (3 - 2 * t), side = Math.sin(Math.PI * e) * bow;
        frames.push({ offset: t, opacity: Math.min(1, t * 6), transform: "translate(" + (dx * e + dy / len * side).toFixed(1) + "px," + (dy * e - dx / len * side).toFixed(1) + "px) rotate(" + Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + "deg) scale(" + (1.35 - 0.5 * e).toFixed(2) + ")" });
    }
    play(el, frames, start, at, ENERGY.fly);
    ring(to, start, at + ENERGY.fly, SKIN.gold, "energy");
}

/** 増えた数（＋2）を、大きく出す */
function plus(n: number, p: Pt, start: number, at: number): void
{
    const el = put("plus energy", p);
    el.textContent = "＋" + n;
    play(el, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.3)", offset: 0.15 }, { opacity: 1, transform: "scale(1)", offset: 0.3 }, { opacity: 1, transform: "scale(1)", offset: 0.75 }, { opacity: 0, transform: "translateY(-8px)" }], start, at, 950);
}

// ---------- 状態異常のマーク ----------
function showMarks(stage: HTMLElement, prev: Shot, now: Shot, start: number, hit: number): void
{
    for (const { key, fresh } of ailsGained(prev, now))
    {
        const find = (): HTMLElement | null => stage.querySelector('[data-ail="' + key + '"]'), el = find();
        if (!el) continue;
        if (fresh && hit > 0) hold("mark", find, [{ opacity: 0 }, { opacity: 0 }], start, 0, hit);      // 攻撃が当たるまでは、まだ付いていない
        hold("mark", find, [{ scale: fresh ? ".2" : "1" }, { scale: "1.45" }, { scale: ".92" }, { scale: "1" }], start, hit, MARK_POP);
        ring(spot(stage, el), start, hit + 40, getComputedStyle(el).borderTopColor, "mark");
    }
}

// ---------- 動きの部品（手札の動き handfx.ts も使う） ----------
/** 舞台（800×450）の上での、要素のまん中。舞台は画面に合わせて拡大されているので、その分を戻す */
export function spot(stage: HTMLElement, el: Element): Pt
{
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), k = s.width / SIZE.stageW;
    return [(r.left + r.width / 2 - s.left) / k, (r.top + r.height / 2 - s.top) / k];
}

/** 重ねの上に、p をまん中にして置く（CSS で、幅も高さも 0 の箱から、まん中にそろえる） */
function put(cls: string, p: Pt, html = ""): HTMLElement
{
    const el = document.createElement("div");
    el.className = cls; el.style.left = p[0] + "px"; el.style.top = p[1] + "px"; el.innerHTML = html;
    layer?.append(el);
    return el;
}

/** 重ねを見せる。「ターンを終える？」の聞き返しの間は隠してある（mountBattleFx）が、敵のターンに入るときは画面を作り直さないので、隠れたままになる */
export function showLayer(): void { if (layer) layer.hidden = false; }

/** 手札のカードの写しを、同じ場所に置く */
export function ghost(card: Slot, tag: Hold["tag"] | "hand"): HTMLElement
{
    const w = document.createElement("div"), c = card.el.cloneNode(true) as HTMLElement;
    w.className = "ghost " + tag; w.style.left = card.x + "px"; w.style.top = card.y + "px";
    c.removeAttribute("data-act"); c.classList.remove("out", "lift", "mate", "off", "main"); c.querySelector(".mixto")?.remove(); c.style.left = c.style.top = "0";
    w.append(c); layer?.append(w);
    return w;
}

function ring(p: Pt, start: number, at: number, color: string, tag: Hold["tag"]): void
{
    const el = put("ring2 " + tag, p);
    el.style.borderColor = color;
    play(el, [{ opacity: 1, transform: "scale(.3)" }, { opacity: 0, transform: "scale(1.6)" }], start, at, 360, "ease-out");
}

const hold = (tag: Hold["tag"], find: Hold["find"], frames: Keyframe[], start: number, at: number, ms: number, easing = "ease-out"): void => void holds.push({ tag, find, frames, start, at, ms, easing });

/** 要素を動かす。「いまから」ではなく時刻で決めるので、途中で画面を作り直しても、同じ所から続く */
export function run(el: Element | null | undefined, frames: Keyframe[], start: number, at: number, ms: number, easing: string, fill: FillMode = "none"): Animation | null
{
    if (!el) return null;
    const a = el.animate(frames, { delay: at, duration: ms, easing, fill });
    a.startTime = start;
    return a;
}

/** 重ねの上の絵を動かし、終わったら消す。出番が来るまでは見せない（.bfx の子は、はじめは透明） */
export function play(el: HTMLElement, frames: Keyframe[], start: number, at: number, ms: number, easing = "linear"): void
{
    const shown = frames.map(f => ({ opacity: 1, ...f })), a = run(el, shown, start, at, ms, easing);
    if (a) a.onfinish = () => el.remove();
}
