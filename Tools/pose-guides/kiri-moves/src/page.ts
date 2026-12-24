// 案を見比べて選ぶページ
import { burst, KINDS, shoot } from "./scene";
const $ = <E extends HTMLElement>(i: string): E => document.getElementById(i) as E, Z = Math.min(480, Math.round(230 * Math.min(2, devicePixelRatio || 1)));
let kind = 0, t = 0, run = true, speed = 1, last = performance.now(); const pick: Record<string, number> = {};
const tabs = KINDS.map((k, i) => { const b = document.createElement("button"); b.textContent = k.name; b.onclick = () => { kind = i; t = 0; build(); }; $("tabs").append(b); return b; });
let views: CanvasRenderingContext2D[] = [], cards: HTMLButtonElement[] = [];
const span = (): number => { const k = KINDS[kind] as typeof KINDS[number]; return Math.max(...k.moves.map(m => m.clip.len)) + k.rest; };
const say = (): void => { cards.forEach((c, i) => c.setAttribute("aria-pressed", String(pick[KINDS[kind]?.key ?? ""] === i))); tabs.forEach((b, i) => { const k = KINDS[i] as typeof KINDS[number]; b.setAttribute("aria-pressed", String(i === kind)); b.textContent = k.name + (pick[k.key] === undefined ? "" : (pick[k.key] as number) + 1); }); $("sum").textContent = KINDS.map(k => pick[k.key] === undefined ? `${k.name}：まだ` : `${k.name}${(pick[k.key] as number) + 1}`).join("　"); };
function build(): void
{
    const k = KINDS[kind] as typeof KINDS[number], box = $("cards"); box.innerHTML = ""; views = []; cards = [];
    k.moves.forEach((m, i) =>
    {
        const b = document.createElement("button"), c = document.createElement("canvas"), n = document.createElement("b"), p = document.createElement("span"); c.width = c.height = Z; n.textContent = `${i + 1}. ${m.name}`; p.textContent = m.note;
        b.className = "card"; b.append(c, n, p); b.onclick = () => { pick[k.key] = i; say(); }; box.append(b); cards.push(b); views.push(c.getContext("2d") as CanvasRenderingContext2D);
    });
    $<HTMLInputElement>("s").max = String(Math.round(span() * 60) - 1); say(); draw();
}
function draw(): void
{
    const k = KINDS[kind] as typeof KINDS[number]; $<HTMLInputElement>("s").value = String(Math.round(t * 60));
    k.moves.forEach((m, i) => { const g = views[i] as CanvasRenderingContext2D, q = m.clip.loop ? t % m.clip.len : Math.min(t, m.clip.len); g.clearRect(0, 0, Z, Z); g.drawImage(shoot(m, q, Z, Z, k.cx, true), 0, 0); burst(g, m, t, 0, 0, Z); });
}
const tick = (n: number): void =>
{
    const d = Math.min(0.05, (n - last) / 1000) * speed; last = n;
    if (run) { t += d; const k = KINDS[kind] as typeof KINDS[number]; if (t >= span() && k.rest) t = 0; if (!k.rest && t > 600) t = 0; draw(); } requestAnimationFrame(tick);
};
$("play").onclick = () => { run = !run; $("play").textContent = run ? "止める" : "再生"; };
$("s").oninput = () => { run = false; $("play").textContent = "再生"; t = Number($<HTMLInputElement>("s").value) / 60; draw(); };
document.querySelectorAll<HTMLButtonElement>("[data-v]").forEach(b => { b.onclick = () => { speed = Number(b.dataset.v); document.querySelectorAll("[data-v]").forEach(q => q.setAttribute("aria-pressed", String(q === b))); }; });
build(); requestAnimationFrame(tick); Object.assign(window, { ready: 1 });
