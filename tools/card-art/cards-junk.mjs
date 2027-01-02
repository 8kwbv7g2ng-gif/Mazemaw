// じゃまな札（敵が山札にまぜる、使えないカード）の絵。書き方は cards-attack.mjs と同じ。
// 手に入るカードと見分けられるように、色を、くすんだ茶と灰色にする
export const color = { deep: "#17131a", role: "#6d5a52", pale: "#e6d8bf" };
const CAP = (x, y, s, rz, ry = 0.4, z = 0) => ["tint(tint(mushroom(q), 22.0, 4.0), 21.0, 15.0)", x, y, z, rz, ry, -0.12, s];
/** 笑っている顔（山の形に細めた目と、歯を見せて開いた口）。x・y＝かさのまん中、s＝大きさ、r＝傾き */
const FACE = (x, y, s, r) => `{ vec2 f = rot(${r.toFixed(2)}) * (p - W(${x.toFixed(2)}, ${y.toFixed(2)})) / ${s.toFixed(2)}, e = vec2(abs(f.x) - 6.6, f.y + 1.6);
    float d = max(abs(length(e) - 3.2) - 0.95, e.y), m = max(length((f - vec2(0.0, 1.4)) * vec2(0.86, 1.0)) - 6.6, 1.4 - f.y);
    col = mix(col, uPale, S(0.9, 0.3, d) * 0.55); col = mix(col, INK, S(0.25, -0.15, d)); col = mix(col, INK, S(1.0, 0.5, m));
    col = mix(col, vec3(0.62, 0.20, 0.20), S(0.1, -0.5, m) * S(5.0, 6.2, f.y + f.x * f.x * 0.03)); col = mix(col, uPale, S(0.1, -0.4, m) * S(3.7, 3.1, f.y) * S(0.10, 0.24, abs(fract(f.x / 2.6 + 0.5) - 0.5) + 0.12)); }`;

export const cards = {
    // くすくす（笑いだけ）：小さな笑いだけが、肩をよせて笑っている
    giggle: { o: [CAP(0, 0.14, 1.30, 0.06), CAP(-1.18, -0.16, 0.86, 0.30, 0.9, 0.3), CAP(1.16, -0.14, 0.88, -0.26, 1.4, 0.3)], back: `mist(col, p, W(0.0, 0.05), vec2(58.0, 22.0), 7.0, uRole);`, front: FACE(0, 0.42, 1.0, 0.06) + FACE(-1.12, 0.03, 0.66, 0.30) + FACE(1.09, 0.06, 0.68, -0.26), c: [49, 34] },
};
