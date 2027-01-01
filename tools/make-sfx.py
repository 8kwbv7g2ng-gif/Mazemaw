#!/usr/bin/env python3
"""効果音を作る。OpenGameArt にある CC0（無料・商用可・名前の表示は不要）の素材を重ねて、長さ・高さ・大きさをそろえ、src/client/sfx/ に mp3 で置く。

用意：ffmpeg、numpy、scipy。素材の中に .7z の物があるので、--get のときだけ py7zr も要る
使い方：
  python3 -I tools/make-sfx.py --get <素材を置く場所> [sword,…]   素材を取ってくる（約 110 MB。CC0 と書いてあるページの物だけ。製品には入らない。PAGES の名前を書けば、その分だけ）
  python3 -I tools/make-sfx.py <素材を置く場所> [名前,…]           作る（名前を書かなければ全部）
どの音を、だれの、どの動きの、何秒に鳴らすかは src/client/cues.ts。鳴らすのは src/client/sfx.ts。
使った素材の一覧と権利は docs/assets-licenses.md の29番。
"""
import json
import os
import re
import subprocess
import sys
import zlib
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "client", "sfx")
RATE = 44100
LOUD = -15.0         # いちばん大きく聞こえる 50 ミリ秒の大きさ（dB。耳の感じ方に合わせて、低すぎる音・高すぎる音を割り引いて測る）。全部の音をここへそろえてから、level の分だけ上げ下げする
ROOM = -19.0         # 迷宮のひびきを、どれだけ混ぜるか（dB）。取った場所のちがう素材を、同じ場所で鳴っているように聞かせるため
FIRST = 0.02         # この大きさを最初に超えた所を「音の頭」とする。mp3 は、読む機械によって頭に短い無音が付くので、遊ぶ側（sfx.ts）も同じ値で頭を探して、ずれを消す

# 素材のページ（https://opengameart.org/content/<ページ>）。すべて CC0
PAGES = {
    "sword": "20-sword-sound-effects-attacks-and-clashes", "shield": "10-impactshield-blocks", "swish": "swishes-sound-pack", "bamboo": "swish-bamboo-stick-weapon-swhoshes",
    "rpg": "rpg-sound-pack", "kenney": "50-rpg-sound-effects", "fist": "37-hitspunches", "break": "75-cc0-breaking-falling-hit-sfx", "r80": "80-cc0-rpg-sfx",
    "r100": "100-cc0-sfx", "r200": "100-cc0-sfx-2", "metal": "100-cc0-metal-and-wood-sfx", "slime": "40-cc0-water-splash-slime-sfx", "beast": "80-cc0-creature-sfx",
    "tiny": "fantasy-sound-effects-tinysized-sfx", "drums": "52-cc0-drums-and-synths", "magic": "magic-spell-sfx", "cure": "cure-magic", "words": "magic-words-healing-sound-effect",
    "dark": "3-dark-magic-spells", "drain": "energy-drain", "earth": "earth-element-magic-spell", "warp": "teleport-spell", "ghost": "ghost-breath", "fire": "catching-fire",
    "coins": "12-coin-sound-effects", "cards": "card-game-sounds", "pages": "10-book-page-flips", "map": "opening-and-closing-a-map-sounds", "drink": "liquid-bottle-drink-set",
    "bones": "bones-2", "rattle": "bones-rattle", "clock": "ticking-clock", "ding": "bell-dingschimes", "snap": "snap-of-the-fingers-sounds", "pop": "bubbles-pop",
    "flute": "wip-raw-pan-flute-audio", "wind": "short-wind-sound", "heart": "heartbeat-single-sound", "dog": "dog-snarl-grunt-grumble", "bark": "dog-sounds",
    "gull": "solo-seagull-sound-effects", "bear": "bear-growls", "rev": "reversing-time-stuck-in-time",
}


def L(src, at=0.0, db=0.0, rate=1.0, cut=None, lo=0, hi=0, up=0.002, down=0.03, rev=False):
    """重ねる1枚。at＝鳴り始める秒、db＝大きさ（同じ大きさにそろえてから）、rate＝高さ（1.2 なら高く、短く）、cut＝素材の何秒から何秒までか（書かなければ、頭の無音だけを切る）、
    lo＝これより低い所を消す（Hz）、hi＝これより高い所を消す、up・down＝ふくらむ秒・消える秒、rev＝逆回し"""
    return dict(src=src, at=at, db=db, rate=rate, cut=cut, lo=lo, hi=hi, up=up, down=down, rev=rev)


def note(at, rate, sec, db=0.0, start=1.0):
    """笛の1音。もとの音は レ（D5）。rate＝2 ** (半音の数 / 12)"""
    return L("flute/pan_flute_d5_1.ogg", at=at, rate=rate, cut=(start, start + (sec + .06) * rate), db=db, up=.02, down=.09)


SEMI = {n: 2 ** (k / 12) for n, k in {"D5": 0, "F5": 3, "G5": 5, "A5": 7, "C6": 10, "D6": 12, "F6": 15}.items()}

# 名前 → (重ねる物, 決まり)。決まり：level＝ほかの音とくらべた大きさ（dB）、mark＝動きの秒に合わせる所（"top"＝いちばん大きい所、"head"＝頭、数＝頭からの秒）、most＝長さの上限、room＝ひびき
SOUNDS = {
    # ---- ふる音 ----
    "swish": ([L("rpg/battle_swing.wav"), L("bamboo/swosh-08.flac", db=-5, lo=180)], dict(level=-5)),                                  # 小さな刃・札・手
    "swing": ([L("bamboo/swosh-20.flac", lo=110), L("rpg/battle_swing.wav", rate=.8, db=-6, at=.01)], dict(level=-4)),                 # 刀・槍・つえ
    "heave": ([L("bamboo/swosh-42.flac", rate=.7), L("swish/swish-7.wav", rate=.55, db=-2, at=.04), L("r200/air_03.ogg", rate=.6, db=-15, at=.03)], dict(level=-3)),      # 大鎌・大剣
    "whirl": ([L("bamboo/swosh-24.flac", lo=140)], dict(level=-5, mark="head")),                                                        # くるくる回す
    # ---- 当たる音 ----
    "slash": ([L("sword/sword.6.ogg"), L("fist/hit22.mp3.flac", db=-4, hi=1600)], dict()),                                             # 斬る
    "cleave": ([L("sword/sword.8.ogg", rate=.8, db=-2, cut=(.22, .62), down=.15), L("fist/hit24.mp3.flac", rate=.85, hi=3000), L("drums/kick2.ogg", db=-6, cut=(0, .6), down=.3), L("break/bfh1_rock_hit_01.ogg", db=-8)], dict(level=2)),      # 大きな刃で、たたき斬る
    "stab": ([L("sword/sword.4.ogg", cut=(.05, .34), down=.08), L("fist/hit26.mp3.flac", at=.13, db=-1, hi=2600)], dict()),             # 突く
    "punch": ([L("fist/hit26.mp3.flac"), L("drums/kick8.ogg", db=-9, cut=(0, .3), down=.2)], dict(most=.55)),                          # なぐる
    "bash": ([L("fist/hit32.mp3.flac", db=-1), L("shield/impact.8.ogg", rate=.8, db=-3), L("drums/kick4.ogg", db=-8, cut=(0, .4), down=.2)], dict(level=1, most=.7)),      # 鉄つち・シャベル・盾
    "slam": ([L("break/bfh1_hit_02.ogg", rate=.9), L("drums/kick0.ogg", db=-3, cut=(0, .8), down=.5), L("break/bfh1_rock_falling_02.ogg", at=.06, db=-9)], dict(level=2)),      # 地面をたたく
    "hurt": ([L("fist/hit14.mp3.flac", hi=3600), L("kenney/cloth2.ogg", at=.03, db=-9)], dict(most=.5)),                               # まともに受ける
    # ---- 受ける音 ----
    "clang": ([L("sword/sword_clash.10.ogg"), L("sword/sword_clash.3.ogg", rate=.85, db=-5), L("shield/impact.8.ogg", db=-7)], dict(level=-1)),      # 刃で受ける
    "guard": ([L("shield/impact.8.ogg", rate=.85, hi=3000, down=.2), L("fist/hit22.mp3.flac", db=-3, lo=100, hi=2600), L("metal/wood_hit_08.ogg", db=-3)], dict(most=.4)),      # 防ぐ（全員同じ。盾・刃・素手・魔法の壁の、どれでもおかしくない、こもった音）
    "block": ([L("shield/impact.6.ogg"), L("shield/impact.10.ogg", rate=.9, db=-2), L("metal/metal_hit_04.ogg", db=-12)], dict()),      # 盾で受ける
    "ring": ([L("tiny/metal-hammer-hit-02.wav", cut=(0, 1.2), down=.6), L("shield/impact.10.ogg", rate=.8, db=-4), L("drums/kick4.ogg", db=-9, cut=(0, .4), down=.2)], dict(room=-15)),      # 盾を、鉄つちでガーン
    "tink": ([L("r100/bell_02.ogg", rate=1.2), L("kenney/metalLatch.ogg", db=-5)], dict(level=-7, room=-14)),                           # つば鳴り・小さな金具
    "draw": ([L("rpg/battle_sword-unsheathe5.wav")], dict(level=-6)),                                                                   # 刀を抜く
    # ---- 体の音 ----
    "stomp": ([L("r200/footstep_wood_04.ogg", rate=.9), L("kenney/footstep08.ogg", rate=.8, db=-3), L("drums/kick8.ogg", db=-7, cut=(0, .3), down=.15)], dict(level=-3)),      # 強くふむ
    "fall": ([L("break/bfh1_hit_12.ogg", hi=1500), L("fist/hit12.mp3.flac", hi=800, db=-2), L("rpg/inventory_cloth-heavy.wav", db=-4)], dict(level=-1)),      # 床に倒れる
    "cloth": ([L("kenney/cloth4.ogg", lo=120)], dict(level=-9)),
    "flap": ([L("kenney/cloth2.ogg", rate=.8), L("rpg/battle_swing2.wav", rate=.6, db=-4, at=.05)], dict(level=-6)),                    # マントや外套を、ばさっ
    # ---- 魔法 ----
    "cast": ([L("magic/magical_1.ogg", cut=(0, 1.25), lo=200, down=.6)], dict(level=-7, mark="head", room=-14)),                        # 力を集める（のぼる音）
    "beam": ([L("r80/spell_01.ogg"), L("magic/magical_6.ogg", cut=(0, .95), down=.6, db=-4), L("drums/kick4.ogg", db=-8, cut=(0, .4), down=.2)], dict(room=-15)),      # 光の柱
    "bolt": ([L("r80/spell_02.ogg", rate=1.1), L("magic/magical_6.ogg", rate=1.5, cut=(0, .6), down=.35, db=-5)], dict(level=-3, room=-15)),      # 光の矢・玉が当たる
    "blast": ([L("r100/explosion.ogg"), L("fist/hit19.mp3.flac", rate=.8, hi=2200, db=-2), L("r80/spell_fire_07.ogg", db=-4, rate=.85), L("drums/kick0.ogg", db=-5, cut=(0, .9), down=.6)], dict(level=2)),      # 爆発
    "dark": ([L("dark/fout-02.flac", rate=.72, cut=(0, .95), down=.6, hi=5000), L("drain/qubodup-PowerDrain.flac", cut=(0, 1.2), db=-3, down=.7)], dict(level=-3, mark="head")),      # 黒い力・赤い力
    "flame": ([L("r80/spell_fire_07.ogg", lo=70)], dict(level=-4)),
    "heal": ([L("cure/Cure8.wav"), L("words/health_restore.wav", cut=(.1, 2.1), db=-5, down=1.0)], dict(level=-5, mark="head", room=-14)),      # いやしの光
    "shine": ([L("cure/Cure3.wav", rate=1.25)], dict(level=-9, mark="head", room=-13)),                                                 # きらりと光る
    "star": ([L("r100/bell_02.ogg", rate=1.5), L("cure/Cure4.wav", rate=1.4, cut=(0, .7), down=.4, db=-5)], dict(level=-7, room=-13)),      # 星の粒が当たる
    "zap": ([L("r80/spell_02.ogg"), L("tiny/paralyzer-discharge-01.wav", cut=(.01, .36), down=.15, db=-10)], dict(level=-3)),          # 火花
    "charge": ([L("earth/Earth_Element_Magic_Spell_0.flac", rate=.9, cut=(0, 1.1), up=.5, down=.25), L("magic/magical_3.ogg", rate=.6, cut=(0, .75), db=-5, up=.3, down=.25)], dict(level=-4, mark="head")),      # 力をためる
    "roar": ([L("earth/Earth_Element_Magic_Spell_0.flac", cut=(.35, 1.5), up=.05, down=.6), L("r80/creature_roar_02.ogg", rate=.85, db=-2), L("drums/kick0.ogg", db=-5, cut=(0, .9), down=.6)], dict(level=1, mark=.06)),      # ほえる・衝撃
    "quake": ([L("break/bfh1_rock_breaking_01.ogg"), L("break/bfh1_rock_breaking_03.ogg", rate=.8, db=-3, at=.05), L("earth/Earth_Element_Magic_Spell_0.flac", cut=(.5, 1.2), up=.01, down=.5, db=-3), L("drums/kick2.ogg", db=-4, cut=(0, .7), down=.4)], dict(level=1)),      # 床が割れて、ふき上がる
    "barrier": ([L("magic/magical_6.ogg", rate=.75, cut=(0, .95), up=.04, down=.6), L("warp/teleport.wav", cut=(.05, .95), db=-7, up=.1, down=.5)], dict(level=-5, mark="head", room=-14)),      # 光の盾
    "shadow": ([L("ghost/ghostbreath.flac", rate=1.5, cut=(.3, 1.35), up=.12, down=.35), L("bamboo/swosh-29.flac", rate=.7, db=-7)], dict(level=-7, mark=.12)),      # 影・すがたが消える
    "smoke": ([L("fire/flame_0.ogg", hi=1400), L("tiny/compressed-air-spray-01.wav", cut=(.14, .5), hi=6500, db=-6, down=.25)], dict(level=-5)),      # けむりが、ぼわん
    # ---- 持ち物 ----
    "flip": ([L("tiny/coinflip-01.wav")], dict(level=-7, room=-14)),                                                                    # コインをはじく
    "coin": ([L("coins/coin.5.ogg"), L("coins/coin.9.ogg", db=-4)], dict(level=-6)),                                                    # コインが当たる
    "coins": ([L("kenney/handleCoins.ogg"), L("r80/item_coins_03.ogg", db=-2), L("rpg/inventory_coin2.wav", cut=(0, .8), down=.3, db=-3)], dict(level=-5, mark="head")),      # じゃらじゃら
    "drop": ([L("break/bfh1_hit_02.ogg", rate=.85), L("drums/kick0.ogg", db=-3, cut=(0, .8), down=.5), L("r100/gong_02.ogg", cut=(0, 1.1), db=-4, rate=1.1, down=.6), L("r80/item_coins_03.ogg", at=.08, db=-8)], dict(level=2)),      # 大きな金貨が、ドスン
    "card": ([L("cards/cockatrice_draw.wav", rate=1.15), L("kenney/bookFlip2.ogg", rate=1.4, db=-7)], dict(level=-8)),                  # 札を1枚
    "cards": ([L("cards/cockatrice_shuffle.wav")], dict(level=-7)),                                                                     # 札を広げる
    "page": ([L("pages/book_flip.5.ogg", cut=(.24, .72), down=.1)], dict(level=-8)),                                                    # 本をめくる
    "paper": ([L("map/snd_use_map.wav", cut=(.08, 1.0), down=.35)], dict(level=-8)),                                                    # 地図を広げる
    "glass": ([L("break/bfh1_glass_breaking_04.ogg"), L("break/bfh1_glass_breaking_06.ogg", cut=(0, .7), db=-4, down=.3), L("slime/splash_10.ogg", db=-8)], dict(level=-2)),      # びんが割れる
    "bubble": ([L("slime/bubble_01.ogg"), L("slime/loop_bubbles_1.ogg", cut=(.1, 1.0), db=-5, down=.35)], dict(level=-7, mark="head")),      # 毒が、ぶくぶく
    "gulp": ([L("drink/swallow-01.flac")], dict(level=-8)),
    "bones": ([L("bones/bones-2.wav", cut=(.05, .78), rate=1.08, lo=300, down=.15)], dict(level=-6, mark="head")),                     # 骨が、がらがら
    "bone": ([L("rattle/2.ogg"), L("rattle/6.ogg", at=.03, db=-4)], dict(level=-7)),                                                    # 骨が、かちっ
    "tick": ([L("clock/ticking clock - tick1.wav")], dict(level=-9)),
    "rewind": ([L("rev/Reverse-Time-Loop-isaiah658.wav", cut=(.4, 1.9), up=.25, down=.45), L("cure/Cure8.wav", rev=True, rate=.9, db=-7)], dict(level=-6, mark="head")),      # 時がもどる
    "bell": ([L("ding/bell_ding3.wav", rate=.5, cut=(.04, 1.3), down=1.3)], dict(level=-5, room=-12)),                                  # 弔いの鐘
    "snap": ([L("snap/snap_of_the_fingers5.wav")], dict(level=-5, room=-12)),                                                           # 指をぱちん
    "pop": ([L("pop/pop_0.ogg", rate=.9), L("r100/hit_02.ogg", db=-3), L("r100/paper_03.ogg", at=.02, db=-9)], dict(level=-3)),         # 紙ふぶきの玉が、ぱーん
    "puppet": ([L("metal/wood_hit_05.ogg"), L("metal/wood_hit_05.ogg", rate=1.2, at=.07, db=-4)], dict(level=-8)),                      # 木の人形が、かたかた
    "wood": ([L("break/bfh1_wood_hit_02.ogg"), L("metal/wood_hit_09.ogg", db=-4)], dict(level=-5)),                                     # つえ・石づきで、床をトン
    "flute": ([note(0, SEMI["G5"], .07, -3), note(.075, SEMI["A5"], .34)], dict(level=-5, mark=.08, room=-12)),                        # 笛をひとふき
    "tune": ([note(0, 1, .13), note(.15, SEMI["F5"], .13), note(.3, SEMI["A5"], .14), note(.46, SEMI["C6"], .13), note(.61, SEMI["A5"], .42)], dict(level=-6, mark="head", room=-12)),      # 笛のひと節
    "call": ([note(0, 1, .17), note(.19, SEMI["A5"], .2), note(.41, SEMI["D6"], .55)], dict(level=-5, mark="head", room=-11)),          # 笛で呼ぶ
    "wind": ([L("wind/short_wind_sound.wav", rate=1.35, cut=(.5, 2.1), up=.25, down=.5), L("r200/air_02.ogg", rate=.55, db=-13)], dict(level=-6, mark=.3)),
    "heart": ([L("heart/heartbeat.mp3_.flac", cut=(.18, .82), rate=1.15, down=.15), L("drums/kick8.ogg", db=-8, cut=(0, .25), at=.06, down=.15)], dict(level=-2, mark=.07)),      # どくん
    # ---- 獣 ----
    "wolf": ([L("dog/dog-snarl.flac", rate=.95)], dict(level=-3, mark="head")),
    "howl": ([L("beast/howl.ogg", rate=.9)], dict(level=-5, mark="head", room=-10)),
    "bark": ([L("bark/Dog Bark 2.wav", rate=1.35)], dict(level=-6)),                                                                    # 子狼
    "hawk": ([L("gull/Seagull_Hit_5.wav", cut=(.2, .82), rate=1.12, lo=900, down=.2)], dict(level=-6, mark="head", room=-11)),
    "bear": ([L("bear/bear_02.ogg", rate=.8), L("r80/creature_monster_04.ogg", db=-5)], dict(level=-2, mark="head")),
}


def find(root, ref):
    """素材の場所。ページごとのフォルダの中を、ファイルの名前で探す（まとめて入った物を開くと、フォルダの名前が付くことがあるので、後ろだけを見る）"""
    page, name = ref.split("/", 1)
    hits = [os.path.join(d, f) for top in sorted(os.listdir(root)) if top.split("__")[0] == PAGES[page] for d, _, fs in os.walk(os.path.join(root, top)) for f in fs if re.search(r"(^|[^0-9A-Za-z])" + re.escape(name) + "$", f)]
    if not hits:
        raise SystemExit(f"素材が無い：{ref}（{PAGES[page]}）。先に --get で取る")
    return sorted(hits, key=len)[0]


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype="<f4").astype(np.float64)


def ear(x):
    """耳の感じ方に合わせて、低い音・高い音を割り引いた波（おおよそ。割り引きすぎると、太鼓のような低い音だけ、大きくしすぎて割れる）"""
    return signal.sosfilt(signal.butter(1, [350, 9000], "band", fs=RATE, output="sos"), x)


def loud(x, sec=.05):
    """いちばん大きく聞こえる 50 ミリ秒の大きさ"""
    n = int(sec * RATE)
    return np.sqrt(np.convolve(ear(np.pad(x, (0, n))) ** 2, np.ones(n) / n, "same").max() + 1e-12)


def top(x):
    """音が、いちばん大きい所へ届いた瞬間（秒）。大きさの山の真ん中ではなく、7割まで上がった所を使う（たたいた音は、山の真ん中が、たたいた瞬間より遅れるため）"""
    n = int(.008 * RATE)
    p = np.sqrt(np.convolve(ear(x) ** 2, np.ones(n) / n, "same"))
    return int(np.argmax(p >= p.max() * .7)) / RATE


def layer(root, q):
    x = load(find(root, q["src"]))
    if q["cut"]:
        x = x[int(q["cut"][0] * RATE):int(q["cut"][1] * RATE)]
    else:
        on = np.where(np.abs(x) > np.abs(x).max() * .03)[0]
        x = x[max(0, on[0] - 130):on[-1] + 2000]                # 130＝約3ミリ秒。頭を切りすぎて、プツッと言わないように
    if q["rev"]:
        x = x[::-1]
    if q["rate"] != 1:
        x = signal.resample(x, int(len(x) / q["rate"]))
    for hz, kind in ((q["lo"], "high"), (q["hi"], "low")):
        if hz:
            x = signal.sosfilt(signal.butter(3, hz, kind, fs=RATE, output="sos"), x)
    a, b = int(q["up"] * RATE), int(q["down"] * RATE)
    x = x.copy()
    x[:a] *= np.linspace(0, 1, a) ** 2 if a else 1
    b = min(b, len(x))
    x[len(x) - b:] *= np.linspace(1, 0, b) ** 2
    return x / loud(x) * 10 ** (q["db"] / 20)


def room():
    """石の部屋のひびき：だんだん小さくなる雑音。高い音ほど早く消える。種を決めてあるので、いつ作っても同じ"""
    n, rng = int(.7 * RATE), np.random.default_rng(7)
    t = np.arange(n) / RATE
    hit = rng.standard_normal(n) * np.exp(-t / .11)
    low = signal.sosfilt(signal.butter(2, 2600, "low", fs=RATE, output="sos"), rng.standard_normal(n)) * np.exp(-t / .17) * 2
    ir = np.concatenate([np.zeros(int(.011 * RATE)), signal.sosfilt(signal.butter(2, 220, "high", fs=RATE, output="sos"), hit * .5 + low)])
    return ir / np.sqrt((ir ** 2).sum())


def make(root, name, ir):
    parts, rule = SOUNDS[name]
    xs = [(int(q["at"] * RATE), layer(root, q)) for q in parts]
    x = np.zeros(max(a + len(b) for a, b in xs))
    for a, b in xs:
        x[a:a + len(b)] += b
    dry, wet = np.pad(x, (0, len(ir))), signal.fftconvolve(x, ir)[:len(x) + len(ir)]
    x = dry + np.pad(wet, (0, len(dry) - len(wet))) * 10 ** (rule.get("room", ROOM) / 20)
    x = signal.sosfilt(signal.butter(2, 35, "high", fs=RATE, output="sos"), x)      # 聞こえない低い音は、ほかの音をつぶすだけなので消す
    if "most" in rule:
        x = x[:int(rule["most"] * RATE)]
    x *= 10 ** ((LOUD + rule.get("level", 0)) / 20) / loud(x)
    x *= min(1, .78 / np.percentile(np.abs(x[:int(.4 * RATE)]), 99.3))      # 低い音の多い物は、そろえた大きさにすると割れるので、割れない所まで下げる
    keep = np.where(np.abs(x) > .0035)[0]                       # 聞こえなくなった所で切る
    x = x[:keep[-1] + 1]
    b = min(len(x), int(.06 * RATE))
    x[-b:] *= np.linspace(1, 0, b)
    x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .25 * np.tanh((np.abs(x) - .6) / .25)), x)      # 大きすぎる山は、割れないように丸める（mp3 にすると、山がもう少し高くなる）
    os.makedirs(OUT, exist_ok=True)
    mp3 = os.path.join(OUT, name + ".mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-q:a", "4", "-map_metadata", "-1", mp3], input=x.astype("<f4").tobytes(), check=True)
    y = load(mp3)                                               # 入れ直した物で測る（遊ぶ側が聞くのは、こちら）
    first = int(np.where(np.abs(y) > FIRST)[0][0]) / RATE
    mark = rule.get("mark", "top")
    at = max(first, top(y)) if mark == "top" else first if mark == "head" else float(mark) + first
    v = format(zlib.crc32(open(mp3, "rb").read()), "08x")      # 中身のしるし。作り直したときに、ブラウザが覚えている古い音を使わないように、URL に付ける
    return dict(first=round(first, 4), at=round(at, 4), len=round(len(y) / RATE, 2), v=v), float(np.abs(y).max()), loud(y), os.path.getsize(mp3)


def get(root, names):
    """素材を取ってくる。ページに書いてあるライセンスが CC0 だけの物しか取らない"""
    import io
    import urllib.parse
    import urllib.request
    import zipfile

    def read(url):
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
            return r.read()
    sound = (".wav", ".ogg", ".mp3", ".flac")
    for page in (PAGES[k] for k in names):
        html = read("https://opengameart.org/content/" + page).decode("utf-8", "replace")
        if set(re.findall(r"class='license-name'>([^<]+)<", html)) != {"CC0"}:
            raise SystemExit(f"CC0 ではない：{page}")
        for url in sorted(set(re.findall(r"https://opengameart\.org/sites/default/files/[^\"'<> ]+\.(?:zip|7z|wav|ogg|mp3|flac)", html))):
            base = os.path.basename(urllib.parse.unquote(url))
            if "/audio_preview/" in url or re.search(r"\.(ogg|mp3|wav|flac)\.(ogg|mp3)$", base):
                continue
            folder = os.path.join(root, page, re.sub(r"\W+", "_", base))
            os.makedirs(folder, exist_ok=True)
            data = read(url)
            if base.endswith(".zip") and zipfile.is_zipfile(io.BytesIO(data)):
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    for i in z.infolist():
                        f = os.path.basename(i.filename)
                        if f.lower().endswith(sound) and not f.startswith("._"):
                            with open(os.path.join(folder, f), "wb") as w:
                                w.write(z.read(i))
            elif base.endswith(".7z"):
                import py7zr
                with py7zr.SevenZipFile(io.BytesIO(data)) as z:
                    names = [n for n in z.getnames() if n.lower().endswith(sound) and ".." not in n and not n.startswith("/")]
                with py7zr.SevenZipFile(io.BytesIO(data)) as z:
                    z.extract(path=folder, targets=names)
            elif base.lower().endswith(sound):
                with open(os.path.join(folder, base), "wb") as w:
                    w.write(data)
        print("取った：" + page, flush=True)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    if sys.argv[1] == "--get":
        get(sys.argv[2], sys.argv[3].split(",") if len(sys.argv) > 3 else list(PAGES))
        raise SystemExit
    root, only = sys.argv[1], sys.argv[2].split(",") if len(sys.argv) > 2 else list(SOUNDS)
    table = os.path.join(OUT, "sfx.json")
    info = json.load(open(table, encoding="utf-8")) if os.path.exists(table) else {}
    ir, total = room(), 0
    for name in only:                                           # 素材がそろっているかを、作り始める前に確かめる
        for q in SOUNDS[name][0]:
            find(root, q["src"])
    pool = ThreadPoolExecutor(os.cpu_count())                   # 時間がかかるのは ffmpeg なので、並べて流す
    for name, (info[name], peak, lv, size) in zip(only, pool.map(lambda k: make(root, k, ir), only)):
        total += size
        print(f"{name:8} 長さ {info[name]['len']:.2f} 合わせる所 {info[name]['at']:.3f} 大きさ {20 * np.log10(lv):.1f} 山 {peak:.2f} {size / 1000:.1f}KB", flush=True)
    info = {k: info[k] for k in SOUNDS if k in info}
    with open(table, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in info.items()) + "\n}\n")
    print(f"{len(only)}個 {total / 1000:.0f}KB")
