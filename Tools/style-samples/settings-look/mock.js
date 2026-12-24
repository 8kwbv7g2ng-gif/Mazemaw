// 設定画面の見本。5つの見た目が、同じ項目（CATS）と同じ値（st.v）を使う。数値・文言・項目は案で、決定ではない
{
const P = PEN, K = P.SKIN, $ = id => document.getElementById(id), root = document.documentElement, stage = $("stage"), frame = $("frame");
for (const [k, v] of Object.entries(K)) if (typeof v === "string") root.style.setProperty("--" + k, v);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- 項目 ----------
// t：range＝0〜10／seg＝選ぶ／tog＝オン・オフ／btn＝開く／info＝見るだけ。now＝いまのゲームですぐ効く
const CATS = [
    { id: "sound", name: "音", icon: "horn", hint: "音の大きさは、自分の画面だけに効く", rows: [
        { k: "master", t: "range", l: "全体の音", d: 8, h: "ぜんぶの音を、まとめて大きく・小さくする" },
        { k: "bgm", t: "range", l: "音楽", d: 6, h: "迷宮と戦いの音楽" },
        { k: "se", t: "range", l: "効果音", d: 8, h: "斬る・守る・足音など" },
        { k: "mute", t: "tog", l: "裏では消す", d: true, h: "ほかのアプリやタブを見ている間は、音を消す" }] },
    { id: "view", name: "画面", icon: "lantern", hint: "見やすさと、動きの強さ", rows: [
        { k: "bright", t: "range", l: "明るさ", d: 5, now: 1, h: "暗くて見えにくいときに、上げる" },
        { k: "size", t: "seg", l: "文字の大きさ", d: 0, o: ["ふつう", "大きい"], h: "説明の文と、カードの文字を大きくする" },
        { k: "shake", t: "seg", l: "画面の揺れ", d: 2, o: ["なし", "弱い", "ふつう"], now: 1, h: "攻撃が当たったときの揺れ。酔いやすい人は「なし」" },
        { k: "dust", t: "tog", l: "背景の動き", d: true, now: 1, h: "灯りのゆれと、舞うチリ。オフにすると軽くなる" },
        { k: "wide", t: "tog", l: "全画面", d: false, now: 1, h: "ブラウザの枠を隠す（iPhone では使えないことがある）" }] },
    { id: "control", name: "操作", icon: "hand", hint: "押し間違えを減らす設定", rows: [
        { k: "play", t: "seg", l: "カードの出し方", d: 0, o: ["1回押す", "2回押す"], now: 1, h: "2回押す：1回めで選び、もう1回で出す" },
        { k: "end", t: "seg", l: "終了の確認", d: 1, o: ["なし", "残りあり", "いつも"], now: 1, h: "残りあり：エネルギーが残ったままターンを終えるときだけ、聞き返す" },
        { k: "left", t: "tog", l: "左きき用の並び", d: false, now: 1, h: "合成とターン終了のボタンを、左に置く" },
        { k: "keys", t: "btn", l: "キーの一覧", o: "見る", h: "パソコンのキーボードで使えるキー" }] },
    { id: "play", name: "遊び方", icon: "scroll", hint: "慣れてきたら、説明を減らせる", rows: [
        { k: "help", t: "tog", l: "説明の文", d: true, h: "オフにしても、光る印と「受けるダメージ」は残る" },
        { k: "speed", t: "seg", l: "戦いの速さ", d: 1, o: ["ゆっくり", "ふつう", "はやい"], h: "攻撃などの動きの速さ。自分の画面だけに効く" },
        { k: "color", t: "tog", l: "色を形でも示す", d: false, h: "攻撃・守り・仲間を、色だけでなく形の印でも見分ける" },
        { k: "howto", t: "btn", l: "遊び方", o: "読む", h: "守り・合成・観戦の説明を、もう一度読む" }] },
    { id: "party", name: "仲間", icon: "rally", hint: "いっしょに遊んでいる人のこと", rows: [
        { k: "turn", t: "seg", l: "番の合図", d: 1, o: ["なし", "光る", "光る＋音"], now: 1, h: "自分の番が来たことを、知らせる（音は、音ができてから）" },
        { k: "watch", t: "tog", l: "自動で観戦", d: false, now: 1, h: "先に終わったら、仲間の戦いを自動で開く" },
        { k: "conn", t: "info", l: "つながり", now: 1, h: "4人ともつながっている。30秒とだえると、赤くなる" },
        { k: "name", t: "info", l: "自分の名前", now: 1, h: "遊んでいる間は変えられない（つづきからのとき、名前で席が決まるため）" }] },
];
const LOOKS = [
    { name: "ひきだし", kind: "line", good: "ゲームが見えたまま変えられる。揺れや明るさを変えると、左の画面ですぐ分かる。仲間の様子も見える", bad: "場所が狭いので、項目がいまより増えると、下へ送る動きが要る", note: "右から出てくる棚。戦いの途中でも、さっと開けてさっと閉じられる" },
    { name: "迷宮の地図", kind: "path", good: "いまの地図の画面と同じ描き方で、世界観がそろう。駒が部屋へ歩いていく。出口の部屋で、ゲームにもどる", bad: "部屋を探す分、少しだけ手間がかかる。うしろのゲームは見えない", note: "設定が、小さな迷宮の部屋になっている。つまみも駒" },
    { name: "手帳", kind: "tally", good: "右のページに、変えた結果が絵で出る。初めての人にいちばん分かりやすい", bad: "項目ごとに右の絵を作るので、作る量がいちばん多い", note: "冒険者の手帳を開いた形。印は、手で書き込んだように付く" },
    { name: "手札", kind: "pips", good: "カードを選ぶ操作が戦いと同じなので、覚えることが無い。大きくて押しやすい", bad: "戦いの画面と似ているので、設定中だと気づきにくい", note: "設定が5枚のカードになっている。選ぶと上に出て、中身が開く" },
    { name: "たき火", kind: "fire", good: "雰囲気がいちばん強い。道具を見るだけで、いまの値が分かる", bad: "道具を選んでから中身が開くので、1回多く押す。休憩に見えるが、仲間のゲームは止まらない", note: "4人で火を囲む場面。まわりの道具を手に取ると、設定が開く" },
];
const PLACES = [
    ["下の帯の右はし", "地図でも戦いでも同じ場所。帯が少し短くなるだけで、ほかの並びは変わらない", 768, 424], ["右上のすみ", "よくある場所で見つけやすい。仲間の枠を、少しずつ細くする", 778, 34], ["自分の枠の中", "「持ち物」のとなり。枠が小さいので、押しにくくなる", 112, 47],
    ["左下のすみ", "左手の親指で押しやすい。下の帯は、右へずらす", 32, 424], ["持ち物の画面の中", "ふだんの画面はすっきりする。はじめは見つけにくい", 163, 47],
];
const SCOPES = [
    ["すぐ効く物だけ先に作る", "金色の丸の11個と「中断」。音や説明は、もとができたら足す"], ["全部を並べ、まだ効かない物は薄く見せる", "完成の形が早く見える。押せない物が多く残る"], ["音も一緒に作る", "音楽と効果音を先に用意してから、音の設定も入れる"],
    ["いちばん少なく作る", "中断・画面の揺れ・背景の動き・終了の確認の4つだけ"], ["全部がそろうまで待つ", "音・練習戦・キーボードの操作ができてから、一度に入れる"],
];

const defaults = () => Object.fromEntries(CATS.flatMap(c => c.rows).filter(r => r.d !== undefined).map(r => [r.k, r.d]));
const st = { look: 0, cat: "sound", open: true, hub: true, map: false, pop: "", tip: "", place: 0, scope: 0, v: defaults() };
const cat = () => CATS.find(c => c.id === st.cat), rowOf = k => CATS.flatMap(c => c.rows).find(r => r.k === k), kind = () => LOOKS[st.look].kind;

// ---------- 筆で描く枠 ----------
/** w×h の、少しゆれた四角。角は残す */
function edge(w, h, seed, j = 1.6)
{
    const r = P.seeded(seed, w, h), out = [], n = l => Math.max(2, Math.round(l / 46)), q = () => (r() - .5) * 2 * j;
    for (const [x0, y0, x1, y1] of [[0, 0, w, 0], [w, 0, w, h], [w, h, 0, h], [0, h, 0, 0]])
    { const m = n(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i < m; i++) { const t = i / m; out.push([x0 + (x1 - x0) * t + q(), y0 + (y1 - y0) * t + q()]); if (i === 0) out.push([x0 + (x1 - x0) * .015 + q() * .3, y0 + (y1 - y0) * .015 + q() * .3]); } }
    return out;
}
/** 長い辺を細かく分ける（筆はなめらかにつなぐので、点が少ないと、角の先でふくらんで飛び出す） */
const dense = (p, step = 9) => p.flatMap((a, i) => { const b = p[i + 1]; if (!b) return [a]; const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
const poly = p => "M" + p.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join("L") + "Z";
const box = (x, y, w, h, fill, line, seed = 1, lw = 2.4, more = "") => { const e = edge(w, h, seed); return '<svg class="wob" style="left:' + x + "px;top:" + y + 'px" width="' + w + '" height="' + h + '"><path d="' + poly(e) + '" fill="' + fill + '"/>' + more + '<path d="' + P.loop(e, lw, P.seeded(seed, 5), 1.02, 0, .35) + '" fill="' + line + '"/></svg>'; };
const pawn = (color, h) => '<svg width="' + h * .72 + '" height="' + h + '" viewBox="-9 -23 18 25" style="overflow:visible;display:block">' + P.pawnMark(color) + "</svg>";
const TICK = Array.from({ length: 10 }, (_, i) => { const r = P.seeded(i, 31), e = edge(14, 18, i + 40, .9); return '<svg viewBox="-1 -3 16 24"><path d="' + P.loop(e, 1.3, r, 1.05, 0, .2) + '" fill="' + K.ink + '"/><path class="ink" d="' + P.brush([[2.5, 15], [4.5, 4], [6, 14], [8.5, 3.5], [9.6, 14.5], [12, 4]], 2.6, r, .4) + '" fill="' + K.gold + '"/></svg>'; });
const ringSvg = (() => { const p = P.seeded(3, 8), e = Array.from({ length: 22 }, (_, i) => [30 + Math.cos(i / 22 * 6.283 - 2) * 29, 20 + Math.sin(i / 22 * 6.283 - 2) * 16]); return '<svg viewBox="0 0 60 40" preserveAspectRatio="none"><path d="' + P.loop(e, 2, p, 1.12, 0, .5) + '" fill="' + K.gold + '"/></svg>'; })();

// ---------- 部品 ----------
const knob = { line: "", path: pawn(K.gold, 27), fire: P.icon("rest", 26, 1) };
function control(r)
{
    const v = st.v[r.k], s = kind(), at = ' data-k="' + r.k + '" ';
    if (r.t === "range")
        return '<label class="rng" style="--v:' + v / 10 + '"><input type="range" min="0" max="10" step="1" value="' + v + '" aria-label="' + r.l + '" id="r-' + r.k + '"' + at + '><span class="trk">' +
            (s === "tally" ? TICK.map((t, i) => t.replace("<svg", "<svg" + (i < v ? ' class="on"' : ""))).join("") : s === "pips" ? Array.from({ length: 10 }, (_, i) => "<i" + (i < v ? ' class="on"' : "") + "></i>").join("") : '<span class="knob">' + knob[s] + "</span>") + "</span><output>" + v + "</output></label>";
    if (r.t === "tog")
    {
        const art = { line: "<u></u>", pips: "<u><i>オフ</i><i>オン</i></u>",
            path: '<svg width="64" height="34" viewBox="0 0 64 34" style="overflow:visible"><rect x="16" y="13" width="32" height="9" fill="' + K.tile + '"/><path d="M4 12L11 5L22 7L25 17L20 28L8 27Z" fill="' + K.tileDone + '" stroke="' + K.ink + '" stroke-width="2" stroke-linejoin="round"/><path d="M40 9L50 5L60 11L60 23L51 29L40 25Z" fill="' + K.tileRest + '" stroke="' + K.gold + '" stroke-width="2" stroke-linejoin="round"/><g class="p"><g transform="translate(14.5 24) scale(.86)">' + P.pawnMark(K.gold) + "</g></g></svg>",
            tally: '<svg width="30" height="30" viewBox="0 0 30 30" style="overflow:visible"><path d="' + P.loop(edge(24, 24, 9, 1.2), 2, P.seeded(9, 2), 1.06, 0, .3) + '" transform="translate(2 4)" fill="' + K.ink + '"/><g class="ink"><path d="' + P.brush([[6, 16], [11, 23], [16, 12], [28, 0]], 4, P.seeded(4, 4), .4) + '" fill="' + K.gold + '"/></g></svg>',
            fire: '<svg width="26" height="38" viewBox="0 0 26 38"><g class="f"><circle cx="13" cy="10" r="12" fill="' + K.fire + '" opacity=".28"/><path d="M13 1C17 7 18 10 16 13.5C14.6 15.6 11.4 15.6 10 13.5C8 10 10.6 7 13 1Z" fill="' + K.gold + '"/></g><path d="M13 14V18" stroke="' + K.ink + '" stroke-width="1.6"/><path d="M7.5 18.5L18.4 18L18.8 33L7 33.4Z" fill="' + K.ink + '"/><path d="M3 33.5H23.5L21 37H5.6Z" fill="' + K.wood + '"/></svg>' };
        return '<button type="button" class="tog" role="switch" aria-checked="' + v + '" aria-label="' + r.l + '"' + at + ">" + (s === "pips" ? "" : "<em>" + (v ? "オン" : "オフ") + "</em>") + art[s] + "</button>";
    }
    if (r.t === "seg") return '<div class="seg" role="radiogroup" aria-label="' + r.l + '">' + r.o.map((o, i) => '<button type="button" role="radio" aria-checked="' + (i === v) + '" data-i="' + i + '"' + at + ">" + (s === "tally" ? ringSvg : "") + o + "</button>").join("") + "</div>";
    if (r.t === "btn") return '<button type="button" class="b" data-act="' + r.k + '">' + r.o + "</button>";
    return '<span class="info">' + (r.k === "conn" ? K.allies.map(c => pawn(c, 24)).join("") + "　4人" : "ミオ") + "</span>";
}
const rows = (c = cat()) => c.rows.map(r => '<div class="row" data-row="' + r.k + '"><span>' + r.l + '</span><div class="ctl">' + control(r) + "</div></div>").join("");
const tip = () => st.tip && cat().rows.some(r => r.k === st.tip) ? rowOf(st.tip).h : cat().hint;
const btn = (act, label, x, y, w, h, cls = "") => '<button type="button" class="b ' + cls + '" data-act="' + act + '" style="left:' + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + 'px">' + label + "</button>";
const tabs = f => CATS.map((c, i) => f(c, i, 'type="button" data-cat="' + c.id + '" aria-pressed="' + (c.id === st.cat) + '"')).join("");
const say = () => '<div class="say">' + tip() + "</div>";
const short = c => ({ sound: "全体 " + st.v.master, view: "明るさ " + st.v.bright, control: rowOf("play").o[st.v.play], play: "説明 " + (st.v.help ? "オン" : "オフ"), party: "4人いる" })[c.id];
const dust = () => st.v.dust ? '<div class="moat">' + Array.from({ length: 16 }, (_, i) => '<i style="left:' + (i * 137 % 790) + "px;top:" + (90 + i * 71 % 200) + "px;animation-delay:-" + i * 1.7 % 9 + 's"></i>').join("") + "</div>" : "";
const bg = dim => '<div class="bg' + (dim ? " dim" : "") + '" id="bg" style="background-image:url(' + (st.map ? "map" : "battle") + '.webp)">' + (dim ? "" : dust()) + "</div>";

// ---------- 5つの見た目 ----------
const DRAW = [
    // 1 ひきだし：ゲームの右側に重ねる。上の仲間の枠と、下のひとことは残す
    () =>
    {
        const i = CATS.indexOf(cat()), y = 6 + i * 62;
        const body = [[60, 0], [218, 1.5], [378, 0], [378, 341], [200, 340], [60, 341], [60, 338], [61, y + 66], [60, y + 61], [55, y + 60], [6, y + 61], [1, y + 57], [0, y + 30], [1, y + 3], [6, y - 1], [55, y], [60, y - 1]].map(([a, b]) => [a, Math.max(0, b)]);
        return bg() + '<div class="drawer k-line" style="--cw:170px"><svg class="wob" width="376" height="339"><path d="' + poly(edge(56, 318, 7).map(([a, b]) => [a + 6, b + 6])) + '" fill="' + K.dark + '" opacity=".88"/><path d="' + poly(body) + '" fill="' + K.panel + '"/><path d="' + P.brush(dense([...body.slice(5), [60, 2], [218, 2], [378, 1]]), 2.6, P.seeded(6, i), .25, 2.5) + '" fill="' + K.ink + '"/></svg>' +
            tabs((c, k, a) => '<button class="tab" ' + a + ' style="top:' + (6 + k * 62) + 'px">' + P.icon(c.icon, 28, k) + c.name + "</button>") +
            '<div class="abs hd" style="left:76px;top:10px;font-size:22px;color:var(--gold)">' + cat().name + '</div><button type="button" class="abs hd" data-act="reset" style="right:12px;top:4px;height:40px;background:none;border:0;color:var(--sub);font-size:14px">はじめの値にもどす</button><div class="abs" style="left:76px;top:46px;width:288px">' + rows() + "</div>" + btn("quit", "中断する", 76, 290, 104, 42) + btn("close", "ゲームにもどる", 188, 290, 176, 42, "go") + "</div>" + say();
    },
    // 2 迷宮の地図：部屋を押すと駒が歩き、右に中身が出る
    () =>
    {
        const s = .9, X = 12, Y = 84, room = (id, icon, name, attr) => { const r = P.rooms[id], q = r.r * s, on = id === st.cat, pts = P.closedPoints(r.pts.map(([a, b]) => [(a - r.cx) * s + q, (b - r.cy) * s + q])); return '<button class="room" ' + attr + ' style="left:' + (X + r.cx * s - q) + "px;top:" + (Y + r.cy * s - q) + "px;width:" + q * 2 + "px;height:" + q * 2 + 'px">' + (on ? '<svg class="wob" width="' + q * 2 + '" height="' + q * 2 + '"><path d="' + P.loop(pts, 9, P.seeded(1, 2), 1, 2, .7) + '" fill="' + K.gold + '" opacity=".25"/><path d="' + P.loop(pts, 3.4, P.seeded(2, 2), 1.12, 1, .5) + '" fill="' + K.gold + '"/></svg>' : "") + P.icon(icon, 36, 2) + "<span>" + name + "</span></button>"; };
        const at = P.rooms[st.cat];
        return bg() + '<div class="abs" style="left:0;top:64px;width:800px;height:386px;background:var(--paper)"></div><img class="abs" src="rooms.webp" alt="" style="left:' + X + "px;top:" + Y + "px;width:" + 492 * s + 'px">' +
            tabs((c, k, a) => room(c.id, c.icon, c.name, a)) + room("exit", "gate", "出口", 'type="button" data-act="close" aria-label="出口：ゲームにもどる"') +
            '<div class="abs" id="walker" style="left:0;top:0;pointer-events:none;translate:' + spot(at) + '">' + pawn(K.gold, 36) + "</div>" +
            box(466, 70, 322, 332, K.panel, K.ink, 12) + '<div class="abs hd" style="left:484px;top:77px;font-size:22px;color:var(--gold)">' + cat().name + 'の部屋</div><button type="button" class="abs hd" data-act="reset" style="left:636px;width:136px;top:72px;height:40px;background:none;border:0;color:var(--sub);font-size:14px;text-align:right">はじめの値にもどす</button>' +
            '<div class="abs k-path" style="left:484px;top:110px;width:288px;--cw:180px">' + rows() + "</div>" + btn("quit", "中断する", 480, 354, 106, 40) + btn("close", "ゲームにもどる", 594, 354, 180, 40, "go") + say();
    },
    // 3 手帳：左のページで変えて、右のページで見た目を確かめる
    () =>
    {
        const r = P.seeded(77), strokes = Array.from({ length: 46 }, (_, i) => { const x = r() * 700, y = r() < .5 ? r() * 40 : 340 + r() * 44, l = 14 + r() * 40; return '<path d="' + P.brush([[x, y], [x + l * .5, y + 2 - r() * 4], [x + l, y - r() * 5]], .9, r, .3) + '" fill="' + K.ink + '" opacity=".13"/>'; }).join("");
        return bg(1) + box(12, 14, 742, 424, "#241719", K.wood, 21, 5) + tabs((c, k, a) => '<button class="mark" ' + a + ' style="top:' + (34 + k * 74) + "px;background:" + [K.tileChest, K.tileRest, K.tileTrap, K.tileMystery, K.tileShop][k] + ";box-shadow:inset 0 0 0 2px " + (c.id === st.cat ? K.gold : K.sub) + '">' + P.icon(c.icon, 30, k) + c.name + "</button>") +
            '<svg class="wob" style="left:22px;top:24px" width="720" height="404"><defs><linearGradient id="pg"><stop offset="0" stop-color="var(--page2)"/><stop offset=".4" stop-color="var(--page)"/><stop offset=".497" stop-color="#33262a"/><stop offset=".503" stop-color="#33262a"/><stop offset=".6" stop-color="var(--page)"/><stop offset="1" stop-color="var(--page2)"/></linearGradient></defs><path d="' + poly(edge(720, 404, 33, 1.4)) + '" fill="url(#pg)"/>' + strokes + '<path d="' + P.brush([[360, 4], [359, 130], [361, 260], [360, 400]], 2, r, .5) + '" fill="' + K.dark + '" opacity=".8"/></svg>' +
            '<div class="abs hd" style="left:46px;top:38px;font-size:28px;color:var(--gold)">' + cat().name + '</div><button type="button" class="abs hd" data-act="reset" style="left:228px;width:140px;top:36px;height:40px;background:none;border:0;color:var(--text);font-size:14px;text-align:right">はじめの値にもどす</button>' +
            '<div class="abs k-tally" style="left:46px;top:84px;width:322px;--cw:198px">' + rows() + "</div>" + btn("quit", "中断する", 46, 372, 120, 42) + btn("close", "手帳をとじる", 548, 372, 176, 42, "go") +
            '<div class="abs rise" id="peek" style="left:398px;top:40px;width:326px;height:326px">' + peek() + "</div>";
    },
    // 4 手札：カードを選ぶと、上に中身が出る。ボタンは「合成・ターン終了」と同じ場所
    () => bg(1) + '<div class="abs" style="inset:0;background:color-mix(in srgb,var(--paper) 82%,transparent)"></div>' + box(14, 48, 772, 232, K.panel, K.ink, 41) + '<div class="abs hd" style="left:18px;top:6px;font-size:26px;color:var(--gold)">設定</div><div class="abs" style="left:92px;top:15px">カードを選ぶと、中身が開く</div><button type="button" class="abs hd" data-act="reset" style="right:18px;top:3px;height:42px;background:none;border:0;color:var(--sub);font-size:14px">はじめの値にもどす</button>' +
        '<div class="abs k-pips" style="left:34px;top:60px;width:732px;--cw:216px;display:grid;grid-template-columns:1fr 1fr;column-gap:36px;align-content:start;row-gap:12px">' + rows() + "</div>" +
        '<div class="say" style="top:246px;left:26px;width:748px;border:0;border-top:1.5px solid color-mix(in srgb,var(--ink) 40%,transparent);border-radius:0;background:none;padding-inline:8px;height:28px">' + tip() + "</div>" +
        tabs((c, k, a) => '<button class="kard" ' + a + ' style="left:' + (106 + k * 102) + "px;--r:" + (k - 2) * 4 + "deg;--y:" + Math.abs(k - 2) * 5 + 'px"><span class="hd" style="font-size:17px">' + c.name + "</span>" + P.icon(c.icon, 46, k, .85) + "<small>" + short(c) + "</small></button>") + btn("quit", "中断する", 652, 312, 136, 46) + btn("close", "ゲームにもどる", 652, 368, 136, 56, "go"),
    // 5 たき火：道具を選ぶ場面と、手に取った場面の2段
    () =>
    {
        const scene = '<div class="abs" style="inset:0;background:url(camp.webp) center/cover;filter:brightness(calc(var(--bright,1)*.62)) saturate(.8)"></div><div class="abs" style="inset:0;background:radial-gradient(ellipse 430px 230px at 50% 74%,#ff9d4d30,transparent 60%),radial-gradient(ellipse 560px 330px at 50% 70%,transparent 40%,#0d0a12cc)"></div>' + (st.v.dust ? '<div class="glow" style="left:190px;top:150px;width:420px;height:300px"></div>' : '<div class="glow" style="left:190px;top:150px;width:420px;height:300px;animation:none"></div>');
        if (st.hub)
        {
            const at = [[40, 226, 104], [186, 156, 98], [351, 122, 94], [514, 156, 98], [654, 222, 104]], who = [["ミオ", 282, 288], ["レン", 332, 256], ["ハル", 438, 256], ["ソラ", 490, 288]];
            return scene + '<div class="abs hd" style="left:0;width:800px;top:20px;text-align:center;font-size:32px;color:var(--gold);text-shadow:0 0 6px var(--dark),0 2px 4px var(--dark)">設定</div><div class="abs" style="left:0;width:800px;top:64px;text-align:center;font-size:15px;text-shadow:0 0 4px var(--dark),0 0 8px var(--dark)">道具を押すと、手に取って変えられる。仲間のゲームは、止まらずに進む</div>' +
                who.map(([n, x, y], k) => '<div class="abs" style="left:' + x + "px;top:" + y + 'px;width:32px;display:grid;justify-items:center;font-size:13px;text-shadow:0 0 4px var(--dark),0 0 4px var(--dark)">' + pawn(K.allies[k], 46) + n + "</div>").join("") + '<div class="abs" style="left:338px;top:276px">' + P.icon("fire", 128, 3, .7) + "</div>" +
                CATS.map((c, k) => '<button type="button" class="thing" data-take="' + c.id + '" style="left:' + at[k][0] + "px;top:" + at[k][1] + 'px;width:106px">' + P.icon(c.icon, at[k][2] * .84, k, .62) + "<b>" + c.name + "</b><small>" + short(c) + "</small></button>").join("") + btn("quit", "中断する", 14, 398, 118, 42) + btn("close", "ゲームにもどる", 626, 398, 160, 42, "go");
        }
        return scene + '<div class="abs" style="inset:0;background:#0d0a1288"></div><div class="glow" style="left:-40px;top:20px;width:400px;height:400px"></div><div class="abs rise" style="left:58px;top:72px;width:220px;display:grid;justify-items:center">' + P.icon(cat().icon, 204, 1, .5) + '<div class="hd" style="font-size:36px;color:var(--gold);margin-top:6px">' + cat().name + '</div><div class="tip" style="text-align:center;font-size:14px;margin-top:4px;width:236px;text-wrap:balance">' + tip() + "</div></div>" +
            box(328, 36, 456, 340, "#241a1fee", K.wood, 51, 4) + '<div class="abs k-fire" style="left:354px;top:58px;width:404px;--cw:250px">' + rows() + '</div><button type="button" class="abs hd" data-act="reset" style="left:618px;width:142px;top:328px;height:40px;background:none;border:0;color:var(--sub);font-size:14px;text-align:right">はじめの値にもどす</button>' +
            btn("hub", "道具を置く", 328, 392, 200, 46) + btn("close", "ゲームにもどる", 540, 392, 244, 46, "go");
    },
];
const spot = r => (12 + (r.cx + r.r * .5) * .9 - 4) + "px " + (84 + (r.cy + r.r * .75) * .9 - 34) + "px";

/** 案3の右のページ：いまの値で、ゲームがどう見えるか */
function peek()
{
    const v = st.v, title = t => '<div class="hd" style="font-size:17px">' + t + "</div>", note = '<div class="abs tip" style="left:0;right:0;bottom:0;font-size:14px;line-height:1.5">' + tip() + "</div>";
    const shot = (h, y, extra = "") => '<div style="position:relative;height:' + h + 'px;margin-top:8px;border:2px solid ' + K.ink + ';border-radius:6px;overflow:hidden"><div class="bg" id="bg" style="background:url(battle.webp) 50% ' + y + '%/420px"></div>' + extra + "</div>";
    if (st.cat === "sound")
    {
        const real = [["音楽", v.bgm], ["効果音", v.se]].map(([n, x]) => [n, Math.round(v.master * x / 10)]), arcs = Math.ceil(v.master / 2.5), r = P.seeded(5, 5);
        return title("じっさいに聞こえる大きさ") + '<svg width="326" height="150" style="overflow:visible;margin-top:4px"><g transform="translate(20 6)">' + P.icon("horn", 132, 1, .6) + "</g>" + Array.from({ length: 4 }, (_, i) => '<path d="' + P.brush(Array.from({ length: 7 }, (_, k) => { const a = -.95 + k * .3, R = 34 + i * 25; return [146 + Math.cos(a) * R, 78 + Math.sin(a) * R]; }), 3.4, r, .5) + '" fill="' + K.gold + '" opacity="' + (i < arcs ? 1 : .15) + '"/>').join("") + "</svg>" +
            real.map(([n, x]) => '<div style="display:flex;align-items:center;gap:10px;height:34px;font-size:15px"><span style="width:54px">' + n + '</span><span style="flex:1;height:12px;border:1.5px solid ' + K.ink + ';border-radius:4px;background:linear-gradient(' + K.gold + "," + K.gold + ") 0 0/" + x * 10 + '% 100% no-repeat"></span><span class="hd" style="font-size:18px;color:var(--gold);width:22px;text-align:right">' + x + "</span></div>").join("") + note;
    }
    if (st.cat === "view") return title("ゲームの見え方") + shot(176, 12, v.dust ? dust() : "") + '<div style="margin-top:8px;font-size:' + (v.size ? 18 : 14) + 'px">守り 5 で、受けるダメージは 0 に減る</div>' + note;
    if (st.cat === "control")
    {
        const x = v.left ? 14 : 232, mini = '<svg width="326" height="150" style="margin-top:8px;overflow:visible"><path d="' + poly(edge(322, 146, 61)) + '" fill="' + K.paper + '"/><path d="' + P.loop(edge(322, 146, 61), 2, P.seeded(6), 1.02, 0, .3) + '" fill="' + K.ink + '"/>' + [0, 1, 2, 3, 4].map(i => '<rect x="' + ((v.left ? 104 : 20) + i * 40) + '" y="' + (i === 1 && v.play ? 62 : 80) + '" width="36" height="50" rx="4" fill="' + K.cardBg + '" stroke="' + (i === 1 ? K.gold : i % 2 ? K.def : K.atk) + '" stroke-width="2.5"/>').join("") + [["合成", K.tile, K.ink, 64], ["ターン終了", K.goldBg2, K.gold, 100]].map(([t, f, s, y]) => '<rect x="' + x + '" y="' + y + '" width="78" height="30" rx="4" fill="' + f + '" stroke="' + s + '" stroke-width="2"/><text x="' + (x + 39) + '" y="' + (y + 20) + '" text-anchor="middle" font-size="13" fill="' + K.text + '" font-family="Yusei Magic">' + t + "</text>").join("") + '<g transform="translate(' + ((v.left ? 104 : 20) + 44) + " " + (v.play ? 92 : 108) + ')">' + P.icon("hand", 44, 1, .8) + "</g></svg>";
        return title("カードとボタンの並び") + mini + '<div style="margin-top:10px;font-size:15px;line-height:1.7">' + (v.play ? "カードを押す → 上がる → もう1回押す → 出る" : "カードを押す → すぐに出る") + "<br>" + ["ターン終了を押す → すぐに終わる", "エネルギーが残っていると、聞き返す", "ターン終了のたびに、聞き返す"][v.end] + "</div>" + note;
    }
    if (st.cat === "play") return title("戦いの画面") + shot(130, 12, v.help ? '<div class="abs" style="left:8px;right:8px;bottom:8px;background:var(--dark);border:2px solid var(--gold);border-radius:6px;padding:4px 10px;font-size:13px">敵の攻撃は 5。「守」を出して防ごう</div>' : "") +
        '<div style="display:flex;gap:18px;margin-top:14px;font-size:15px">' + [["攻撃", K.atk, "M12 2L22 21H2Z"], ["守り", K.def, "M3 3H21V21H3Z"], ["仲間", K.def, "M12 1L23 12L12 23L1 12Z"]].map(([n, c, d]) => '<span style="display:flex;align-items:center;gap:6px"><svg width="24" height="24">' + (v.color ? '<path d="' + d + '" fill="' + c + '" stroke="' + K.ink + '" stroke-width="1.5"/>' : '<circle cx="12" cy="12" r="10" fill="' + c + '" stroke="' + K.ink + '" stroke-width="1.5"/>') + "</svg>" + n + "</span>").join("") + '</div><div style="margin-top:12px;font-size:15px">攻撃の動き：' + ["ゆっくり見せる", "いまの速さ", "短く見せる"][v.speed] + "</div>" + note;
    return title("いっしょにいる人") + '<div style="display:flex;justify-content:space-between;margin:22px 8px 0">' + ["ミオ", "レン", "ハル", "ソラ"].map((n, i) => '<div style="position:relative;width:70px;display:grid;justify-items:center;font-size:15px;gap:6px">' + (i === 0 && v.turn ? '<div class="glow" style="left:-20px;top:-22px;width:110px;height:130px"></div>' : "") + '<div style="position:relative">' + pawn(K.allies[i], 84) + "</div>" + n + '<span style="font-size:13px;color:' + (i ? K.sub : K.gold) + '">' + (i ? "進行中" : "あなたの番") + "</span></div>").join("") + '</div><div style="margin-top:16px;font-size:15px">' + (v.watch ? "先に終わると、仲間の戦いが自動で開く" : "先に終わると、地図で待つ") + "</div>" + note;
}

// ---------- 重ねて出す物 ----------
const POP = {
    quit: '<h5>中断する？</h5><div style="display:block">あなたが抜けると、全員の遊びが止まる。<br>ここまでは保存されるので、「みんなでつづきから」で再開できる。</div><div><button type="button" class="b" data-act="pop">タイトルへ</button><button type="button" class="b go" data-act="pop">つづける</button></div>',
    keys: '<h5>キーの一覧</h5><dl><dt>1〜5</dt><dd>手札のカードを出す</dd><dt>G</dt><dd>合成する</dd><dt>E</dt><dd>ターンを終える</dd><dt>B</dt><dd>持ち物を開く</dd><dt>Esc</dt><dd>設定を開く・閉じる</dd></dl><button type="button" class="b go" data-act="pop">とじる</button>',
    howto: '<h5>遊び方</h5><dl><dt>守り</dt><dd>敵の次の行動を見て、先に防ぐ</dd><dt>合成</dt><dd>2枚を合わせて、強いカードにする</dd><dt>観戦</dt><dd>先に終わったら、仲間の戦いを見られる</dd></dl><button type="button" class="b go" data-act="pop">とじる</button>',
};
const closed = () => bg() + '<button type="button" class="b go" data-act="open" aria-label="設定を開く" style="left:748px;top:' + (st.map ? 405 : 406) + 'px;width:40px;height:40px;display:grid;place-items:center">' + P.icon("gear", 28) + '</button><div class="say" style="left:auto;right:58px;width:auto;border-color:var(--gold)">ここから、もう一度開ける</div>';

function render(enter = false)
{
    const act = document.activeElement, keep = stage.contains(act) ? ["k", "cat", "act", "i"].filter(x => act.dataset[x] !== undefined).map(x => "[data-" + x + '="' + act.dataset[x] + '"]').join("") : "";
    stage.className = (enter && !calm ? "enter " : "") + (st.v.size ? "big" : "");
    stage.style.setProperty("--bright", (.55 + st.v.bright * .09).toFixed(2));
    stage.innerHTML = (st.open ? DRAW[st.look]() : closed()) + (st.pop ? '<div class="ask">' + POP[st.pop] + "</div>" : "");
    if (keep) stage.querySelector(keep)?.focus({ preventScroll: true });
}
function quake() { const e = $("bg"); if (!e || !st.v.shake) return; e.classList.remove("quake1", "quake2"); void e.offsetWidth; e.classList.add("quake" + st.v.shake); }
/** 案2：駒が、部屋から部屋へ通路を歩く */
function walk(from, to)
{
    const near = { sound: ["control"], view: ["control"], control: ["sound", "view", "play"], play: ["control", "party", "exit"], party: ["play"], exit: ["play"] }, path = (a, b, seen = [a]) => a === b ? seen : near[a].filter(n => !seen.includes(n)).map(n => path(n, b, [...seen, n])).find(Boolean);
    const p = path(from, to), w = $("walker"); if (!w || !p || calm) return;
    w.animate(p.map(n => ({ translate: spot(P.rooms[n]) })), { duration: 230 * (p.length - 1), easing: "ease-in-out" });
}

stage.addEventListener("click", e =>
{
    const t = e.target.closest("button"); if (!t) { const r = e.target.closest("[data-row]"); if (r) { st.tip = r.dataset.row; render(); } return; }
    const d = t.dataset;
    if (d.cat) { const from = st.cat; st.cat = d.cat; st.tip = ""; render(); if (st.look === 1) walk(from, d.cat); }
    else if (d.take) { st.cat = d.take; st.hub = false; st.tip = ""; render(true); }
    else if (d.act === "close") { st.open = false; st.hub = true; render(); }
    else if (d.act === "open") { st.open = true; render(true); }
    else if (d.act === "hub") { st.hub = true; render(true); }
    else if (d.act === "reset") { const f = defaults(); for (const r of cat().rows) if (r.k in f) st.v[r.k] = f[r.k]; render(); }
    else if (d.act === "pop") { st.pop = ""; render(); }
    else if (d.act) { st.pop = d.act; st.tip = d.act; render(); }
    else if (d.k) { st.tip = d.k; st.v[d.k] = d.i !== undefined ? Number(d.i) : !st.v[d.k]; render(); if (d.k === "shake") quake(); }
});
stage.addEventListener("input", e =>
{
    const i = e.target, k = i.dataset.k, v = Number(i.value), l = i.closest(".rng"), changed = st.tip !== k;
    st.v[k] = v; st.tip = k;
    // つまんでいる間は作り直さず、見た目だけ変える（作り直すと、指が外れる）
    l.style.setProperty("--v", v / 10); l.querySelector("output").textContent = v;
    [...l.querySelector(".trk").children].forEach((c, n) => { if (!c.classList.contains("knob")) c.classList.toggle("on", n < v); });
    stage.style.setProperty("--bright", (.55 + st.v.bright * .09).toFixed(2));
    if ($("peek")) $("peek").innerHTML = peek();
    if (changed) { const s = stage.querySelector(".say") ?? stage.querySelector(".tip"); if (s) s.textContent = tip(); }
});
stage.addEventListener("change", e => { if (e.target.type === "range") render(); });
addEventListener("keydown", e => { if (e.key !== "Escape") return; if (frame.classList.contains("full")) full(false); else if (st.pop) { st.pop = ""; render(); } });

// ---------- 舞台のまわり ----------
function fit()
{
    const big = frame.classList.contains("full"), W = innerWidth, H = innerHeight, turn = big && H > W;
    root.style.setProperty("--turn", turn ? "90deg" : "0deg");
    // 画面いっぱいのときは、長いほうの辺に、×を置く場所（56）をあける
    root.style.setProperty("--k", big ? Math.min(((turn ? H : W) - 56) / 800, (turn ? W : H) / 450) : frame.clientWidth / 800);
    root.style.setProperty("--cx", turn ? "50%" : "calc(50% - 28px)"); root.style.setProperty("--cy", turn ? "calc(50% + 28px)" : "50%");
}
function full(on) { frame.classList.toggle("full", on); document.body.style.overflow = on ? "hidden" : ""; fit(); (on ? $("unfull") : $("full")).focus({ preventScroll: true }); }
const picks = (id, list, key) => { $(id).innerHTML = list.map(([n, s], i) => '<button type="button" role="radio" aria-checked="' + (st[key] === i) + '" data-i="' + i + '"><b>' + (i + 1) + "</b><span>" + n + (i ? "" : "　<i>おすすめ</i>") + "<small>" + s + "</small></span></button>").join(""); };
function page()
{
    const L = LOOKS[st.look];
    $("opts").innerHTML = LOOKS.map((o, i) => '<button type="button" data-i="' + i + '" aria-pressed="' + (i === st.look) + '">' + (i + 1) + " " + o.name + (i ? "" : "<small>おすすめ</small>") + "</button>").join("");
    $("about").innerHTML = "<div><h3>" + (st.look + 1) + "　" + L.name + "</h3><p>" + L.note + "。</p></div><div><h4>良い所</h4><p>" + L.good + "。</p></div><div><h4>気になる所</h4><p>" + L.bad + "。</p></div>";
    $("back").hidden = st.look > 0;      // うしろが見えるのは、案1だけ
    $("back").textContent = st.map ? "うしろを戦いにする" : "うしろを地図にする";
    $("spots").innerHTML = [["map", "地図の画面"], ["battle", "戦いの画面"]].map(([f, n]) => '<figure><img src="' + f + '.webp" alt="' + n + '" width="800" height="450">' + PLACES.map((p, i) => '<span class="pin' + (i === st.place ? " on" : "") + '" style="left:' + p[2] / 8 + "%;top:calc((100% - 28px)*" + p[3] / 450 + ')">' + (i + 1) + "</span>").join("") + "<figcaption>" + n + "</figcaption></figure>").join("");
    picks("place", PLACES, "place"); picks("scope", SCOPES, "scope");
    $("said").textContent = "見た目" + (st.look + 1) + "・場所" + (st.place + 1) + "・範囲" + (st.scope + 1);
}
$("items").innerHTML = CATS.map((c, i) => "<div><h4>" + P.icon(c.icon, 30, i) + c.name + "</h4><ul>" + c.rows.map(r => "<li" + (r.now ? ' class="now"' : "") + ">" + r.l + "</li>").join("") + "</ul></div>").join("");
$("opts").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.look = Number(b.dataset.i); st.open = true; st.hub = true; st.pop = ""; st.tip = ""; page(); render(true); $("opts").children[st.look].focus({ preventScroll: true }); });
for (const key of ["place", "scope"]) $(key).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st[key] = Number(b.dataset.i); page(); $(key).children[st[key]].focus({ preventScroll: true }); });
$("full").addEventListener("click", () => full(true)); $("unfull").addEventListener("click", () => full(false));
$("back").addEventListener("click", () => { st.map = !st.map; st.open = true; page(); render(); });
$("copy").addEventListener("click", async () => { let ok = true; try { await navigator.clipboard.writeText($("said").textContent); } catch { ok = false; } $("copied").textContent = ok ? "写しました" : "写せませんでした。上の文字を、そのまま送ってください"; });
new ResizeObserver(fit).observe(frame); addEventListener("resize", fit);

const start = s => { if (s?.v) Object.assign(st, s, { v: { ...defaults(), ...s.v } }); page(); render(); fit(); };
window.claude?.hot?.snapshot?.(() => st);
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
window.MOCK = { st, render, page };      // 画像を撮る道具から使う
}
