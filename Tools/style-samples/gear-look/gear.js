// 武器・防具の絵の、描き方5案（見本。ゲームには未使用）。形は1つだけ用意し、線・塗り・影の付け方だけを変える。
// 色は src/client/skin.ts と同じ値（ゲームに入れるときは skin.ts の色を使う）。
const C = { ink: "#e8dcc0", dark: "#14111a", bg: "#2a2431", steel: "#c8ccd8", stone: "#8a8a96", stoneDark: "#4a4452", gold: "#ffb85c", wood: "#8a5a2a", woodLight: "#a8742f", def: "#5a88b8", sub: "#b9b0a0", atk: "#c0605a", cloth: "#7d7290" };

// 形：[塗る色, 線の形]。色が無い物（null）は、中の線だけ。tilt の物は、斜め45度に傾けて置く。upright は傾けない部分（垂れた布・札）
const GEAR = {
    w3: { name: "古びた短剣", tilt: [["stone", "M36 63V38L43 33L36 27V17L50 -4L64 17V34L57 40L64 46V63Z"], ["woodLight", "M38 61V48L47 45L54 53L50 61Z"], [null, "M50 9V34"], ["stone", "M24 62H67L62 67L67 73H24Z"], ["sub", "M41 73H59V98H41Z"], [null, "M41 84L59 77 M41 93L59 86"], ["stone", "M40 98H60V104Q50 112 40 104Z"]], upright: [["sub", "M24 72L37 74L39 93L33 88L29 98L25 88L19 90Z"]] },
    w1: { name: "鉄の剣", tilt: [["stone", "M40 78V10L50 -10L60 10V38L54 43L60 48V78Z"], [null, "M50 8V68"], ["stone", "M24 76H76V87H24Z"], ["wood", "M44 87H56V104H44Z"], [null, "M44 97L56 93"], ["stone", "M50 102A8 8 0 1 1 49.9 102Z"]] },
    w2: { name: "鋼の剣", tilt: [["steel", "M35 74V14L50 -13L65 14V74Z"], [null, "M50 14V68"], ["gold", "M21 60Q30 59 30 67Q32 74 44 74H56Q68 74 70 67Q70 59 79 60Q86 64 82 72Q76 87 58 87H42Q24 87 18 72Q14 64 21 60Z"], ["def", "M43 87H57V104H43Z"], [null, "M43 97L57 93"], ["gold", "M50 102L60 111L50 120L40 111Z"]] },
    a3: { name: "木の盾", flat: [["stone", "M50 8A42 42 0 1 1 49.9 8Z"], ["wood", "M50 17A33 33 0 1 1 49.9 17Z"], [null, "M39 19V81 M61 19V81 M28 26V74 M72 26V74 M66 30L76 40"], ["stone", "M17.5 45H82.5V55H17.5Z"], ["stone", "M50 36A14 14 0 1 1 49.9 36Z"], ["gold", "M50 45A5 5 0 1 1 49.9 45Z"]] },
    a1: { name: "革の鎧", flat: [["wood", "M27 68H73L76 90Q71 95 66.5 90Q62 95 57 91Q53.5 95 50 91Q46.5 95 43 91Q38 95 33.5 90Q29 95 24 90Z"], [null, "M35 73L33.5 89 M43 73V90 M57 73V90 M65 73L66.5 89"], ["woodLight", "M36 11Q50 30 64 11L77 18Q71 32 75 45L73 66H27L25 45Q29 32 23 18Z"], [null, "M44 30L56 37 M56 30L44 37 M44 40L56 47 M56 40L44 47 M44 50L56 57 M56 50L44 57"], ["wood", "M36 10L20 16Q8 24 9 42L23 45Q26 27 38 14Z"], ["wood", "M64 10L80 16Q92 24 91 42L77 45Q74 27 62 14Z"], ["wood", "M25 63H75V73H25Z"], ["gold", "M43 61H57V75H43Z"]] },
    a2: { name: "鋼の鎧", flat: [["stone", "M28 74H72L80 92Q66 97 60 95Q57 86 50 86Q43 86 40 95Q34 97 20 92Z"], ["steel", "M29 64H71L75 80Q50 86 25 80Z"], ["steel", "M35 12H65L77 18Q71 32 75 45Q75 57 71 68H29Q25 57 25 45Q29 32 23 18Z"], [null, "M50 30V60 M29 54Q50 68 71 54"], ["gold", "M35 9H65L61 20Q50 28 39 20Z"], ["steel", "M35 11L20 15Q6 23 8 45L24 47Q26 27 37 16Z"], ["steel", "M65 11L80 15Q94 23 92 45L76 47Q74 27 63 16Z"], [null, "M9 33Q18 30 27 35 M91 33Q82 30 73 35"], ["gold", "M8 41L25 43L24 50L8 48Z"], ["gold", "M92 41L75 43L76 50L92 48Z"]] },
    weapon_tmp: { name: "仮の武器", tilt: [["cloth", "M39 3Q50 -15 61 3L64 36L71 58L63 75L61 105Q50 119 39 105L37 75L29 58L36 36Z"], [null, "M39 10L62 20 M36 64L66 72 M39 90L60 98"], ["gold", "M35 24H65V31H35Z"], ["gold", "M30 47H70V55H30Z"], ["gold", "M37 79H63V86H37Z"]], upright: [[null, "M52 51L64 64"], ["sub", "M56 69L65 63L74 69V88H56Z"], [null, "M65 71V71.5"]] },
    armor_tmp: { name: "仮の防具", flat: [["wood", "M46 84H54V93H72V98H28V93H46Z"], ["cloth", "M50 5Q63 5 62 22Q88 26 87 46Q86 55 77 58Q79 74 86 86Q74 92 65 87Q56 93 47 88Q36 93 29 87Q22 91 14 86Q21 74 23 58Q14 55 13 46Q12 26 38 22Q37 5 50 5Z"], [null, "M38 22Q42 32 36 44 M62 22Q58 32 64 44 M34 66L29 84 M66 66L72 84"], ["gold", "M23 55H77V63H23Z"], [null, "M50 63L56 68"], ["sub", "M48 72L57 66L66 72V89H48Z"], [null, "M57 73V73.5"]] },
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

function part([col, d], st, turned)
{
    const base = col ? C[col] : null, J = 'stroke-linejoin="round" stroke-linecap="round"';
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
