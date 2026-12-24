// 武器・防具の絵の、描き方5案（見本。ゲームには未使用）。形は1つだけ用意し、線・塗り・影の付け方だけを変える。
// 色は src/client/skin.ts と同じ値（ゲームに入れるときは skin.ts の色を使う）。
const C = { ink: "#e8dcc0", dark: "#14111a", bg: "#2a2431", steel: "#c8ccd8", stone: "#8a8a96", stoneDark: "#4a4452", gold: "#ffb85c", wood: "#8a5a2a", woodLight: "#a8742f", def: "#5a88b8", sub: "#b9b0a0", atk: "#c0605a", cloth: "#7d7290" };

// 形：[塗る色, 線の形]。斜め（左前を向いた向き）から見た形で描く。色の頭の「-」は、横や奥を向いた面（1段濃い、平らな色）、「.」は、線の無いまだら（さび）。
// 色が無い物（null）は、中の線だけ。tilt の物は、斜め45度に傾けて置く。upright は傾けない部分（垂れた布・札）
const GEAR = {
    w3: { name: "古びた短剣", tilt: [["-stone", "M19 80L30 69L72 60L62 70Z"], ["stone", "M34 72V42L42 37L35 30L36 18L51 -6L56 69Z"], ["-stone", "M51 -6L66 14V32L59 38L66 45V65L56 69Z"], [".woodLight", "M36 69V52L41 47L47 55L44 62L51 69Z M42 24L48 18L49 27L45 31Z M57 22L63 27L60 32L57 30Z M58 65L57 54L64 50V63Z"], ["stone", "M19 80L62 69L58 74L64 79L19 91Z"], ["sub", "M41 85L58 81L59 100L42 102Z"], [null, "M42 94L58 86 M43 101L59 94"], ["stone", "M50 99A10 8.5 0 1 1 49.9 99Z"]], upright: [["sub", "M22 70L36 73L38 94L32 88L28 99L24 88L17 90Z"]] },
    w1: { name: "鉄の剣", tilt: [["-stone", "M18 81L29 70L84 57L75 67Z"], ["stone", "M38 73L39 13L52 -10L56 70Z"], ["-stone", "M52 -10L63 11V38L57 43L63 49V66L56 70Z"], ["-stone", "M75 67L84 57V69L75 79Z"], ["stone", "M18 81L75 67V79L18 94Z"], ["wood", "M43 88L56 85L57 103L44 105Z"], [null, "M44 99L56 92"], ["stone", "M50 101A10 9.5 0 1 1 49.9 101Z"]] },
    w2: { name: "鋼の剣", tilt: [["steel", "M33 76L35 16L52 -14L57 73Z"], ["-steel", "M52 -14L68 13L67 70L57 73Z"], [null, "M46 21L47 62"], ["gold", "M56 88Q28 97 16 83Q8 72 14 63Q23 58 27 67Q31 78 46 75L58 72Q70 68 71 58Q74 50 82 54Q87 61 82 70Q75 83 56 88Z"], ["def", "M42 91L57 87L58 104L43 106Z"], [null, "M43 101L57 94"], ["gold", "M51 102A11 10 0 1 1 50.9 102Z"]] },
    a3: { name: "木の盾", flat: [["-stone", "M54 7C76 7 88 26 88 50C88 74 76 93 54 93L46 92V8Z"], ["stone", "M46 7A34 43 0 1 1 45.9 7Z"], ["wood", "M45 16A26 34 0 1 1 44.9 16Z"], [null, "M33 20Q26 50 33 80 M55 19Q50 50 55 81 M61 29L67 40"], ["stone", "M19 45Q42 51 71 45V55Q42 61 19 55Z"], ["-stone", "M47 35A13 16 0 1 1 46.9 35Z"], ["stone", "M42 38A11 13 0 1 1 41.9 38Z"], ["gold", "M39 47A4 5 0 1 1 38.9 47Z"]] },
    a1: { name: "革の鎧", flat: [["-wood", "M34 13Q46 3 60 10L58 24L38 26Z"], ["wood", "M26 70Q50 82 76 66L83 87Q80 94 74 89Q70 97 63 92Q58 99 51 94Q45 100 39 94Q33 98 28 91Q22 94 19 88Z"], [null, "M31 74L28 90 M41 77L39 93 M52 77V93 M63 75L64 91 M71 71L75 88"], ["woodLight", "M33 12Q42 33 61 10L77 20L79 44Q78 58 75 66Q50 80 27 69Q22 57 21 45Q21 30 24 18Z"], ["-woodLight", "M61 10L77 20L79 44Q78 58 75 66L64 71Q68 50 62 32Z"], [null, "M36 34L46 38 M46 31L36 41 M35 45L45 49 M45 42L35 52 M36 56L46 60 M46 53L37 63"], ["wood", "M33 12Q18 15 14 27Q12 35 13 43L24 45Q24 28 36 17Z"], ["wood", "M60 9Q82 9 91 25Q95 36 92 49Q80 45 69 50Q71 32 57 17Z"], [null, "M69 38Q81 33 93 38"], ["-wood", "M26 66Q50 78 76 63L78 72Q50 88 25 75Z"], ["gold", "M34 70L48 73L47 86L34 82Z"]] },
    a2: { name: "鋼の鎧", flat: [["-stone", "M34 13Q46 2 60 10L58 24L38 26Z"], ["gold", "M20 85Q51 100 84 81L87 90Q52 109 16 93Z"], ["steel", "M23 76Q51 90 80 73L84 83Q52 101 19 87Z"], ["steel", "M28 65Q50 76 74 61L80 74Q52 90 22 78Z"], ["steel", "M33 13Q44 30 61 10L77 20L79 44Q78 56 74 65Q50 78 28 68Q22 57 21 45Q21 30 24 18Z"], ["-steel", "M61 10L77 20L79 44Q78 56 74 65L63 70Q66 50 60 31Z"], [null, "M41 30Q34 46 42 72 M22 53Q42 68 64 58"], ["gold", "M32 12Q43 25 60 8L64 14Q45 36 28 17Z"], ["steel", "M31 13Q17 15 13 28Q11 36 12 44L24 46Q24 28 35 18Z"], ["steel", "M61 8Q83 8 92 25Q96 36 93 49Q80 45 68 51Q71 32 58 17Z"], [null, "M71 35Q83 30 94 36 M12 35L24 37"], ["gold", "M12 41L24 43V50L12 48Z"], ["gold", "M68 46Q80 41 94 45L93 53Q80 49 68 54Z"]] },
    weapon_tmp: { name: "仮の武器", tilt: [["cloth", "M38 6Q50 -12 60 4L64 34L73 56L68 72L72 104Q50 122 28 106L33 74L27 58L36 34Z"], [null, "M39 8Q50 18 61 12 M35 62Q52 74 70 64 M31 92Q46 102 62 98"], ["-cloth", "M50 97A21 11 -4 1 1 49.9 97Z"], [null, "M50 113Q42 112 42 107Q46 101 56 103Q64 106 60 112"], ["gold", "M36 25Q50 34 63 25L64 33Q50 42 35 33Z"], ["gold", "M29 46Q50 60 69 46L71 54Q50 69 27 55Z"], ["gold", "M32 77Q50 90 68 77L69 85Q50 99 32 85Z"]], upright: [[null, "M53 53L66 66"], ["sub", "M59 71L69 65L77 72L76 91L58 89Z"], [null, "M68 73V73.5"]] },
    armor_tmp: { name: "仮の防具", flat: [["-wood", "M28 90V94A24 6 0 0 0 76 94V90Z"], ["wood", "M52 84A24 6 0 1 1 51.9 84Z"], ["cloth", "M41 3Q54 1 56 13Q57 19 60 22L78 27Q88 32 87 46Q82 49 77 47L75 58Q79 72 88 83Q79 91 70 85Q61 93 50 87Q40 93 32 86Q24 90 16 83Q24 71 27 57L25 45Q20 46 16 43Q15 31 24 26L35 21Q37 18 34 13Q33 5 41 3Z"], [null, "M36 21Q46 29 59 22 M31 31Q34 39 28 47 M68 32Q66 42 75 49 M46 33Q44 43 48 52 M32 67L28 82 M68 66L74 82"], ["gold", "M25 52Q49 64 77 51L78 60Q50 74 25 61Z"], [null, "M42 67L49 71"], ["sub", "M40 75L49 69L58 75L57 90L41 89Z"], [null, "M49 77V77.5"]] },
};

const STYLES = [
    { id: 1, name: "商人・カードと同じ", note: "ベタ塗り＋クリーム色の線。いまのゲームの絵と、まったく同じ描き方" },
    { id: 2, name: "1に、影を1段だけ", note: "平らなまま、右下にだけ濃い色を1段。少しだけ見ごたえが増える" },
    { id: 3, name: "ペン画に、うすい色", note: "手描きのゆれた細い線。色は少しずらして、うすくのせる" },
    { id: 4, name: "キャラの絵に寄せる", note: "黒い線と深い色。ふちに金色の光。キリやノアの横に置いてもなじむ" },
    { id: 5, name: "線だけ（地図の印と同じ）", note: "色をほとんど使わない。小さくても見やすく、いちばんあっさり" },
];

const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
let uid = 0;

/** 影・光のふち：同じ形をずらして引いた残りを塗る */
function rimOf(d, dx, dy, fill, extra)
{
    const id = "m" + (++uid);
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-60" y="-60" width="220" height="220"><path d="${d}" fill="#fff"/><path d="${d}" fill="#000" transform="translate(${dx} ${dy})"/></mask><path d="${d}" fill="${fill}" mask="url(#${id})" ${extra || ""}/>`;
}

function part([key, d], st, turned)
{
    const side = key && key[0] === "-", spot = key && key[0] === ".", col = side || spot ? key.slice(1) : key, base = col ? (side ? mix(C[col], C.dark, 0.36) : C[col]) : null, J = 'stroke-linejoin="round" stroke-linecap="round"';
    if (spot) return st === 5 ? "" : `<path d="${d}" fill="${mix(base, C.dark, st === 4 ? 0.25 : 0.08)}" opacity="${st === 3 ? 0.7 : 1}"/>`;
    const [sx, sy] = turned ? [-7, 0] : [-5, -5];                       // 傾けた物も、画面の右下が影になるようにする
    if (st === 1 || st === 2)
    {
        if (!base) return `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="2" ${J}/>`;
        return `<path d="${d}" fill="${base}"/>` + (st === 2 ? rimOf(d, sx, sy, mix(base, C.dark, 0.38)) : "") + `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="3" ${J}/>`;
    }
    if (st === 3)
    {
        if (!base) return `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.3" opacity=".9" ${J}/>`;
        return `<path d="${d}" fill="${mix(base, C.bg, 0.30)}" transform="translate(2.2 1.8)"/>` + rimOf(d, sx * 1.5, sy * 1.5, "url(#hatch)") + `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.9" ${J}/>`;
    }
    if (st === 4)
    {
        const deep = base ? mix(base, "#2a1a14", col === "steel" ? 0.10 : 0.16) : null;
        if (!base) return `<path d="${d}" fill="none" stroke="${C.dark}" stroke-width="2.2" opacity=".85" ${J}/>`;
        const [rx, ry] = turned ? [-3, 1] : [-2.4, 2.4];
        return `<path d="${d}" fill="${deep}" stroke="${C.dark}" stroke-width="4.5" ${J}/><path d="${d}" fill="${deep}"/>` + rimOf(d, sx * 1.1, sy * 1.1, mix(deep, C.dark, 0.40)) + rimOf(d, rx, ry, "#ffcf87", 'opacity=".9"') + `<path d="${d}" fill="none" stroke="${C.dark}" stroke-width="1.5" ${J}/>`;
    }
    if (!base) return `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="2.2" ${J}/>`;
    return `<path d="${d}" fill="${col === "gold" ? C.gold : C.bg}" stroke="${C.ink}" stroke-width="3" ${J}/>`;
}

function gearSvg(id, st, size)
{
    const g = GEAR[id], f = st === 3 ? ' filter="url(#wob)"' : "";
    const tilt = (g.tilt || []).map(p => part(p, st, true)).join(""), flat = (g.flat || []).concat(g.upright || []).map(p => part(p, st, false)).join("");
    return `<svg width="${size}" height="${size}" viewBox="-3 -3 106 106" style="display:block;overflow:visible"><g${f}>` + (tilt ? `<g transform="translate(50 50) rotate(45) scale(.98) translate(-50 -53)">${tilt}</g>` : "") + flat + "</g></svg>";
}

const DEFS = `<svg width="0" height="0" style="position:absolute"><defs><pattern id="hatch" width="4.2" height="4.2" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V4.2" stroke="${C.dark}" stroke-width="1.7"/></pattern><filter id="wob" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence baseFrequency=".055" numOctaves="2" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2"/></filter></defs></svg>`;
