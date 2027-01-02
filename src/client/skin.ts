// 色・文字・大きさは、ここだけに書く（ui-rules）。画面のコードに色を直接書かない。
// 値の元は docs/shared-decisions.md（夜の迷宮）。新しい色を足すときは、意味をコメントに書く。

export const SKIN = {
    paper: "#1e1a24",      // 黒い紙（舞台の地）
    panel: "#2f2838",      // パネル・カード置き場
    dark: "#14111a",       // 霧・暗い枠の中・下の帯
    tile: "#3a3244",       // 地図の床
    cardBg: "#2a2431",     // カードの地
    ink: "#e8dcc0",        // 線・枠
    text: "#efe6d0",       // 文字
    sub: "#b9b0a0",        // 補助の文字
    gold: "#ffb85c",       // 自分・押せる・いまの番・合図
    goldBg: "#3a3020",     // 自分の枠の中
    goldBg2: "#4a3a20",    // 押すと進むボタンの地
    atk: "#c0605a",        // 攻撃・敵の行動・危険／ロゴの歯ぐきのつや
    atkBg: "#3a2a2a",      // ボスのマスの中／あそびかたの「受けるのは」の枠の中
    hurt: "#ff9a90",       // くらうダメージの数字と、弱体で弱まった自分の攻撃の数字と、「敵のターン」の帯の線・ボタンの文字（atk の赤は、暗い枠の中の文字には暗すぎる）
    atkText: "#f0958c",    // 小さい攻撃の数字（atk のままだと、暗いカードの上で読みにくい）／買えない理由の文
    sale: "#c0605a",       // 割引の札（ユーザーが選んだ見本 Tools/style-samples/shop-look/goods.webp と同じ赤。いまは atk と同じ色だが、意味が違うので分けておく）
    defText: "#8fb8e6",    // 小さい守りの数字
    def: "#5a88b8",        // 守り・仲間
    mix: "#a88a3a",        // 攻撃と守りの両方を持つカード
    enemy: "#5f8a70",      // 小鬼の体／石板のこけ
    boss: "#8a4a6a",       // ボスの体／ロゴの歯ぐき
    cyan: "#7fe3ff",       // 選んでいるカード・合成モード
    eyeWhite: "#ffffff",   // 敵の目
    eyeDark: "#222222",    // 敵の瞳
    onColor: "#ffffff",    // 色つきの丸の中の文字
    fire: "#ff9d4d",       // たき火／石板の溝の灯り
    thread: "#f07f92",     // 糸まき虫の糸（敵の頭の上の印と、つながれたカードに巻く糸）
    thread2: "#b9a2f2",    // 2番めの敵の糸。どの2枚がつながっているかを、色で見分ける（変更前は金。金は「押せる・自分」の色なので、まぎらわしかった）
    thread3: "#9edcae",    // 3番めの敵の糸（変更前は、1番めと同じ色）
    wood: "#8a5a2a",       // 宝箱の木
    woodLight: "#a8742f",  // 宝箱のふた
    stone: "#8a8a96",      // 罠の石／ボタンの石板の地
    stoneDark: "#4a4452",  // 罠の土台
    heroFace: "#e8c9a0",   // 自分のキャラの顔
    steel: "#c8ccd8",      // 剣・盾のふち
    tileFight: "#4d3135",   // 地図：戦闘のマス（赤みのある暗色）
    tileChest: "#4c3a22",   // 地図：宝箱のマス（茶）
    tileRest: "#4d3a26",    // 地図：休憩のマス（たき火のだいだい）
    tileTrap: "#3d3d4c",    // 地図：罠のマス（青灰）
    tileMystery: "#45324f", // 地図：？イベントのマス（紫）
    tileShop: "#46432a",    // 地図：商人のマス（黄みどり）
    tileDone: "#2c2833",    // 地図：片づけたマス（地より暗い）
    ail: { bleed: "#e0483e", poison: "#a774d6", weak: "#7388b8", stun: "#f4e46a", vuln: "#e48ab4", curse: "#8fc46a" },     // 状態異常のマークの塗りとふち：呪いの刻印＝くすんだ黄みどり・出血＝血の赤・毒＝紫・弱体＝くすんだ青・隙＝うすい赤紫・しびれ＝稲妻の黄（金より緑がかった黄にして、「押せる」の金と分ける）
    motes: ["#c3d6de", "#a5dcc4", "#ffb3c4"],             // 戦闘の背景に舞うチリ。階ごと（1階＝青白・2階＝青緑・3階＝桃色）。奥の光の色に合わせる
    foeFx: {                // 敵の技（攻撃・大技・守りなどの行動）の光やほこり（仮）。soul（霊の光）は召喚獣の霊のつめあとと粒、moss（こけの緑）は召喚獣が主人公を回復する光にも使う（beast.ts）。[明るい芯, 地の色, ふち] の3つ。階の光の色（motes）と、敵の体の色に合わせる
        steel: ["#ffffff", "#c8ccd8", "#4a5262"], bone: ["#fff6e0", "#d8c9a2", "#4a3f33"], moss: ["#d9e8a0", "#8fa650", "#37451f"],
        ember: ["#fff1c2", "#ff8a3c", "#8a2a14"], soul: ["#e6fff6", "#6fe0c0", "#1c5a52"], blood: ["#ffdfe4", "#ff4d68", "#6a1228"],
        dark: ["#3a3244", "#14111a", "#0a080d"], dust: ["#cdbfae", "#8f8174", "#4a4038"], rock: ["#b9b0a8", "#77706f", "#2f2a2e"],
    },
    act: {                  // 味方の技の光・けむり・ほこり（lamp.ts・acts/）。ユーザーが選んだマネキンの動画（Tools/pose-guides/all20）の163色を、近い色どうしまとめた物
        white: "#ffffff", core: "#fffdf2", cream: "#fff3c4", gold: "#ffd27a", sun: "#ffd25a", amber: "#ffb04a", brass: "#e0a02c", wood: "#a9743a", bark: "#84593b",      // 白・金・木。core＝当たった印の星の芯、gold＝当てた星
        blush: "#ffe3e3", coral: "#ffb0a0", hurt: "#ff9a7a", ember: "#ff6a4a", crimson: "#ff3a4a", blood: "#d81f3a", brick: "#c4462e", maroon: "#8c2f3a", wine: "#4a0c1c", wrap: "#d8a0a8", rose: "#d05a8a",      // 赤。hurt＝受けた星、wrap＝包帯
        mist: "#e9fbff", steel: "#cfe6ff", sky: "#8fd4ff", azure: "#3aa8ff", haze: "#8fa6d8", navy: "#5a78b8", sea: "#1c6fa8",      // 青。steel＝刃が通ったあとの光
        mint: "#c9fff6", foam: "#8ff0e4", aqua: "#36c9bc", teal: "#0f8f88", sprout: "#c9ffb0", fern: "#a8e890", leaf: "#57b56a", moss: "#3f8a5a", pine: "#2a7a42",      // 水と緑。pine＝ノエルのえり巻きの地（立ち絵と同じ緑）
        lilac: "#d9b8ff", wisteria: "#b88cff", amethyst: "#b45cff", violet: "#a23bff", iris: "#7a2ad6", grape: "#7a35b8", dusk: "#4b1f8f", plum: "#3d1466",      // 紫
        dust: "#cfc3cf", smoke: "#4a4660", shade: "#34324c", night: "#1d1b2e", ink: "#241a26", crack: "#241a26", pool: "#100f1a", abyss: "#0c0716",      // けむりと影。dust＝床のほこり、shade＝速く動いたあとの残像、ink＝物のふち
        paper: ["#e2574c", "#f2c34d", "#4a9a5a", "#4f86c6", "#f3eee2", "#c86ab0"],      // 紙ふぶき
    },
    mark: {                 // 敵の頭の上の印（intent.ts。仮）。出血・毒・弱体の色は、状態異常のマーク（ail）と同じにする（変更前は別の色で、印の「弱体」とマークの「毒」が同じ紫に見えた）
        blade: "#d9d4e2",       // 武器の刃
        bladeDark: "#8f889e",   // 刃の影・柄
        flask: "#3a2b4c",       // 毒のびんのガラス
        moon: "#cfc6b4",        // 休み・しびれの月
        flame: "#ffe08a",       // やけどの炎の芯
        note: "#c3b2ee",        // 眠気の音符（人に付く「眠気」の札のふちも同じ色）
    },
    rare: ["#ff9db4", "#ffd685", "#a9e8b4", "#8fdcff", "#cba8ff"],      // 特別な合成（レシピ）で新しいカードができるときの、虹の光。紙の色になじむ淡い5色
    allies: ["#ffb85c", "#5a88b8", "#5f8a70", "#c0605a"], // 地図の上の人の印（自分が金）
} as const;

/**
 * 地図の紙と線の色「夜の古地図」（2026-12-23 ユーザーが5つの案から選んだ。ほかの案の見本は Tools/style-samples/map-look/）。
 * paper＝紙（暗いむら・明るいむら）、line＝下絵の線、frame＝縁取りと方位の印、night＝まだ行っていない所の闇の濃さ（1 で真っ暗）、art＝下絵の濃さ。
 * 部屋のふちは ink、床は tile、闇は dark を使う。手描きの闇（木炭の線）にしたら下絵が沈んだので、紙と下絵を明るくした（変更前 paper #33272c・#82684e、line #e2d0aa、night 0.82、art 0.70）
 */
export const MAP = { paper: ["#3a2c2e", "#927455"], line: "#ecdcb8", frame: "#cbb994", night: 0.80, art: 0.85 } as const;
/** 地図の下絵にのせる、階ごとの淡い色。戦闘の背景の奥の光（tools/make-backdrops.mjs の glow）にそろえる */
export const MAP_TINT: readonly string[] = ["#a9c2cc", "#86c6b2", "#fb9aae"];

/**
 * 地図の画面の左右のバー「冒険の書きつけ」（sidenotes.ts）の色。明るい紙に、暗い色で書く（金や、うすい補助の文字は、紙の上では読めない）。
 * paper＝紙、stain＝焼けたふちとしみ、fold＝折り目とすじ／ink＝文字、head＝見出し、go＝進行中など動いている人の状態、sub＝待っている人の状態、down＝倒れている・運ばれている
 */
export const NOTE = { paper: "#c4b18b", stain: "#927455", fold: "#3a2c2e", ink: "#14111a", head: "#6b2f2c", go: "#5a3512", sub: "#3f3a40", down: "#701512" } as const;

/** 筆で描く絵（inkart.ts：宝箱・敷き布）の色。迷宮の道具なので、鮮やかにせず、革・木・さび・真ちゅうの色にそろえる。光る所だけ、上の SKIN の色を使う。light＝つや */
export const WARES = {
    light: "#f4ead2",                                             // つや・紙
    leatherDark: "#54382b", wood: "#7d5533",                      // 宝箱の内側／宝箱の板（SKIN.wood より、くすんだ色）
    iron: "#6f717d", bronze: "#a5793f", goldDark: "#8a5a1e",      // 金具／宝箱のふち／金貨の刻みと、金具の影
    cloak: "#3f5570", hood: "#87403f",                            // 敷き布の地／敷き布のふち
} as const;

/**
 * ユノの戦いの光の色（spells.ts）。つえの宝石の紫にそろえる。night＝盾の板の地、blue＝盾のまわりの広い光、deep→mid→soft→pale→white の順に、光の中心へ向かって明るくなる。core＝光の芯と、当たった瞬間のまっ白な光
 * spark＝当たった火花、heat＝体力が減った衝撃、dust＝足もとの土けむり
 * 待機の宝石（cels.ts）：gem＝宝石の中を流れる光、glow＝宝石のまわりの光、star＝キラッと光る星
 */
export const SPELL = { night: "#3a10a8", blue: "#5a1fff", deep: "#7a3cff", mid: "#a570ff", soft: "#c9a4ff", pale: "#e2d0ff", white: "#f8eeff", core: "#ffffff", spark: "#ffe0ac", heat: "#ff7a66", dust: "#cbbfd6", gem: "#bf99ff", glow: "#854dff", star: "#e0ebff" } as const;

export const FONT = {
    head: "'Yusei Magic', sans-serif",              // 見出し・カード名・数字・ボタン
    body: "'Zen Maru Gothic', sans-serif",          // 説明文・ひとこと・凡例
} as const;

/** 舞台（800×450）での大きさ。説明文は 12 以上（ui-rules）。tile は地図の1マスの上限（変更前 44。部屋の間に通路を描けるように広げた）。〜Art はアイテムの絵（持ち物の行・使う相手を選ぶ画面）と、持ち物のレリックの絵。店での大きさは shopview.ts。ail は状態異常のマーク。logoW はタイトルのロゴの幅。lootArt は、戦いのご褒美で床に落ちているレリックの絵。wornArt・lookArt は、武器・防具の絵（持ち物の左右・くわしく見る画面） */
export const SIZE = { stageW: 800, stageH: 450, tile: 56, minTap: 40, cardArt: 72, bagArt: 48, pickArt: 72, relicBagArt: 42, ail: 20, logoW: 364, lootArt: 116, wornArt: 60, lookArt: 168 } as const;

/** 「観戦をやめて地図にもどる」の高さの位置（焚き火・仕掛けなどの出来事の画面で共通。店と宝箱は、それぞれの並びに合わせて置く）（変更前 340・高さ44。重なっていた） */
export const UNWATCH_TOP = 368;

/**
 * プレイヤーの表記（hud.ts）の大きさ。face〜＝顔、stat＝体力とコインの印、item・relic＝上の帯の小さな絵、relics＝帯に並べるレリックの数（多いときは「＋2」のように省く）、
 * shield〜＝守りの盾、orb〜＝エネルギーの玉（変更前 296。下に山札の枚数を入れた）、mate〜＝左の仲間の行（高さ46＋間6。間は ui-rules の「6以上」）、
 * pile〜＝山札と捨て札（絵の大きさ・幅・高さの位置）、skillTop＝ボタンで使うパッシブの高さの位置、foeMid＝敵のまん中、
 * heroMid＝戦闘の自分のまん中（変更前 185。左に仲間の行が入ったので、右へ36寄せた。style.css の .hero と合わせる）、bar＝足もとの体力の棒の幅（変更前 160。中央の枠（召喚獣・敵3体の行動）に6重なっていた）
 */
export const HUD = { face: 42, faceMate: 34, stat: 24, item: 32, relic: 30, relics: 4, shield: 36, shieldMini: 21, orb: 60, orbLeft: 28, orbTop: 288, mateTop: 58, mateStep: 52, mateLeft: 8, mateW: 138, mateH: 46, pile: 24, pileW: 104, pileTop: 388, skillTop: 214, heroMid: 221, foeMid: 615, bar: 146 } as const;

/** 地図の画面の左右のバー。top・end＝上と下の高さ（上は、上の帯のすぐ下。変更前 70）、logLeft・logW＝右の「出来事」、logFade＝古い文ほど薄くする量（1つごと。変更前 0.09。紙の上では、薄い文字が読みにくい）。左の位置と幅は HUD の mateLeft・mateW */
export const SIDE = { top: 58, end: 396, logLeft: 652, logW: 136, logFade: 0.05 } as const;

/**
 * 自分の足もとの札（この番だけの効果）の置き場所（tagfit.ts。仮）。w＝ふだんの幅、gap＝札の間（style.css の .tags と同じ）、top＝1段めの高さの位置。
 * from〜to＝2段になるときに置いてよい範囲。2段めは、エネルギーの玉（右のはし 88）の横に来るので、その右から。左きき用の並びでは、左に合成のボタンがあるので fromLeft から
 */
export const TAGS = { w: 290, gap: 3, top: 260, from: 94, fromLeft: 152, to: 505 } as const;

/**
 * 戦闘の手札（handfan.ts・handfx.ts・handdrag.ts）。2026-12-25 ユーザーの指示で、ふだんは小さく並べ、持ち上げたときに大きく見せる形にした（Slay the Spire 2 を参考に。細かい数字は Code の案で、調整中）。
 * w・h＝カードのもとの大きさ（style.css の .card と同じ）／rest＝並んでいるときの倍率（変更前 1。画面の幅の 13％・高さの 30％を占めていた）／big＝持ち上げたときの倍率（変更前 1。説明の文字は 10→13 になる）／
 * mid・y＝手札のまん中（変更前 y 350）／foot＝持ち上げたカードの下のはし（下の帯のすぐ上）／step・room＝隣との間と、両はしの間の上限（変更前 96・384。幅が小さくなったので、10枚でも40以上ずれて押せる）／roomMax＝11枚からの、両はしの間の上限（手札は10枚まで＝floors.json の handMax なので、上限が無かったころの戦いの続きだけで使う。11枚は40、12枚は38ずつ。それ以上は、ボタンに重なるので広げない）／reach＝まん中から、ここまでなら出てよい（ボタンの手前6まで。傾きと丸めの分、1小さくしてある）／push＝持ち上げたとき、隣がよける量（はしがボタンに重なるときは、減らす）／pickUp＝選んだカード（2回押す・合成）を上げる量／tilt・tiltAll＝1枚ごとの傾きと、両はしの傾きの差の上限（変更前 4・上限なし。枚数が多いと、はしが画面の外へ落ちていた）／
 * line＝これより上で離すと出る高さ／pick＝指で、これより上へ動かすと持ち上がる高さ／held＝持っている間の倍率／dock・aimed＝敵をねらう間、カードを置いておく高さと倍率／thumb＝指でカードが隠れないように、上へずらす量／stop＝この番は出せないカードに重ねる印の大きさ（もとの大きさのカードでの値）
 */
export const HAND = { w: 104, h: 136, rest: 0.8, big: 1.3, mid: 384, y: 355, foot: 418, step: 78, room: 392, roomMax: 421, reach: 261, push: 30, pickUp: -24, tilt: 3.5, tiltAll: 20, line: 262, pick: 318, held: 1.12, dock: 338, aimed: 1, thumb: 46, stop: 52 } as const;

/**
 * 敵の頭の上の印（intent.ts）。tiers＝武器の絵が変わるダメージ、one・many＝敵が1体・複数のときの大きさ（icon＝武器、num＝数字、fx＝効果の印）
 * two＝次の番に2つのことをする敵の、印の絵の倍率（横に並べて出すので、小さくする。敵が並ぶと1体の幅が 96 なので、もっと小さく。数字は縮めない。変更前は、どちらも数字ごと 0.8 倍で、18 になっていた）、
 * guard＝盾の中の数字の大きさ（盾に対する割合）、guardMin＝その数字の下限（ui-rules の「数字は 15〜20」。足りないときは、盾のほうを大きくする。変更前は、敵が並ぶと 12.5、2つのことをする番は 10）
 * top＝これより上へは出さない（上の帯にかからない）、gap＝頭とのすき間、foe＝1体のときの敵の絵の倍率（変更前 1。印の場所を空ける）、foot＝その足もとの高さ（変更前 211）
 */
export const INTENT = { tiers: [6, 10, 14], one: { icon: 46, num: 33, fx: 34, two: 0.8 }, many: { icon: 32, num: 23, fx: 25, two: 0.65 }, guard: 0.5, guardMin: 15, top: 62, gap: 3, foe: 0.88, foot: 214 } as const;

/**
 * 戦闘画面の、敵の置き場所（舞台の値。敵の絵は仮）。
 * left・w＝敵が複数のときに並べる範囲／one＝1体のとき（x＝まん中、left・right＝はみ出してよい端、maxH＝高さの上限。INTENT.foe を掛ける）／
 * many＝複数のとき（foot＝足もと、maxH＝高さの上限、pull＝右端の敵を左へ寄せる幅。変更前は、絵の上端 78・大きさ 120 まで。push・lap＝骨玉を、ころがす敵にくっつけて見せるために、敵を左へ寄せる幅と、玉と重ねる幅。over＝骨玉の絵が、ころがす敵の枠へはみ出す分だけ、押す場所の境を右へずらす幅〔変更前 0。玉の右の端を押すと、ころがす敵に当たった〕）／
 * boss＝ボスの絵の [左, 上, 幅, 高さ]（変更前 530, 66, 170, 150。頭の上に次の行動の印を出す場所を空けた）、horn＝ボスの角の先、bossHit＝飛ばした物が当たる所（絵の幅と高さに対する割合）、bossFoot＝足もとの幅の半分（絵の幅に対する割合。ユノの光の柱の太さ）／
 * oneBar＝1体のときの体力の棒の高さの位置（many.bar は、複数のとき）／
 * big＝部品に分けた絵のあるボス（1階・2階）。foot・bar＝足もとと体力の棒の高さの位置、one＝1つの体のボス、body・head＝2つの体のボスの体と首（mid＝まん中、left・right＝はみ出してよい端、maxH＝高さの上限、bar＝棒の幅、mark＝次の行動の印の [まん中, 下の端]。顔や炎を隠さないように、体の左に出す。null なら頭の上）、goal＝みんなでめざすこと（火の消し方）の札、mini＝ボスから落ちた小さな敵（w＝1体の幅。左から並べる）、
 * march＝とむらいの行列（from・to＝はじめと、墓に着くときの、まん中の場所。k＝絵の大きさ、foot＝足もと、cols＝前のかつぎ手・棺・後ろのかつぎ手の、まん中からのずれ、bars＝かつぎ手と棺の体力の棒の高さの位置、barW＝かつぎ手の棒の幅、mid＝棺の棒と名前のまん中、sub＝棺の絵に対する、かつぎ手2体の絵のずれ、marks＝次の行動の印の [まん中からのずれ, 下の端]、reach＝前のかつぎ手の押す場所を、体の枠からどれだけ左まで広げるか〔はたと、足もとの印まで入れる〕、end＝棺の名前の行の右の端の上限〔状態異常のマークが増えたら、ここで止めて、左へのばす〕）、aide＝棺の主が起きたあとに残っているかつぎ手（left・w＝左の端と1体の幅、maxH＝高さの上限、bar＝棒の幅）／
 * dead＝倒れた敵の濃さ、away＝倒れていて、あとでもどる敵の濃さ（首なし騎士）／orb＝いちばん小さい骨玉の大きさ（1＝体力がいっぱいの玉。骨玉ころがし）／tools＝運び屋が出した2つの道具（left・w＝左の端と幅、top・h・gap＝1つめの高さの位置・高さ・間、shift＝選んでいるほうを敵の側へ寄せる幅。敵が並ぶと、いちばん左の敵の押す場所が 513 から始まるので、寄せたあとの右の端を 507 までにする〔変更前 left 380 で、1 重なった〕。head＝見出しを、1つめのボタンからどれだけ上に出すか、mark＝印の大きさ。敵の説明を左へよける幅〔style.css の .tips:has〕も、left に合わせる）／cage＝人を囲む骨のおり（幅・高さ・上の端。上の骨が顔の手前に来るので、背のいちばん高い人〔ザンク・カルロ〕が息を吸って背がのびたときも、顔が見える高さにする。上の帯の線には約2かかるが、文字は隠れない。下のはしは、体力の棒〔221〕のすぐ上。変更前は h 173・top 49。その前は、棒が人の後ろだったので h 164・top 58）／touch＝押す場所（1体のときの左と幅、gap＝複数のときの左右のすき間。変更前 0）／
 * feet＝体力の棒の下の文字（w＝幅、one・many＝棒の上のはしから名前まで（1体・複数）、tags＝強みの札と状態異常まで、row＝札が2段になるときの1段の高さ）／
 * fxW＝浮かぶ数字の枠の幅／fxFoe・fxMe＝敵の側・自分の側に浮かぶ数字の左と上（敵の側の変更前は、上 80。次の行動の印と重なるので下げた）。fxMany＝敵が複数のときの上（左は、当たった敵に合わせる。変更前は、いつも fxFoe で、となりの敵の横に出た）。1人のときは、キャラに重ならないよう左へ（変更前 100））、fxMeMates＝左に仲間の行があるとき（キャラの上に出す）
 */
export const FIELD = {
    left: 510, w: 290, one: { x: 615, left: 508, right: 792, maxH: 150 }, many: { foot: 178, maxH: 84, pull: 12, bar: 184, push: 14, lap: 6, over: 16 }, oneBar: 221,
    big: { foot: 219, bar: 225, one: { mid: 684, left: 566, right: 798, maxH: 164, bar: 170, mark: [544, 124] }, body: { mid: 700, left: 596, right: 798, maxH: 160, bar: 146, mark: [640, 160] }, head: { mid: 545, left: 498, right: 592, maxH: 84, bar: 88, mark: null }, mini: { left: 500, w: 54, foot: 236, maxH: 42, bar: 240, gap: 6 }, march: { from: 708, to: 664, k: 0.66, foot: 217, cols: [-68, -5, 60], bars: [222, 243], barW: 52, mid: 672, sub: [[-97.4, 10.2], [79.7, -8.4]], marks: [[-122, 212], [16, 96], [-8, 215]], reach: 100, end: 795 }, aide: { left: 498, w: 56, maxH: 112, bar: 50 }, goal: { left: 496, w: 96, top: 142 } },
    boss: [540, 84, 150, 132], horn: { x: 614, y: 92 }, bossHit: [0.23, 0.42], bossFoot: 0.38, dead: 0.25, away: 0.6, orb: 0.55, tools: { left: 373, w: 126, top: 92, h: 50, gap: 8, shift: 8, head: 20, mark: 26 }, cage: { w: 140, h: 175, top: 46 }, touch: { x: 520, w: 190, gap: 3 }, feet: { w: 290, one: 20, many: 21, tags: 38, row: 20 },
    fxW: 170, fxFoe: { x: 530, y: 112 }, fxMany: 124, fxMe: { x: 36, y: 80 }, fxMeMates: { x: 136, y: 80 },
} as const;
/**
 * 敵の強みが起こしたことを知らせる、浮かぶ言葉（newsfx.ts。仮）。up＝敵の足もとから、どれだけ上に出すか（頭のあたりは、ダメージの数字が出る）／step・stepSmall＝同じ敵に続けて出すとき、下へずらす量／max＝1体に出す数の上限／
 * after・apart＝攻撃が当たってから出すまでと、次の言葉までの秒数／band＝「自分のターン」の帯が出ているときに待つ秒数／boom＝最後の敵がはじけるまでに待つ秒数／right＝言葉のまん中を置いてよい右の端／meTop＝自分の側の高さ／bar＝下の帯に入る文字の数
 */
export const NEWS = { up: 84, step: 24, stepSmall: 19, max: 3, after: 0.12, apart: 0.28, band: 0.95, boom: 0.45, right: 744, meTop: 128, bar: 58 } as const;
/**
 * 召喚獣の霊（beast.ts。2026-12-26 ユーザーが見本 A3 を選んだ。数字は Code の案で、仮）。
 * w・h＝霊を描く範囲／spots＝1体・2体・3体のときの [まん中 x, 上の端 y, 幅]／alpha＝こさ／floor＝現れるときの輪の高さ／come＝現れるまでの秒数／flap＝1秒に羽ばたく回数／frame＝待っている間に描き直す間（ミリ秒）
 * hit＝とびかかってから当たるまで、gap＝次の霊が続くまで、after＝当たってから敵の番へ進むまで（秒）／leapW＝とびかかる姿の幅／fxH＝とびかかる霊を描く高さ／leapWalk＝四つ足の獣の、その幅に掛ける大きさ／leapA＝とびかかる姿のこさ／gone＝当たってから消えるまで（秒）／numY・numStep＝ダメージの数字の高さと、同じ敵に続けて当たったときに上へずらす幅／top＝上の帯の下のはし（羽は、帯のうしろを通る）／px＝こまかさ
 * run＝絵の獣（マリン）が、左のはしからかけて来て、当たるまでの秒数。霊より遠くから来るので、長い
 * stand＝地面に立つ獣の足もとの高さ（1体・2体・3体のとき）／walkX＝1体のとき、主人公に隠れないように右へずらす幅／breath＝1秒に息をする回数／hero＝光を送る先（主人公の胸）／aidWait・aid＝番が始まってから光を送るまで・送り終わるまで（秒）／halo・haloA・ring＝主人公のうしろの光の半径・こさと、守りの輪の半径／motes・sparks＝送る光の粒・当たって散る粒の数
 */
export const BEAST = {
    w: 500, h: 262, spots: [[[268, 32, 240]], [[160, 34, 196], [326, 30, 196]], [[156, 48, 166], [290, 14, 166], [386, 48, 166]]] as [number, number, number][][],
    stand: [[205], [205, 205], [204, 196, 205]] as [number[], number[], number[]], walkX: 34, hero: [221, 140] as [number, number], breath: 0.4, aidWait: 0.9, aid: 1.3,
    alpha: 0.66, floor: 214, come: 0.5, flap: 0.55, frame: 33, hit: 0.5, run: 0.62, gap: 0.28, step: 0.05, after: 0.4, leapW: 300, leapWalk: 0.72, leapA: 0.8, gone: 0.32, halo: 92, haloA: 0.6, ring: 70, motes: 16, sparks: 24, fxH: 290, numY: 112, numStep: 30, top: 53, px: 1.5,
};
/**
 * 運まかせの、くじ（reel.ts。2026-12-26 ユーザーが見本 B5 を選んだ。数字は Code の案で、仮）。big＝もとの攻撃がこれ以上の運まかせのカードに、くじを付ける／x〜h＝描く範囲／stops＝左から順に止まる時刻（見本は 0.6・0.85・1.1。毎回待つので短くした）／
 * win・lose＝当たり・はずれを見せ終わるまで（秒）／guard＝押してもとばさない間（ミリ秒。カードを出した指の2度押しで、消えないように）／icon＝絵1つの幅（まわりの空きを含む）／speed＝1秒に流れる絵の数／box・pane＝箱と窓の [幅, 高さ]、step＝窓の間隔／textY＝まん中から文字までの高さ、winText・loseText＝その大きさ
 */
export const REEL = { big: 50, x: 250, y: 38, w: 300, h: 180, stops: [0.45, 0.65, 0.85], win: 1.3, lose: 1.2, guard: 250, icon: 106, speed: 11, box: [196, 74], pane: [54, 58], step: 61, textY: 56, winText: 32, loseText: 20, px: 2 } as const;
/** 敵の足もとの影（仮）。床に着いている幅に、scale を掛けて add を足した幅にする。up・h＝その幅に対する、上へのずらしと厚み */
export const FOE_SHADE = { scale: 1.12, add: 14, up: 0.085, h: 0.17 } as const;

/** CSS から使えるように、変数にして <html> に付ける。型を HTMLElement にしないのは、色の表をテスト（画面なし）からも読むため */
export function applySkin(root: { style: { setProperty(k: string, v: string): void } }): void
{
    for (const [k, v] of Object.entries(SKIN)) if (typeof v === "string") root.style.setProperty("--" + k, v);
    for (const [k, v] of Object.entries(NOTE)) root.style.setProperty("--note-" + k, v);
    root.style.setProperty("--hand-rest", String(HAND.rest));
    root.style.setProperty("--hand-big", String(HAND.big));
    root.style.setProperty("--hand-pick", HAND.pickUp + "px");
    root.style.setProperty("--hand-up", HAND.foot - HAND.h * HAND.big / 2 - HAND.y + "px");
    root.style.setProperty("--font-head", FONT.head);
    root.style.setProperty("--font-body", FONT.body);
}
