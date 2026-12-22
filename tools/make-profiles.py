#!/usr/bin/env python3
"""キャラのプロフィール一覧（docs/profiles.html）を、data/characters.json と、ここにある設定から作る。
見た目の絵は、設定（色・髪・持ち物）から組み立てた仮のイラスト。使い方：python3 tools/make-profiles.py"""
import json, html, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
chars = json.load(open(root / "data/characters.json", encoding="utf-8"))["characters"]
INK = "#2b2118"
ROLE = {"attack": ("Slayer", "#b5473a"), "defense": ("Guardian", "#3f6fa8"), "support": ("Tactician", "#8a6bb0"), "heal": ("Cleric", "#4f9a7a"), "luck": ("Wildcard", "#c28f2c")}

# id: 絵の設定（bg 背景色／skin 肌／hair 髪色／style 髪型／cloth 服／extras 持ち物など）と、物語
S = {
 "kiri":   dict(bg="#cfd2d4", skin="#e8c9a8", hair="#26262b", style="short", cloth="#3a3d44", extras=["mask", "headband_w", "kunai"],
                story="元・灯火隊の斥候。ノアの幼なじみで、いまもノアを「隊長」と呼ぶ。気配を消すのが得意で、7年前の撤退では、先に出口を探して隊を導いた。",
                ties="ノア（幼なじみ）／ザクロ（元ライバル）／トモエ（姉）", look="黒装束に灰色の覆面。小刀を何本も腰に差している。"),
 "zakuro": dict(bg="#e3cfe0", skin="#ecc9b0", hair="#6a2a4d", style="spiky", cloth="#7b3a68", extras=["scythe", "earring", "grin"],
                story="傭兵団の出身。灯火隊とは敵として戦った。陽気に毒を吐くが、仕事は静かで確実。キリとは、かつて互いの腕を認め合ったライバル。",
                ties="キリ（元ライバル）／レイ（元・傭兵団の仲間）", look="ぎざぎざの鎌を担いだ青年。耳飾りと赤紫の羽織。口の端が上がっている。"),
 "kanna":  dict(bg="#f1e4e0", skin="#f3dccb", hair="#f3efe9", style="bob", cloth="#c9503f", extras=["bandage_face", "bandage_arm", "blankeye"],
                story="迷宮で倒れていたところを、ザンクに助けられた少女。迷宮の呪いで、痛みを感じない。ザンクの行方を探して、迷宮を歩いている。",
                ties="ザンク（恩人）／ユノ（手当てをしてくれた人）", look="全身に包帯を巻いた少女。短い白髪。重そうな刀を引きずっている。表情が動かない。"),
 "zanku":  dict(bg="#ead6c6", skin="#e3b995", hair="#6b3a24", style="messy", cloth="#8c4a32", extras=["bigsword", "scar", "scar2"],
                story="元・灯火隊の突撃兵。7年前の撤退で、皆を逃がすために1人で敵を引き受けた（と思われている）。その後の消息は、誰も知らない。",
                ties="カンナ（助けた少女）／ユノ（最後に見送った人）", look="大きな剣を背負った戦士。ぼさぼさの髪と、傷だらけの腕。赤茶の外套。"),
 "noa":    dict(bg="#cfdcee", skin="#e8c9a8", hair="#3a4a66", style="short", cloth="#3f6fa8", extras=["shield"],
                story="元・灯火隊の隊長。撤退の日、全員を逃がすために盾を構え続けた。置いてきた仲間への後悔を、今も抱えている。",
                ties="キリ（幼なじみ）／ダリオ（兄弟子）／ユノ（部下）", look="体より大きな盾を持つ大柄な男。青い鎧。頼れる雰囲気。"),
 "dario":  dict(bg="#f0d5cc", skin="#e5b996", hair="#4a2a22", style="horned", cloth="#c2452e", extras=["redshield", "frown"],
                story="盾の師匠の息子で、ノアの兄弟子。短気だが、一度受けた攻撃は必ず返す。ノアとは、今も反りが合わない。",
                ties="ノア（弟弟子）", look="角のついた兜と赤い盾。眉間にしわ。朱色の鎧。"),
 "berta":  dict(bg="#cdd4e6", skin="#eecfb0", hair="#5a5a66", style="helmet", cloth="#2f3f70", extras=["spear", "smile"],
                story="元・騎士。灯火隊の炊事を手伝っていた。ユノを娘のように世話し、今も彼女の体を気づかっている。",
                ties="ユノ（娘のような存在）", look="丸い兜をかぶった中年の騎士。槍と、小さめの盾。やさしい目。"),
 "rei":    dict(bg="#f2e2cc", skin="#e8c9a8", hair="#8a5a2a", style="ponytail", cloth="#e08a3a", extras=["haori", "calm"],
                story="ザクロの傭兵団にいた剣士。敵の攻撃を流して、受けない戦い方を身につけた。ザクロの背中を、よく知っている。",
                ties="ザクロ（元・傭兵団の仲間）", look="揺れる橙と白の羽織。結んだ髪。盾は持たず、手ぶらで立つ。"),
 "vio":    dict(bg="#cdd0e8", skin="#ecd0b4", hair="#3a3f78", style="hatfeather", cloth="#33407a", extras=["glasses", "map"],
                story="元・灯火隊の参謀。作戦の失敗に責任を感じ、隊が解散してからも、迷宮の地図を描き続けている。",
                ties="クロエ（失敗を予知した占い師）／ノア（隊長）", look="眼鏡と羽根つき帽子。大きな地図を抱えている。藍色のコート。"),
 "kuroe":  dict(bg="#e1d4ee", skin="#ecd2c0", hair="#5b3d86", style="hood", cloth="#6a4a9a", extras=["crystal", "calm"],
                story="迷宮で暮らす占い師。ヴィオの作戦が失敗する日を、予知していた。伝えられなかったことを、今も悔やんでいる。",
                ties="ヴィオ（作戦が失敗する日を予知）", look="長い紫のローブとフード。手のひらの水晶玉。ゆったりした表情。"),
 "yohan":  dict(bg="#e0d2e8", skin="#e6cbae", hair="#2a2433", style="short", cloth="#6b4d8a", extras=["vials", "narroweyes"],
                story="薬売り。カルロとは、昔の商売敵。死者を蘇らせる薬があると聞いて、迷宮に来た。",
                ties="カルロ（昔の商売敵）／ネロ（薬のことで話が合う）", look="腰の袋に針と小瓶がいっぱい。細い目。紫の外套。"),
 "tomoe":  dict(bg="#eef0f2", skin="#f1d8c4", hair="#2b2b36", style="ponytail", cloth="#e8e8ec", extras=["thinsword", "calm"],
                story="元・灯火隊の剣士。撤退の前に、ある理由で隊を離れた。キリの姉。今は、静かに誰かの横に立って戦う。",
                ties="キリ（弟）／ノア（元の隊長）", look="長い髪を束ねた女剣士。細い剣。白い羽織。"),
 "yuno":   dict(bg="#f6e4ea", skin="#f3d8c4", hair="#8a5a4a", style="hood", cloth="#f4f0f2", extras=["staff", "tear"],
                story="元・灯火隊の衛生兵。泣き虫だが、全員の手当てをした。ザンクを最後に見たのは彼女。ネロの師匠でもある。",
                ties="ノア（隊長）／カルロ（対の存在）／ネロ（弟弟子）／ベルタ（母のよう）", look="白いローブ。杖を持つ若い僧。目が少し赤い。"),
 "carlo":  dict(bg="#c9c9cf", skin="#d9c3a8", hair="#1e1e24", style="hood", cloth="#232329", extras=["lantern", "calm"],
                story="元・灯火隊の墓守。倒れた仲間を弔い続けた。ユノの手当てと、カルロの弔いは、いつも対になっていた。",
                ties="ユノ（対）／ヨハン（昔の商売敵）", look="黒い外套とフード。片手にランタン、もう片手にシャベル。無口。"),
 "marin":  dict(bg="#cfe9e4", skin="#eed2b8", hair="#2f8f86", style="long", cloth="#3aa59a", extras=["flute", "smile"],
                story="迷宮の獣に育てられた少女。ユノに助けられてから、笛で獣を呼べるようになった。ゆったり話す。",
                ties="ユノ（命の恩人）", look="木の笛。風になびく長い青緑の布。素足。"),
 "nero":   dict(bg="#cfcfd6", skin="#e8cfbb", hair="#1b1b22", style="short", cloth="#2b2b34", extras=["book", "frown"],
                story="元・神殿の見習いで、ユノの弟弟子。回復の魔法が反転する呪いを受け、癒すはずの力が敵を傷つける。口が悪いのは、照れ隠し。",
                ties="ユノ（姉弟子）／ヨハン（薬の話相手）", look="黒い呪いの本と短い杖。黒い服。ふてくされた顔。"),
 "jack":   dict(bg="#d6e8cd", skin="#ecc9a8", hair="#3a2a1c", style="tophat", cloth="#3f8a4a", extras=["feather", "grin"],
                story="元・灯火隊の補給係。賭けで隊の資金を稼いだ。陽気な男だが、あの撤退の日だけは賭けに負けた。トビとは旅芸人時代の相棒。",
                ties="トビ（旅芸人の相棒）／ロッタ（借金の相手）／ノエル（昔の賭けの相手の子）", look="派手な緑のコートと帽子。羽根飾り。いつも笑っている。"),
 "tobi":   dict(bg="#f2dcdc", skin="#f6e4d6", hair="#d03a3a", style="jester", cloth="#e8e0e0", extras=["rednose", "grin"],
                story="旅の道化師。ジャックの旅芸人時代の相方。何でも笑いに変えて、迷宮の暗さをやわらげる。",
                ties="ジャック（旅芸人の相棒）", look="赤い鼻と、2つの角の道化帽。赤と白の衣装。"),
 "lotta":  dict(bg="#f4e9c4", skin="#f6dcc4", hair="#d9a21d", style="pigtails", cloth="#d9b13a", extras=["purse", "smile"],
                story="ジャックとの賭けに負けて、借金を抱えた少女。「貯めて、増やして」が口ぐせ。迷宮で稼ぐために来た。",
                ties="ジャック（借金の相手）", look="2つ結びの髪。小さな金色の財布を握っている。"),
 "noel":   dict(bg="#d6dde6", skin="#eed4c0", hair="#44505e", style="short", cloth="#6f8199", extras=["glasses", "bigscarf"],
                story="おとなしい少年。ジャックが昔、賭けで負けた相手の子。勝負になると豹変する。父の無念を、まだ誰にも話していない。",
                ties="ジャック（父の賭けの相手）", look="眼鏡と大きなマフラー。灰青の上着。勝負になると目つきが変わる。"),
}

def face(cfg):
    s = cfg["skin"]
    return (f'<ellipse cx="60" cy="62" rx="22" ry="25" fill="{s}" stroke="{INK}" stroke-width="2"/>')

def eyes(extras):
    e = ""
    if "narroweyes" in extras: e += f'<path d="M47 62 h9 M64 62 h9" stroke="{INK}" stroke-width="2.4" stroke-linecap="round"/>'
    elif "blankeye" in extras: e += f'<circle cx="52" cy="62" r="2" fill="{INK}"/><circle cx="68" cy="62" r="2" fill="{INK}"/>'
    elif "calm" in extras: e += f'<path d="M48 62 q4 3 8 0 M64 62 q4 3 8 0" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round"/>'
    else: e += f'<circle cx="52" cy="62" r="2.6" fill="{INK}"/><circle cx="68" cy="62" r="2.6" fill="{INK}"/>'
    if "frown" in extras: e += f'<path d="M46 55 l9 3 M74 55 l-9 3" stroke="{INK}" stroke-width="2.2" stroke-linecap="round"/>'
    if "tear" in extras: e += '<path d="M72 67 q2 4 0 6 q-2 -2 0 -6z" fill="#7ab8e8"/>'
    return e

def mouth(extras):
    if "mask" in extras: return ""
    if "grin" in extras: return f'<path d="M50 74 q10 9 20 0" fill="#fff" stroke="{INK}" stroke-width="2"/>'
    if "smile" in extras: return f'<path d="M52 74 q8 6 16 0" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round"/>'
    if "frown" in extras: return f'<path d="M52 77 q8 -4 16 0" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round"/>'
    return f'<path d="M54 75 h12" stroke="{INK}" stroke-width="2" stroke-linecap="round"/>'

def hair_back(style, c):
    if style == "long": return f'<path d="M36 60 q-4 42 6 56 h36 q10 -14 6 -56z" fill="{c}" stroke="{INK}" stroke-width="2"/>'
    if style == "ponytail": return f'<path d="M80 50 q22 6 14 40 q-6 -22 -18 -26z" fill="{c}" stroke="{INK}" stroke-width="2"/>'
    if style == "pigtails": return f'<circle cx="34" cy="64" r="9" fill="{c}" stroke="{INK}" stroke-width="2"/><circle cx="86" cy="64" r="9" fill="{c}" stroke="{INK}" stroke-width="2"/>'
    if style == "hood": return ""
    return ""

def hair_front(style, c, cloth):
    st = f'stroke="{INK}" stroke-width="2"'
    if style == "short": return f'<path d="M37 58 q-2 -30 23 -31 q25 1 23 31 q-8 -14 -23 -14 q-15 0 -23 14z" fill="{c}" {st}/>'
    if style == "spiky": return f'<path d="M36 58 l-2 -18 l10 6 l4 -20 l10 14 l6 -22 l8 20 l12 -8 l-2 24 q-8 -12 -23 -12 q-15 0 -23 16z" fill="{c}" {st}/>'
    if style == "messy": return f'<path d="M35 60 q-4 -34 25 -34 q30 0 25 34 l-6 -10 l-5 8 l-8 -10 l-8 10 l-8 -8 l-5 10z" fill="{c}" {st}/>'
    if style == "bob": return f'<path d="M36 70 q-6 -44 24 -44 q30 0 24 44 l-8 -2 q0 -18 -16 -18 q-16 0 -16 18z" fill="{c}" {st}/>'
    if style == "long": return f'<path d="M37 58 q-2 -32 23 -32 q25 0 23 32 q-8 -14 -23 -14 q-15 0 -23 14z" fill="{c}" {st}/>'
    if style == "ponytail": return f'<path d="M37 58 q-2 -32 23 -32 q25 0 23 32 q-8 -14 -23 -14 q-15 0 -23 14z" fill="{c}" {st}/>'
    if style == "pigtails": return f'<path d="M37 58 q-2 -32 23 -32 q25 0 23 32 q-6 -12 -23 -12 q-17 0 -23 12z" fill="{c}" {st}/>'
    if style == "hood": return f'<path d="M30 70 q-4 -48 30 -48 q34 0 30 48 l-8 -10 q0 -22 -22 -22 q-22 0 -22 22z" fill="{cloth}" {st}/>'
    if style == "horned": return (f'<path d="M36 56 q0 -30 24 -30 q24 0 24 30z" fill="#b7b9c2" {st}/><path d="M38 34 q-14 -8 -12 -22 q10 6 16 18z M82 34 q14 -8 12 -22 q-10 6 -16 18z" fill="#f2efe4" {st}/>')
    if style == "helmet": return f'<path d="M36 58 q0 -34 24 -34 q24 0 24 34z" fill="#9aa0b4" {st}/><path d="M36 58 h48" stroke="{INK}" stroke-width="3"/>'
    if style == "hatfeather": return (f'<path d="M30 46 h60 q-4 -8 -14 -8 q-2 -14 -16 -14 q-14 0 -16 14 q-10 0 -14 8z" fill="{cloth}" {st}/>'
                                      f'<path d="M80 36 q16 -14 24 -2 q-12 0 -20 10z" fill="#e8d8a0" {st}/>')
    if style == "tophat": return (f'<rect x="38" y="14" width="44" height="36" rx="3" fill="{cloth}" {st}/><rect x="28" y="46" width="64" height="8" rx="3" fill="{cloth}" {st}/>'
                                  f'<rect x="38" y="38" width="44" height="7" fill="#e8d44a"/>')
    if style == "jester": return (f'<path d="M34 50 q-8 -20 -6 -32 q12 8 18 26z" fill="#d03a3a" {st}/><path d="M86 50 q8 -20 6 -32 q-12 8 -18 26z" fill="#f4f0f0" {st}/>'
                                  f'<path d="M34 52 q0 -14 26 -14 q26 0 26 14z" fill="#d03a3a" {st}/><circle cx="28" cy="18" r="4" fill="#e8d44a" {st}/><circle cx="92" cy="18" r="4" fill="#e8d44a" {st}/>')
    return ""

def body(cloth, style):
    return f'<path d="M14 140 q2 -34 28 -42 q18 8 36 0 q26 8 28 42z" fill="{cloth}" stroke="{INK}" stroke-width="2"/>'

def extra(n, cfg):
    st = f'stroke="{INK}" stroke-width="2"'
    if n == "mask": return f'<path d="M38 66 q22 22 44 0 l0 12 q-22 16 -44 0z" fill="#4a4d56" {st}/>'
    if n == "headband_w": return f'<path d="M37 44 h46" stroke="#f4f0f0" stroke-width="5"/><path d="M83 44 l12 6 M83 44 l12 -4" stroke="#f4f0f0" stroke-width="3"/>'
    if n == "kunai": return f'<path d="M96 100 l10 -20 l4 4 l-10 20z M24 100 l-10 -20 l-4 4 l10 20z" fill="#cfd2d6" {st}/>'
    if n == "scythe": return f'<path d="M102 20 v110" stroke="#5a4636" stroke-width="4"/><path d="M102 20 q-34 -4 -34 22 q16 -14 34 -12z" fill="#d6d8de" {st}/>'
    if n == "earring": return '<circle cx="38" cy="72" r="3.4" fill="#e8c43a" stroke="#2b2118" stroke-width="1.5"/>'
    if n == "bandage_face": return f'<path d="M40 52 l40 10" stroke="#f4f0e8" stroke-width="6"/><path d="M48 48 l8 20" stroke="#f4f0e8" stroke-width="4"/>'
    if n == "bandage_arm": return f'<path d="M18 110 h18 M18 118 h20 M18 126 h22" stroke="#f4f0e8" stroke-width="5"/>'
    if n == "bigsword": return f'<path d="M96 8 l10 6 l-22 102 l-8 -2z" fill="#cfd2d6" {st}/><path d="M78 110 l22 8" stroke="#b58a2a" stroke-width="5"/>'
    if n == "scar": return f'<path d="M50 54 l8 14" stroke="#9a3a2a" stroke-width="2.4"/>'
    if n == "scar2": return f'<path d="M22 112 l16 4 M24 122 l14 -2" stroke="#9a3a2a" stroke-width="2.4"/>'
    if n == "shield": return f'<path d="M6 92 h40 v28 q0 18 -20 24 q-20 -6 -20 -24z" fill="#7a9fd0" {st}/><path d="M26 98 v40 M10 112 h32" stroke="#f0efe8" stroke-width="3"/>'
    if n == "redshield": return f'<path d="M80 96 h36 v26 q0 16 -18 22 q-18 -6 -18 -22z" fill="#d6573a" {st}/><circle cx="98" cy="118" r="6" fill="#f2d98a" {st}/>'
    if n == "spear": return f'<path d="M104 14 v124" stroke="#6a523c" stroke-width="4"/><path d="M104 4 l8 18 h-16z" fill="#cfd2d6" {st}/>'
    if n == "haori": return f'<path d="M20 140 q2 -30 22 -38 l10 38z M100 140 q-2 -30 -22 -38 l-10 38z" fill="#f4eede" {st}/>'
    if n == "glasses": return f'<circle cx="52" cy="62" r="8" fill="none" {st}/><circle cx="68" cy="62" r="8" fill="none" {st}/><path d="M60 62 h0" {st}/>'
    if n == "map": return f'<path d="M30 104 l20 -6 l20 6 l20 -6 v34 l-20 6 l-20 -6 l-20 6z" fill="#f1e2b4" {st}/><path d="M50 98 v34 M70 104 v34" stroke="#b79a5a" stroke-width="1.5"/>'
    if n == "crystal": return '<circle cx="60" cy="112" r="13" fill="#bfe0f4" stroke="#2b2118" stroke-width="2"/><path d="M54 106 q4 -6 10 -4" stroke="#fff" stroke-width="2.4" fill="none"/>'
    if n == "vials": return ''.join(f'<rect x="{x}" y="112" width="8" height="16" rx="2" fill="{c}" {st}/>' for x, c in ((34, "#7ad0a0"), (46, "#e07a9a"), (58, "#e8d44a"), (70, "#7ab0e8")))
    if n == "thinsword": return f'<path d="M100 10 l4 4 l-22 112 l-4 -2z" fill="#e8ecef" {st}/><path d="M80 116 l12 6" stroke="#8a5a2a" stroke-width="4"/>'
    if n == "staff": return f'<path d="M100 18 v118" stroke="#8a6a46" stroke-width="4"/><circle cx="100" cy="16" r="9" fill="#f7e4a0" {st}/>'
    if n == "lantern": return f'<path d="M96 96 v10" stroke="{INK}" stroke-width="2"/><rect x="88" y="106" width="16" height="22" rx="3" fill="#f7d775" {st}/><path d="M92 104 h8" {st}/>'
    if n == "flute": return f'<path d="M30 96 l40 30" stroke="#a87a4a" stroke-width="5" stroke-linecap="round"/><circle cx="46" cy="108" r="1.6" fill="{INK}"/><circle cx="54" cy="114" r="1.6" fill="{INK}"/>'
    if n == "book": return f'<rect x="76" y="100" width="30" height="34" rx="3" fill="#22222a" {st}/><path d="M91 106 v22 M84 117 h14" stroke="#b05ad0" stroke-width="2"/>'
    if n == "feather": return '<path d="M84 18 q16 -12 24 4 q-14 -2 -24 10z" fill="#58b86a" stroke="#2b2118" stroke-width="2"/>'
    if n == "rednose": return '<circle cx="60" cy="68" r="5" fill="#e03a3a" stroke="#2b2118" stroke-width="1.6"/>'
    if n == "purse": return f'<path d="M84 112 q-6 -8 0 -12 h14 q6 4 0 12 q8 8 -4 16 h-6 q-12 -8 -4 -16z" fill="#e8c43a" {st}/>'
    if n == "bigscarf": return f'<path d="M30 94 q30 18 60 0 l4 14 q-34 18 -68 0z" fill="#b8c6da" {st}/><path d="M82 106 l10 28 l-12 -4z" fill="#b8c6da" {st}/>'
    return ""

def avatar(c):
    cfg = S[c["id"]]; ex = cfg["extras"]
    back = hair_back(cfg["style"], cfg["hair"])
    behind = "".join(extra(n, cfg) for n in ex if n in ("scythe", "bigsword", "spear", "thinsword", "staff", "kunai"))
    front = "".join(extra(n, cfg) for n in ex if n not in ("scythe", "bigsword", "spear", "thinsword", "staff", "kunai"))
    # 前に出す持ち物は、体の上
    svg = (f'<svg viewBox="0 0 120 140" role="img" aria-label="{html.escape(c["name"])}のイラスト（仮）" xmlns="http://www.w3.org/2000/svg">'
           f'<circle cx="60" cy="72" r="64" fill="{cfg["bg"]}"/>' + behind + back + body(cfg["cloth"], cfg["style"]) +
           (f'<path d="M44 94 q16 14 32 0 v8 q-16 12 -32 0z" fill="{cfg["skin"]}" stroke="{INK}" stroke-width="2"/>' if False else "") +
           face(cfg) + eyes(ex) + mouth(ex) + hair_front(cfg["style"], cfg["hair"], cfg["cloth"]) + front + "</svg>")
    return svg

cards = []
for c in chars:
    cfg = S[c["id"]]; rn, rc = ROLE[c["role"]]
    trait = c.get("trait", "").split("：")[0]
    ps = c.get("trait", "").split("：", 1)[-1]
    unl = ('<dt>解放条件</dt><dd>' + html.escape(c['unlock']) + '</dd>') if c.get('unlock') else ''
    cards.append(f'''<article class="card" data-role="{c["role"]}">
<div class="pic" style="--rc:{rc}">{avatar(c)}</div>
<div class="body"><h2>{html.escape(c["name"])}{'<span class="star" title="最初から使える">★</span>' if c.get("start") else ''}</h2>
<p class="tags"><span style="background:{rc}">{rn}</span><span class="t">{html.escape(trait)}</span></p>
<dl><dt>性格</dt><dd>{html.escape(ps)}</dd><dt>見た目</dt><dd>{html.escape(cfg["look"])}</dd><dt>過去</dt><dd>{html.escape(cfg["story"])}</dd><dt>つながり</dt><dd>{html.escape(cfg["ties"])}</dd>{unl}</dl></div></article>''')
TABS = "".join(f'<button data-f="{k}">{v[0]}</button>' for k, v in ROLE.items())
page = f'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mazemaw キャラ一覧（仮）</title>
<meta name="claude:search" content="協力ダンジョンRPGのキャラクター20人のプロフィール一覧。役割ごとの得意なこと、性格、見た目、過去、他のキャラとのつながりを、手書き風のイラストつきで見られる。役割で絞り込める。">
<style>
:root{{--ink:#2b2118;--paper:#f6efe0;--card:#fffaf0;--sub:#6b5b49}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--paper);color:var(--ink);font-family:"Hiragino Sans","Yu Gothic",system-ui,sans-serif;line-height:1.6}}
header{{padding:20px 16px 8px;max-width:1100px;margin:0 auto}}h1{{margin:0;font-size:22px}}header p{{margin:4px 0 12px;color:var(--sub);font-size:13px}}
nav{{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 8px;max-width:1100px;margin:0 auto}}
nav button{{border:2px solid var(--ink);background:var(--card);color:var(--ink);padding:6px 12px;border-radius:999px;font-size:14px;cursor:pointer}}
nav button.on{{background:var(--ink);color:var(--card)}}
main{{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;padding:8px 16px 32px;max-width:1100px;margin:0 auto}}
.card{{background:var(--card);border:2px solid var(--ink);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}}
.pic{{background:color-mix(in srgb,var(--rc) 14%,#fffaf0);border-bottom:2px solid var(--ink);padding:8px;text-align:center}}
.pic svg{{width:150px;height:175px}}
.body{{padding:10px 14px 14px}}h2{{margin:0;font-size:19px}}.star{{color:#d99a17;margin-left:6px}}
.tags{{margin:4px 0 8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}}.tags span{{color:#fff;font-size:12px;padding:1px 9px;border-radius:999px}}.tags .t{{background:none!important;color:var(--sub);padding:0}}
dl{{margin:0;font-size:13px}}dt{{font-weight:700;color:var(--sub);margin-top:6px;font-size:12px}}dd{{margin:0}}
footer{{max-width:1100px;margin:0 auto;padding:0 16px 24px;color:var(--sub);font-size:12px}}
</style></head><body>
<header><h1>Mazemaw キャラ一覧（20人・仮）</h1><p>名前・性格・見た目・物語はすべて仮です。★は、最初から使えるキャラ。絵は、設定から組み立てた仮のイラストです。</p></header>
<nav><button data-f="all" class="on">全員</button>{TABS}</nav>
<main>{"".join(cards)}</main>
<footer>つながりは、灯火隊（7年前に壊滅した調査隊）の元メンバーと、迷宮で出会った人たちの関係を表します。</footer>
<script>
const bs=[...document.querySelectorAll("nav button")],cs=[...document.querySelectorAll(".card")];
bs.forEach(b=>b.onclick=()=>{{bs.forEach(x=>x.classList.toggle("on",x===b));cs.forEach(c=>c.hidden=b.dataset.f!=="all"&&c.dataset.role!==b.dataset.f)}});
</script></body></html>'''
out = root / "docs/profiles.html"
out.write_text(page, encoding="utf-8")
print(out, len(page))
