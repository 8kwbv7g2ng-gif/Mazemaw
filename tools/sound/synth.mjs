// 効果音を計算だけで作る部品。録音した音も AI の音も使わない（権利の心配を無くすため）。
// 1つの音は「層」を重ねて作る。層の種類は LAYERS の5つ。音の中身（どの層をどう重ねるか）は list.mjs に書く。
// 乱数は種つき。同じ中身なら、いつ作っても同じ音になる。

export const SR = 44100;
const TAU = Math.PI * 2;

/** 種つきの乱数（0以上1未満） */
function random(seed)
{
    let a = seed >>> 0;
    return () =>
    {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** [[割合0〜1, 値], …] の折れ線を読む。高さ（Hz）は、耳の感じ方に合わせて比で動かす */
function along(path, p)
{
    if (typeof path === "number") return path;
    let i = 1;
    while (i < path.length - 1 && p > path[i][0]) i++;
    const [p0, v0] = path[i - 1], [p1, v1] = path[i], k = Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));
    return v0 * Math.pow(v1 / v0, k);
}

/** 特定の高さだけを通すふるい。高さを動かしても壊れない形（TPT）を使う */
function bandpass()
{
    let s1 = 0, s2 = 0;
    return (x, freq, q) =>
    {
        const g = Math.tan(Math.PI * Math.min(freq, SR * 0.45) / SR), k = 1 / q, a = 1 / (1 + g * (g + k));
        const v1 = a * (s1 + g * (x - s2)), v2 = s2 + g * v1;
        s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
        return v1 * k;
    };
}

/** 立ち上がり a 秒、そのあと d 秒で約1/1000になる音量の形 */
const fade = (t, a, d) => (t < a ? t / a : Math.exp(-6.9 * (t - a) / d));

const LAYERS = {
    /** 風・こすれ：ざらざらした音を、ふるいの高さを動かしながら通す。rise＝音量が一番大きくなる割合 */
    air(out, at, o, rnd)
    {
        const f = bandpass(), n = Math.round(o.dur * SR), rise = o.rise ?? 0.5;
        for (let i = 0; i < n; i++)
        {
            const p = i / n, vol = p < rise ? Math.pow(p / rise, 2) : Math.pow((1 - p) / (1 - rise), o.fall ?? 2);
            out(at + i, f(rnd() * 2 - 1, along(o.freq, p), o.q ?? 1.2) * vol * o.gain);
        }
    },
    /** 物をたたいた響き：parts＝[高さ, 強さ, 消えるまでの秒]。金属は整数倍からずらし、木や石は早く消す */
    ring(out, at, o, rnd)
    {
        for (const [freq, power, decay] of o.parts)
        {
            const n = Math.round(decay * SR), ph = rnd() * TAU, beat = o.beat ?? 0;       // beat＝わずかに高さの違う2本を重ねた、うなり
            for (let i = 0; i < n; i++)
            {
                const t = i / SR, w = Math.sin(TAU * freq * t + ph) + (beat ? 0.6 * Math.sin(TAU * freq * (1 + beat) * t) : 0);
                out(at + i, w * power * fade(t, o.attack ?? 0.0008, decay) * o.gain);
            }
        }
    },
    /** 高さの動く1本の音：低く落とすと「ドスッ」、上げると「ポッ」。shape＝sine・tri・pulse。
     * warm＝音をつぶして倍音を足す強さ。低い音だけだと、スマホの小さいスピーカーではほとんど聞こえない */
    tone(out, at, o)
    {
        const n = Math.round(o.dur * SR);
        let ph = 0;
        for (let i = 0; i < n; i++)
        {
            const p = i / n;
            ph += along(o.freq, p) / SR;
            const x = ph % 1, w = o.shape === "tri" ? 4 * Math.abs(x - 0.5) - 1 : o.shape === "pulse" ? pulse(x, along(o.freq, p) / SR) : Math.sin(TAU * x);
            const v = o.warm ? Math.tanh(o.warm * (w + 0.35)) - Math.tanh(o.warm * 0.35) : w;      // 0.35＝上下で形を変え、偶数倍の音も出す
            out(at + i, v * fade(i / SR, o.attack ?? 0.002, o.dur) * Math.min(1, (n - i) / 200) * o.gain);
        }
    },
    /** 細かいつぶ：短い響きをたくさん散らす。引っかき・砂利・じゃらじゃら */
    grains(out, at, o, rnd)
    {
        for (let g = 0; g < o.count; g++)
        {
            const p = Math.pow(rnd(), o.early ?? 1), start = at + Math.round(p * o.dur * SR), f = bandpass();
            const freq = o.low * Math.pow(o.high / o.low, rnd()), power = (0.4 + 0.6 * rnd()) * (1 - 0.6 * p), n = Math.round(o.each * SR);
            for (let i = 0; i < n; i++) out(start + i, f(rnd() * 2 - 1, freq, o.q ?? 3) * fade(i / SR, 0.0005, o.each) * power * o.gain);
        }
    },
    /** 当たった瞬間の、ごく短い「チッ」 */
    click(out, at, o, rnd)
    {
        const f = bandpass(), n = Math.round((o.dur ?? 0.012) * SR);
        for (let i = 0; i < n; i++) out(at + i, f(rnd() * 2 - 1, o.freq, o.q ?? 0.8) * fade(i / SR, 0.0003, o.dur ?? 0.012) * o.gain);
    },
};

/** 角のある音。角をそのまま作ると耳に痛い雑音が混じるので、角だけ丸める（PolyBLEP） */
function pulse(x, dt)
{
    const corner = t => (t < dt ? -Math.pow(t / dt - 1, 2) : t > 1 - dt ? Math.pow((t - 1) / dt + 1, 2) : 0);
    return (x < 0.5 ? 1 : -1) + corner(x) - corner((x + 0.5) % 1);
}

/** 石の通路の響き。全部の音に同じ形で少しだけ付けて、同じ場所で鳴っているように聞かせる */
function room(dry, wet)
{
    const sum = new Float32Array(dry.length);
    for (const [ms, back] of [[29.7, 0.62], [37.1, 0.6], [41.1, 0.58], [43.7, 0.56]])
    {
        const d = Math.round(ms * SR / 1000), line = new Float32Array(d);
        let dull = 0;
        for (let i = 0; i < dry.length; i++)
        {
            const y = line[i % d];
            dull += 0.35 * (y - dull);                 // 石に当たるたびに、高い音から消える
            line[i % d] = dry[i] + dull * back;
            sum[i] += y * 0.25;
        }
    }
    for (const ms of [5, 1.7])
    {
        const d = Math.round(ms * SR / 1000), line = new Float32Array(d);
        for (let i = 0; i < sum.length; i++)
        {
            const y = line[i % d], x = sum[i] + y * 0.7;
            line[i % d] = x; sum[i] = y - x * 0.7;
        }
    }
    return dry.map((x, i) => x + sum[i] * wet);
}

/** 一番大きい 50ミリ秒の強さ。短い音どうしの「聞こえる大きさ」をそろえるのに使う */
export function loudness(buf)
{
    const w = Math.round(0.05 * SR);
    let sum = 0, best = 0;
    for (let i = 0; i < buf.length; i++)
    {
        sum += buf[i] * buf[i] - (i >= w ? buf[i - w] * buf[i - w] : 0);
        best = Math.max(best, sum);
    }
    return Math.sqrt(best / w);
}

/** 1つの音を作る。level＝聞こえる大きさ（50ミリ秒の強さ）。返すのは -1〜1 の数の列 */
export function render(sound, level)
{
    const dry = new Float32Array(Math.round((sound.dur + 0.35) * SR));      // 0.35＝響きが消えるまでの余り
    sound.layers.forEach((o, i) =>
    {
        LAYERS[o.kind]((at, v) => { if (at >= 0 && at < dry.length) dry[at] += v; }, Math.round((o.at ?? 0) * SR), o, random(sound.seed * 1000 + i));
    });
    let buf = room(dry, sound.room ?? 0.25);
    // 直流（音にならない偏り）を抜く。残すと、鳴り始めと終わりに「プツッ」と言う
    let px = 0, py = 0;
    buf = buf.map(x => { py = x - px + 0.995 * py; px = x; return py; });
    const gain = level / loudness(buf);
    // 飛び出た所だけを丸める。0.95 を超えないので、音割れしない
    buf = buf.map(x => { const v = x * gain, a = Math.abs(v); return a < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); });
    let end = buf.length;
    while (end > 1 && Math.abs(buf[end - 1]) < 0.0015) end--;
    buf = buf.slice(0, end);
    const tail = Math.min(400, end);
    for (let i = 0; i < tail; i++) buf[end - 1 - i] *= i / tail;
    return buf;
}

/** 16bit・1チャンネルの WAV にする */
export function wav(buf)
{
    const b = Buffer.alloc(44 + buf.length * 2);
    b.write("RIFF", 0); b.writeUInt32LE(36 + buf.length * 2, 4); b.write("WAVEfmt ", 8);
    b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28);
    b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(buf.length * 2, 40);
    buf.forEach((v, i) => b.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
    return b;
}
