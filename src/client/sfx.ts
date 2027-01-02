// 効果音を鳴らす。だれの、どの動きの、何秒に、どの音かは cues.ts。音は CC0 の素材を重ねて作った mp3（作り方は tools/make-sfx.py、権利は docs/assets-licenses.md）。
// 音楽（bgm.ts）とは別の AudioContext を使う。音楽は、0 にすると AudioContext ごと止めるので、いっしょだと効果音まで止まる。
import { away } from "./bgm";
import { type Ring, ringsFor, seVolume, skipOf, type Sound, SOUNDS, soundsOf, split, type Visit } from "./cues";
import type { Moment } from "./puppet";
import { prefs } from "./settings";

const AHEAD = 0.07;                                        // 何秒先の音まで予約しておくか。こまの間隔がゆれても、音の間隔はゆれない
const STALE = 0.3;                                         // これより前に過ぎた音は、もう鳴らさない（画面が長く止まったとき）
const SAME = 0.03;                                         // 同じ音が、これより短い間に重なったら、1つにする（重ねても、うるさくなるだけ）
const FIRST = 0.02;                                        // 音の頭とみなす大きさ。tools/make-sfx.py の FIRST と同じ
const ROOM = 3, KNEE = 0.6;                                // 音が重なって大きくなりすぎたとき、割れないように丸める：丸められる大きさの上限と、丸め始める大きさ
const SAMPLE: Sound = "slash";                             // 設定で大きさを変えたとき、ためしに鳴らす音
const SAMPLE_MS = 160;                                     // つまみを動かしている間、ためしの音を続けて鳴らさない

let ctx: AudioContext | null = null, out: GainNode | null = null, sampling = 0;
const loads = new Map<Sound, Promise<void>>(), ready = new Map<Sound, { buffer: AudioBuffer; from: number }>(), last = new Map<Sound, number>();

const silent = (): boolean => seVolume(prefs) === 0 || (prefs.mute && away());

/** 音を読んで、すぐ鳴らせる形にする。読めなくても、遊べる */
function load(name: Sound): Promise<void>
{
    const c = ctx, was = loads.get(name);
    if (was || !c) return was ?? Promise.resolve();
    const p = fetch("assets/sfx/" + name + ".mp3?v=" + SOUNDS[name].v).then(r => { if (!r.ok) throw new Error("音を読めない：" + name); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)).then(buffer =>
    {
        // mp3 は、読む機械によって、頭に短い無音が付く。作ったときに測った「音の頭」と比べて、ずれを消す
        const d = buffer.getChannelData(0), head = Math.max(0, d.findIndex(v => Math.abs(v) > FIRST)) / buffer.sampleRate;
        ready.set(name, { buffer, from: Math.max(0, head) });
    });
    loads.set(name, p.catch(() => { loads.delete(name); }));      // 電波が切れただけなら、次に読み直す
    return loads.get(name) as Promise<void>;
}

/** wait 秒後に鳴らす。skip＝音の頭から、何秒の所から鳴らすか */
function ring(name: Sound, wait: number, skip: number, vol: number, rate: number): void
{
    const c = ctx, to = out, s = ready.get(name);
    if (!c || !to || !s || c.state !== "running" || silent()) return;
    const at = c.currentTime + Math.max(0, wait);
    if (Math.abs(at - (last.get(name) ?? -1)) < SAME) return;
    last.set(name, at);
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = s.buffer; src.playbackRate.value = rate;
    gain.gain.value = vol;
    if (skip > 0) { gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(vol, at + 0.006); }      // 途中から鳴らすと、プツッと言うので、短くふくらませる
    src.connect(gain).connect(to);
    src.start(at, s.from + skip);
}

/** 音が出るまでの、端末の遅れ（秒）。その分だけ早く鳴らす。分からない端末では 0。大きすぎる値（無線のイヤホンなど）は、動きより先に鳴って聞こえることがあるので、ほどほどにする */
const lag = (): number => Math.min(0.1, ctx?.outputLatency || ctx?.baseLatency || 0);

let who = "", seen = "", rings: readonly Ring[] = [];
/** 人形のいまの動きに合わせて、鳴らす時間の来た音を鳴らす。1こまごとに呼ぶ（hero.ts）。now＝そのこまの時刻（requestAnimationFrame が渡す値）。カードを出したすぐあとのこまは、画面の作り直しに時間を取られて、計算がその時刻より遅れて始まる。その分も早く鳴らす */
export function follow(id: string, { name, n, t, stop }: Moment, herd: readonly Visit[], now: number): void
{
    const key = id + "/" + name + "/" + n;
    // 動きの途中から見たとき（もう倒れている人など）は、過ぎた音は鳴らさない。ただし、重い端末では、はじめの1こまが少し遅れる（0.2秒ほど）ので、
    // STALE より手前なら、出だしの音も鳴らす（変更前 t <= AHEAD。ダメージの音（0.05秒）が、まるごと鳴らないことがあった）
    if (key !== seen) { seen = key; rings = ringsFor(id, name, herd).filter(r => t <= STALE || r.at > t); }
    if (!rings.length) return;
    const late = lag() + Math.min(0.3, Math.max(0, performance.now() - now) / 1000), { due, later } = split(rings, t + late, AHEAD, stop);
    rings = later;
    for (const r of due) if (r.at > t - STALE) ring(r.name, r.start - t - late, skipOf(r, t + late), r.vol, r.rate);
}

/** 動きに付かない音を、sec 秒後に鳴らす（敵が倒れる音など。ここで使う音は、EXTRA にも書く） */
export function sound(name: Sound, sec = 0, vol = 1, rate = 1): void { ring(name, sec - (SOUNDS[name].at - SOUNDS[name].first) / rate, 0, vol, rate); }

/** 「動きを減らす」設定の人には、動きを見せないので、当たる瞬間の音だけを、すぐ鳴らす */
export function hitOnly(id: string, move: string, hit: number): void { for (const r of ringsFor(id, move)) if (Math.abs(r.at - hit) < 0.04) ring(r.name, 0, 0, r.vol, r.rate); }

const EXTRA: readonly Sound[] = ["fall"];                 // 人形の動きに付かない音（敵が倒れる音）
/** その人の音を、先に読んでおく（はじめの1回が、鳴らずに終わらないように）。「効果音」が 0 の間は読まない（sfxChanged で上げたときに読む） */
export function readySounds(id: string): void { who = id; if (id && seVolume(prefs) > 0) for (const k of [...soundsOf(id), ...EXTRA]) void load(k); }

/** 設定の「音」を変えたとき。sample＝その大きさで、ためしに1回鳴らす */
export function sfxChanged(sample: boolean): void
{
    if (!ctx || !out) return;
    out.gain.setTargetAtTime(seVolume(prefs), ctx.currentTime, 0.02);
    readySounds(who);
    if (!sample) return;
    wake();
    window.clearTimeout(sampling);
    sampling = window.setTimeout(() => void load(SAMPLE).then(() => ring(SAMPLE, 0, 0, 1, 1)), SAMPLE_MS);
}

/** ブラウザは、画面を1度押すまで音を出させない。押されるたびに確かめる */
function wake(): void { if (ctx && ctx.state !== "running" && !silent()) ctx.resume().catch(() => { /* まだ許されていない。押されたときに、また呼ばれる */ }); }

/** 最初に1回だけ呼ぶ */
export function startSfx(): void
{
    if (typeof AudioContext === "undefined") return;       // 音を出せないブラウザでも、遊べる
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = seVolume(prefs);
    const fit = ctx.createGain(), soft = ctx.createWaveShaper(), n = 2049;
    fit.gain.value = 1 / ROOM;
    soft.curve = Float32Array.from({ length: n }, (_, i) => { const x = (i / (n - 1) * 2 - 1) * ROOM, a = Math.abs(x), k = 1 - KNEE; return a <= KNEE ? x : Math.sign(x) * (KNEE + k * Math.tanh((a - KNEE) / k)); });
    out.connect(fit).connect(soft).connect(ctx.destination);
    for (const k of ["pointerdown", "pointerup", "click", "keydown"]) addEventListener(k, wake, true);      // どれで許されるかは、ブラウザと、指かマウスかで違う（bgm.ts と同じ）
}
