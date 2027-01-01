// 音楽を鳴らす。曲は AI（Magenta RealTime 2）で作った mp3（作り方は tools/make-bgm.py、権利は docs/assets-licenses.md）。どの画面でどの曲かは music.ts。
// <audio> の繰り返しは、曲の頭と終わりの間に短い無音が入るので、Web Audio で「余りを除いた所」だけを繰り返す。
import battle from "./music/battle.mp3";
import lens from "./music/lens.json";
import map from "./music/map.mp3";
import shop from "./music/shop.mp3";
import title from "./music/title.mp3";
import { levelOf, placeIn, Track, volumeOf } from "./music";
import { prefs } from "./settings";

const FILES: Readonly<Record<Track, string>> = { title, battle, map, shop };
const PAD = 0.25;                                          // mp3 の前後に付けてある、反対側の端の長さ（秒）。tools/make-bgm.py の PAD と同じ
const FADE = { out: 1.5, in: 1.2, battle: 0.35, hush: 0.25 } as const;      // 曲の替わり目と、黙るとき（秒）。戦いの曲だけは、始まりが分かるように早く出す
const STEEP = 5;                                           // 音を下げる急さ。setTargetAtTime は少しずつ近づくだけで 0 にならないので、上の秒数のあいだに 1/150 まで下がる急さにする（その後に止めても、プツッと鳴らない）
const HELD = 2;                                            // 音に戻した曲は1つで約30MBあるので、持っておくのは2つまで（行き来の多い、地図と戦い）

interface Playing { track: Track; src: AudioBufferSourceNode; gain: GainNode; since: number; from: number }

let ctx: AudioContext | null = null, out: GainNode | null = null, now: Playing | null = null, want: Track | null = null, hushing = 0;
let mapAt = 0;                                             // 地図の曲を止めた所。戦いのたびに頭へ戻ると、いつも同じ所ばかり聞くことになるので、続きから流す
const packed = new Map<Track, Promise<ArrayBuffer>>(), open = new Map<Track, Promise<AudioBuffer>>();

/** ほかのアプリやタブを見ている（効果音も、これで黙る。sfx.ts） */
export const away = (): boolean => document.hidden || !document.hasFocus();
const quiet = (): boolean => volumeOf(prefs) === 0 || (prefs.mute && away());

function fetched(track: Track): Promise<ArrayBuffer>
{
    let p = packed.get(track);
    if (!p)
    {
        p = fetch(FILES[track]).then(r => { if (!r.ok) throw new Error("曲を読めない：" + track); return r.arrayBuffer(); });
        p.catch(() => packed.delete(track));               // 電波が切れただけなら、次にその画面へ来たときに読み直す
        packed.set(track, p);
    }
    return p;
}

function opened(c: AudioContext, track: Track): Promise<AudioBuffer>
{
    const had = open.get(track), p = had ?? fetched(track).then(b => c.decodeAudioData(b.slice(0)));      // decodeAudioData は渡した物を使い切るので、写しを渡す
    if (!had) p.catch(() => open.delete(track));
    open.delete(track); open.set(track, p);                // 最後に使った順に並べる
    for (const k of open.keys()) if (open.size > HELD && k !== now?.track) open.delete(k);
    return p;
}

function fadeOut(p: Playing, c: AudioContext): void
{
    if (p.track === "map") mapAt = placeIn(p.from + c.currentTime - p.since, lens.map);
    p.gain.gain.cancelScheduledValues(c.currentTime);
    p.gain.gain.setTargetAtTime(0, c.currentTime, FADE.out / STEEP);
    p.src.stop(c.currentTime + FADE.out);
}

/** いまの画面の曲に替える。次の曲の用意ができるまでは、前の曲を流しておく */
async function swap(): Promise<void>
{
    const track = want;
    if (!ctx || !out || !track || now?.track === track || volumeOf(prefs) === 0) return;      // 音楽を 0 にしている人には、読みこませない
    const c = ctx, to = out;
    let buffer: AudioBuffer;
    try { buffer = await opened(c, track); } catch { return; }      // 曲が無くても、ゲームは続けられる
    if (want !== track || (now as Playing | null)?.track === track) return;      // 読んでいる間に、画面が変わった
    if (now) fadeOut(now, c);
    const src = c.createBufferSource(), gain = c.createGain(), from = track === "map" ? mapAt : 0;
    src.buffer = buffer; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + lens[track];
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.linearRampToValueAtTime(levelOf(prefs, track), c.currentTime + (track === "battle" ? FADE.battle : FADE.in));
    src.connect(gain).connect(to);
    src.start(0, PAD + from);
    now = { track, src, gain, since: c.currentTime, from };
    for (const k of Object.keys(FILES) as Track[]) fetched(k).catch(() => { /* 使うときに読み直す */ });      // ほかの曲も先に読んでおき、画面が変わったらすぐ替える
}

/** 音の大きさと、鳴らす・黙るを、設定と「見ているか」に合わせる */
function settle(): void
{
    if (!ctx || !out) return;
    const c = ctx;
    window.clearTimeout(hushing);
    out.gain.cancelScheduledValues(c.currentTime);
    out.gain.setTargetAtTime(quiet() ? 0 : volumeOf(prefs), c.currentTime, FADE.hush / STEEP);
    if (quiet()) hushing = window.setTimeout(() => void c.suspend(), FADE.hush * 1000);      // 音を下げきってから止める（いきなり止めると、プツッと鳴る）
    else if (c.state !== "running") c.resume().catch(() => { /* まだ1度も押されていない。押されたときに、また呼ばれる */ });
    void swap();
}

/** 画面を描くたびに呼ぶ。同じ曲のままなら、何もしない */
export function playMusic(track: Track): void
{
    if (want === track) return;
    want = track;
    void swap();
}

/** 設定の「音」を変えたとき */
export function musicChanged(): void
{
    if (ctx && now)
    {
        const g = now.gain.gain;
        g.cancelScheduledValues(ctx.currentTime);
        g.setTargetAtTime(levelOf(prefs, now.track), ctx.currentTime, FADE.hush / STEEP);
    }
    settle();
}

/** 最初に1回だけ呼ぶ。ブラウザは、画面を1度押すまで音を出させないので、押されるたびに確かめる */
export function startMusic(): void
{
    if (typeof AudioContext === "undefined") return;       // 音を出せないブラウザでも、遊べる
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = volumeOf(prefs); out.connect(ctx.destination);
    const wake = (): void => { if (ctx?.state !== "running" && !quiet()) settle(); };
    for (const k of ["pointerdown", "pointerup", "click", "keydown"]) addEventListener(k, wake, true);      // どれで許されるかは、ブラウザと、指かマウスかで違う
    document.addEventListener("visibilitychange", settle);
    addEventListener("blur", settle);
    addEventListener("focus", settle);
}
