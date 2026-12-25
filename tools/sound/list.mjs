// 効果音の中身。5種類を5案ずつ。ユーザーが聞いて選ぶまでは、全部「仮」。
// layers＝重ねる素材（tools/sound/src/ の中）。[素材, 鳴らし始める秒, 大きさ, 速さ]。素材の出どころと使ってよい条件は docs/assets-licenses.md
// level＝聞こえる大きさ（ボタンは何度も鳴るので小さめ）
const rpg = f => `kenney-rpg/${f}.ogg`, hit = f => `kenney-impact/impact${f}.ogg`, duck = f => `rubberduck/${f}.ogg`;

export const SOUNDS = [
    { id: "slash", name: "斬る", when: "攻撃が当たるとき", level: 0.24, takes: [
        { name: "振って、切る", note: "刃を振る音に、たたき切る音を重ねた", best: true, layers: [[rpg("knife_slice")], [rpg("chop"), 0.13, 1]] },
        { name: "刃だけ", note: "刃の素材1つだけ。短くて軽い", layers: [[duck("blade_01")]] },
        { name: "抜いて、切る", note: "刃を抜く音から、そのまま切る", layers: [[rpg("draw_knife_1"), 0, 0.7], [duck("blade_02"), 0.1]] },
        { name: "重い一撃", note: "低くした風切りと刃に、こぶしの重さを足した", layers: [["swishes/swish-9.wav", 0, 0.8, 0.75], [rpg("knife_slice_2"), 0, 0.6], [hit("Punch_heavy_000"), 0.16, 1]] },
        { name: "鉄に当たる", note: "刃の音のあと、金属にぶつかる", layers: [[duck("blade_03")], [duck("metal_hit_03"), 0.03, 0.8]] }] },
    { id: "guard", name: "守る", when: "盾で受けるとき・守りが付くとき", level: 0.22, takes: [
        { name: "鉄の盾", note: "鉄の板を打つ音に、重い金属を重ねた", best: true, layers: [[hit("Plate_heavy_000")], [hit("Metal_heavy_000"), 0, 0.7]] },
        { name: "木の盾", note: "厚い板と、木をたたく音", layers: [[hit("Plank_medium_000")], [duck("wood_hit_03"), 0, 0.6]] },
        { name: "鐘のように響く", note: "重い鐘の低い響きに、金属の当たりを足した", layers: [[hit("Bell_heavy_002")], [hit("Metal_medium_000"), 0, 0.7]] },
        { name: "くさりのよろい", note: "金属に当たって、くさりが鳴る", layers: [[hit("Metal_light_000")], [duck("chain_02"), 0.01, 0.6]] },
        { name: "鉄の扉", note: "重い鉄が閉まる音1つだけ", layers: [[duck("metal_slam_01")]] }] },
    { id: "hurt", name: "ダメージを受ける", when: "自分や仲間がやられたとき", level: 0.24, takes: [
        { name: "重いこぶし", note: "低くて重いなぐる音に、当たった瞬間の固さを足した", best: true, layers: [[hit("Punch_heavy_000")], [hit("Generic_light_000"), 0, 0.6]] },
        { name: "軽いこぶし", note: "なぐる音の素材1つだけ。短くてはっきり", layers: [[hit("Punch_medium_000")]] },
        { name: "体に響く", note: "鈍い当たりに、服のこすれを足した", layers: [[hit("Soft_heavy_000")], [rpg("cloth_2"), 0, 0.5]] },
        { name: "革のよろい", note: "なぐる音に、革が落ちる音を足した", layers: [[hit("Punch_medium_002")], [rpg("drop_leather"), 0, 0.7]] },
        { name: "固い当たり", note: "重いこぶしに、木をたたく音を足した", layers: [[hit("Punch_heavy_002")], [duck("wood_hit_07"), 0, 0.7]] }] },
    { id: "button", name: "ボタン", when: "石板のボタンを押すとき", level: 0.13, takes: [
        { name: "石", note: "小さな石を置く音", best: true, layers: [[duck("item_stone_02")]] },
        { name: "木", note: "木を軽くたたく音", layers: [[duck("wood_02")]] },
        { name: "留め金", note: "金属の留め金がはまる音", layers: [[rpg("metal_latch")]] },
        { name: "紙", note: "本のページを1枚めくる音", layers: [[rpg("book_flip_3")]] },
        { name: "ゲームの画面らしい", note: "画面の操作用に作られた、短い「ポトッ」", layers: [["kenney-interface/drop_002.ogg"]] }] },
    { id: "coin", name: "コイン", when: "お金を手に入れたとき", level: 0.17, takes: [
        { name: "数枚のコイン", note: "コインが短く鳴る", best: true, layers: [[duck("item_coins_01")]] },
        { name: "たくさんのコイン", note: "細かく何度もぶつかる", layers: [[duck("item_coins_03")]] },
        { name: "手の中のコイン", note: "手でじゃらっとさせる。少し長い", layers: [[rpg("handle_coins")]] },
        { name: "コインをつかむ", note: "手の中のコインの、短い版", layers: [[rpg("handle_coins_2")]] },
        { name: "宝石", note: "小さな宝石が当たる音に、コインを少し", layers: [[duck("item_gem_03")], [duck("item_coins_01"), 0.05, 0.5]] }] },
];
