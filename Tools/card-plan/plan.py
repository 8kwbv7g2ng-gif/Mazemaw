"""カード見直しの案（2026-12-25）。ユーザーの決定：攻めを先に作り、次に守り、補助、回復、運まかせと進む。5つとも、もうゲームに入れた（docs/shared-decisions.md）。

1行＝1枚。書き方：
  K(id, だれの, 役目, しるし)                              … 今のカードをそのまま残す（効果・数値・絵とも）
  F(id, だれの, 役目, しるし, 種類, コスト, 文, 効果のしるし, 絵, 名前) … 今のカードの効果を直す
  N(名前, だれの, 役目, しるし, 種類, コスト, 文, 効果のしるし, 絵)      … 新しいカード
  M(id, だれの, もと1, もと2)                             … 合成専用（もとの2枚を合成するとできる）
だれの＝キャラの id を + でつなぐ（2人なら兼用）。all＝その役割の4人とも。
しるし：d＝カードを引く、e＝エネルギーが増える（コストが下がるも含む）、o＝1戦1回。
数値はすべて仮。入れるときに `npm run balance` で直す。
DONE＝もう data/ に入れた役割。中身（文・コスト・効果・しるし）は data/cards.json が正なので、ここには「だれの・役目」だけを残す（check.py が data から読む）。
BEFORE＝作り直す前の、キャラごとの［枚数・効果の種類・引く・エネルギー・ご褒美の外れ％］。data からはもう数えられないので、書き残す。
"""
DONE = {"attack", "defense", "support", "heal", "luck"}
BEFORE = {"kiri": [19, 11, 3, 1, 40], "zakuro": [14, 12, 2, 0, 62], "kanna": [15, 13, 4, 3, 63], "zanku": [11, 11, 2, 1, 78],
          "noa": [17, 13, 2, 0, 47], "dario": [20, 15, 2, 0, 54], "berta": [17, 12, 2, 0, 49], "rei": [13, 11, 3, 0, 74],
          "vio": [17, 10, 2, 1, 59], "kuroe": [19, 14, 3, 9, 43], "yohan": [16, 15, 2, 0, 53], "tomoe": [11, 9, 2, 0, 69],
          "yuno": [26, 13, 4, 0, 55], "carlo": [14, 9, 2, 0, 56], "marin": [15, 10, 3, 2, 41], "nero": [10, 7, 2, 0, 66],
          "jack": [25, 11, 3, 1, 33], "tobi": [17, 8, 6, 0, 48], "lotta": [17, 12, 3, 0, 50], "noel": [18, 11, 2, 0, 51]}
CARDS = []
ROLE = [None]
def role(r): ROLE[0] = r
def add(**k): CARDS.append(dict(role=ROLE[0], **k))
def K(id, who, job, f=""): add(st="残す", id=id, who=who, job=job, f=f)
def F(id, who, job, f="", kind=None, cost=None, text=None, sig=None, art="今の絵のまま", name=None): add(st="直す", id=id, who=who, job=job, f=f, kind=kind, cost=cost, text=text, sig=sig, art=art, name=name)
def N(name, who, job, f="", kind=None, cost=None, text=None, sig=None, art=None): add(st="新しい", id=None, who=who, job=job, f=f, kind=kind, cost=cost, text=text, sig=sig, art=art, name=name)
def M(id, who, a, b): add(st="合成専用", id=id, who=who, job="合成専用", f="", pair=(a, b))

SET, PAY, DRAW, ENE, LIVE, END = "仕込む", "のばす", "引く", "エネルギー", "しのぐ", "決める"

# ───────── 攻め ─────────
role("attack")
K("k1", "kiri", SET); K("k87", "kiri", PAY); F("k55", "kiri", PAY); K("k56", "kiri", ENE); K("k77", "kiri", PAY); K("k80", "kiri", PAY); F("k78", "kiri", END); K("k291", "kiri", DRAW); K("k292", "kiri", LIVE); N("残影の型", "kiri", DRAW)
K("k21", "zakuro", SET); F("k22", "zakuro", PAY); K("k59", "zakuro", PAY); K("k60", "zakuro", LIVE); K("k61", "zakuro", PAY); K("k58", "zakuro", END); K("k74", "zakuro", SET); K("k88", "zakuro", SET); F("k293", "zakuro", DRAW); F("k294", "zakuro", ENE)
K("k15", "kanna", PAY); K("k63", "kanna", ENE); K("k295", "kanna", DRAW); F("k296", "kanna", PAY); K("k62", "kanna", SET); K("k66", "kanna", ENE); K("k83", "kanna", END); K("k92", "kanna", PAY); N("痛みの輪", "kanna", SET); N("ほどけない包帯", "kanna", LIVE)
F("k16", "zanku", PAY); K("k64", "zanku", SET); K("k69", "zanku", END); K("k81", "zanku", PAY); K("k297", "zanku", DRAW); F("k298", "zanku", DRAW); K("k91", "zanku", END); K("k93", "zanku", PAY); N("修羅道", "zanku", SET); N("ひるませ斬り", "zanku", LIVE)
N("かすり傷", "kiri+zakuro", SET); K("k94", "kiri+zakuro", SET); K("k23", "kiri+zanku", PAY); K("k75", "kiri+zanku", SET); K("k24", "zakuro+kanna", SET)
N("傷口を分け合う", "zakuro+kanna", DRAW)
K("k65", "kanna+zanku", END); N("崖っぷち", "kanna+zanku", ENE)
K("k68", "all", DRAW); K("k73", "all", ENE); K("k76", "all", PAY); K("k70", "all", END)
M("k86", "kiri", "k80", "k23"); M("k96", "kiri", "k55", "k1"); M("k85", "zakuro", "k58", "k61"); M("k97", "zakuro", "k60", "k59")
M("k84", "kanna", "k62", "k66"); M("k98", "kanna", "k24", "k15"); M("k99", "zanku", "k16", "k64"); M("k100", "zanku", "k65", "k69")

# ───────── 守り ─────────
role("defense")
K("k18", "noa", LIVE); F("k30", "noa", LIVE); K("k101", "noa", PAY); F("k102", "noa", END); K("k105", "noa", SET); F("k108", "noa", END); K("k111", "noa", PAY); F("k299", "noa", DRAW); N("踏みとどまる", "noa", ENE); N("体を張る", "noa", LIVE)
K("k114", "dario", SET); F("k113", "dario", PAY); K("k115", "dario", PAY); K("k119", "dario", SET); K("k118", "dario", PAY); K("k116", "dario", SET); F("k120", "dario", SET); F("k301", "dario", DRAW); F("k302", "dario", ENE); N("恨みの一撃", "dario", END)
K("k11", "berta", LIVE); K("k3", "berta", LIVE); K("k124", "berta", PAY); K("k121", "berta", SET); F("k126", "berta", LIVE); K("k127", "berta", SET); F("k303", "berta", DRAW); F("k304", "berta", DRAW); N("炊き出し", "berta", LIVE); N("守りの槍", "berta", END)
K("k28", "rei", LIVE); F("k129", "rei", LIVE); K("k306", "rei", DRAW); K("k131", "rei", PAY); K("k132", "rei", END); K("k135", "rei", PAY); F("k133", "rei", SET); K("k136", "rei", SET); F("k305", "rei", DRAW); N("残心の太刀", "rei", END)
K("k138", "noa+dario", PAY); F("k110", "noa+dario", SET); N("すり足", "noa+rei", ENE); F("k12", "noa+berta", SET)
K("k123", "dario+berta", LIVE); N("先の先", "dario+rei", PAY); N("庇い流し", "berta+rei", LIVE); N("引き際", "berta+rei", DRAW)
F("k300", "all", DRAW); N("根を張る", "all", ENE); K("k137", "all", PAY); F("k103", "all", END)
M("k235", "noa", "k101", "k105"); M("k236", "noa", "k102", "k30"); M("k237", "dario", "k113", "k114"); M("k238", "dario", "k115", "k119")
M("k239", "berta", "k3", "k121"); M("k240", "berta", "k124", "k123"); M("k241", "rei", "k129", "k131"); M("k242", "rei", "k133", "k135")

# ───────── 補助 ─────────
role("support")
K("k31", "vio", SET); K("k32", "vio", SET); K("k140", "vio", PAY); F("k148", "vio", PAY); K("k146", "vio", LIVE); F("k144", "vio", END); F("k308", "vio", DRAW); N("軍旗", "vio", SET); N("采配の一突き", "vio", END); F("k145", "vio", ENE)
K("k33", "kuroe", SET); K("k151", "kuroe", SET); K("k156", "kuroe", PAY); K("k155", "kuroe", ENE); K("k157", "kuroe", ENE); K("k310", "kuroe", ENE); F("k309", "kuroe", DRAW); N("星降ろし", "kuroe", END); N("時の砂", "kuroe", PAY); N("月の帳", "kuroe", LIVE)
K("k159", "yohan", SET); K("k160", "yohan", SET); K("k161", "yohan", LIVE); K("k162", "yohan", LIVE); K("k163", "yohan", SET); F("k164", "yohan", SET); K("k165", "yohan", PAY); F("k166", "yohan", END); F("k311", "yohan", DRAW); N("毒見役", "yohan", LIVE)
K("k168", "tomoe", SET); F("k169", "tomoe", SET); K("k170", "tomoe", SET); F("k171", "tomoe", PAY); K("k172", "tomoe", PAY); F("k173", "tomoe", END); F("k174", "tomoe", LIVE); F("k313", "tomoe", DRAW); F("k314", "tomoe", DRAW); N("二人三脚", "tomoe", PAY)
K("k149", "vio+kuroe", ENE); K("k150", "vio+kuroe", DRAW); K("k147", "vio+tomoe", SET); N("段取り上手", "vio+yohan", ENE); K("k158", "kuroe+tomoe", ENE); N("凶星", "kuroe+yohan", PAY); K("k167", "yohan+tomoe", PAY); N("毒塗りの剣", "yohan+tomoe", SET)
K("k307", "all", DRAW); K("k10", "all", ENE); K("k20", "all", DRAW); N("書きこんだ地図", "all", LIVE)
M("k177", "vio", "k31", "k32"); M("k178", "vio", "k140", "k148"); M("k179", "kuroe", "k33", "k151"); M("k180", "kuroe", "k155", "k157")
M("k181", "yohan", "k160", "k165"); M("k182", "yohan", "k162", "k164"); M("k183", "tomoe", "k168", "k170"); M("k184", "tomoe", "k171", "k173")

# ───────── 回復 ─────────
role("heal")
K("k5", "yuno", LIVE); F("k187", "yuno", LIVE); F("k39", "yuno", LIVE); K("k192", "yuno", SET); K("k193", "yuno", SET); F("k194", "yuno", PAY); F("k195", "yuno", DRAW); F("k316", "yuno", DRAW); K("k205", "yuno", SET); N("あふれる光", "yuno", END)
K("k197", "carlo", SET); F("k198", "carlo", PAY); K("k199", "carlo", END); F("k42", "carlo", LIVE); F("k201", "carlo", PAY); K("k202", "carlo", PAY); F("k204", "carlo", LIVE); K("k203", "carlo", LIVE); F("k317", "carlo", DRAW); N("墓標", "carlo", SET)
K("k206", "marin", SET); F("k207", "marin", SET); K("k208", "marin", LIVE); K("k209", "marin", LIVE); F("k210", "marin", PAY); K("k211", "marin", PAY); K("k212", "marin", PAY); F("k320", "marin", DRAW); K("k214", "marin", LIVE); N("いっせいの合図", "marin", END)
K("k217", "nero", SET); F("k218", "nero", PAY); K("k219", "nero", END); K("k221", "nero", SET); K("k222", "nero", SET); K("k226", "nero", PAY); F("k225", "nero", LIVE); F("k321", "nero", DRAW); N("呪いの刻印", "nero", SET); N("禁書の最後の頁", "nero", END)
K("k200", "yuno+carlo", LIVE); N("手向けの花", "yuno+carlo", LIVE); F("k216", "carlo+marin", PAY); F("k213", "carlo+marin", ENE)
K("k224", "yuno+nero", LIVE); F("k322", "yuno+nero", ENE); N("獣に薬を", "marin+nero", PAY); N("毒牙の子蛇", "marin+nero", SET)
K("k319", "all", DRAW); N("朝の祈り", "all", ENE); N("育つ祈り", "all", LIVE); N("灯の一打", "all", PAY)
M("k227", "yuno", "k5", "k187"); M("k228", "yuno", "k39", "k193"); M("k229", "carlo", "k198", "k199"); M("k230", "carlo", "k201", "k202")
M("k231", "marin", "k207", "k210"); M("k232", "marin", "k208", "k209"); M("k233", "nero", "k217", "k218"); M("k234", "nero", "k222", "k226")

# ───────── 運まかせ ─────────
role("luck")
K("k13", "jack", SET); F("k248", "jack", PAY); F("k251", "jack", END); K("k244", "jack", SET); F("k245", "jack", PAY); K("k324", "jack", DRAW); K("k250", "jack", PAY); K("k262", "jack", ENE); N("勝ち癖", "jack", SET); N("イカサマ札", "jack", LIVE)
K("k253", "tobi", SET); K("k254", "tobi", DRAW); F("k256", "tobi", SET); F("k258", "tobi", LIVE); F("k255", "tobi", SET); K("k260", "tobi", SET); N("笑いの大トリ", "tobi", END); N("玉乗り", "tobi", LIVE); F("k325", "tobi", DRAW); F("k326", "tobi", ENE)
K("k264", "lotta", SET); K("k263", "lotta", LIVE); F("k267", "lotta", PAY); K("k271", "lotta", PAY); K("k269", "lotta", SET); K("k272", "lotta", SET); N("金のつぶて", "lotta", PAY); F("k328", "lotta", DRAW); F("k327", "lotta", ENE); F("k265", "lotta", END)
K("k274", "noel", SET); F("k280", "noel", END); F("k281", "noel", PAY); K("k275", "noel", PAY); K("k276", "noel", END); F("k278", "noel", PAY); K("k279", "noel", SET); F("k329", "noel", DRAW); F("k330", "noel", ENE); N("父の形見の札", "noel", LIVE)
K("k259", "jack+tobi", LIVE); F("k257", "jack+tobi", SET); F("k282", "jack+noel", PAY); N("倍プッシュ", "jack+lotta", PAY)
N("投げ銭", "tobi+lotta", LIVE); K("k277", "tobi+noel", SET); N("血の証文", "lotta+noel", DRAW); N("用心棒", "lotta+noel", LIVE)
F("k323", "all", DRAW); N("七転び八起き", "all", ENE); N("育つさいころ", "all", PAY); N("堅い一手", "all", LIVE)
M("k283", "jack", "k248", "k251"); M("k284", "jack", "k244", "k245"); M("k285", "tobi", "k254", "k256"); M("k286", "tobi", "k258", "k260")
M("k287", "lotta", "k267", "k271"); M("k288", "lotta", "k269", "k272"); M("k289", "noel", "k275", "k276"); M("k290", "noel", "k280", "k281")

# 外すカードと、その理由（同じ役割の、残すカードとくらべて）
OUT_BY = {
 "attack": {"k2": "連斬と回数がちがうだけ", "k53": "連斬と回数がちがうだけ", "k54": "刃の舞と数字がちがうだけ", "k57": "連斬＋引く。引くのは「疾風の抜き」が担当", "k17": "効果のない攻撃。ふつうの斬撃と同じ", "k25": "猛攻と数字がちがうだけ", "k67": "手札の攻撃カードで強くなる点が、猛攻と同じ", "k71": "2倍になる攻撃は「とどめ」が担当", "k72": "闘気の目覚めと役目が同じ", "k82": "成長する刃と数字がちがうだけ", "k79": "攻撃の構えと役目が同じ", "k89": "猛攻の全体版", "k90": "全体攻撃は旋風斬・大破断が担当", "k95": "合成で育つのは変幻の刃が担当"},
 "defense": {"k26": "とげの盾と数字がちがうだけ", "k27": "とげの盾と数字がちがうだけ", "k117": "とげの盾と数字がちがうだけ", "k4": "皆の盾と数字がちがうだけ", "k29": "皆の盾と数字がちがうだけ", "k122": "皆の盾とほぼ同じ", "k128": "かばうと数字がちがうだけ", "k19": "効果のない攻撃＋守り", "k109": "効果のない攻撃＋守り", "k112": "効果のない攻撃＋守り", "k104": "盾撃ちの弱い版", "k139": "育つと盾撃ちと同じになる", "k107": "守りを攻撃に変えるのは盾撃ちが担当", "k106": "重い一撃と条件が同じ", "k125": "1人で遊ぶと、仲間の守りの分が効かない", "k130": "羽織の翻りとほぼ同じ", "k134": "受け流しと役目が同じ"},
 "support": {"k7": "速攻と数字がちがうだけ", "k8": "情報収集とほぼ同じ", "k9": "集中の弱い版", "k34": "天啓と数字がちがうだけ", "k35": "水晶の覗き見と役目が同じ", "k36": "猛毒の瓶とまったく同じ数字と効果", "k37": "弱化の薬とほぼ同じ", "k38": "痺れ薬とほぼ同じ", "k141": "鼓舞と数字がちがうだけ", "k142": "守りの号令と数字がちがうだけ", "k143": "作戦指示とほぼ同じ", "k152": "水晶の覗き見と役目が同じ", "k153": "水晶の覗き見と役目が同じ", "k154": "力をためるとまったく同じ数字と効果", "k175": "追い風と数字がちがうだけ", "k176": "作戦指示と数字がちがうだけ", "k312": "弱体は弱化の薬、引くのは薬の調合が担当"},
 "heal": {"k6": "手当てとほぼ同じ", "k40": "手当てと数字がちがうだけ", "k41": "目覚めの鐘と数字がちがうだけ", "k43": "祝福と数字がちがうだけ", "k44": "加護と数字がちがうだけ", "k185": "手当てと数字がちがうだけ", "k186": "手当てと数字がちがうだけ", "k188": "手当てと数字がちがうだけ", "k189": "癒しの雨と数字がちがうだけ", "k190": "癒しの雨と数字がちがうだけ", "k191": "手当て＋少しの守り", "k196": "目覚めの鐘と数字がちがうだけ", "k215": "獣笛＋少しの守り", "k220": "光の槍とほぼ同じ", "k223": "体力を減らす攻撃は、攻めのカンナの担当", "k315": "手当て＋引く。引くのは癒しの連鎖が担当", "k318": "森のささやきとほぼ同じ"},
 "luck": {"k14": "賭けの一撃と数字がちがうだけ", "k45": "賭けの一撃と数字がちがうだけ", "k46": "賭けの一撃と数字がちがうだけ", "k243": "賭けの一撃と数字がちがうだけ", "k246": "賭けの一撃と数字がちがうだけ", "k47": "新しい「金のさいころ」に1つにまとめる", "k48": "お守り＋少しの守り", "k49": "お守り＋コイン", "k261": "お守り＋コイン", "k50": "血を賭けると数字がちがうだけ", "k273": "血を賭けると数字がちがうだけ", "k51": "運命の逆転と役目が同じ", "k52": "運命の逆転と数字がちがうだけ", "k247": "賭けの手札と数字がちがうだけ", "k249": "出血は、攻めのザクロの担当", "k252": "体力が少ないと当たりやすいのは「死中に活」が担当", "k266": "ツキの流れと役目が同じ", "k268": "コインで引くのは「金の匂い」が担当", "k270": "戦いの中では何も起きない"},
}
OUT = {i: why for d in OUT_BY.values() for i, why in d.items()}

# ビルドの流れ（仕込む → のばす → 決める）と、引き方の個性、合うパッシブ
BUILD = {
 "kiri": ("連続攻撃", "安い攻撃を続けて出し、当たる回数を増やして斬りきる", "攻撃を続けると引ける", "手数の達人・疾風・千の刃"),
 "zakuro": ("出血", "出血をいくつも重ね、のばし、最後にまとめて爆発させる", "出血している敵を斬ると引ける", "血の味・鋭い刃・血の宴"),
 "kanna": ("自分を傷つける", "体力を払って強いカードを回し、失った分を火力に変える", "体力を払うと引ける", "痛みを知らず・痛みの力・血の代償"),
 "zanku": ("狂乱", "守りを捨て、体力が減るほど強くなる一撃をたたきこむ", "攻撃カードだけを引く／手札を総入れかえ", "荒ぶる力・狂気の連打・修羅"),
 "noa": ("高い守り", "守りを積み上げて次の番まで残し、守りの量で殴る", "守りが多いと引ける", "鉄壁の構え・受け継ぐ盾・盾で殴る"),
 "dario": ("反撃", "とげをまとって殴らせ、何倍にもして返す", "殴られた次の番に引ける", "倍返し・とげの肌・逆襲"),
 "berta": ("かばう・全体の守り", "敵の攻撃を引き受けて全員を守り、かばった回数で槍を強くする", "かばうと引ける／全員で引く", "広がる守り・引き受ける・守護の誓い"),
 "rei": ("受け流し", "大きな攻撃を受け流し、すきのできた次の番に斬る", "手札を残せる", "流れる構え・呼吸・残り香"),
 "vio": ("バフ", "攻撃と守りの底上げを重ね、2倍にしてから突く", "バフを出した数だけ引ける", "指揮の心得・軍配・総指揮"),
 "kuroe": ("ためる・エネルギー", "力とエネルギーをため、1つの番にまとめて放つ", "余らせたエネルギーの数だけ引ける", "貯め上手・溜めた力・力の解放"),
 "yohan": ("状態異常", "毒・弱体・しびれを重ねて敵を弱らせ、毒を一気に爆発させる", "敵の状態異常の種類だけ引ける", "毒の達人・蝕む毒・弱点を突く"),
 "tomoe": ("アシスト", "追撃を仕込み、攻撃カードを続けて出して手数で押す", "追撃が出ると引ける", "追い打ち・連携の構え・阿吽の呼吸"),
 "yuno": ("回復", "回復しながら全員を強くし、癒した量を光の攻撃で返す", "回復カードを出すと引ける／回復カードを探す", "癒し手・慈愛・命の輝き"),
 "carlo": ("蘇生・亡霊", "倒れた仲間や亡霊を起こし、捨て札がたまるほど強くなる", "捨て札が多いと引ける／捨て札から戻す", "墓守の知恵・弔いの力・死者の囁き"),
 "marin": ("召喚獣", "獣を3体そろえて育て、いっせいに動かす", "獣の数だけ引ける", "小さな友・群れの絆・獣の王"),
 "nero": ("反転回復", "毒と刻印を付け、回復の力をまるごとダメージに変える", "毒のある敵に当てると引ける", "呪いの書・痛い薬・全反転"),
 "jack": ("確率の一撃", "当てて勢いをつけ、大当たりを毎番くり返す", "当たれば引ける", "二度目の正直・連勝の勢い・大当たり"),
 "tobi": ("成功率アップ", "成功率を上乗せし、その上乗せ自体を守りとダメージに変える", "上乗せが30％あると引ける", "お守り・幸運の鈴・笑う門"),
 "lotta": ("コイン", "戦いの中でコインを増やし、払って強くなる", "コインを払って引く", "財布の守り・大儲け・貯め込み"),
 "noel": ("大博打", "体力を賭けて大きく当て、減った体力でさらに強くなる", "体力を賭けて引く", "豹変・大胆・賭け事の才"),
}
