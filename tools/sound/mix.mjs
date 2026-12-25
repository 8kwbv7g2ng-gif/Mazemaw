// 録音・制作された音の素材（tools/sound/src/）を、切る・重ねる・大きさをそろえるだけの部品。
// 音そのものをコードで作らない：コードで作った音は、ユーザーが聞いて「ゲームの音として使えない」と決めた（2026-12-25）。
import { execFileSync } from "node:child_process";

export const SR = 44100;
const SRC = new URL("./src/", import.meta.url).pathname;

/** 素材を1チャンネルの数の列にする。rate＝速さ（1より小さいと、低く重くなる） */
function load(file, rate = 1)
{
    const b = execFileSync("ffmpeg", ["-v", "error", "-i", SRC + file, "-af", `aresample=${SR},asetrate=${Math.round(SR * rate)},aresample=${SR}`, "-ac", "1", "-f", "f32le", "pipe:1"], { maxBuffer: 1 << 28 });
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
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

/** layers＝[素材, 鳴らし始める秒, 大きさ, 速さ] を重ねて、聞こえる大きさを level にそろえる。返すのは -1〜1 の数の列 */
export function mix(layers, level)
{
    const parts = layers.map(([file, at = 0, vol = 1, rate = 1]) =>
    {
        const x = load(file, rate);
        return { x, at: Math.round(at * SR), vol: vol / loudness(x) };      // 素材ごとの録音の大きさの差を消してから重ねる
    });
    let buf = new Float32Array(Math.max(...parts.map(p => p.at + p.x.length)));
    for (const { x, at, vol } of parts) x.forEach((v, i) => { buf[at + i] += v * vol; });
    // コインや石は、一瞬だけ飛び出る音なので、そのままだと小さく聞こえる。飛び出た所だけを丸めて持ち上げる（2.5倍まで。丸めすぎると音が濁る）
    const peak = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0), gain = Math.min(level / loudness(buf), 2.5 * 0.89 / peak);
    buf = buf.map(x => { const v = x * gain, a = Math.abs(v); return a < 0.5 ? v : Math.sign(v) * (0.5 + 0.39 * Math.tanh((a - 0.5) / 0.39)); });
    // 頭と終わりの、聞こえない所を切る（押してから鳴るまでを遅らせない）
    let from = 0, end = buf.length;
    while (from < end && Math.abs(buf[from]) < 0.004) from++;
    while (end > from + 1 && Math.abs(buf[end - 1]) < 0.0015) end--;
    buf = buf.slice(from, end);
    const head = Math.min(44, buf.length), tail = Math.min(660, buf.length);
    for (let i = 0; i < head; i++) buf[i] *= i / head;
    for (let i = 0; i < tail; i++) buf[buf.length - 1 - i] *= i / tail;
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
