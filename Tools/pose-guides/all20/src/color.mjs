// 色の計算。three.js と同じ答えになるように、光の強さに直してから混ぜる（ゲームや写す道具からも使うので、three.js には頼らない）
export const INK = "#1b1520";
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, srgb = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
const read = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(q => lin(q / 255)); };
const hex = a => "#" + a.map(q => Math.round(Math.max(0, Math.min(255, srgb(Math.max(0, q)) * 255))).toString(16).padStart(2, "0")).join("");
/** 暗くした色 */
export const shade = (c, k = .74) => hex(read(c).map(q => q * k));
/** 2つの色を混ぜる。k＝b の割合 */
export const mixc = (a, b, k) => { const p = read(a), q = read(b); return hex(p.map((x, i) => x + (q[i] - x) * k)); };
