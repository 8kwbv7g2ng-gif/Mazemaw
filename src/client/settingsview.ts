// ゲーム中の設定の画面。形は「手札」（2026-12-24 ユーザーが5案から選んだ。見本は Tools/style-samples/settings-look/ の4番）。
// 5枚のカードから選ぶと、上に中身が開く。「中断する」「ゲームにもどる」は、戦いの「合成」「ターン終了」と同じ場所。
// ゲームの画面は、仲間が動くたびに作り直される。つまみを動かしている途中で消えないように、この画面だけは作り直さずに残す（data-keep。backdrop.ts の setStage）。
import { brush, loop, pawnMark } from "./marks";
import { Pt, seeded } from "./mapshape";
import { brightOf, CATEGORIES, Category, packPrefs, parsePrefs, PrefKey, prefs, RANGE_MAX, Row, START } from "./settings";
import { SKIN } from "./skin";
import { mountStones } from "./stone";
import { esc } from "./text";
import { uiIcon } from "./uiart";

const KEY = "mazemaw-settings";
const ROOMY_MAX = 6;            // ゆったりした3段（2列）に入る項目の数。これより多いと、枠からはみ出すので、間をつめた4段にする

/** ゲームの側（app.ts）に聞くこと・知らせること */
export interface SettingsHost
{
    party(): { name: string; color: string }[];      // いっしょに遊んでいる人（ひとりなら1人）
    myName(): string;
    quitText(): string;                              // 中断したらどうなるか（ひとりか、ホストか、仲間かで違う）
    quit(): void;
    changed(key: PrefKey): void;
    playing(): boolean;                              // 挑戦の途中か（途中でなければ、「中断する」は出さない）
}

let pane: HTMLElement | null = null, host: SettingsHost | null = null;
let open = "view";              // 開いているカード。はじめは、いま効く項目が多い「画面」。前に開いたカードを覚えておく
let tip = "", asking = false;   // tip＝下のひとこと（最後に触った項目の説明）、asking＝「中断する？」と聞いているところ
let playing = false;            // 挑戦の途中に開いたか（キャラを選ぶ画面で開いたときは false）

// ---------- 覚える・効かせる ----------
/** 端末に覚えた設定を読んで、効かせる。最初に1回だけ呼ぶ */
export function loadPrefs(stage: HTMLElement): void
{
    let text: string | null = null;
    try { text = localStorage.getItem(KEY); } catch { /* 読めない端末では、はじめの値で遊べる */ }
    Object.assign(prefs, parsePrefs(text));
    applyLook(stage);
}
function keep(): void { try { localStorage.setItem(KEY, packPrefs(prefs)); } catch { /* 覚えられなくても、いまの画面には効く */ } }

/** 見た目に効く設定を、舞台に付ける */
function applyLook(stage: HTMLElement): void
{
    stage.style.filter = prefs.bright === START.bright ? "" : "brightness(" + brightOf(prefs.bright).toFixed(2) + ")";      // 元の明るさのときは付けない（付けるだけで、描くのが少し重くなる）
    stage.classList.toggle("still", !prefs.dust);
}

// ---------- 全画面 ----------
const canFull = (): boolean => document.fullscreenEnabled === true;
const isFull = (): boolean => document.fullscreenElement !== null;
async function toggleFull(): Promise<void>
{
    try { await (isFull() ? document.exitFullscreen() : document.documentElement.requestFullscreen()); }
    catch { tip = "この端末では、全画面にできなかった"; draw(); }
}

// ---------- 絵 ----------
/** 少しゆれた四角の枠 */
function frame(w: number, h: number): string
{
    const r = seeded(41, w, h), pts: Pt[] = [], q = (): number => (r() - 0.5) * 3.2;
    for (const [x0, y0, x1, y1] of [[0, 0, w, 0], [w, 0, w, h], [w, h, 0, h], [0, h, 0, 0]] as const)
    {
        const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 46));
        // 角のすぐ先にも点を置く（筆はなめらかにつなぐので、点が少ないと、角が丸くふくらむ）
        for (let i = 0; i < n; i++) for (const t of i ? [i / n] : [0, 0.015]) pts.push([x0 + (x1 - x0) * t + q(), y0 + (y1 - y0) * t + q()]);
    }
    return '<svg class="setbox" width="' + w + '" height="' + h + '"><path d="M' + pts.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join("L") + 'Z" fill="' + SKIN.panel + '"/><path d="' + loop(pts, 2.4, seeded(41, 5), 1.02, 0, 0.35) + '" fill="' + SKIN.ink + '"/></svg>';
}
let box = "", rule = "";      // 描くのは1回だけ
const boxArt = (): string => box ||= frame(772, 232);
const ruleArt = (): string => rule ||= '<svg class="setrule" width="740" height="6"><path d="' + brush([[0, 3], [180, 2.2], [420, 3.8], [740, 2.6]], 1.8, seeded(12), 0.3, 3) + '" fill="' + SKIN.ink + '" opacity=".5"/></svg>';

// ---------- 部品 ----------
const waitOf = (r: Row): string => r.wait ?? (r.kind === "full" && !canFull() ? "この端末のブラウザでは、全画面にできない" : "");
const nameOf = (r: Row): string => "key" in r ? r.key : "id" in r ? r.id : r.kind;
const pips = (n: number): string => Array.from({ length: RANGE_MAX }, (_, i) => '<i class="' + (i < n ? "on" : "") + '"></i>').join("");

function control(r: Row): string
{
    const off = waitOf(r) ? " disabled" : "", at = ' data-set="' + nameOf(r) + '" aria-label="' + r.label;
    if (r.kind === "range")
    {
        const v = Number(prefs[r.key]);
        return '<label class="rng"><input type="range" min="0" max="' + RANGE_MAX + '" step="1" value="' + v + '"' + at + '"' + off + '><span class="pips">' + pips(v) + "</span><output>" + v + "</output></label>";
    }
    const cards = (names: readonly string[], now: number, soon: readonly number[] = []): string => '<div class="picks" role="radiogroup" aria-label="' + r.label + '">' +
        names.map((n, i) => '<button type="button" role="radio" aria-checked="' + (i === now) + '" data-i="' + i + '"' + at + "：" + n + '"' + (off || (soon.includes(i) ? ' aria-disabled="true"' : "")) + ">" + n + "</button>").join("") + "</div>";
    if (r.kind === "pick") return cards(r.options, Number(prefs[r.key]), r.soon);
    if (r.kind === "toggle") return cards(["オフ", "オン"], prefs[r.key] ? 1 : 0);
    if (r.kind === "full") return cards(["オフ", "オン"], isFull() ? 1 : 0);
    if (r.kind === "open") return '<button type="button" class="btn flow"' + at + '"' + off + ">" + r.text + "</button>";
    if (r.id === "name") return '<span class="fact">' + esc(host?.myName() ?? "") + "</span>";
    const party = host?.party() ?? [];
    return '<span class="fact">' + (party.length > 1 ? party.map(p => '<svg width="17" height="24" viewBox="-9 -23 18 25"><title>' + esc(p.name) + "</title>" + pawnMark(p.color) + "</svg>").join("") + party.length + "人つながっている" : "ひとりで遊んでいる") + "</span>";
}

const current = (): Category => CATEGORIES.find(c => c.id === open) ?? CATEGORIES[0] as Category;
/** カードの下に出す、いまの値のひとこと */
function gist(c: Category): string
{
    if (c.rows.every(r => r.wait)) return "これから";
    if (c.id === "sound") return "音楽 " + prefs.bgm;
    if (c.id === "view") return "明るさ " + prefs.bright;
    if (c.id === "control") { const r = c.rows.find(x => x.kind === "pick" && x.key === "play"); return r?.kind === "pick" ? r.options[prefs.play] ?? "" : ""; }
    if (c.id === "play") return prefs.test ? "テスト中" : "ふつう";
    const n = host?.party().length ?? 1;
    return n > 1 ? n + "人いる" : "ひとり";
}

/** 画面を描く。押していた所を覚えておき、描き直しても、キーボードの位置が変わらないようにする */
function draw(): void
{
    if (!pane || !host) return;
    const was = document.activeElement as HTMLElement | null, spot = was && pane.contains(was) ? ["set", "i", "card", "do"].filter(k => was.dataset[k] !== undefined).map(k => "[data-" + k + '="' + was.dataset[k] + '"]').join("") : "";
    const c = current();
    pane.innerHTML = '<div class="abs hd settitle">設定</div><div class="abs setlead">カードを選ぶと、中身が開く' + (playing ? "。ゲームは止まらない" : "") + '</div><button type="button" class="setreset" data-do="reset">「' + c.name + "」をはじめの値にもどす</button>" + boxArt() +
        '<div class="setrows' + (c.rows.length > ROOMY_MAX ? " many" : "") + '">' + c.rows.map(r => '<div class="setrow' + (waitOf(r) ? " off" : "") + '" data-row="' + nameOf(r) + '"><span>' + r.label + "</span>" + control(r) + "</div>").join("") + "</div>" + ruleArt() + '<div class="settip" role="status">' + esc(tip || c.hint) + "</div>" +
        CATEGORIES.map((k, i) => '<button type="button" class="setcard" data-card="' + k.id + '" aria-pressed="' + (k.id === c.id) + '" style="left:' + (106 + i * 102) + "px;--r:" + (i - 2) * 4 + "deg;--y:" + Math.abs(i - 2) * 5 + 'px"><b>' + k.name + "</b>" + uiIcon(k.icon, 46, 0.85) + "<small>" + gist(k) + "</small></button>").join("") +
        (playing ? '<button type="button" class="btn" data-do="quit" style="left:652px;top:312px;width:136px;height:46px">中断する</button>' : "") +
        '<button type="button" class="btn go" data-do="close" style="left:652px;top:368px;width:136px;height:56px">' + (playing ? "ゲームにもどる" : "もどる") + "</button>" +
        (asking ? '<div class="setask"><div class="askbox" role="alertdialog" aria-label="中断する？"><h4>中断する？</h4><p>' + esc(host.quitText()) + '</p><button type="button" class="btn flow" data-do="leave">タイトルへ</button><button type="button" class="btn flow go" data-do="stay">つづける</button></div></div>' : "");
    mountStones(pane);
    if (spot) pane.querySelector<HTMLElement>(spot)?.focus({ preventScroll: true });
}

// ---------- 操作 ----------
const rowNamed = (name: string): Row | undefined => current().rows.find(r => nameOf(r) === name);
const say = (r: Row): void => { tip = waitOf(r) || r.help; };

function change(key: PrefKey, v: number | boolean): void
{
    Object.assign(prefs, { [key]: v });
    keep();
    if (pane?.parentElement) applyLook(pane.parentElement);
    host?.changed(key);
}

function onPaneClick(ev: MouseEvent): void
{
    ev.stopPropagation();                                  // 後ろのゲームの操作（data-act）として扱わせない
    const at = ev.target as HTMLElement, t = at.closest<HTMLElement>("button"), row = at.closest<HTMLElement>("[data-row]"), r = row ? rowNamed(row.dataset.row ?? "") : undefined;
    const act = t?.dataset.do;
    if (t?.dataset.card) { open = t.dataset.card; tip = ""; }
    else if (act === "close") { closeSettings(); return; }
    else if (act === "quit") asking = true;
    else if (act === "stay") asking = false;
    else if (act === "leave") { const h = host; closeSettings(); h?.quit(); return; }
    else if (act === "reset") { for (const x of current().rows) if ("key" in x && !x.wait) change(x.key, START[x.key]); tip = "「" + current().name + "」を、はじめの値にもどした"; }
    else if (r)
    {
        if (at instanceof HTMLInputElement) return;        // つまみは input で受ける
        say(r);
        const i = Number(t?.dataset.i ?? -1);
        if (i >= 0 && !waitOf(r))
        {
            if (r.kind === "pick" && r.soon?.includes(i)) tip = "まだ選べない：合図の音ができたら、使えるようになる";
            else if (r.kind === "pick") change(r.key, i);
            else if (r.kind === "toggle") change(r.key, i === 1);
            else if (r.kind === "full" && (i === 1) !== isFull()) void toggleFull();
        }
    }
    else return;
    draw();
}

/** つまみを動かしている間は、描き直さずに見た目だけ変える（描き直すと、指が外れる） */
function onPaneInput(ev: Event): void
{
    ev.stopPropagation();
    const t = ev.target as HTMLInputElement, r = rowNamed(t.dataset.set ?? ""), v = Number(t.value);
    if (!pane || r?.kind !== "range") return;
    change(r.key, v);
    say(r);
    const label = t.closest(".rng");
    label?.querySelectorAll(".pips i").forEach((e, i) => e.classList.toggle("on", i < v));
    const out = label?.querySelector("output"), note = pane.querySelector(".settip"), card = pane.querySelector('.setcard[data-card="' + open + '"] small');
    if (out) out.textContent = String(v);
    if (note) note.textContent = tip;
    if (card) card.textContent = gist(current());
}

// ---------- 開く・閉じる ----------
export const settingsOpen = (): boolean => pane !== null;
export const settingsPlaying = (): boolean => playing;

export function openSettings(stage: HTMLElement, h: SettingsHost): void
{
    if (pane) return;
    host = h; tip = ""; asking = false; playing = h.playing();
    pane = document.createElement("div");
    pane.className = "settings"; pane.dataset.keep = "1";
    pane.setAttribute("role", "dialog"); pane.setAttribute("aria-label", "設定");
    pane.addEventListener("click", onPaneClick);
    pane.addEventListener("input", onPaneInput);
    document.addEventListener("fullscreenchange", draw);   // Esc などで、画面の外から全画面が解かれることがある
    stage.append(pane);
    draw();
}

export function closeSettings(): void
{
    document.removeEventListener("fullscreenchange", draw);
    pane?.remove(); pane = null; host = null; asking = false;
}

/** Esc：聞いている途中なら、それだけを閉じる */
export function escSettings(): void
{
    if (asking) { asking = false; draw(); }
    else closeSettings();
}
