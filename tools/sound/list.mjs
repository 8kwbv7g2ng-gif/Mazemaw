// 効果音の中身。5種類を5案ずつ。ユーザーが聞いて選ぶまでは、全部「仮」。
// hit＝当たる瞬間の秒。ゲームに入れるときは、動きの当たる瞬間と、ここを合わせる。level＝聞こえる大きさ（ボタンは何度も鳴るので小さめ）
// 既存のゲームの音に似せない。「ゲームらしい」案も、音の並びは自分で決めたもの。

const METAL = [[1, 1, 1], [2.76, 0.6, 0.7], [5.4, 0.35, 0.45], [8.93, 0.18, 0.3]];          // 金属の棒の響き方（高さの比・強さ・長さの比）
const metal = (base, long) => METAL.map(([r, p, d]) => [base * r, p, long * d]);

export const SOUNDS = [
    { id: "slash", name: "斬る", when: "攻撃が当たるとき", level: 0.24, takes: [
        { name: "鋭い剣", note: "シュッと振って、ザンと当たる", best: true, hit: 0.13, dur: 0.5, layers: [
            { kind: "air", dur: 0.17, freq: [[0, 900], [0.75, 5200], [1, 3000]], rise: 0.78, q: 1.4, gain: 1.1 },
            { kind: "click", at: 0.13, freq: 4200, dur: 0.03, gain: 1.6 },
            { kind: "air", at: 0.13, dur: 0.16, freq: [[0, 3200], [1, 700]], rise: 0.02, fall: 3, q: 0.8, gain: 1.2 },
            { kind: "ring", at: 0.13, parts: metal(1870, 0.28), beat: 0.004, gain: 0.07 },
            { kind: "tone", at: 0.13, dur: 0.16, freq: [[0, 210], [1, 62]], gain: 0.55 }] },
        { name: "重い大剣", note: "ブンと低く振って、ズシンと落ちる", hit: 0.22, dur: 0.7, layers: [
            { kind: "air", dur: 0.27, freq: [[0, 260], [0.8, 1500], [1, 700]], rise: 0.8, q: 1.1, gain: 1.5 },
            { kind: "tone", at: 0.22, dur: 0.34, freq: [[0, 170], [0.4, 72], [1, 50]], warm: 3, gain: 0.8 },
            { kind: "air", at: 0.22, dur: 0.22, freq: [[0, 1800], [1, 300]], rise: 0.02, fall: 3, q: 0.7, gain: 1.3 },
            { kind: "ring", at: 0.22, parts: metal(640, 0.4), beat: 0.005, gain: 0.06 }] },
        { name: "短剣", note: "ピッと短く、軽い", hit: 0.06, dur: 0.3, layers: [
            { kind: "air", dur: 0.09, freq: [[0, 2400], [0.7, 8200], [1, 6000]], rise: 0.7, q: 1.8, gain: 1.2 },
            { kind: "click", at: 0.06, freq: 5600, dur: 0.02, gain: 1.4 },
            { kind: "ring", at: 0.06, parts: metal(2650, 0.16), gain: 0.08 },
            { kind: "tone", at: 0.06, dur: 0.07, freq: [[0, 330], [1, 120]], gain: 0.35 }] },
        { name: "ペンの引っかき", note: "手描きの絵に合わせた、ガリッという線の音", hit: 0.1, dur: 0.4, room: 0.12, layers: [
            { kind: "grains", dur: 0.17, count: 46, low: 1700, high: 5200, each: 0.012, q: 2.4, gain: 1.5 },
            { kind: "air", dur: 0.2, freq: [[0, 1500], [0.6, 3600], [1, 2200]], rise: 0.5, q: 2.2, gain: 0.8 },
            { kind: "tone", at: 0.1, dur: 0.1, freq: [[0, 180], [1, 80]], gain: 0.4 }] },
        { name: "ゲームらしい", note: "昔のゲーム機のような、ザシュッ", hit: 0.05, dur: 0.35, room: 0.1, layers: [
            { kind: "tone", dur: 0.13, freq: [[0, 1250], [1, 140]], shape: "pulse", gain: 0.45 },
            { kind: "air", at: 0.03, dur: 0.2, freq: [[0, 4200], [1, 500]], rise: 0.05, fall: 2, q: 0.7, gain: 1.3 }] }] },
    { id: "guard", name: "守る", when: "盾で受けるとき・守りが付くとき", level: 0.22, takes: [
        { name: "鉄の盾", note: "ガンと受けて、金属が残る", best: true, hit: 0, dur: 0.8, layers: [
            { kind: "click", freq: 2600, dur: 0.02, gain: 1.5 },
            { kind: "ring", parts: [[412, 1, 0.5], [683, 0.8, 0.42], [1127, 0.6, 0.36], [1810, 0.4, 0.26], [2903, 0.25, 0.18]], beat: 0.006, gain: 0.22 },
            { kind: "tone", dur: 0.13, freq: [[0, 190], [1, 85]], gain: 0.7 }] },
        { name: "木の盾", note: "ゴッと鈍く、すぐ止まる", hit: 0, dur: 0.35, layers: [
            { kind: "click", freq: 1200, dur: 0.015, gain: 1.4 },
            { kind: "ring", parts: [[176, 1, 0.16], [402, 0.7, 0.1], [731, 0.4, 0.07], [1180, 0.2, 0.05]], gain: 0.5 },
            { kind: "grains", at: 0.01, dur: 0.05, count: 7, low: 500, high: 1600, each: 0.012, gain: 0.5 }] },
        { name: "石の壁", note: "ドゴッと重く、かけらが落ちる", hit: 0, dur: 0.7, room: 0.35, layers: [
            { kind: "tone", dur: 0.22, freq: [[0, 165], [1, 62]], warm: 3.5, gain: 0.75 },
            { kind: "air", dur: 0.16, freq: [[0, 1300], [1, 260]], rise: 0.02, fall: 3, q: 0.7, gain: 1.4 },
            { kind: "grains", at: 0.09, dur: 0.38, count: 15, low: 900, high: 3000, each: 0.014, early: 1.6, q: 5, gain: 0.7 }] },
        { name: "魔法の守り", note: "フワンと光の膜が張る", hit: 0.08, dur: 0.9, room: 0.45, layers: [
            { kind: "ring", parts: [[523.3, 1, 0.8], [784, 0.7, 0.75], [1174.7, 0.5, 0.65], [1760, 0.25, 0.5]], attack: 0.07, beat: 0.005, gain: 0.2 },
            { kind: "air", dur: 0.4, freq: [[0, 1400], [1, 6500]], rise: 0.4, q: 3, gain: 0.35 }] },
        { name: "剣で受け流す", note: "キィンと高く、すべらせる", hit: 0, dur: 0.8, layers: [
            { kind: "click", freq: 5200, dur: 0.012, gain: 1.2 },
            { kind: "ring", parts: metal(1420, 0.7), beat: 0.0035, gain: 0.2 },
            { kind: "air", at: 0.02, dur: 0.22, freq: [[0, 3400], [1, 7200]], rise: 0.15, fall: 2, q: 5, gain: 0.6 }] }] },
    { id: "hurt", name: "ダメージを受ける", when: "敵の攻撃が自分に当たるとき", level: 0.25, takes: [
        { name: "重い一撃", note: "ドスッと体に響く", best: true, hit: 0, dur: 0.4, layers: [
            { kind: "tone", dur: 0.24, freq: [[0, 215], [0.35, 88], [1, 58]], warm: 4, gain: 0.8 },
            { kind: "air", dur: 0.1, freq: [[0, 1500], [1, 380]], rise: 0.03, fall: 3, q: 0.7, gain: 1.4 }] },
        { name: "切られる", note: "ザクッと痛い", hit: 0, dur: 0.4, layers: [
            { kind: "air", dur: 0.09, freq: [[0, 5200], [1, 1600]], rise: 0.08, fall: 2, q: 0.9, gain: 1.3 },
            { kind: "grains", at: 0.02, dur: 0.12, count: 18, low: 500, high: 1900, each: 0.016, early: 1.4, gain: 1 },
            { kind: "tone", dur: 0.14, freq: [[0, 170], [1, 70]], gain: 0.7 }] },
        { name: "鎧に当たる", note: "ガシャッと金具が鳴る", hit: 0, dur: 0.55, layers: [
            { kind: "tone", dur: 0.16, freq: [[0, 180], [1, 70]], warm: 3, gain: 0.7 },
            { kind: "ring", parts: [[538, 1, 0.16], [907, 0.8, 0.14], [1493, 0.6, 0.12], [2370, 0.4, 0.1]], beat: 0.01, gain: 0.2 },
            { kind: "ring", at: 0.055, parts: [[811, 0.8, 0.12], [1322, 0.6, 0.1], [2618, 0.5, 0.08]], beat: 0.012, gain: 0.16 },
            { kind: "grains", at: 0.03, dur: 0.14, count: 12, low: 1800, high: 4800, each: 0.012, q: 6, gain: 0.7 }] },
        { name: "迷宮の鼓動", note: "ドクンと、心臓のように2回。生きている迷宮に合わせた", hit: 0, dur: 0.6, room: 0.35, layers: [
            { kind: "tone", dur: 0.2, freq: [[0, 165], [0.4, 92], [1, 70]], warm: 5, gain: 0.8 },
            { kind: "tone", at: 0.19, dur: 0.24, freq: [[0, 135], [0.4, 80], [1, 62]], warm: 5, gain: 0.58 },
            { kind: "air", dur: 0.09, freq: [[0, 700], [1, 220]], rise: 0.05, fall: 3, q: 0.7, gain: 1 }] },
        { name: "ゲームらしい", note: "昔のゲーム機のような、低いブブッ", hit: 0, dur: 0.35, room: 0.08, layers: [
            { kind: "tone", dur: 0.09, freq: [[0, 310], [1, 175]], shape: "pulse", gain: 0.5 },
            { kind: "tone", at: 0.08, dur: 0.16, freq: [[0, 205], [1, 78]], shape: "pulse", gain: 0.55 },
            { kind: "air", dur: 0.12, freq: [[0, 1800], [1, 500]], rise: 0.05, fall: 2, q: 0.7, gain: 0.7 }] }] },
    { id: "button", name: "ボタン", when: "石板のボタンを押すとき", level: 0.11, takes: [
        { name: "石をカチッ", note: "小石を合わせたような、短い音", best: true, hit: 0, dur: 0.15, room: 0.15, layers: [
            { kind: "click", freq: 2300, dur: 0.012, gain: 1.4 },
            { kind: "ring", parts: [[1240, 1, 0.045], [2110, 0.6, 0.03], [3480, 0.3, 0.02]], gain: 0.4 },
            { kind: "tone", dur: 0.05, freq: [[0, 260], [1, 150]], gain: 0.35 }] },
        { name: "石板がゴトッ", note: "重い石が、少し沈む", hit: 0, dur: 0.3, room: 0.25, layers: [
            { kind: "grains", dur: 0.06, count: 12, low: 500, high: 1500, each: 0.012, gain: 0.7 },
            { kind: "tone", at: 0.055, dur: 0.11, freq: [[0, 230], [1, 115]], warm: 3.5, gain: 0.6 },
            { kind: "click", at: 0.055, freq: 1100, dur: 0.025, gain: 1.6 }] },
        { name: "木をコツッ", note: "軽くて、やわらかい", hit: 0, dur: 0.15, room: 0.15, layers: [
            { kind: "ring", parts: [[620, 1, 0.07], [1530, 0.4, 0.04]], gain: 0.5 },
            { kind: "click", freq: 1700, dur: 0.008, gain: 0.7 }] },
        { name: "紙をめくる", note: "カードや地図に合う、サッという音", hit: 0.04, dur: 0.25, room: 0.08, layers: [
            { kind: "air", dur: 0.13, freq: [[0, 2300], [0.6, 5600], [1, 3800]], rise: 0.45, fall: 1.6, q: 0.9, gain: 1 },
            { kind: "grains", at: 0.02, dur: 0.09, count: 9, low: 2500, high: 6500, each: 0.006, gain: 0.7 }] },
        { name: "灯りがポッ", note: "押すと、小さな火がともる", hit: 0.02, dur: 0.3, room: 0.3, layers: [
            { kind: "tone", dur: 0.11, freq: [[0, 330], [0.5, 560], [1, 620]], attack: 0.012, gain: 0.7 },
            { kind: "air", at: 0.01, dur: 0.16, freq: [[0, 500], [1, 1500]], rise: 0.25, q: 0.9, gain: 0.5 }] }] },
    { id: "coin", name: "コイン", when: "お金を手に入れるとき", level: 0.15, takes: [
        { name: "1枚チャリン", note: "はねて、もう一度小さく鳴る", best: true, hit: 0, dur: 0.6, layers: [
            { kind: "click", freq: 6000, dur: 0.006, gain: 0.8 },
            { kind: "ring", parts: [[3120, 1, 0.34], [4870, 0.7, 0.26], [7340, 0.4, 0.16]], beat: 0.003, gain: 0.25 },
            { kind: "ring", at: 0.085, parts: [[3260, 0.8, 0.4], [5080, 0.5, 0.3], [7690, 0.3, 0.18]], beat: 0.003, gain: 0.2 }] },
        { name: "何枚もジャラッ", note: "ひとつかみ分。たくさんもらえた感じ", hit: 0, dur: 0.6, layers: [
            ...[[0, 2890], [0.032, 3640], [0.058, 3110], [0.1, 4020], [0.128, 2760], [0.185, 3420], [0.255, 3890]].map(([at, f], i) =>
                ({ kind: "ring", at, parts: [[f, 1, 0.2], [f * 1.57, 0.6, 0.15], [f * 2.31, 0.3, 0.09]], beat: 0.004, gain: 0.2 * (1 - i * 0.09) })),
            { kind: "grains", dur: 0.24, count: 20, low: 3000, high: 8000, each: 0.008, early: 1.3, q: 6, gain: 0.5 }] },
        { name: "袋にザクッ", note: "革の袋に落ちる。落ち着いた音", hit: 0, dur: 0.4, room: 0.15, layers: [
            { kind: "tone", dur: 0.08, freq: [[0, 210], [1, 110]], gain: 0.6 },
            { kind: "grains", dur: 0.13, count: 24, low: 1500, high: 5200, each: 0.014, early: 1.3, q: 7, gain: 1.1 },
            { kind: "ring", at: 0.02, parts: [[2480, 1, 0.07], [3710, 0.6, 0.05]], gain: 0.14 }] },
        { name: "鈴のように", note: "リンと、ていねいに長く残る", hit: 0, dur: 0.9, room: 0.4, layers: [
            { kind: "ring", parts: [[2093, 1, 0.75], [4193, 0.4, 0.5], [6310, 0.25, 0.3]], beat: 0.002, gain: 0.25 }] },
        { name: "ゲームらしい", note: "昔のゲーム機のような、下がって上がる3つの音", hit: 0, dur: 0.45, room: 0.12, layers: [
            { kind: "tone", dur: 0.07, freq: 1318.5, shape: "pulse", gain: 0.3 },
            { kind: "tone", at: 0.055, dur: 0.07, freq: 1108.7, shape: "pulse", gain: 0.3 },
            { kind: "tone", at: 0.11, dur: 0.24, freq: 1661.2, shape: "pulse", gain: 0.32 }] }] },
];
SOUNDS.forEach((s, i) => s.takes.forEach((t, j) => { t.seed = (i + 1) * 10 + j + 1; }));
