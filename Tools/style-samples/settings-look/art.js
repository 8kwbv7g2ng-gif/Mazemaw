// art.ts から make-art.mjs が作る。直接書き直さない
"use strict";
(() => {
  // data/cards.json
  var cards_default = {
    starter: [
      {
        a: 6,
        g: 0,
        count: 5
      },
      {
        a: 0,
        g: 5,
        count: 4
      }
    ],
    chestPool: [
      [
        8,
        0
      ],
      [
        0,
        8
      ],
      [
        5,
        5
      ],
      [
        10,
        0
      ],
      [
        0,
        10
      ]
    ],
    note: "a=攻撃 g=守り。カードの数値はここだけに書く（C# などへ移すときも、このファイルをそのまま読む） cards は効果つきのカード（id で呼ぶ。名前・数値・効果は仮。J1 の見本で、増やすときはここに足す）。効果：hits＝攻撃の回数／guardAll＝仲間みんなに守り／heal＝体力がいちばん低い仲間を回復／draw＝カードを引く／energy＝エネルギー／taunt＝敵の攻撃を自分が受ける／gamble.pct＝当たる確率（％）／hurt＝自分の体力が減る text は、カードの絵に出る短い一言（全角8字ほど） bleed＝敵に出血（番の終わりごとに dmg ダメージ、turns 回。重なる）／scaleHand＝手札に残っている他の攻撃カード1枚ごとに、ダメージが増える counter＝この番、敵に攻撃されたら敵に dmg ダメージを返す（守りで防いでも返す）／parry＝この番、自分への敵の攻撃を受け流す（ダメージ0） allyAtk／allyDef＝生きている仲間みんなの、この戦いの間の攻撃・守りの＋／charge＝次の攻撃カードのダメージに足す（ためておける）／nextEnergy＝次の番のエネルギーを増やす／giveEnergy＝ほかの仲間に、この番のエネルギーをあげる／poison＝敵に毒（番の終わりごとにその数だけダメージ、1ずつ減る。重なる）／weak＝敵の攻撃を、次の n 回、弱める（status.weakPercent ％に）／stun＝敵が次の番、動けない（ボスには効かない） cost＝出すのに要るエネルギー（無ければ1）／healAll＝生きている仲間みんなを回復／revive＝倒れた仲間1人を、その体力で蘇生／reviveAll＋sacrifice＝自分が倒れ、倒れた仲間みんなを蘇生。倒れた人は、その階では蘇生できない（休憩・カードとも）／healBuffAtk・healBuffDef＝回復した人の、この戦いの間の攻撃・守りの＋ luck＝その戦いの間、運まかせ（gamble）の成功率に足す（％。重なる。上限95）／coin＝その戦いに勝つと、もらえるコインが増える／hurtPct＝自分の体力の何％を失うか（1は残る） once＝1回出すと、その戦いの間は使えなくなる（捨て札に行かない。デッキは減らない）。強すぎるカードに付ける／power＝強化カード（その戦いの間ずっと効く：energy＝毎番エネルギー、bleedOnAttack＝攻撃のたび敵に出血、atk＝攻撃＋）／handHits＝手札の他の攻撃カード1枚ごとに、攻撃回数＋1／killEnergy＝攻撃で敵が倒れるときエネルギー＋／bleedBurst＝残りの出血を全部いま与える／perBleed＝敵の出血1つごとにダメージ＋／leech＝出血のダメージの半分を回復／extendBleed＝出血の残り回数＋／selfAtk＝その戦いの間、自分の攻撃＋／dbl＝この番の攻撃ダメージ2倍／lowHpMult＝自分の体力が半分以下ならダメージ倍／free＝この番、カードのコスト0／allAttackA＝手札が全部攻撃カードのときの攻撃／drawAttack＝攻撃カードを引く／noBlock＝この番、守りが0になる／halfMult＝敵の体力が半分以下ならダメージ倍／firstMult＝その戦いで最初に出すカードなら倍／growA・growHits＝合成した回数（n）ごとに、攻撃・攻撃回数が増える cost の目安：1回で出せる最大のダメージ・効果が大きいカードほど、コストを重くする（ダメージ約18以上＝2、約36以上や効果が極端＝3） guardToAttack＝手札の守りカードを捨て、1枚ごとに攻撃カードを引く／noBlockBonus＝この番、守りがないなら攻撃＋／hpHits＝体力が1になるまで、1回ごとに体力－1で1ダメージ（装備の＋は1回ごとに乗る）／mergeOnly＝合成でしか手に入らない（宝箱・商人には出ない）／pair＝合成で新しいカードになる相手（画面に出す）。合成のレシピは data/recipes.json aoe＝敵全体に効く／chain＝敵を倒したら、余ったダメージが次の敵に移る／lostHpAdd＝自分の失った体力×この数を攻撃に足す／power.splash＝強化：攻撃のたび、ほかの敵にも、そのダメージの何％か evolve＝合成した回数（n）が増えると、カードの能力が変わる。n が {n} 以上のとき set の項目で上書きし、text を表示する（数値の a・g は合成で増える）",
    cards: [
      {
        id: "k1",
        name: "連斬",
        a: 4,
        g: 0,
        hits: 2,
        text: "2回攻撃"
      },
      {
        id: "k2",
        name: "乱れ打ち",
        a: 3,
        g: 0,
        hits: 3,
        text: "3回攻撃"
      },
      {
        id: "k3",
        name: "皆の盾",
        a: 0,
        g: 4,
        guardAll: true,
        text: "みんなに守り"
      },
      {
        id: "k4",
        name: "輪の守り",
        a: 0,
        g: 6,
        guardAll: true,
        text: "みんなに守り"
      },
      {
        id: "k5",
        name: "手当て",
        a: 0,
        g: 0,
        heal: 12,
        text: "仲間を12回復（重い）",
        cost: 2
      },
      {
        id: "k6",
        name: "癒しの歌",
        a: 0,
        g: 3,
        heal: 8,
        text: "守り＋仲間を8回復",
        cost: 2
      },
      {
        id: "k7",
        name: "先読み",
        a: 3,
        g: 0,
        draw: 2,
        text: "2枚引く"
      },
      {
        id: "k8",
        name: "ひと息",
        a: 0,
        g: 3,
        draw: 1,
        text: "1枚引く"
      },
      {
        id: "k9",
        name: "気合い",
        a: 2,
        g: 0,
        energy: 1,
        text: "エネルギー＋1"
      },
      {
        id: "k10",
        name: "集中",
        a: 0,
        g: 0,
        energy: 2,
        text: "エネルギー＋2"
      },
      {
        id: "k11",
        name: "かばう",
        a: 0,
        g: 8,
        taunt: true,
        text: "攻撃を引き受ける"
      },
      {
        id: "k12",
        name: "盾役",
        a: 0,
        g: 12,
        taunt: true,
        text: "攻撃を引き受ける",
        cost: 2
      },
      {
        id: "k13",
        name: "賭けの一撃",
        a: 14,
        g: 0,
        gamble: {
          pct: 50
        },
        text: "50％で当たる"
      },
      {
        id: "k14",
        name: "大博打",
        a: 24,
        g: 0,
        gamble: {
          pct: 35
        },
        text: "35％で当たる",
        once: true,
        cost: 2
      },
      {
        id: "k15",
        name: "捨て身",
        a: 14,
        g: 0,
        hurt: 5,
        text: "体力－5",
        pair: "対：血染めの刃"
      },
      {
        id: "k16",
        name: "狂乱",
        a: 20,
        g: 0,
        hurt: 8,
        text: "体力－8",
        once: true,
        cost: 2,
        pair: "対：狂戦士の咆哮"
      },
      {
        id: "k17",
        name: "強斬",
        a: 11,
        g: 0,
        text: ""
      },
      {
        id: "k18",
        name: "堅守",
        a: 0,
        g: 10,
        text: ""
      },
      {
        id: "k19",
        name: "反撃の構え",
        a: 5,
        g: 5,
        text: ""
      },
      {
        id: "k20",
        name: "速攻",
        a: 5,
        g: 0,
        draw: 1,
        text: "1枚引く"
      },
      {
        id: "k21",
        name: "出血斬",
        a: 5,
        g: 0,
        bleed: {
          dmg: 3,
          turns: 3
        },
        text: "出血3×3回"
      },
      {
        id: "k22",
        name: "深い傷",
        a: 8,
        g: 0,
        bleed: {
          dmg: 4,
          turns: 3
        },
        text: "出血4×3回",
        cost: 2
      },
      {
        id: "k23",
        name: "猛攻",
        a: 4,
        g: 0,
        scaleHand: 3,
        text: "手札の攻撃ごと＋3"
      },
      {
        id: "k24",
        name: "血染めの刃",
        a: 6,
        g: 0,
        hurt: 3,
        bleed: {
          dmg: 2,
          turns: 3
        },
        text: "体力－3・出血2×3",
        pair: "対：捨て身"
      },
      {
        id: "k25",
        name: "殺気",
        a: 2,
        g: 0,
        scaleHand: 4,
        text: "手札の攻撃ごと＋4",
        cost: 2
      },
      {
        id: "k26",
        name: "反撃の盾",
        a: 0,
        g: 8,
        counter: 6,
        text: "守り＋反撃6"
      },
      {
        id: "k27",
        name: "とげの鎧",
        a: 0,
        g: 6,
        counter: 10,
        text: "守り＋反撃10",
        cost: 2
      },
      {
        id: "k28",
        name: "受け流し",
        a: 0,
        g: 3,
        parry: true,
        text: "この番の攻撃を受け流す"
      },
      {
        id: "k29",
        name: "大盾の陣",
        a: 0,
        g: 9,
        guardAll: true,
        text: "みんなに守り",
        cost: 2
      },
      {
        id: "k30",
        name: "城壁",
        a: 0,
        g: 16,
        text: "高い守り",
        cost: 2,
        pair: "対：破城の一撃"
      },
      {
        id: "k31",
        name: "鼓舞",
        a: 0,
        g: 0,
        allyAtk: 2,
        text: "みんなの攻撃＋2（この戦い）",
        cost: 2
      },
      {
        id: "k32",
        name: "守りの号令",
        a: 0,
        g: 0,
        allyDef: 2,
        text: "みんなの守り＋2（この戦い）",
        cost: 2
      },
      {
        id: "k33",
        name: "力をためる",
        a: 0,
        g: 0,
        charge: 8,
        text: "次の攻撃に＋8"
      },
      {
        id: "k34",
        name: "気を集める",
        a: 0,
        g: 0,
        nextEnergy: 2,
        text: "次の番、エネルギー＋2"
      },
      {
        id: "k35",
        name: "エナジー分与",
        a: 0,
        g: 0,
        giveEnergy: 1,
        text: "仲間にエネルギー＋1"
      },
      {
        id: "k36",
        name: "毒霧",
        a: 0,
        g: 0,
        poison: 4,
        text: "毒4（毎番1ずつ弱まる）"
      },
      {
        id: "k37",
        name: "足止め",
        a: 0,
        g: 0,
        weak: 2,
        text: "敵の攻撃が2回弱まる"
      },
      {
        id: "k38",
        name: "痺れ針",
        a: 2,
        g: 0,
        stun: 1,
        text: "敵が次の番動けない（ボス以外）",
        cost: 2
      },
      {
        id: "k39",
        name: "癒しの雨",
        a: 0,
        g: 0,
        healAll: 8,
        cost: 2,
        text: "みんなを8回復"
      },
      {
        id: "k40",
        name: "命の水",
        a: 0,
        g: 0,
        heal: 20,
        cost: 3,
        text: "仲間を20回復（重い）",
        once: true
      },
      {
        id: "k41",
        name: "呼び戻し",
        a: 0,
        g: 0,
        revive: 15,
        cost: 3,
        text: "倒れた仲間を体力15で蘇生",
        once: true
      },
      {
        id: "k42",
        name: "命の献上",
        a: 0,
        g: 0,
        reviveAll: 20,
        sacrifice: true,
        cost: 2,
        text: "自分が倒れ、みんなを体力20で蘇生（この階では蘇生できない）",
        once: true
      },
      {
        id: "k43",
        name: "癒しの加護",
        a: 0,
        g: 0,
        heal: 6,
        healBuffAtk: 2,
        cost: 2,
        text: "回復＋その人の攻撃＋2"
      },
      {
        id: "k44",
        name: "守護の癒し",
        a: 0,
        g: 0,
        heal: 6,
        healBuffDef: 2,
        cost: 2,
        text: "回復＋その人の守り＋2"
      },
      {
        id: "k45",
        name: "運試し",
        a: 10,
        g: 0,
        gamble: {
          pct: 70
        },
        text: "70％で当たる"
      },
      {
        id: "k46",
        name: "さいころ一撃",
        a: 18,
        g: 0,
        gamble: {
          pct: 55
        },
        text: "55％で当たる",
        cost: 2
      },
      {
        id: "k47",
        name: "金のさいころ",
        a: 8,
        g: 0,
        gamble: {
          pct: 60
        },
        coin: 6,
        text: "60％・勝つとコイン＋6"
      },
      {
        id: "k48",
        name: "幸運のおまじない",
        a: 0,
        g: 0,
        luck: 15,
        text: "運まかせの成功率＋15％"
      },
      {
        id: "k49",
        name: "福の神",
        a: 0,
        g: 0,
        luck: 10,
        coin: 5,
        text: "成功率＋10％・勝つとコイン＋5"
      },
      {
        id: "k50",
        name: "体力を賭ける",
        a: 30,
        g: 0,
        gamble: {
          pct: 65
        },
        hurt: 10,
        text: "体力－10・65％で当たる",
        cost: 2
      },
      {
        id: "k51",
        name: "身を削る大博打",
        a: 50,
        g: 0,
        gamble: {
          pct: 50
        },
        hurtPct: 50,
        text: "体力が半分・50％で当たる",
        once: true,
        cost: 3
      },
      {
        id: "k52",
        name: "命懸けの一撃",
        a: 70,
        g: 0,
        gamble: {
          pct: 60
        },
        hurtPct: 99,
        text: "体力が1に・60％で当たる",
        once: true,
        cost: 3
      },
      {
        id: "k53",
        name: "連続斬り",
        a: 2,
        g: 0,
        text: "2×5回攻撃",
        hits: 5,
        pair: "対：千本突き"
      },
      {
        id: "k54",
        name: "二刀乱舞",
        a: 5,
        g: 0,
        text: "2回＋手札の攻撃ごとに1回",
        hits: 2,
        handHits: 1,
        cost: 2
      },
      {
        id: "k55",
        name: "千本突き",
        a: 1,
        g: 0,
        text: "1×10回攻撃",
        hits: 10,
        pair: "対：連続斬り"
      },
      {
        id: "k56",
        name: "燕返し",
        a: 7,
        g: 0,
        text: "2回・倒すとエネルギー＋1",
        hits: 2,
        killEnergy: 1
      },
      {
        id: "k57",
        name: "疾風連撃",
        a: 3,
        g: 0,
        text: "3回攻撃・1枚引く",
        hits: 3,
        draw: 1
      },
      {
        id: "k58",
        name: "出血爆発",
        a: 0,
        g: 0,
        text: "残りの出血を今全部与える",
        bleedBurst: true,
        once: true,
        cost: 2,
        pair: "対：止まらぬ出血"
      },
      {
        id: "k59",
        name: "傷口をえぐる",
        a: 4,
        g: 0,
        text: "出血1つごとに＋3",
        perBleed: 3,
        pair: "対：血を吸う刃"
      },
      {
        id: "k60",
        name: "血を吸う刃",
        a: 6,
        g: 0,
        text: "出血3×3・吸血",
        bleed: {
          dmg: 3,
          turns: 3
        },
        leech: true,
        pair: "対：傷口をえぐる"
      },
      {
        id: "k61",
        name: "止まらぬ出血",
        a: 0,
        g: 0,
        text: "出血の残りを＋2回",
        extendBleed: 2,
        pair: "対：出血爆発"
      },
      {
        id: "k62",
        name: "血の誓い",
        a: 0,
        g: 0,
        text: "体力－6・攻撃＋4",
        hurt: 6,
        selfAtk: 4,
        once: true,
        cost: 2,
        pair: "対：紅い月"
      },
      {
        id: "k63",
        name: "自らを切る",
        a: 0,
        g: 0,
        text: "体力－5・エネルギー＋2",
        hurt: 5,
        energy: 2,
        draw: 1
      },
      {
        id: "k64",
        name: "狂戦士の咆哮",
        a: 0,
        g: 0,
        text: "体力－8・この番の攻撃2倍",
        hurt: 8,
        dbl: true,
        once: true,
        cost: 2,
        pair: "対：狂乱"
      },
      {
        id: "k65",
        name: "瀕死の一撃",
        a: 12,
        g: 0,
        text: "体力が半分以下なら3倍",
        lowHpMult: 3,
        once: true,
        cost: 3,
        pair: "対：無防備の一撃"
      },
      {
        id: "k66",
        name: "紅い月",
        a: 0,
        g: 0,
        text: "体力－10・この番コスト0",
        hurt: 10,
        free: true,
        once: true,
        cost: 2,
        pair: "対：血の誓い"
      },
      {
        id: "k67",
        name: "剣の山",
        a: 6,
        g: 0,
        text: "手札が全部攻撃なら20",
        allAttackA: 20,
        cost: 2,
        pair: "対：刃の舞"
      },
      {
        id: "k68",
        name: "攻撃の構え",
        a: 0,
        g: 0,
        text: "攻撃カードを2枚引く",
        drawAttack: 2
      },
      {
        id: "k69",
        name: "無防備の一撃",
        a: 20,
        g: 0,
        text: "この番、守りが0になる",
        noBlock: true,
        once: true,
        cost: 2,
        pair: "対：瀕死の一撃"
      },
      {
        id: "k70",
        name: "とどめ",
        a: 10,
        g: 0,
        text: "敵が半分以下なら2倍",
        halfMult: 2,
        cost: 2
      },
      {
        id: "k71",
        name: "先手必勝",
        a: 9,
        g: 0,
        text: "戦闘で最初に出すなら2倍",
        firstMult: 2,
        once: true,
        cost: 2
      },
      {
        id: "k72",
        name: "闘志",
        a: 0,
        g: 0,
        text: "エネルギー＋1・次の攻撃＋4",
        energy: 1,
        charge: 4
      },
      {
        id: "k73",
        name: "闘気の目覚め",
        a: 0,
        g: 0,
        text: "強化：毎番エネルギー＋1",
        power: {
          energy: 1
        },
        cost: 3,
        once: true
      },
      {
        id: "k74",
        name: "血の流儀",
        a: 0,
        g: 0,
        text: "強化：攻撃のたび出血1×2",
        power: {
          bleedOnAttack: {
            dmg: 1,
            turns: 2
          }
        },
        cost: 2,
        once: true
      },
      {
        id: "k75",
        name: "鍛錬",
        a: 0,
        g: 0,
        text: "強化：攻撃＋3（この戦い）",
        power: {
          atk: 3
        },
        cost: 2,
        once: true
      },
      {
        id: "k76",
        name: "成長する刃",
        a: 6,
        g: 0,
        text: "合成するたび＋3",
        growA: 3
      },
      {
        id: "k77",
        name: "武練の連撃",
        a: 2,
        g: 0,
        text: "3回攻撃・合成のたび＋1回",
        hits: 3,
        growHits: 1
      },
      {
        id: "k78",
        name: "百裂拳",
        a: 2,
        g: 0,
        text: "2×8回攻撃",
        hits: 8,
        cost: 3,
        once: true
      },
      {
        id: "k79",
        name: "全力の構え",
        a: 0,
        g: 0,
        text: "守りカードを捨て、同じ数の攻撃を引く",
        guardToAttack: true
      },
      {
        id: "k80",
        name: "刃の舞",
        a: 3,
        g: 0,
        text: "手札の攻撃ごとに回数＋1",
        hits: 1,
        handHits: 1,
        cost: 2,
        pair: "対：剣の山"
      },
      {
        id: "k81",
        name: "守りなき刃",
        a: 8,
        g: 0,
        text: "守りがないなら＋8",
        noBlockBonus: 8
      },
      {
        id: "k82",
        name: "剣の極み",
        a: 5,
        g: 0,
        text: "合成するたび＋4",
        growA: 4
      },
      {
        id: "k83",
        name: "千本桜",
        a: 1,
        g: 0,
        text: "体力が1になるまで、1ずつ攻撃（1回ごとに体力－1）",
        hpHits: true,
        cost: 3,
        once: true
      },
      {
        id: "k84",
        name: "血月の契り",
        a: 0,
        g: 0,
        text: "【血の誓い×紅い月】体力－10・攻撃＋6・この番コスト0",
        hurt: 10,
        selfAtk: 6,
        free: true,
        cost: 2,
        once: true,
        mergeOnly: true
      },
      {
        id: "k85",
        name: "紅蓮の血潮",
        a: 6,
        g: 0,
        text: "【出血爆発×止まらぬ出血】出血1つごとに＋5・出血3×3",
        perBleed: 5,
        bleed: {
          dmg: 3,
          turns: 3
        },
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k86",
        name: "剣山千刃",
        a: 3,
        g: 0,
        text: "【剣の山×刃の舞】手札の攻撃ごとに回数＋2",
        hits: 2,
        handHits: 2,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k87",
        name: "旋風斬",
        a: 4,
        g: 0,
        text: "【全体】4×2回攻撃",
        hits: 2,
        aoe: true,
        cost: 2
      },
      {
        id: "k88",
        name: "血の雨",
        a: 0,
        g: 0,
        text: "【全体】出血3×3",
        bleed: {
          dmg: 3,
          turns: 3
        },
        aoe: true,
        cost: 2
      },
      {
        id: "k89",
        name: "剣圧",
        a: 3,
        g: 0,
        text: "【全体】手札の攻撃ごと＋2",
        scaleHand: 2,
        aoe: true
      },
      {
        id: "k90",
        name: "乱戦の構え",
        a: 0,
        g: 0,
        text: "強化：攻撃のたび、ほかの敵に半分",
        power: {
          splash: 50
        },
        cost: 2,
        once: true
      },
      {
        id: "k91",
        name: "大破断",
        a: 25,
        g: 0,
        text: "【全体】大ダメージ",
        aoe: true,
        cost: 3,
        once: true
      },
      {
        id: "k92",
        name: "死の舞踏",
        a: 2,
        g: 0,
        text: "【全体】失った体力の分＋",
        aoe: true,
        lostHpAdd: 1,
        cost: 2
      },
      {
        id: "k93",
        name: "連鎖斬り",
        a: 8,
        g: 0,
        text: "倒すと余りが次の敵へ",
        chain: true
      },
      {
        id: "k94",
        name: "変幻の刃",
        a: 6,
        g: 0,
        text: "攻撃6",
        evolve: [
          {
            n: 1,
            text: "合成：攻撃6＋出血3×2",
            set: {
              bleed: {
                dmg: 3,
                turns: 2
              }
            }
          },
          {
            n: 2,
            text: "合成：全体に攻撃・出血3×2",
            set: {
              bleed: {
                dmg: 3,
                turns: 2
              },
              aoe: true
            }
          }
        ]
      },
      {
        id: "k95",
        name: "覚醒の構え",
        a: 0,
        g: 0,
        text: "エネルギー＋1・1枚引く",
        energy: 1,
        draw: 1,
        evolve: [
          {
            n: 1,
            text: "合成：エネルギー＋1・次の攻撃＋8",
            set: {
              charge: 8,
              draw: 0
            }
          },
          {
            n: 2,
            text: "合成：エネルギー＋2・次の攻撃＋14",
            set: {
              energy: 2,
              charge: 14,
              draw: 0,
              cost: 2
            }
          }
        ]
      },
      {
        id: "k96",
        name: "万刃乱舞",
        a: 1,
        g: 0,
        text: "【千本突き×連続斬り】1×20回攻撃",
        hits: 20,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k97",
        name: "吸血鬼の牙",
        a: 6,
        g: 0,
        text: "【血を吸う刃×傷口をえぐる】出血1つごとに＋4・出血5×3・吸血",
        perBleed: 4,
        bleed: {
          dmg: 5,
          turns: 3
        },
        leech: true,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k98",
        name: "贖罪の刃",
        a: 30,
        g: 0,
        text: "【血染めの刃×捨て身】体力－6・出血4×3",
        hurt: 6,
        bleed: {
          dmg: 4,
          turns: 3
        },
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k99",
        name: "修羅の太刀",
        a: 25,
        g: 0,
        text: "【狂乱×狂戦士の咆哮】体力－10・この番の攻撃2倍",
        hurt: 10,
        dbl: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k100",
        name: "捨て身の極致",
        a: 30,
        g: 0,
        text: "【瀕死の一撃×無防備の一撃】体力が半分以下なら3倍・守り0",
        lowHpMult: 3,
        noBlock: true,
        cost: 3,
        once: true,
        mergeOnly: true
      },
      {
        id: "k101",
        name: "盾撃ち",
        a: 0,
        g: 0,
        text: "今ある守りと同じダメージを、敵に与える",
        blockAtk: 1,
        cost: 1,
        pair: "対：鉄壁の拳"
      },
      {
        id: "k102",
        name: "破城の一撃",
        a: 0,
        g: 0,
        text: "守りを全部使って、使った量の2倍のダメージ",
        blockAtk: 2,
        useBlock: true,
        cost: 2,
        pair: "対：城壁"
      },
      {
        id: "k103",
        name: "重い一撃",
        a: 0,
        g: 8,
        text: "守り8。守りが10以上なら、攻撃12",
        gate: {
          min: 10,
          a: 12
        },
        cost: 2
      },
      {
        id: "k104",
        name: "盾突進",
        a: 0,
        g: 4,
        text: "守り4。そのあと、守りの半分のダメージ",
        blockAtk: 0.5,
        cost: 1
      },
      {
        id: "k105",
        name: "鉄壁の拳",
        a: 0,
        g: 0,
        text: "強化：番の終わりに、残った守りの半分を敵に与える",
        power: {
          endAtk: 50
        },
        once: true,
        cost: 2,
        pair: "対：盾撃ち"
      },
      {
        id: "k106",
        name: "守りの力",
        a: 0,
        g: 0,
        text: "強化：守りが10以上のあいだ、攻撃＋3",
        power: {
          gAtk: {
            min: 10,
            a: 3
          }
        },
        once: true,
        cost: 2
      },
      {
        id: "k107",
        name: "構えて撃つ",
        a: 0,
        g: 5,
        text: "守り5。次の攻撃＋4",
        nextAtk: 4,
        cost: 1
      },
      {
        id: "k108",
        name: "城壁の砲撃",
        a: 0,
        g: 0,
        text: "守りを全部使って、全体に使った量のダメージ",
        blockAtk: 1,
        useBlock: true,
        aoe: true,
        once: true,
        cost: 3
      },
      {
        id: "k109",
        name: "要塞の槌",
        a: 6,
        g: 10,
        text: "守り10＋攻撃6",
        cost: 2
      },
      {
        id: "k110",
        name: "守りを力に",
        a: 0,
        g: 6,
        text: "強化：守りカードを出すたび、攻撃＋1（最大＋5）",
        power: {
          grow: 5
        },
        cost: 1
      },
      {
        id: "k111",
        name: "盾の嵐",
        a: 4,
        g: 0,
        text: "攻撃4。手札の守りカード1枚ごとに＋3",
        perHandGuard: 3,
        cost: 2
      },
      {
        id: "k112",
        name: "重装の突き",
        a: 5,
        g: 5,
        text: "攻撃5＋守り5",
        cost: 1
      },
      {
        id: "k113",
        name: "反撃の嵐",
        a: 0,
        g: 4,
        text: "守り4＋反撃15",
        counter: 15,
        cost: 2,
        pair: "対：とげの盾"
      },
      {
        id: "k114",
        name: "とげの盾",
        a: 0,
        g: 8,
        text: "守り8＋反撃8",
        counter: 8,
        cost: 1,
        pair: "対：反撃の嵐"
      },
      {
        id: "k115",
        name: "倍返し",
        a: 0,
        g: 0,
        text: "この番、受けた攻撃の2倍を敵に返す",
        counterMult: 2,
        cost: 2,
        pair: "対：痛み分け"
      },
      {
        id: "k116",
        name: "怒りの盾",
        a: 0,
        g: 0,
        text: "強化：攻撃を受けるたび、攻撃＋1",
        power: {
          rage: true
        },
        once: true,
        cost: 2
      },
      {
        id: "k117",
        name: "針千本",
        a: 0,
        g: 6,
        text: "守り6＋反撃12",
        counter: 12,
        cost: 2
      },
      {
        id: "k118",
        name: "逆襲",
        a: 8,
        g: 0,
        text: "攻撃8＋反撃6",
        counter: 6,
        cost: 1
      },
      {
        id: "k119",
        name: "痛み分け",
        a: 0,
        g: 0,
        text: "体力－3。反撃20",
        hurt: 3,
        counter: 20,
        once: true,
        cost: 1,
        pair: "対：倍返し"
      },
      {
        id: "k120",
        name: "とげの王",
        a: 0,
        g: 0,
        text: "強化：毎番、反撃5が最初からついている",
        power: {
          counter: 5
        },
        once: true,
        cost: 3
      },
      {
        id: "k121",
        name: "団結の盾",
        a: 0,
        g: 8,
        text: "全員に守り8。この戦いの間、全員の攻撃＋2",
        guardAll: true,
        allyAtk: 2,
        once: true,
        cost: 2,
        pair: "対：絆の盾"
      },
      {
        id: "k122",
        name: "守りの連鎖",
        a: 0,
        g: 4,
        text: "全員に守り4。自分は守り8",
        guardAll: true,
        selfG: 4,
        cost: 1
      },
      {
        id: "k123",
        name: "身代わり",
        a: 0,
        g: 10,
        text: "かばう＋守り10＋反撃5",
        taunt: true,
        counter: 5,
        cost: 2,
        pair: "対：守護の咆哮"
      },
      {
        id: "k124",
        name: "守護の咆哮",
        a: 6,
        g: 8,
        text: "かばう＋守り8＋攻撃6",
        taunt: true,
        cost: 2,
        pair: "対：身代わり"
      },
      {
        id: "k125",
        name: "絆の盾",
        a: 0,
        g: 5,
        text: "守り5。ほかの全員に守り3",
        othersG: 3,
        cost: 1,
        pair: "対：団結の盾"
      },
      {
        id: "k126",
        name: "母なる壁",
        a: 0,
        g: 16,
        text: "全員に守り16",
        guardAll: true,
        once: true,
        cost: 3
      },
      {
        id: "k127",
        name: "守りの輪",
        a: 0,
        g: 0,
        text: "強化：毎番、全員に守り2",
        power: {
          gAll: 2
        },
        once: true,
        cost: 2
      },
      {
        id: "k128",
        name: "庇護",
        a: 0,
        g: 6,
        text: "かばう＋守り6",
        taunt: true,
        cost: 1
      },
      {
        id: "k129",
        name: "見切り",
        a: 4,
        g: 0,
        text: "受け流し＋攻撃4",
        parry: true,
        cost: 1,
        pair: "対：柳の舞"
      },
      {
        id: "k130",
        name: "陽炎",
        a: 0,
        g: 0,
        text: "受け流し＋1枚引く",
        parry: true,
        draw: 1,
        cost: 1
      },
      {
        id: "k131",
        name: "柳の舞",
        a: 0,
        g: 0,
        text: "受け流し＋反撃10",
        parry: true,
        counter: 10,
        cost: 2,
        pair: "対：見切り"
      },
      {
        id: "k132",
        name: "完全回避",
        a: 0,
        g: 0,
        text: "全員が、この番の攻撃を受け流す",
        parryAll: true,
        once: true,
        cost: 3
      },
      {
        id: "k133",
        name: "空振り誘い",
        a: 5,
        g: 0,
        text: "受け流し＋攻撃5",
        parry: true,
        cost: 1,
        pair: "対：返し技"
      },
      {
        id: "k134",
        name: "紙一重",
        a: 0,
        g: 0,
        text: "体力が半分以下なら、受け流し＋守り10",
        lowGuard: 10,
        cost: 1
      },
      {
        id: "k135",
        name: "返し技",
        a: 0,
        g: 0,
        text: "受け流し。受けるはずだったダメージを敵に返す",
        parry: true,
        parryRet: true,
        cost: 2,
        pair: "対：空振り誘い"
      },
      {
        id: "k136",
        name: "揺れる羽織",
        a: 0,
        g: 0,
        text: "強化：毎番、最初に受ける攻撃のダメージ－6",
        power: {
          cut: 6
        },
        once: true,
        cost: 2
      },
      {
        id: "k137",
        name: "育つ盾",
        a: 0,
        g: 6,
        text: "守り6。合成するたび＋4",
        growG: 4,
        cost: 1
      },
      {
        id: "k138",
        name: "変幻の盾",
        a: 0,
        g: 6,
        text: "守り6。合成1回で反撃8、2回で守りを攻撃にも変える",
        cost: 1,
        evolve: [
          {
            n: 1,
            text: "守り6＋反撃8",
            set: {
              counter: 8
            }
          },
          {
            n: 2,
            text: "守り6＋反撃8＋守りの半分のダメージ",
            set: {
              counter: 8,
              blockAtk: 0.5
            }
          }
        ]
      },
      {
        id: "k139",
        name: "盾の達人",
        a: 0,
        g: 8,
        text: "守り8。合成1回で守りの半分、2回で守りと同じダメージ",
        cost: 2,
        evolve: [
          {
            n: 1,
            text: "守り8＋守りの半分のダメージ",
            set: {
              blockAtk: 0.5
            }
          },
          {
            n: 2,
            text: "守り8＋守りと同じダメージ",
            set: {
              blockAtk: 1
            }
          }
        ]
      },
      {
        id: "k140",
        name: "作戦指示",
        a: 5,
        g: 0,
        text: "攻撃5。全員の次の攻撃＋3",
        nextAtkAll: 3,
        cost: 1,
        pair: "対：勝負どころ"
      },
      {
        id: "k141",
        name: "士気高揚",
        a: 0,
        g: 0,
        text: "この戦いの間、全員の攻撃＋3",
        allyAtk: 3,
        once: true,
        cost: 2,
        pair: "対：堅陣の号令"
      },
      {
        id: "k142",
        name: "堅陣の号令",
        a: 0,
        g: 0,
        text: "この戦いの間、全員の守り＋3",
        allyDef: 3,
        once: true,
        cost: 2,
        pair: "対：士気高揚"
      },
      {
        id: "k143",
        name: "勝ち筋の提示",
        a: 0,
        g: 4,
        text: "守り4。全員の次の攻撃＋4",
        nextAtkAll: 4,
        cost: 1
      },
      {
        id: "k144",
        name: "総力戦",
        a: 0,
        g: 0,
        text: "この戦いの間、全員の攻撃＋2・守り＋2",
        allyAtk: 2,
        allyDef: 2,
        once: true,
        cost: 3
      },
      {
        id: "k145",
        name: "指揮棒",
        a: 4,
        g: 0,
        text: "攻撃4。1枚引く",
        draw: 1,
        cost: 1
      },
      {
        id: "k146",
        name: "完璧な布陣",
        a: 0,
        g: 6,
        text: "全員に守り6。全員の次の攻撃＋2",
        guardAll: true,
        nextAtkAll: 2,
        cost: 2
      },
      {
        id: "k147",
        name: "戦術眼",
        a: 3,
        g: 0,
        text: "攻撃3。自分の攻撃＋1（この戦いの間）",
        selfAtk: 1,
        cost: 1
      },
      {
        id: "k148",
        name: "勝負どころ",
        a: 10,
        g: 0,
        text: "攻撃10。全員の次の攻撃＋5",
        nextAtkAll: 5,
        cost: 2,
        pair: "対：作戦指示"
      },
      {
        id: "k149",
        name: "号令一下",
        a: 0,
        g: 0,
        text: "全員にエネルギー＋1。この戦いの間、全員の攻撃＋2",
        energy: 1,
        giveEnergy: 1,
        allyAtk: 2,
        once: true,
        cost: 3
      },
      {
        id: "k150",
        name: "星読み",
        a: 0,
        g: 0,
        text: "次の攻撃＋6。1枚引く",
        charge: 6,
        draw: 1,
        cost: 1
      },
      {
        id: "k151",
        name: "満ちる刻",
        a: 0,
        g: 0,
        text: "次の攻撃＋10。次の番、エネルギー－1",
        charge: 10,
        nextEnergy: -1,
        cost: 0,
        pair: "対：蓄える手"
      },
      {
        id: "k152",
        name: "星の恵み",
        a: 0,
        g: 0,
        text: "仲間にエネルギー＋2",
        giveEnergy: 2,
        cost: 1
      },
      {
        id: "k153",
        name: "水晶の導き",
        a: 0,
        g: 0,
        text: "仲間にエネルギー＋1。次の攻撃＋5",
        giveEnergy: 1,
        charge: 5,
        cost: 1
      },
      {
        id: "k154",
        name: "蓄える手",
        a: 0,
        g: 0,
        text: "次の攻撃＋14",
        charge: 14,
        cost: 2,
        pair: "対：満ちる刻"
      },
      {
        id: "k155",
        name: "天啓",
        a: 0,
        g: 0,
        text: "次の番、エネルギー＋3",
        nextEnergy: 3,
        once: true,
        cost: 2,
        pair: "対：満月の祈り"
      },
      {
        id: "k156",
        name: "流星の一撃",
        a: 6,
        g: 0,
        text: "攻撃6＋ためた力の2倍",
        chargeMult: 2,
        cost: 2
      },
      {
        id: "k157",
        name: "満月の祈り",
        a: 0,
        g: 0,
        text: "全員にエネルギー＋2。次の攻撃＋8",
        energy: 2,
        giveEnergy: 2,
        charge: 8,
        once: true,
        cost: 3,
        pair: "対：天啓"
      },
      {
        id: "k158",
        name: "予言の矢",
        a: 5,
        g: 0,
        text: "攻撃5。次の番、エネルギー＋1",
        nextEnergy: 1,
        cost: 1
      },
      {
        id: "k159",
        name: "猛毒の瓶",
        a: 0,
        g: 0,
        text: "毒6",
        poison: 6,
        cost: 1
      },
      {
        id: "k160",
        name: "毒針",
        a: 3,
        g: 0,
        text: "攻撃3＋毒3",
        poison: 3,
        cost: 1,
        pair: "対：腐食の薬"
      },
      {
        id: "k161",
        name: "弱化の薬",
        a: 3,
        g: 0,
        text: "攻撃3。敵の攻撃が3回弱まる",
        weak: 3,
        cost: 1
      },
      {
        id: "k162",
        name: "痺れ薬",
        a: 0,
        g: 0,
        text: "敵が次の番動けない（ボス以外）。毒3",
        stun: 1,
        poison: 3,
        once: true,
        cost: 2,
        pair: "対：混合薬"
      },
      {
        id: "k163",
        name: "毒の霧",
        a: 0,
        g: 0,
        text: "全体に毒4",
        poison: 4,
        aoe: true,
        cost: 2
      },
      {
        id: "k164",
        name: "混合薬",
        a: 4,
        g: 0,
        text: "攻撃4＋毒4＋敵の攻撃が2回弱まる",
        poison: 4,
        weak: 2,
        cost: 2,
        pair: "対：痺れ薬"
      },
      {
        id: "k165",
        name: "腐食の薬",
        a: 0,
        g: 0,
        text: "敵の毒の数ぶんダメージ",
        poisonDmg: 1,
        cost: 1,
        pair: "対：毒針"
      },
      {
        id: "k166",
        name: "毒爆発",
        a: 0,
        g: 0,
        text: "敵の毒を全部使って、毒の2倍のダメージ",
        poisonDmg: 2,
        usePoison: true,
        once: true,
        cost: 2
      },
      {
        id: "k167",
        name: "蝕む刃",
        a: 6,
        g: 0,
        text: "攻撃6。敵が毒なら＋6",
        ifPoison: 6,
        cost: 1
      },
      {
        id: "k168",
        name: "援護射撃",
        a: 6,
        g: 0,
        text: "攻撃6。この番、仲間が攻撃するたび追撃3",
        assist: 3,
        cost: 1,
        pair: "対：追い風"
      },
      {
        id: "k169",
        name: "並び立つ",
        a: 4,
        g: 0,
        text: "攻撃4。仲間の次の攻撃＋4",
        nextAtkOthers: 4,
        cost: 1
      },
      {
        id: "k170",
        name: "追い風",
        a: 0,
        g: 0,
        text: "強化：仲間が攻撃するたび、追撃3",
        power: {
          assist: 3
        },
        once: true,
        cost: 2,
        pair: "対：援護射撃"
      },
      {
        id: "k171",
        name: "剣の舞",
        a: 4,
        g: 0,
        text: "攻撃4を3回。仲間の次の攻撃＋3",
        hits: 3,
        nextAtkOthers: 3,
        cost: 2,
        pair: "対：合わせ技"
      },
      {
        id: "k172",
        name: "隙を突く",
        a: 7,
        g: 0,
        text: "攻撃7。この番、仲間が攻撃済みなら＋7",
        afterAlly: 7,
        cost: 1
      },
      {
        id: "k173",
        name: "合わせ技",
        a: 8,
        g: 0,
        text: "攻撃8。自分と仲間が両方攻撃済みなら＋10",
        bothAtk: 10,
        cost: 2,
        pair: "対：剣の舞"
      },
      {
        id: "k174",
        name: "背中を預ける",
        a: 0,
        g: 6,
        text: "守り6。仲間の守り＋3",
        othersG: 3,
        cost: 1
      },
      {
        id: "k175",
        name: "連携の極意",
        a: 0,
        g: 0,
        text: "強化：仲間が攻撃するたび、追撃5",
        power: {
          assist: 5
        },
        once: true,
        cost: 3
      },
      {
        id: "k176",
        name: "舞い手の祈り",
        a: 6,
        g: 0,
        text: "攻撃6。全員の次の攻撃＋3",
        nextAtkAll: 3,
        cost: 2
      },
      {
        id: "k177",
        name: "総司令の采配",
        a: 0,
        g: 0,
        text: "この戦いの間、全員の攻撃＋4・守り＋4",
        allyAtk: 4,
        allyDef: 4,
        once: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k178",
        name: "決戦の合図",
        a: 15,
        g: 0,
        text: "攻撃15。全員の次の攻撃＋10",
        nextAtkAll: 10,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k179",
        name: "満天の星",
        a: 0,
        g: 0,
        text: "次の攻撃＋30",
        charge: 30,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k180",
        name: "夜明けの祝福",
        a: 0,
        g: 0,
        text: "全員にエネルギー＋3。次の番も全員＋3",
        energy: 3,
        giveEnergy: 3,
        nextEnergy: 3,
        once: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k181",
        name: "致死の毒",
        a: 5,
        g: 0,
        text: "攻撃5＋毒8。もとあった毒の数ぶんダメージ",
        poisonDmg: 1,
        poison: 8,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k182",
        name: "万病の薬",
        a: 0,
        g: 0,
        text: "毒6＋敵の攻撃が3回弱まる＋動けない（ボス以外）",
        poison: 6,
        weak: 3,
        stun: 1,
        once: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k183",
        name: "共鳴する刃",
        a: 0,
        g: 0,
        text: "強化：仲間が攻撃するたび、追撃6",
        power: {
          assist: 6
        },
        once: true,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k184",
        name: "千の連携",
        a: 5,
        g: 0,
        text: "攻撃5を5回。全員の次の攻撃＋5",
        hits: 5,
        nextAtkAll: 5,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k185",
        name: "小さな癒し",
        a: 0,
        g: 0,
        text: "回復4",
        heal: 4,
        cost: 1
      },
      {
        id: "k186",
        name: "癒しの祈り",
        a: 0,
        g: 0,
        text: "回復8",
        heal: 8,
        cost: 1,
        pair: "対：大いなる癒し"
      },
      {
        id: "k187",
        name: "大いなる癒し",
        a: 0,
        g: 0,
        text: "回復16",
        heal: 16,
        cost: 2,
        pair: "対：癒しの祈り"
      },
      {
        id: "k188",
        name: "命の光",
        a: 0,
        g: 0,
        text: "回復30",
        heal: 30,
        once: true,
        cost: 3
      },
      {
        id: "k189",
        name: "みんなの癒し",
        a: 0,
        g: 0,
        text: "全員に回復6",
        healAll: 6,
        cost: 2,
        pair: "対：聖なる雨"
      },
      {
        id: "k190",
        name: "聖なる雨",
        a: 0,
        g: 0,
        text: "全員に回復12",
        healAll: 12,
        once: true,
        cost: 3,
        pair: "対：みんなの癒し"
      },
      {
        id: "k191",
        name: "癒しの手",
        a: 0,
        g: 4,
        text: "回復6＋守り4",
        heal: 6,
        cost: 1
      },
      {
        id: "k192",
        name: "祝福",
        a: 0,
        g: 0,
        text: "回復5。回復した人の攻撃＋2（この戦いの間）",
        heal: 5,
        healBuffAtk: 2,
        cost: 1
      },
      {
        id: "k193",
        name: "加護",
        a: 0,
        g: 0,
        text: "回復5。回復した人の守り＋2（この戦いの間）",
        heal: 5,
        healBuffDef: 2,
        cost: 1
      },
      {
        id: "k194",
        name: "光の槍",
        a: 6,
        g: 0,
        text: "攻撃6。体力が減っていれば回復4",
        healIfHurt: 4,
        cost: 1
      },
      {
        id: "k195",
        name: "癒しの連鎖",
        a: 0,
        g: 0,
        text: "全員に回復4＋1枚引く",
        healAll: 4,
        draw: 1,
        cost: 2
      },
      {
        id: "k196",
        name: "墓守の祈り",
        a: 0,
        g: 0,
        text: "倒れた仲間を体力5で蘇生",
        revive: 5,
        cost: 1
      },
      {
        id: "k197",
        name: "目覚めの鐘",
        a: 0,
        g: 0,
        text: "倒れた仲間を体力10で蘇生",
        revive: 10,
        cost: 2
      },
      {
        id: "k198",
        name: "還る魂",
        a: 0,
        g: 0,
        text: "倒れた仲間を体力20で蘇生",
        revive: 20,
        once: true,
        cost: 3,
        pair: "対：全員を起こす"
      },
      {
        id: "k199",
        name: "全員を起こす",
        a: 0,
        g: 0,
        text: "倒れた仲間みんなを体力8で蘇生",
        reviveAll: 8,
        once: true,
        cost: 3,
        pair: "対：還る魂"
      },
      {
        id: "k200",
        name: "命の灯火",
        a: 0,
        g: 0,
        text: "全員に回復4。倒れた仲間がいれば体力4で蘇生",
        healAll: 4,
        reviveIf: 4,
        cost: 2
      },
      {
        id: "k201",
        name: "墓掘りの一撃",
        a: 8,
        g: 0,
        text: "攻撃8。倒れた仲間1人につき＋6",
        perDown: 6,
        cost: 1,
        pair: "対：弔いの刃"
      },
      {
        id: "k202",
        name: "弔いの刃",
        a: 10,
        g: 0,
        text: "攻撃10。倒れた仲間がいれば＋10",
        ifDown: 10,
        cost: 2,
        pair: "対：墓掘りの一撃"
      },
      {
        id: "k203",
        name: "最後の灯",
        a: 0,
        g: 0,
        text: "強化：体力が0になっても、1度だけ体力1で立ち上がる",
        power: {
          last: true
        },
        once: true,
        cost: 2
      },
      {
        id: "k204",
        name: "弔い火",
        a: 0,
        g: 8,
        text: "守り8。倒れた仲間がいれば＋8",
        ifDownG: 8,
        cost: 1
      },
      {
        id: "k205",
        name: "灯守りの誓い",
        a: 0,
        g: 0,
        text: "強化：毎番、全員に回復2",
        power: {
          regen: 2
        },
        once: true,
        cost: 2
      },
      {
        id: "k206",
        name: "子狼を呼ぶ",
        a: 0,
        g: 0,
        text: "召喚：子狼（毎番、攻撃3・3番のあいだ）",
        summon: {
          name: "子狼",
          a: 3,
          turns: 3
        },
        cost: 1
      },
      {
        id: "k207",
        name: "大鷲を呼ぶ",
        a: 0,
        g: 0,
        text: "召喚：大鷲（毎番、攻撃5・3番のあいだ）",
        summon: {
          name: "大鷲",
          a: 5,
          turns: 3
        },
        cost: 2,
        pair: "対：森の主"
      },
      {
        id: "k208",
        name: "守りの亀",
        a: 0,
        g: 0,
        text: "召喚：亀（毎番、全員に守り2・3番のあいだ）",
        summon: {
          name: "亀",
          g: 2,
          turns: 3
        },
        cost: 1,
        pair: "対：癒しの鳥"
      },
      {
        id: "k209",
        name: "癒しの鳥",
        a: 0,
        g: 0,
        text: "召喚：鳥（毎番、一番傷ついた人を回復3・3番のあいだ）",
        summon: {
          name: "鳥",
          h: 3,
          turns: 3
        },
        cost: 1,
        pair: "対：守りの亀"
      },
      {
        id: "k210",
        name: "森の主",
        a: 0,
        g: 0,
        text: "召喚：森の主（毎番、攻撃8・この戦いの間）",
        summon: {
          name: "森の主",
          a: 8,
          turns: 99
        },
        once: true,
        cost: 3,
        pair: "対：大鷲を呼ぶ"
      },
      {
        id: "k211",
        name: "獣笛",
        a: 0,
        g: 0,
        text: "召喚獣みんなの攻撃＋2（この戦いの間）",
        summonAtk: 2,
        cost: 1
      },
      {
        id: "k212",
        name: "獣の咆哮",
        a: 6,
        g: 0,
        text: "攻撃6。召喚獣1体ごとに＋4",
        perSummon: 4,
        cost: 2
      },
      {
        id: "k213",
        name: "笛の調べ",
        a: 0,
        g: 4,
        text: "守り4＋1枚引く。召喚獣がいればエネルギー＋1",
        draw: 1,
        summonEnergy: 1,
        cost: 1
      },
      {
        id: "k214",
        name: "獣と共に",
        a: 0,
        g: 0,
        text: "強化：毎番、召喚獣1体につき全員に守り2",
        power: {
          summonG: 2
        },
        once: true,
        cost: 2
      },
      {
        id: "k215",
        name: "獣の絆",
        a: 0,
        g: 3,
        text: "守り3。召喚獣みんなの攻撃＋3（この戦いの間）",
        summonAtk: 3,
        cost: 1
      },
      {
        id: "k216",
        name: "呼び寄せ",
        a: 0,
        g: 0,
        text: "召喚獣みんなの残り番数＋2",
        summonTurns: 2,
        cost: 1
      },
      {
        id: "k217",
        name: "反転の癒し",
        a: 0,
        g: 0,
        text: "回復6の力が、敵へのダメージ6になる",
        revHeal: 6,
        cost: 1,
        pair: "対：呪いの注射"
      },
      {
        id: "k218",
        name: "呪いの注射",
        a: 0,
        g: 0,
        text: "回復12の力が、敵へのダメージ12になる",
        revHeal: 12,
        cost: 2,
        pair: "対：反転の癒し"
      },
      {
        id: "k219",
        name: "逆流",
        a: 0,
        g: 0,
        text: "回復10の力が、全体へのダメージ10になる",
        revHeal: 10,
        aoe: true,
        once: true,
        cost: 3
      },
      {
        id: "k220",
        name: "苦い薬",
        a: 5,
        g: 0,
        text: "攻撃5。自分は回復4",
        heal: 4,
        cost: 1
      },
      {
        id: "k221",
        name: "毒を含む薬",
        a: 4,
        g: 0,
        text: "攻撃4＋毒3",
        poison: 3,
        cost: 1
      },
      {
        id: "k222",
        name: "呪い返し",
        a: 0,
        g: 0,
        text: "強化：回復カードを出すたび、敵に3ダメージ",
        power: {
          healDmg: 3
        },
        once: true,
        cost: 2,
        pair: "対：呪いの本"
      },
      {
        id: "k223",
        name: "痛む傷",
        a: 12,
        g: 0,
        text: "体力－3。攻撃12",
        hurt: 3,
        cost: 2
      },
      {
        id: "k224",
        name: "生贄の癒し",
        a: 0,
        g: 0,
        text: "体力－5。全員に回復10",
        hurt: 5,
        healAll: 10,
        cost: 2
      },
      {
        id: "k225",
        name: "反転の盾",
        a: 0,
        g: 6,
        text: "守り6。この番、回復を受けるたび守り＋3",
        healGuard: 3,
        cost: 1
      },
      {
        id: "k226",
        name: "呪いの本",
        a: 0,
        g: 0,
        text: "強化：すべての回復に、同じ量のダメージが敵に加わる",
        power: {
          healEcho: true
        },
        once: true,
        cost: 3,
        pair: "対：呪い返し"
      },
      {
        id: "k227",
        name: "聖女の奇跡",
        a: 0,
        g: 0,
        text: "全員に回復20。倒れた仲間がいれば体力10で蘇生",
        healAll: 20,
        reviveIf: 10,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k228",
        name: "慈雨の園",
        a: 0,
        g: 10,
        text: "全員に回復20＋守り10",
        healAll: 20,
        guardAll: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k229",
        name: "魂の帰還",
        a: 0,
        g: 0,
        text: "倒れた仲間みんなを体力15で蘇生",
        reviveAll: 15,
        once: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k230",
        name: "葬送の刃",
        a: 20,
        g: 0,
        text: "攻撃20。倒れた仲間1人につき＋15",
        perDown: 15,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k231",
        name: "天翔ける王",
        a: 0,
        g: 0,
        text: "召喚：天翔ける王（毎番、攻撃12・この戦いの間）",
        summon: {
          name: "天翔ける王",
          a: 12,
          turns: 99
        },
        once: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k232",
        name: "守護獣の群れ",
        a: 0,
        g: 0,
        text: "召喚：守護獣（毎番、全員に守り4＋回復4・この戦いの間）",
        summon: {
          name: "守護獣",
          g: 4,
          h: 4,
          turns: 99
        },
        once: true,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k233",
        name: "呪詛の奔流",
        a: 0,
        g: 0,
        text: "回復30の力が、敵へのダメージ30になる",
        revHeal: 30,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k234",
        name: "逆さの福音",
        a: 0,
        g: 0,
        text: "強化：回復カードを出すたび、敵に10ダメージ",
        power: {
          healDmg: 10
        },
        once: true,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k235",
        name: "城塞の鉄槌",
        a: 0,
        g: 0,
        text: "守りと同じダメージを、全体に与える",
        blockAtk: 1,
        aoe: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k236",
        name: "崩城",
        a: 0,
        g: 0,
        text: "守りを全部使って、使った量の3倍のダメージ",
        blockAtk: 3,
        useBlock: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k237",
        name: "針山の城",
        a: 0,
        g: 20,
        text: "守り20＋反撃25",
        counter: 25,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k238",
        name: "因果応報",
        a: 0,
        g: 0,
        text: "体力－3。この番、受けた攻撃の3倍を敵に返す",
        hurt: 3,
        counterMult: 3,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k239",
        name: "結びの盾",
        a: 0,
        g: 12,
        text: "全員に守り12。全員の次の攻撃＋3",
        guardAll: true,
        nextAtkAll: 3,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k240",
        name: "不動の守護者",
        a: 10,
        g: 16,
        text: "かばう＋守り16＋攻撃10＋反撃10",
        taunt: true,
        counter: 10,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k241",
        name: "水鏡",
        a: 8,
        g: 0,
        text: "受け流し＋攻撃8＋反撃15",
        parry: true,
        counter: 15,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k242",
        name: "無明の一閃",
        a: 0,
        g: 0,
        text: "受け流し。受けるはずだったダメージの2倍を敵に返す",
        parry: true,
        counterMult: 2,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k243",
        name: "当たりくじ",
        a: 12,
        g: 0,
        text: "攻撃12。60％で当たる",
        gamble: {
          pct: 60
        },
        cost: 1
      },
      {
        id: "k244",
        name: "二度打ち",
        a: 7,
        g: 0,
        text: "攻撃7を2回。それぞれ60％",
        hits: 2,
        gamble: {
          pct: 60
        },
        cost: 1,
        pair: "対：三連賭け"
      },
      {
        id: "k245",
        name: "三連賭け",
        a: 9,
        g: 0,
        text: "攻撃9を3回。それぞれ50％",
        hits: 3,
        gamble: {
          pct: 50
        },
        cost: 2,
        pair: "対：二度打ち"
      },
      {
        id: "k246",
        name: "一点張り",
        a: 30,
        g: 0,
        text: "攻撃30。40％で当たる",
        gamble: {
          pct: 40
        },
        cost: 2
      },
      {
        id: "k247",
        name: "勝負の目",
        a: 6,
        g: 0,
        text: "攻撃6。65％で当たる。当たれば1枚引く",
        gamble: {
          pct: 65
        },
        onHit: {
          draw: 1
        },
        cost: 1
      },
      {
        id: "k248",
        name: "大当たり",
        a: 40,
        g: 0,
        text: "攻撃40。50％で当たる",
        gamble: {
          pct: 50
        },
        once: true,
        cost: 2,
        pair: "対：乾坤一擲"
      },
      {
        id: "k249",
        name: "強運の剣",
        a: 8,
        g: 0,
        text: "攻撃8。65％で当たる。当たれば出血3×3",
        gamble: {
          pct: 65
        },
        bleed: {
          dmg: 3,
          turns: 3
        },
        cost: 1
      },
      {
        id: "k250",
        name: "ツキの流れ",
        a: 8,
        g: 0,
        text: "攻撃8。70％で当たる。当たれば次の攻撃＋6",
        gamble: {
          pct: 70
        },
        onHit: {
          charge: 6
        },
        cost: 1
      },
      {
        id: "k251",
        name: "乾坤一擲",
        a: 60,
        g: 0,
        text: "攻撃60。40％で当たる",
        gamble: {
          pct: 40
        },
        once: true,
        cost: 3,
        pair: "対：大当たり"
      },
      {
        id: "k252",
        name: "逆転の一手",
        a: 10,
        g: 0,
        text: "攻撃10。45％で当たる。体力が半分以下なら80％",
        gamble: {
          pct: 45
        },
        lowPct: 80,
        cost: 2
      },
      {
        id: "k253",
        name: "お守り",
        a: 0,
        g: 0,
        text: "成功率＋8％",
        luck: 8,
        cost: 0
      },
      {
        id: "k254",
        name: "願掛け",
        a: 0,
        g: 0,
        text: "成功率＋15％。1枚引く",
        luck: 15,
        draw: 1,
        cost: 1,
        pair: "対：四つ葉の祈り"
      },
      {
        id: "k255",
        name: "福引き",
        a: 4,
        g: 0,
        text: "攻撃4。成功率＋10％",
        luck: 10,
        cost: 1
      },
      {
        id: "k256",
        name: "四つ葉の祈り",
        a: 0,
        g: 0,
        text: "成功率＋30％",
        luck: 30,
        once: true,
        cost: 2,
        pair: "対：願掛け"
      },
      {
        id: "k257",
        name: "道化の踊り",
        a: 0,
        g: 0,
        text: "成功率＋10％。全員の次の攻撃＋3",
        luck: 10,
        nextAtkAll: 3,
        cost: 1
      },
      {
        id: "k258",
        name: "幸運の鈴",
        a: 0,
        g: 5,
        text: "守り5。成功率＋10％",
        luck: 10,
        cost: 1,
        pair: "対：笑う運命"
      },
      {
        id: "k259",
        name: "手品",
        a: 6,
        g: 0,
        text: "攻撃6。70％で当たる。はずれても守り6",
        gamble: {
          pct: 70
        },
        onMiss: {
          g: 6
        },
        cost: 1
      },
      {
        id: "k260",
        name: "笑う運命",
        a: 0,
        g: 0,
        text: "強化：毎番、成功率＋5％",
        power: {
          luckEach: 5
        },
        once: true,
        cost: 2,
        pair: "対：幸運の鈴"
      },
      {
        id: "k261",
        name: "勝利の予感",
        a: 0,
        g: 0,
        text: "成功率＋12％。勝つとコイン＋3",
        luck: 12,
        coin: 3,
        cost: 1
      },
      {
        id: "k262",
        name: "運命のいたずら",
        a: 10,
        g: 0,
        text: "攻撃10。60％で当たる。はずれたらエネルギー＋1",
        gamble: {
          pct: 60
        },
        onMiss: {
          energy: 1
        },
        cost: 1
      },
      {
        id: "k263",
        name: "へそくり",
        a: 0,
        g: 0,
        text: "勝つとコイン＋5",
        coin: 5,
        cost: 1
      },
      {
        id: "k264",
        name: "小銭拾い",
        a: 3,
        g: 0,
        text: "攻撃3。勝つとコイン＋2",
        coin: 2,
        cost: 0
      },
      {
        id: "k265",
        name: "金貨の嵐",
        a: 10,
        g: 0,
        text: "攻撃10。65％で当たる。当たれば勝つとコイン＋10",
        gamble: {
          pct: 65
        },
        onHit: {
          coin: 10
        },
        cost: 2
      },
      {
        id: "k266",
        name: "投資",
        a: 0,
        g: 0,
        text: "勝つとコイン＋8。次の攻撃＋4",
        coin: 8,
        charge: 4,
        cost: 1
      },
      {
        id: "k267",
        name: "大儲け",
        a: 0,
        g: 0,
        text: "勝つとコイン＋30",
        coin: 30,
        once: true,
        cost: 3,
        pair: "対：金のさいころ・改"
      },
      {
        id: "k268",
        name: "皮算用",
        a: 6,
        g: 0,
        text: "攻撃6。勝つとコイン＋4。1枚引く",
        coin: 4,
        draw: 1,
        cost: 1
      },
      {
        id: "k269",
        name: "賭場の常連",
        a: 0,
        g: 0,
        text: "ギャンブルマスで勝てる確率＋10％（この挑戦の間・最大＋30％）",
        gl: 10,
        once: true,
        cost: 2,
        pair: "対：貯めて増やす"
      },
      {
        id: "k270",
        name: "胴元の目",
        a: 0,
        g: 0,
        text: "次のギャンブルマスで、勝ったときの報酬が2倍",
        gx: true,
        cost: 1
      },
      {
        id: "k271",
        name: "金のさいころ・改",
        a: 14,
        g: 0,
        text: "攻撃14。60％で当たる。当たれば勝つとコイン＋12",
        gamble: {
          pct: 60
        },
        onHit: {
          coin: 12
        },
        cost: 2,
        pair: "対：大儲け"
      },
      {
        id: "k272",
        name: "貯めて増やす",
        a: 0,
        g: 0,
        text: "強化：毎番、勝つとコイン＋2",
        power: {
          coinEach: 2
        },
        once: true,
        cost: 2,
        pair: "対：賭場の常連"
      },
      {
        id: "k273",
        name: "小さな賭け",
        a: 16,
        g: 0,
        text: "体力－4。攻撃16。70％で当たる",
        gamble: {
          pct: 70
        },
        hurt: 4,
        cost: 1
      },
      {
        id: "k274",
        name: "血を賭ける",
        a: 28,
        g: 0,
        text: "体力－8。攻撃28。65％で当たる",
        gamble: {
          pct: 65
        },
        hurt: 8,
        cost: 2
      },
      {
        id: "k275",
        name: "仲間の命を賭ける",
        a: 30,
        g: 0,
        text: "仲間1人の体力－6（一人のときは自分）。攻撃30。75％で当たる",
        gamble: {
          pct: 75
        },
        hurtOther: 6,
        cost: 2,
        pair: "対：全員の運命"
      },
      {
        id: "k276",
        name: "全員の運命",
        a: 55,
        g: 0,
        text: "全員の体力－5。攻撃55。60％で当たる",
        gamble: {
          pct: 60
        },
        hurtAll: 5,
        once: true,
        cost: 3,
        pair: "対：仲間の命を賭ける"
      },
      {
        id: "k277",
        name: "命の天秤",
        a: 0,
        g: 0,
        text: "体力－6。成功率＋20％",
        hurt: 6,
        luck: 20,
        cost: 2
      },
      {
        id: "k278",
        name: "背水の陣",
        a: 12,
        g: 0,
        text: "攻撃12。50％で当たる。体力が半分以下なら80％",
        gamble: {
          pct: 50
        },
        lowPct: 80,
        cost: 2
      },
      {
        id: "k279",
        name: "勝てば倍",
        a: 20,
        g: 0,
        text: "体力－5。攻撃20。50％で当たる。当たれば次の攻撃が2倍",
        gamble: {
          pct: 50
        },
        hurt: 5,
        onHit: {
          nextMult: 2
        },
        once: true,
        cost: 2
      },
      {
        id: "k280",
        name: "運命の逆転",
        a: 90,
        g: 0,
        text: "体力が1になる。攻撃90。55％で当たる",
        gamble: {
          pct: 55
        },
        hurtPct: 99,
        once: true,
        cost: 3,
        pair: "対：死中に活"
      },
      {
        id: "k281",
        name: "死中に活",
        a: 25,
        g: 0,
        text: "体力が10以下のときだけ、攻撃25。90％で当たる",
        gamble: {
          pct: 90
        },
        hpMax: 10,
        cost: 1,
        pair: "対：運命の逆転"
      },
      {
        id: "k282",
        name: "破れかぶれ",
        a: 7,
        g: 0,
        text: "体力－3。攻撃7を3回。それぞれ60％",
        hits: 3,
        gamble: {
          pct: 60
        },
        hurt: 3,
        cost: 1
      },
      {
        id: "k283",
        name: "天運の一閃",
        a: 80,
        g: 0,
        text: "攻撃80。60％で当たる",
        gamble: {
          pct: 60
        },
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k284",
        name: "幸運の五連",
        a: 8,
        g: 0,
        text: "攻撃8を5回。それぞれ60％",
        hits: 5,
        gamble: {
          pct: 60
        },
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k285",
        name: "奇跡の道化",
        a: 0,
        g: 0,
        text: "成功率＋50％。1枚引く",
        luck: 50,
        draw: 1,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k286",
        name: "幸運の星",
        a: 0,
        g: 8,
        text: "守り8。強化：毎番、成功率＋10％",
        power: {
          luckEach: 10
        },
        once: true,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k287",
        name: "黄金の賭場",
        a: 20,
        g: 0,
        text: "攻撃20。70％で当たる。当たれば勝つとコイン＋40",
        gamble: {
          pct: 70
        },
        onHit: {
          coin: 40
        },
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k288",
        name: "賭場の女王",
        a: 0,
        g: 0,
        text: "ギャンブルマスで勝てる確率＋20％。強化：毎番、勝つとコイン＋5",
        gl: 20,
        power: {
          coinEach: 5
        },
        once: true,
        cost: 2,
        mergeOnly: true
      },
      {
        id: "k289",
        name: "全員の賭け",
        a: 90,
        g: 0,
        text: "全員の体力－8。攻撃90。80％で当たる",
        gamble: {
          pct: 80
        },
        hurtAll: 8,
        once: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k290",
        name: "起死回生",
        a: 120,
        g: 0,
        text: "体力が1になる。攻撃120。70％で当たる",
        gamble: {
          pct: 70
        },
        hurtPct: 99,
        once: true,
        cost: 3,
        mergeOnly: true
      },
      {
        id: "k291",
        name: "疾風の抜き",
        a: 4,
        g: 0,
        text: "攻撃4。1枚引く",
        by: "kiri",
        draw: 1,
        cost: 0
      },
      {
        id: "k292",
        name: "影走り",
        a: 0,
        g: 0,
        text: "2枚引く。次の攻撃＋3",
        by: "kiri",
        draw: 2,
        charge: 3,
        cost: 1
      },
      {
        id: "k293",
        name: "血の啜り込み",
        a: 3,
        g: 0,
        text: "攻撃3＋出血2×3。1枚引く",
        by: "zakuro",
        bleed: {
          dmg: 2,
          turns: 3
        },
        draw: 1,
        cost: 1
      },
      {
        id: "k294",
        name: "紅の導き",
        a: 0,
        g: 0,
        text: "攻撃カードを2枚引く",
        by: "zakuro",
        drawAttack: 2,
        cost: 1
      },
      {
        id: "k295",
        name: "痛みの先",
        a: 0,
        g: 0,
        text: "体力－2。3枚引く",
        by: "kanna",
        hurt: 2,
        draw: 3,
        cost: 1
      },
      {
        id: "k296",
        name: "鈍い目覚め",
        a: 5,
        g: 0,
        text: "体力－1。攻撃5。2枚引く",
        by: "kanna",
        hurt: 1,
        draw: 2,
        cost: 1
      },
      {
        id: "k297",
        name: "狂い咲き",
        a: 0,
        g: 0,
        text: "体力－3。攻撃カードを3枚引く",
        by: "zanku",
        hurt: 3,
        drawAttack: 3,
        cost: 1
      },
      {
        id: "k298",
        name: "暴走の昂ぶり",
        a: 6,
        g: 0,
        text: "攻撃6。2枚引く",
        by: "zanku",
        draw: 2,
        cost: 2
      },
      {
        id: "k299",
        name: "備えの構え",
        a: 0,
        g: 6,
        text: "守り6。1枚引く",
        by: "noa",
        draw: 1,
        cost: 1
      },
      {
        id: "k300",
        name: "重ね着",
        a: 0,
        g: 4,
        text: "守り4。2枚引く",
        by: "noa",
        draw: 2,
        cost: 1
      },
      {
        id: "k301",
        name: "反撃の算段",
        a: 0,
        g: 0,
        text: "反撃6。1枚引く",
        by: "dario",
        counter: 6,
        draw: 1,
        cost: 1
      },
      {
        id: "k302",
        name: "怒りの呼吸",
        a: 0,
        g: 0,
        text: "体力－2。反撃8。2枚引く",
        by: "dario",
        hurt: 2,
        counter: 8,
        draw: 2,
        cost: 1
      },
      {
        id: "k303",
        name: "皆の備え",
        a: 0,
        g: 3,
        text: "全員に守り3。1枚引く",
        by: "berta",
        guardAll: true,
        draw: 1,
        cost: 1
      },
      {
        id: "k304",
        name: "世話焼き",
        a: 0,
        g: 5,
        text: "守り5。ほかの全員に守り2。1枚引く",
        by: "berta",
        othersG: 2,
        draw: 1,
        cost: 1
      },
      {
        id: "k305",
        name: "軽い足取り",
        a: 0,
        g: 4,
        text: "守り4。2枚引く",
        by: "rei",
        draw: 2,
        cost: 1
      },
      {
        id: "k306",
        name: "羽織の翻り",
        a: 0,
        g: 0,
        text: "受け流し＋2枚引く",
        by: "rei",
        parry: true,
        draw: 2,
        cost: 2
      },
      {
        id: "k307",
        name: "情報収集",
        a: 0,
        g: 0,
        text: "2枚引く",
        by: "vio",
        draw: 2,
        cost: 1
      },
      {
        id: "k308",
        name: "戦況分析",
        a: 0,
        g: 0,
        text: "3枚引く",
        by: "vio",
        draw: 3,
        cost: 2
      },
      {
        id: "k309",
        name: "星の巡り",
        a: 0,
        g: 0,
        text: "2枚引く。次の攻撃＋3",
        by: "kuroe",
        draw: 2,
        charge: 3,
        cost: 1
      },
      {
        id: "k310",
        name: "水晶の覗き見",
        a: 0,
        g: 0,
        text: "エネルギー＋1・仲間にも＋1。1枚引く",
        by: "kuroe",
        energy: 1,
        giveEnergy: 1,
        draw: 1,
        cost: 1
      },
      {
        id: "k311",
        name: "薬の調合",
        a: 0,
        g: 0,
        text: "毒2。1枚引く",
        by: "yohan",
        poison: 2,
        draw: 1,
        cost: 1
      },
      {
        id: "k312",
        name: "試薬の閃き",
        a: 3,
        g: 0,
        text: "攻撃3。敵の攻撃が1回弱まる。1枚引く",
        by: "yohan",
        weak: 1,
        draw: 1,
        cost: 1
      },
      {
        id: "k313",
        name: "目配せ",
        a: 0,
        g: 0,
        text: "1枚引く。仲間の次の攻撃＋2",
        by: "tomoe",
        draw: 1,
        nextAtkOthers: 2,
        cost: 0
      },
      {
        id: "k314",
        name: "足並みそろえ",
        a: 4,
        g: 0,
        text: "攻撃4。1枚引く。この番、仲間が攻撃するたび追撃2",
        by: "tomoe",
        draw: 1,
        assist: 2,
        cost: 1
      },
      {
        id: "k315",
        name: "祈りの合間",
        a: 0,
        g: 0,
        text: "回復3。1枚引く",
        by: "yuno",
        heal: 3,
        draw: 1,
        cost: 1
      },
      {
        id: "k316",
        name: "心を落ち着けて",
        a: 0,
        g: 0,
        text: "全員に回復2。2枚引く",
        by: "yuno",
        healAll: 2,
        draw: 2,
        cost: 1
      },
      {
        id: "k317",
        name: "弔いの静けさ",
        a: 0,
        g: 4,
        text: "守り4。1枚引く",
        by: "carlo",
        draw: 1,
        cost: 1
      },
      {
        id: "k318",
        name: "魂の道標",
        a: 0,
        g: 0,
        text: "2枚引く。体力が減っていれば回復3",
        by: "carlo",
        draw: 2,
        healIfHurt: 3,
        cost: 1
      },
      {
        id: "k319",
        name: "森のささやき",
        a: 0,
        g: 3,
        text: "守り3。2枚引く",
        by: "marin",
        draw: 2,
        cost: 1
      },
      {
        id: "k320",
        name: "獣の勘",
        a: 0,
        g: 0,
        text: "1枚引く。召喚獣がいればエネルギー＋1",
        by: "marin",
        draw: 1,
        summonEnergy: 1,
        cost: 0
      },
      {
        id: "k321",
        name: "苦い知恵",
        a: 0,
        g: 0,
        text: "回復4の力が敵へのダメージ4になる。1枚引く",
        by: "nero",
        revHeal: 4,
        draw: 1,
        cost: 1
      },
      {
        id: "k322",
        name: "呪いの囁き",
        a: 3,
        g: 0,
        text: "攻撃3＋毒2。1枚引く",
        by: "nero",
        poison: 2,
        draw: 1,
        cost: 1
      },
      {
        id: "k323",
        name: "ツキの引き",
        a: 0,
        g: 0,
        text: "2枚引く。成功率＋5％",
        by: "jack",
        draw: 2,
        luck: 5,
        cost: 1
      },
      {
        id: "k324",
        name: "賭けの手札",
        a: 8,
        g: 0,
        text: "攻撃8。60％で当たる。当たれば2枚引く",
        by: "jack",
        gamble: {
          pct: 60
        },
        onHit: {
          draw: 2
        },
        cost: 1
      },
      {
        id: "k325",
        name: "道化の種明かし",
        a: 0,
        g: 0,
        text: "1枚引く。成功率＋8％",
        by: "tobi",
        draw: 1,
        luck: 8,
        cost: 0
      },
      {
        id: "k326",
        name: "笑いの渦",
        a: 0,
        g: 4,
        text: "守り4。成功率＋5％。1枚引く",
        by: "tobi",
        draw: 1,
        luck: 5,
        cost: 1
      },
      {
        id: "k327",
        name: "小銭の勘定",
        a: 0,
        g: 0,
        text: "1枚引く。勝つとコイン＋3",
        by: "lotta",
        draw: 1,
        coin: 3,
        cost: 0
      },
      {
        id: "k328",
        name: "金の匂い",
        a: 0,
        g: 0,
        text: "2枚引く。勝つとコイン＋2",
        by: "lotta",
        draw: 2,
        coin: 2,
        cost: 1
      },
      {
        id: "k329",
        name: "静かな思案",
        a: 0,
        g: 0,
        text: "体力－2。2枚引く",
        by: "noel",
        hurt: 2,
        draw: 2,
        cost: 1
      },
      {
        id: "k330",
        name: "運命の読み",
        a: 0,
        g: 0,
        text: "体力－2。成功率＋10％。1枚引く",
        by: "noel",
        hurt: 2,
        luck: 10,
        draw: 1,
        cost: 1
      }
    ],
    status: {
      weakPercent: 70
    },
    rarity: {
      _note: "強いカードほどレア（仮）。コスト3＝超レア（3）、コスト2か1戦1回のカード＝レア（2）、それ以外＝通常（1）。報酬・商人に出る重みは、通常:レア:超レア＝100:40:10",
      names: [
        "通常",
        "レア",
        "超レア"
      ],
      weights: [
        100,
        40,
        10
      ]
    }
  };

  // data/floors.json
  var floors_default = {
    bossHpScale: {
      base: 0.7,
      perPlayer: 0.15
    },
    floors: [
      {
        boss: {
          max: 95,
          name: "迷宮の顎",
          pat: [
            [
              14,
              "one"
            ],
            [
              14,
              "one"
            ],
            [
              9,
              "all"
            ]
          ]
        },
        cardScale: 1,
        name: "1階",
        solo: {
          max: 26,
          name: "小鬼",
          pat: [
            [
              7,
              "self"
            ],
            [
              7,
              "self"
            ],
            [
              11,
              "self"
            ]
          ]
        }
      },
      {
        boss: {
          max: 150,
          name: "迷宮の顎",
          pat: [
            [
              16,
              "one"
            ],
            [
              16,
              "one"
            ],
            [
              11,
              "all"
            ]
          ]
        },
        cardScale: 1.4,
        name: "2階",
        solo: {
          max: 36,
          name: "小鬼",
          pat: [
            [
              9,
              "self"
            ],
            [
              9,
              "self"
            ],
            [
              14,
              "self"
            ]
          ]
        }
      },
      {
        boss: {
          max: 240,
          name: "迷宮の顎",
          pat: [
            [
              18,
              "one"
            ],
            [
              18,
              "one"
            ],
            [
              13,
              "all"
            ]
          ]
        },
        cardScale: 1.8,
        name: "3階",
        solo: {
          max: 48,
          name: "小鬼",
          pat: [
            [
              11,
              "self"
            ],
            [
              11,
              "self"
            ],
            [
              17,
              "self"
            ]
          ]
        }
      }
    ],
    map: {
      boxByPlayers: {
        "2": [
          8,
          6
        ],
        "3": [
          9,
          7
        ],
        "4": [
          9,
          7
        ]
      },
      grow: {
        loopPercent: 15,
        newestBias: 60
      },
      shopMax: 3,
      shopMin: 1,
      sizeByPlayers: {
        "2": 24,
        "3": 30,
        "4": 30
      },
      tileRatio: {
        chest: 7,
        empty: 8,
        fight: 11,
        mystery: 3,
        rest: 6,
        trap: 3
      }
    },
    player: {
      energy: 3,
      floorHeal: 12,
      hand: 5,
      heal: 12,
      hp: 40,
      mergeCost: 1,
      mergeRate: 1.25,
      trap: 5
    }
  };

  // src/core/cards.ts
  var CARD_DEFS = cards_default.cards;
  var RARITY_NAMES = cards_default.rarity.names;
  var RARITY_WEIGHTS = cards_default.rarity.weights;

  // src/core/map.ts
  var MAP = floors_default.map;

  // src/core/battle.ts
  var P = floors_default.player;

  // src/core/floor.ts
  var tileAt = (fs, x, y) => fs.map.tiles[y]?.[x];
  function visible(fs, x, y) {
    const t = tileAt(fs, x, y);
    return t && (t.seen || t.type === "rest") ? t.type : "fog";
  }
  function shown(fs, x, y) {
    const t = tileAt(fs, x, y);
    if (!t || t.type === "wall") return false;
    if (t.seen || t.type === "rest") return true;
    return fs.players.some((p) => {
      const q = fs.pos[p];
      return Math.abs(q[0] - x) + Math.abs(q[1] - y) === 1;
    });
  }

  // data/characters.json
  var characters_default = {
    _note: "キャラ10体（名前・役割・最初から使えるか）は、ユーザーの決定（Issue #37）。専用カードの分け方は仮の案で、ユーザーが「この分け方でいく」と選んだもの。cards は、その役割の専用カードの id（data/cards.json）。exclusivePercent は、宝箱・ご褒美・商人に出るカードのうち、専用カードになる割合（％）。残りは、共通（役割に関係ないふつうのカード）。 noGuard＝その役割のキャラには、守りだけのふつうのカードは出ない（ユーザー：攻めは、ガードを捨てて攻撃特化。連続攻撃・出血・捨て身・狂乱・自傷攻撃・手札の攻撃カードが多いほど強くなる、が特徴） キャラの人数は、攻めが4体、ほかの役割は3体の予定（まだ入っていないキャラがいる）。trait・look は設定の文章（仮）。start＝はじめから使える",
    exclusivePercent: 60,
    roles: {
      attack: {
        name: "Slayer",
        cards: [
          "k1",
          "k2",
          "k15",
          "k16",
          "k17",
          "k21",
          "k22",
          "k23",
          "k24",
          "k25",
          "k53",
          "k54",
          "k55",
          "k56",
          "k57",
          "k58",
          "k59",
          "k60",
          "k61",
          "k62",
          "k63",
          "k64",
          "k65",
          "k66",
          "k67",
          "k68",
          "k69",
          "k70",
          "k71",
          "k72",
          "k73",
          "k74",
          "k75",
          "k76",
          "k77",
          "k78",
          "k79",
          "k80",
          "k81",
          "k82",
          "k83",
          "k87",
          "k88",
          "k89",
          "k90",
          "k91",
          "k92",
          "k93",
          "k94",
          "k95",
          "k291",
          "k292",
          "k293",
          "k294",
          "k295",
          "k296",
          "k297",
          "k298"
        ],
        noGuard: true,
        ja: "攻め"
      },
      defense: {
        name: "Guardian",
        cards: [
          "k11",
          "k12",
          "k18",
          "k3",
          "k4",
          "k19",
          "k26",
          "k27",
          "k28",
          "k29",
          "k30",
          "k101",
          "k102",
          "k103",
          "k104",
          "k105",
          "k106",
          "k107",
          "k108",
          "k109",
          "k110",
          "k111",
          "k112",
          "k113",
          "k114",
          "k115",
          "k116",
          "k117",
          "k118",
          "k119",
          "k120",
          "k121",
          "k122",
          "k123",
          "k124",
          "k125",
          "k126",
          "k127",
          "k128",
          "k129",
          "k130",
          "k131",
          "k132",
          "k133",
          "k134",
          "k135",
          "k136",
          "k137",
          "k138",
          "k139",
          "k299",
          "k300",
          "k301",
          "k302",
          "k303",
          "k304",
          "k305",
          "k306"
        ],
        ja: "守り"
      },
      support: {
        name: "Tactician",
        cards: [
          "k7",
          "k8",
          "k9",
          "k10",
          "k20",
          "k31",
          "k32",
          "k33",
          "k34",
          "k35",
          "k36",
          "k37",
          "k38",
          "k140",
          "k141",
          "k142",
          "k143",
          "k144",
          "k145",
          "k146",
          "k147",
          "k148",
          "k149",
          "k150",
          "k151",
          "k152",
          "k153",
          "k154",
          "k155",
          "k156",
          "k157",
          "k158",
          "k159",
          "k160",
          "k161",
          "k162",
          "k163",
          "k164",
          "k165",
          "k166",
          "k167",
          "k168",
          "k169",
          "k170",
          "k171",
          "k172",
          "k173",
          "k174",
          "k175",
          "k176",
          "k307",
          "k308",
          "k309",
          "k310",
          "k311",
          "k312",
          "k313",
          "k314"
        ],
        ja: "補助"
      },
      heal: {
        name: "Cleric",
        cards: [
          "k5",
          "k6",
          "k39",
          "k40",
          "k41",
          "k42",
          "k43",
          "k44",
          "k185",
          "k186",
          "k187",
          "k188",
          "k189",
          "k190",
          "k191",
          "k192",
          "k193",
          "k194",
          "k195",
          "k196",
          "k197",
          "k198",
          "k199",
          "k200",
          "k201",
          "k202",
          "k203",
          "k204",
          "k205",
          "k206",
          "k207",
          "k208",
          "k209",
          "k210",
          "k211",
          "k212",
          "k213",
          "k214",
          "k215",
          "k216",
          "k217",
          "k218",
          "k219",
          "k220",
          "k221",
          "k222",
          "k223",
          "k224",
          "k225",
          "k226",
          "k315",
          "k316",
          "k317",
          "k318",
          "k319",
          "k320",
          "k321",
          "k322"
        ],
        ja: "回復"
      },
      luck: {
        name: "Wildcard",
        cards: [
          "k13",
          "k14",
          "k45",
          "k46",
          "k47",
          "k48",
          "k49",
          "k50",
          "k51",
          "k52",
          "k243",
          "k244",
          "k245",
          "k246",
          "k247",
          "k248",
          "k249",
          "k250",
          "k251",
          "k252",
          "k253",
          "k254",
          "k255",
          "k256",
          "k257",
          "k258",
          "k259",
          "k260",
          "k261",
          "k262",
          "k263",
          "k264",
          "k265",
          "k266",
          "k267",
          "k268",
          "k269",
          "k270",
          "k271",
          "k272",
          "k273",
          "k274",
          "k275",
          "k276",
          "k277",
          "k278",
          "k279",
          "k280",
          "k281",
          "k282",
          "k323",
          "k324",
          "k325",
          "k326",
          "k327",
          "k328",
          "k329",
          "k330"
        ],
        ja: "運まかせ"
      }
    },
    characters: [
      {
        id: "kiri",
        name: "キリ",
        role: "attack",
        start: true,
        trait: "連続攻撃：無口な忍。気配を消す",
        look: "黒装束に灰色の覆面。小刀を何本も腰に差している。",
        story: "元・灯火隊の斥候。ノアの幼なじみで、いまもノアを「隊長」と呼ぶ。気配を消すのが得意で、7年前の撤退では、先に出口を探して隊を導いた。",
        ties: "ノア（幼なじみ）／ザクロ（元ライバル）／トモエ（姉）"
      },
      {
        id: "zakuro",
        name: "ザクロ",
        role: "attack",
        start: false,
        trait: "出血：陽気で毒舌。人の傷を見て笑う",
        look: "ぎざぎざの鎌を担いだ青年。耳飾りと赤紫の羽織。口の端が上がっている。",
        story: "傭兵団の出身。灯火隊とは敵として戦った。陽気に毒を吐くが、仕事は静かで確実。キリとは、かつて互いの腕を認め合ったライバル。",
        ties: "キリ（元ライバル）／レイ（元・傭兵団の仲間）",
        unlock: "キリを使って、敵を合計50体倒す"
      },
      {
        id: "kanna",
        name: "カンナ",
        role: "attack",
        start: false,
        trait: "自傷：痛みを感じない。表情が動かない",
        look: "全身に包帯を巻いた少女。短い白髪。重そうな刀を引きずっている。表情が動かない。",
        story: "迷宮で倒れていたところを、ザンクに助けられた少女。迷宮の呪いで、痛みを感じない。ザンクの行方を探して、迷宮を歩いている。",
        ties: "ザンク（恩人）／ユノ（手当てをしてくれた人）",
        unlock: "体力を減らすカードを、合計30回使う"
      },
      {
        id: "zanku",
        name: "ザンク",
        role: "attack",
        start: false,
        trait: "狂乱：無口で不器用。斬ることしか知らない",
        look: "大きな剣を背負った戦士。ぼさぼさの髪と、傷だらけの腕。赤茶の外套。",
        story: "元・灯火隊の突撃兵。7年前の撤退で、皆を逃がすために1人で敵を引き受けた（と思われている）。その後の消息は、誰も知らない。",
        ties: "カンナ（助けた少女）／ユノ（最後に見送った人）",
        unlock: "カンナを使って、3階に着く"
      },
      {
        id: "noa",
        name: "ノア",
        role: "defense",
        start: true,
        trait: "高い守り・体力増強：頼れる兄貴分。仲間が最優先",
        look: "体より大きな盾を持つ大柄な男。青い鎧。頼れる雰囲気。",
        story: "元・灯火隊の隊長。撤退の日、全員を逃がすために盾を構え続けた。置いてきた仲間への後悔を、今も抱えている。",
        ties: "キリ（幼なじみ）／ダリオ（兄弟子）／ユノ（部下）"
      },
      {
        id: "dario",
        name: "ダリオ",
        role: "defense",
        start: false,
        trait: "反撃：短気。殴られると倍にして返す",
        look: "角のついた兜と赤い盾。眉間にしわ。朱色の鎧。",
        story: "盾の師匠の息子で、ノアの兄弟子。短気だが、一度受けた攻撃は必ず返す。ノアとは、今も反りが合わない。",
        ties: "ノア（弟弟子）",
        unlock: "ノアを使って、1階のボスを倒す"
      },
      {
        id: "berta",
        name: "ベルタ",
        role: "defense",
        start: false,
        trait: "かばう・全体防御：面倒見がいい世話焼き。心配性",
        look: "丸い兜をかぶった中年の騎士。槍と、小さめの盾。やさしい目。",
        story: "元・騎士。灯火隊の炊事を手伝っていた。ユノを娘のように世話し、今も彼女の体を気づかっている。",
        ties: "ユノ（娘のような存在）",
        unlock: "ユノを使って、一度も倒れずに1階をクリアする"
      },
      {
        id: "rei",
        name: "レイ",
        role: "defense",
        start: false,
        trait: "受け流し：つかめない。敵がいつも空振りする",
        look: "揺れる橙と白の羽織。結んだ髪。盾は持たず、手ぶらで立つ。",
        story: "ザクロの傭兵団にいた剣士。敵の攻撃を流して、受けない戦い方を身につけた。ザクロの背中を、よく知っている。",
        ties: "ザクロ（元・傭兵団の仲間）",
        unlock: "受け流しのカードを、合計30回使う"
      },
      {
        id: "vio",
        name: "ヴィオ",
        role: "support",
        start: true,
        trait: "バフ付与：落ち着いた指揮官。作戦を立てる",
        look: "眼鏡と羽根つき帽子。大きな地図を抱えている。藍色のコート。",
        story: "元・灯火隊の参謀。作戦の失敗に責任を感じ、隊が解散してからも、迷宮の地図を描き続けている。",
        ties: "クロエ（失敗を予知した占い師）／ノア（隊長）"
      },
      {
        id: "kuroe",
        name: "クロエ",
        role: "support",
        start: false,
        trait: "ためる＋エネルギー付与：ゆったりした占い師。時を読む",
        look: "長い紫のローブとフード。手のひらの水晶玉。ゆったりした表情。",
        story: "迷宮で暮らす占い師。ヴィオの作戦が失敗する日を、予知していた。伝えられなかったことを、今も悔やんでいる。",
        ties: "ヴィオ（作戦が失敗する日を予知）",
        unlock: "ヴィオを使って、ボスを倒す"
      },
      {
        id: "yohan",
        name: "ヨハン",
        role: "support",
        start: false,
        trait: "状態異常：皮肉屋の薬売り。毒にくわしい",
        look: "腰の袋に針と小瓶がいっぱい。細い目。紫の外套。",
        story: "薬売り。カルロとは、昔の商売敵。死者を蘇らせる薬があると聞いて、迷宮に来た。",
        ties: "カルロ（昔の商売敵）／ネロ（薬のことで話が合う）",
        unlock: "毒・弱体を、合計30回付ける"
      },
      {
        id: "tomoe",
        name: "トモエ",
        role: "support",
        start: false,
        trait: "アシスト：落ち着いた剣士。静かに横に立つ",
        look: "長い髪を束ねた女剣士。細い剣。白い羽織。",
        story: "元・灯火隊の剣士。撤退の前に、ある理由で隊を離れた。キリの姉。今は、静かに誰かの横に立って戦う。",
        ties: "キリ（弟）／ノア（元の隊長）",
        unlock: "キリを使って、2階に着く"
      },
      {
        id: "yuno",
        name: "ユノ",
        role: "heal",
        start: true,
        trait: "回復（単体・全体。回復でバフ）：優しくてまじめ。ちょっと泣き虫",
        look: "白いローブ。杖を持つ若い僧。目が少し赤い。",
        story: "元・灯火隊の衛生兵。泣き虫だが、全員の手当てをした。ザンクを最後に見たのは彼女。ネロの師匠でもある。",
        ties: "ノア（隊長）／カルロ（対の存在）／ネロ（弟弟子）／ベルタ（母のよう）"
      },
      {
        id: "carlo",
        name: "カルロ",
        role: "heal",
        start: false,
        trait: "蘇生：無口な墓守。どんな人も忘れない",
        look: "黒い外套とフード。片手にランタン、もう片手にシャベル。無口。",
        story: "元・灯火隊の墓守。倒れた仲間を弔い続けた。ユノの手当てと、カルロの弔いは、いつも対になっていた。",
        ties: "ユノ（対）／ヨハン（昔の商売敵）",
        unlock: "休憩所に、合計15回立ち寄る"
      },
      {
        id: "marin",
        name: "マリン",
        role: "heal",
        start: false,
        trait: "召喚獣：笛吹きの少女。ゆったりした口調",
        look: "木の笛。風になびく長い青緑の布。素足。",
        story: "迷宮の獣に育てられた少女。ユノに助けられてから、笛で獣を呼べるようになった。ゆったり話す。",
        ties: "ユノ（命の恩人）",
        unlock: "ユノを使って、休憩所で回復を合計20回する"
      },
      {
        id: "nero",
        name: "ネロ",
        role: "heal",
        start: false,
        trait: "反転回復（回復するとダメージ）：口の悪い少年。呪いの本を持つ",
        look: "黒い呪いの本と短い杖。黒い服。ふてくされた顔。",
        story: "元・神殿の見習いで、ユノの弟弟子。回復の魔法が反転する呪いを受け、癒すはずの力が敵を傷つける。口が悪いのは、照れ隠し。",
        ties: "ユノ（姉弟子）／ヨハン（薬の話相手）",
        unlock: "ユノを使って、回復カードを合計50回使う"
      },
      {
        id: "jack",
        name: "ジャック",
        role: "luck",
        start: true,
        trait: "確率の一撃：陽気な男。勝っても負けても笑う",
        look: "派手な緑のコートと帽子。羽根飾り。いつも笑っている。",
        story: "元・灯火隊の補給係。賭けで隊の資金を稼いだ。陽気な男だが、あの撤退の日だけは賭けに負けた。トビとは旅芸人時代の相棒。",
        ties: "トビ（旅芸人の相棒）／ロッタ（借金の相手）／ノエル（昔の賭けの相手の子）"
      },
      {
        id: "tobi",
        name: "トビ",
        role: "luck",
        start: false,
        trait: "成功率アップ：ひょうきんな道化。何でも笑いに変える",
        look: "赤い鼻と、2つの角の道化帽。赤と白の衣装。",
        story: "旅の道化師。ジャックの旅芸人時代の相方。何でも笑いに変えて、迷宮の暗さをやわらげる。",
        ties: "ジャック（旅芸人の相棒）",
        unlock: "ジャックを使って、運まかせを合計30回成功させる"
      },
      {
        id: "lotta",
        name: "ロッタ",
        role: "luck",
        start: false,
        trait: "コイン獲得＋ギャンブルマス強化：金好きな少女。「貯めて、増やして」",
        look: "2つ結びの髪。小さな金色の財布を握っている。",
        story: "ジャックとの賭けに負けて、借金を抱えた少女。「貯めて、増やして」が口ぐせ。迷宮で稼ぐために来た。",
        ties: "ジャック（借金の相手）",
        unlock: "宝箱を、合計15個開ける"
      },
      {
        id: "noel",
        name: "ノエル",
        role: "luck",
        start: false,
        trait: "大博打（自分と仲間の体力を賭ける）：おとなしい少年。勝負になると豹変する",
        look: "眼鏡と大きなマフラー。灰青の上着。勝負になると目つきが変わる。",
        story: "おとなしい少年。ジャックが昔、賭けで負けた相手の子。勝負になると豹変する。父の無念を、まだ誰にも話していない。",
        ties: "ジャック（父の賭けの相手）",
        unlock: "ジャックを使って、体力を賭けて勝つのを10回する"
      }
    ]
  };

  // src/core/characters.ts
  var CHARACTERS = characters_default.characters;
  var EXCLUSIVE_PERCENT = characters_default.exclusivePercent;

  // data/relics.json
  var relics_default = {
    _note: "仮の見本。種類・効果・値段は、カードと一緒に決める。owner が null のものは共通。キャラ専用は、キャラができてから足す（Issue #36 #37）。",
    relics: [
      {
        id: "r1",
        name: "古い護符",
        price: 30,
        owner: null,
        effect: "startBlock",
        amount: 5,
        text: "戦闘のはじめに、守りが5ある"
      },
      {
        id: "r2",
        name: "鋭い目",
        price: 36,
        owner: null,
        effect: "atkPlus",
        amount: 1,
        text: "攻撃のダメージが、いつも＋1される"
      },
      {
        id: "r3",
        name: "金の指輪",
        price: 28,
        owner: null,
        effect: "winCoin",
        amount: 5,
        text: "戦いに勝つたび、コインが5多くもらえる"
      },
      {
        id: "r4",
        name: "薬草の袋",
        price: 26,
        owner: null,
        effect: "restPlus",
        amount: 6,
        text: "休憩での回復が、6多くなる"
      },
      {
        id: "r5",
        name: "拾い屋の袋",
        price: 24,
        owner: null,
        effect: "chestCoin",
        amount: 6,
        text: "宝箱を開けるたび、コインが6もらえる"
      },
      {
        id: "r6",
        name: "商人の友",
        price: 34,
        owner: null,
        effect: "shopDiscount",
        amount: 10,
        text: "商人での買い物が、1割安くなる"
      },
      {
        id: "r7",
        name: "戦士の腕輪",
        price: 30,
        owner: null,
        effect: "defPlus",
        amount: 1,
        text: "守りが、いつも＋1される"
      },
      {
        id: "r8",
        name: "追い風の羽",
        price: 28,
        owner: null,
        effect: "firstEnergy",
        amount: 1,
        text: "戦闘の最初の番だけ、エネルギーが＋1"
      },
      {
        id: "r9",
        name: "傷薬の瓶",
        price: 26,
        owner: null,
        effect: "winHeal",
        amount: 3,
        text: "戦いに勝つたび、体力が3回復する"
      },
      {
        id: "r10",
        name: "幸運の硬貨",
        price: 22,
        owner: null,
        effect: "trapHalf",
        amount: 50,
        text: "罠で受けるダメージが、半分になる"
      },
      {
        id: "r11",
        name: "砂時計の欠片",
        price: 32,
        owner: null,
        effect: "noDot",
        amount: 1,
        text: "階が長引いても、継続ダメージを受けない（敵は強くなる）"
      }
    ]
  };

  // src/core/relic.ts
  var RELICS = relics_default.relics;

  // data/gear.json
  var gear_default = {
    _note: "仮の見本。種類・効果・値段は、カードと一緒に決める（docs/shared-decisions.md「通貨と商人」）。武器は攻撃のダメージに＋、防具は守りに＋。",
    itemMax: 3,
    sellPercent: 50,
    weapons: [
      {
        id: "w1",
        name: "鉄の剣",
        bonus: 2,
        price: 20
      },
      {
        id: "w2",
        name: "鋼の剣",
        bonus: 4,
        price: 40
      },
      {
        id: "w3",
        name: "古びた短剣",
        bonus: 1,
        price: 10
      }
    ],
    armors: [
      {
        id: "a1",
        name: "革の鎧",
        bonus: 2,
        price: 20
      },
      {
        id: "a2",
        name: "鋼の鎧",
        bonus: 4,
        price: 40
      },
      {
        id: "a3",
        name: "木の盾",
        bonus: 1,
        price: 10
      }
    ],
    items: [
      {
        id: "i1",
        name: "回復薬",
        price: 10,
        text: "戦闘中に、自分の体力を15回復する",
        use: "healSelf",
        amount: 15
      },
      {
        id: "m1",
        name: "風の靴",
        price: 16,
        use: "move",
        range: 3,
        group: "solo",
        text: "3マス以内の、見えているマスへ一気に移動する"
      },
      {
        id: "m6",
        name: "疾風の靴",
        price: 30,
        use: "move",
        range: 5,
        group: "solo",
        text: "5マス以内の、見えているマスへ一気に移動する"
      },
      {
        id: "m7",
        name: "跳躍の羽",
        price: 18,
        use: "jump",
        group: "solo",
        text: "上下左右に、ちょうど2マス先へ跳ぶ（間が壁でもよい）"
      },
      {
        id: "m8",
        name: "道しるべの石",
        price: 24,
        use: "warpSeen",
        group: "solo",
        text: "来たことのあるマスへ、どこでも一瞬で移動する"
      },
      {
        id: "m3",
        name: "集いの笛",
        price: 20,
        use: "gatherAll",
        group: "multi",
        text: "全員を、自分のマスに呼ぶ"
      },
      {
        id: "m4",
        name: "呼び鈴",
        price: 14,
        use: "gatherOne",
        group: "multi",
        text: "指名した仲間1人を、自分のマスに呼ぶ"
      },
      {
        id: "m5",
        name: "入れ替えの札",
        price: 14,
        use: "swap",
        group: "multi",
        text: "指名した仲間と、マスを入れ替える"
      },
      {
        id: "m9",
        name: "癒しの鈴",
        price: 16,
        use: "healOne",
        amount: 12,
        group: "multi",
        text: "指名した仲間の体力を12回復する（倒れている仲間は起こせない）"
      },
      {
        id: "m10",
        name: "癒しの鐘",
        price: 22,
        use: "healAll",
        amount: 6,
        group: "multi",
        text: "全員（自分を含む）の体力を6回復する（倒れている人は、そのまま）"
      },
      {
        id: "m11",
        name: "分け合いの袋",
        price: 8,
        use: "giveCoin",
        amount: 10,
        group: "multi",
        text: "指名した仲間に、コインを10渡す"
      },
      {
        id: "m12",
        name: "道連れの靴",
        price: 26,
        use: "moveWith",
        range: 3,
        group: "multi",
        text: "指名した仲間と2人で、3マス以内の見えているマスへ一気に移動する"
      },
      {
        id: "b1",
        name: "力の薬",
        price: 14,
        use: "buffAtk",
        amount: 3,
        text: "その戦いの間、攻撃のダメージが＋3される（強化）"
      },
      {
        id: "b2",
        name: "鉄の薬",
        price: 14,
        use: "buffDef",
        amount: 3,
        text: "その戦いの間、守りが＋3される（強化）"
      },
      {
        id: "b3",
        name: "火炎びん",
        price: 12,
        use: "hitEnemy",
        amount: 12,
        text: "敵に12ダメージを与える（ダメージ）"
      },
      {
        id: "b4",
        name: "ひらめきの粉",
        price: 16,
        use: "energy",
        amount: 2,
        text: "この番、エネルギーが＋2される（特殊）"
      }
    ]
  };

  // src/core/gear.ts
  var ITEM_MAX = gear_default.itemMax;
  var TABLE = { weapon: gear_default.weapons, armor: gear_default.armors, item: gear_default.items };

  // src/core/run.ts
  var P2 = floors_default.player;
  var MAX_FLOOR = floors_default.floors.length;

  // data/events.json
  var events_default = {
    _note: "？イベントのマスで起きる出来事。この表に1件足すだけで、新しいイベントが増える（名前・文章・数値は仮）。solo:false は、仲間がいるときだけ出る。floors を書くと、その階にだけ出る。 cursedChestPercent は、宝箱のマスが「呪いの宝箱」（id が e4 のイベント）に変わる割合（％）。祠（e2）は、ユーザーが選ばなかったので外してある（必要なら、表に戻せる）。",
    _steps: "steps の種類：hp（体力を増減。0には落ちない）／coin（コインを増減）／card（ご褒美のカードを1枚）／upgrade（カード1枚を強くする）／relic（持っていないレリックを1つ）／item（アイテムを1つ。持ちきれないときは無し）／chance（確率％で then、外れたら else）／msg（文章だけ）。choice の need.coin は、必要なコイン（払う分は steps で coin のマイナスにする）",
    events: [
      {
        id: "e1",
        name: "泉",
        text: "澄んだ泉がわいている。",
        solo: true,
        choices: [
          {
            label: "飲む（体力＋8）",
            steps: [
              {
                hp: 8
              },
              {
                msg: "体が軽くなった。"
              }
            ]
          },
          {
            label: "水をくむ（カード1枚が強くなる）",
            steps: [
              {
                upgrade: 1
              }
            ]
          }
        ]
      },
      {
        id: "e3",
        name: "謎の人",
        text: "ほら穴から、フードの人が声をかけてきた。",
        solo: true,
        choices: [
          {
            label: "話を聞く（カード1枚）",
            steps: [
              {
                card: 1
              }
            ]
          },
          {
            label: "手伝う（体力－6、コイン＋20）",
            steps: [
              {
                hp: -6
              },
              {
                coin: 20
              }
            ]
          },
          {
            label: "無視する",
            steps: [
              {
                msg: "知らんぷりして通り過ぎた。"
              }
            ]
          }
        ]
      },
      {
        id: "e4",
        name: "呪いの宝箱",
        text: "黒くよどんだ宝箱がある。開けると、よくないことが起きそうだ。",
        solo: true,
        choices: [
          {
            label: "開ける（体力－8、カード1枚）",
            steps: [
              {
                hp: -8
              },
              {
                card: 1
              }
            ]
          },
          {
            label: "開けない",
            steps: [
              {
                msg: "見なかったことにした。"
              }
            ]
          }
        ]
      },
      {
        id: "e5",
        name: "賭け",
        text: "旅人が、さいころ勝負をもちかけてきた。",
        solo: true,
        choices: [
          {
            label: "10コインを賭ける（当たれば2倍）",
            need: {
              coin: 10
            },
            steps: [
              {
                chance: 50,
                then: [
                  {
                    coin: 10
                  },
                  {
                    msg: "大当たり！"
                  }
                ],
                else: [
                  {
                    coin: -10
                  },
                  {
                    msg: "はずれ…。"
                  }
                ]
              }
            ]
          },
          {
            label: "やめておく",
            steps: [
              {
                msg: "勝負は断った。"
              }
            ]
          }
        ]
      }
    ],
    cursedChestPercent: 20
  };

  // data/economy.json
  var economy_default = {
    _note: "仮の数値。通貨の名前・額・値段は、カードと一緒に決める（docs/shared-decisions.md「通貨と商人」）。",
    _cardPrice: "カードの値段＝（攻撃＋守り）×cardPriceRate。ただし cardPriceMin（通常・レア・超レア）より安くしない（変更前は最低なし。効果だけのカードが 0 コインだった）",
    currency: "コイン",
    income: { fightWin: [10, 14, 18], chest: [4, 6, 8], rest: [3, 4, 5], trap: [6, 8, 10] },
    shop: { cardsPerShop: 4, weaponsPerShop: 2, armorsPerShop: 2, itemsPerShop: 3, relicsPerShop: 2, cardPriceRate: 1.6, cardPriceMin: [12, 20, 32] }
  };

  // src/core/shop.ts
  var currencyName = economy_default.currency;

  // src/core/events.ts
  var CURSED_CHEST_PERCENT = events_default.cursedChestPercent ?? 0;
  var EVENTS = events_default.events;

  // src/client/mapshape.ts
  function seeded(...keys) {
    let h = 2166136261;
    for (const k of keys) h = Math.imul(h ^ Math.round(k) + 1013, 16777619);
    return () => {
      h = h + 1831565813 | 0;
      let t = Math.imul(h ^ h >>> 15, 1 | h);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var at = (pts, i) => pts[(i + pts.length) % pts.length];
  function closedPath(pts) {
    const mid = (i) => {
      const [ax, ay] = at(pts, i), [bx, by] = at(pts, i + 1);
      return ((ax + bx) / 2).toFixed(1) + " " + ((ay + by) / 2).toFixed(1);
    };
    let d = "M" + mid(-1);
    for (let i = 0; i < pts.length; i++) d += "Q" + at(pts, i)[0].toFixed(1) + " " + at(pts, i)[1].toFixed(1) + " " + mid(i);
    return d + "Z";
  }
  function closedPoints(pts, cut = 3) {
    return pts.flatMap((p, i) => {
      const a = at(pts, i - 1), b = at(pts, i + 1), s = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2], e = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2];
      return Array.from({ length: cut }, (_, k) => {
        const t = k / cut, u = 1 - t;
        return [u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]];
      });
    });
  }
  var HABITS = [
    { corners: 6, uneven: 0.14, tight: 0.36 },
    // 石の回廊：石を切り出した、角のある部屋
    { corners: 7, uneven: 0.19, tight: 0.1 },
    // あばらの通路：土を掘った、いびつな穴
    { corners: 8, uneven: 0.18, tight: 0 }
    // 心臓の間：ふくらんだ袋
  ];
  var habitOf = (floorIndex) => HABITS[Math.min(floorIndex, HABITS.length - 1)];
  function roomOutline(rand, cx, cy, r, floorIndex) {
    const h = habitOf(floorIndex), n = h.corners + Math.floor(rand() * 3) - 1;
    const turn = rand() * Math.PI * 2, wide = 1 + (rand() - 0.35) * 0.2, tall = 2.02 - wide;
    const base = Array.from({ length: n }, (_, i) => {
      const a = turn + (i + (rand() - 0.5) * 0.7) / n * Math.PI * 2, k = r * (1.09 + (rand() - 0.5) * 2 * h.uneven);
      return [cx + Math.cos(a) * k * wide, cy + Math.sin(a) * k * tall];
    });
    if (h.tight <= 0) return base;
    const out = [], s = (1 - h.tight) * 0.5;
    base.forEach((p, i) => {
      const q = at(base, i + 1);
      out.push(p, [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s], [q[0] - (q[0] - p[0]) * s, q[1] - (q[1] - p[1]) * s]);
    });
    return out;
  }
  function hallOutline(rand, a, b, hw, bend) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, off = (rand() - 0.5) * 2 * bend;
    const left = [], right = [], steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, c = Math.sin(t * Math.PI) * off, x = a[0] + dx * t + nx * c, y = a[1] + dy * t + ny * c;
      const l = hw * (0.88 + rand() * 0.34), r = hw * (0.88 + rand() * 0.34);
      left.push([x + nx * l, y + ny * l]);
      right.push([x - nx * r, y - ny * r]);
    }
    return [...right, ...left.reverse()];
  }
  var PLAN = { room: 0.36, fog: 0.33, hall: 0.13, stub: 0.74 };
  function mapShape(fs, floorIndex, gx, gy, ts) {
    const { w, h, tiles: tiles2 } = fs.map, spots = [], halls = [], drift = ts * 0.07;
    const center = (x, y) => {
      const r = seeded(floorIndex, x, y, 1);
      return [gx + (x + 0.5) * ts + (r() - 0.5) * 2 * drift, gy + (y + 0.5) * ts + (r() - 0.5) * 2 * drift];
    };
    const open = (x, y) => {
      const t = tiles2[y]?.[x];
      return t !== void 0 && t.type !== "wall";
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!shown(fs, x, y)) continue;
      const rand = seeded(floorIndex, x, y, 2), c = center(x, y), known = visible(fs, x, y) !== "fog", r = ts * (known ? PLAN.room : PLAN.fog);
      spots.push({ x, y, cx: c[0], cy: c[1], r, pts: roomOutline(rand, c[0], c[1], r, floorIndex), known });
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (!open(X, Y)) continue;
        const there = shown(fs, X, Y), hw = ts * PLAN.hall, turn = seeded(floorIndex, x + X, y + Y, 3);
        if (there && dx + dy > 0) halls.push({ a: c, b: center(X, Y), hw, pts: hallOutline(turn, c, center(X, Y), hw, ts * 0.07), open: false });
        else if (!there && tiles2[y]?.[x]?.seen) {
          const e = [c[0] + dx * ts * PLAN.stub, c[1] + dy * ts * PLAN.stub];
          halls.push({ a: c, b: e, hw, pts: hallOutline(turn, c, e, hw, ts * 0.05), open: true });
        }
      }
    }
    return { ts, spots, halls };
  }
  function wallDistance(s, x, y) {
    let d = Infinity;
    for (const p of s.spots) d = Math.min(d, Math.hypot(x - p.cx, y - p.cy) - p.r);
    for (const { a, b, hw } of s.halls) {
      const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      d = Math.min(d, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) - hw);
    }
    return d;
  }

  // src/client/mappen.ts
  var Pen = class _Pen {
    constructor(ctx2, ink, rand) {
      this.ctx = ctx2;
      this.ink = ink;
      this.rand = rand;
    }
    ctx;
    ink;
    rand;
    /** 点の間を、なめらかにつないで細かい点の並びにする */
    static smooth(pts, step = 3) {
      const out = [], n = pts.length;
      for (let i = 0; i < n - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
        const k = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
        for (let j = 0; j < k; j++) {
          const t = j / k, u = t * t, v = u * t, f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * v);
          out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
        }
      }
      if (n) out.push(pts[n - 1]);
      return out;
    }
    /** ペンの線。w＝太さ、a＝濃さ、gap＝途切れやすさ（0〜1）、taper＝両端を細くするか */
    line(pts, w = 1, a = 1, gap = 0.12, taper = true) {
      const { ctx: ctx2, rand } = this, p = _Pen.smooth(pts), n = p.length;
      if (n < 2) return;
      const f12 = 0.1 + rand() * 0.1, f2 = 0.37 + rand() * 0.2, h1 = rand() * 6.3, h2 = rand() * 6.3, shake = Math.min(0.8, 0.25 + w * 0.2);
      ctx2.strokeStyle = this.ink;
      ctx2.lineCap = "round";
      let skip = 0, prev = null;
      for (let i = 0; i < n; i++) {
        const q = p[i], x = q[0] + Math.sin(i * f12 + h1) * shake, y = q[1] + Math.cos(i * f12 * 1.3 + h2) * shake;
        if (skip > 0) {
          skip--;
          prev = null;
          continue;
        }
        if (prev) {
          const end = taper ? Math.min(1, 0.35 + Math.min(i, n - 1 - i) / Math.min(8, n / 2) * 0.65) : 1;
          ctx2.globalAlpha = a * (0.8 + 0.2 * Math.sin(i * f2 + h1));
          ctx2.lineWidth = Math.max(0.35, w * end * (0.85 + 0.35 * Math.sin(i * f2 + h2)));
          ctx2.beginPath();
          ctx2.moveTo(prev[0], prev[1]);
          ctx2.lineTo(x, y);
          ctx2.stroke();
        }
        prev = [x, y];
        if (rand() < gap * 0.12) skip = 1 + Math.floor(rand() * 2);
      }
      ctx2.globalAlpha = 1;
    }
    /** さっと払った短い線。1本ずつ太さと濃さは変えるが、途中では変えない（影の斜線のように何百本も引くものを、line で引くと重い） */
    flick(a, b, w, al, bend = 0) {
      const { ctx: ctx2, rand } = this, k = 0.75 + rand() * 0.5;
      ctx2.strokeStyle = this.ink;
      ctx2.lineCap = "round";
      ctx2.lineWidth = Math.max(0.35, w * k);
      ctx2.globalAlpha = al * (0.75 + rand() * 0.25);
      ctx2.beginPath();
      ctx2.moveTo(a[0], a[1]);
      if (bend) ctx2.quadraticCurveTo((a[0] + b[0]) / 2 + (rand() - 0.5) * bend, (a[1] + b[1]) / 2 + (rand() - 0.5) * bend, b[0], b[1]);
      else ctx2.lineTo(b[0], b[1]);
      ctx2.stroke();
      ctx2.globalAlpha = 1;
    }
    /** 閉じた形の輪郭 */
    outline(pts, w = 1, a = 1, gap = 0.1) {
      this.line([...pts, pts[0]], w, a, gap, false);
    }
    /** 形の中を塗る（うすい絵の具。縁に絵の具がたまって、少し濃くなる） */
    wash(pts, color, a) {
      const { ctx: ctx2 } = this, path = new Path2D(closedPath(pts));
      ctx2.save();
      ctx2.globalAlpha = a;
      ctx2.fillStyle = color;
      ctx2.fill(path);
      ctx2.clip(path);
      ctx2.strokeStyle = color;
      ctx2.lineWidth = 7;
      ctx2.globalAlpha = a * 0.55;
      ctx2.stroke(path);
      ctx2.restore();
    }
    /** 形の中に、影の斜線を引く。side を渡すと、その向きの側だけに引く（光の反対側だけを暗くする） */
    hatch(pts, angle, gap, w, a, side) {
      const { ctx: ctx2, rand } = this;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pts) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.hypot(x1 - x0, y1 - y0) / 2, dx = Math.cos(angle), dy = Math.sin(angle);
      ctx2.save();
      ctx2.clip(new Path2D(closedPath(pts)));
      for (let o = -half; o < half; o += gap * (0.75 + rand() * 0.5)) {
        const mx = cx - dy * o, my = cy + dx * o;
        if (side && (mx - cx) * side[0] + (my - cy) * side[1] < half * (rand() * 0.25)) continue;
        const s = half * (0.55 + rand() * 0.6), e = half * (0.55 + rand() * 0.6);
        const cut = rand() < 0.3 ? (rand() - 0.5) * half : null, al = a * (0.6 + rand() * 0.4), p = [mx - dx * s, my - dy * s], q = [mx + dx * e, my + dy * e];
        if (cut === null) this.flick(p, q, w, al, 3);
        else {
          this.flick(p, [mx + dx * (cut - 1.5), my + dy * (cut - 1.5)], w, al);
          this.flick([mx + dx * (cut + 1.5), my + dy * (cut + 1.5)], q, w, al);
        }
      }
      ctx2.restore();
    }
  };

  // src/client/skin.ts
  var SKIN = {
    paper: "#1e1a24",
    // 黒い紙（舞台の地）
    panel: "#2f2838",
    // パネル・カード置き場
    dark: "#14111a",
    // 霧・暗い枠の中・下の帯
    tile: "#3a3244",
    // 地図の床
    cardBg: "#2a2431",
    // カードの地
    ink: "#e8dcc0",
    // 線・枠
    text: "#efe6d0",
    // 文字
    sub: "#b9b0a0",
    // 補助の文字
    gold: "#ffb85c",
    // 自分・押せる・いまの番・合図
    goldBg: "#3a3020",
    // 自分の枠の中
    goldBg2: "#4a3a20",
    // 押すと進むボタンの地
    atk: "#c0605a",
    // 攻撃・敵の行動・危険
    atkBg: "#3a2a2a",
    // 敵の行動の枠の中
    def: "#5a88b8",
    // 守り・仲間
    mix: "#a88a3a",
    // 攻撃と守りの両方を持つカード
    enemy: "#5f8a70",
    // 小鬼の体
    boss: "#8a4a6a",
    // ボスの体
    cyan: "#7fe3ff",
    // 選んでいるカード・合成モード
    eyeWhite: "#ffffff",
    // 敵の目
    eyeDark: "#222222",
    // 敵の瞳
    onColor: "#ffffff",
    // 色つきの丸の中の文字
    fire: "#ff9d4d",
    // たき火
    wood: "#8a5a2a",
    // 宝箱の木
    woodLight: "#a8742f",
    // 宝箱のふた
    stone: "#8a8a96",
    // 罠の石
    stoneDark: "#4a4452",
    // 罠の土台
    heroFace: "#e8c9a0",
    // 自分のキャラの顔
    steel: "#c8ccd8",
    // 剣・盾のふち
    tileFight: "#4d3135",
    // 地図：戦闘のマス（赤みのある暗色）
    tileChest: "#4c3a22",
    // 地図：宝箱のマス（茶）
    tileRest: "#4d3a26",
    // 地図：休憩のマス（たき火のだいだい）
    tileTrap: "#3d3d4c",
    // 地図：罠のマス（青灰）
    tileMystery: "#45324f",
    // 地図：？イベントのマス（紫）
    tileShop: "#46432a",
    // 地図：商人のマス（黄みどり）
    tileDone: "#2c2833",
    // 地図：片づけたマス（地より暗い）
    motes: ["#c3d6de", "#a5dcc4", "#ffb3c4"],
    // 戦闘の背景に舞うチリ。階ごと（1階＝青白・2階＝青緑・3階＝桃色）。奥の光の色に合わせる
    allies: ["#ffb85c", "#5a88b8", "#5f8a70", "#c0605a"]
    // 地図の上の人の印（自分が金）
  };
  var MAP2 = { paper: ["#3a2c2e", "#927455"], line: "#ecdcb8", frame: "#cbb994", night: 0.8, art: 0.85 };
  var MAP_TINT = ["#a9c2cc", "#86c6b2", "#fb9aae"];
  var SIZE = { stageW: 800, stageH: 450, tile: 56, minTap: 40, cardArt: 72, bagArt: 48, pickArt: 72, relicArt: 88, relicText: 110, relicBagArt: 42 };

  // src/client/marks.ts
  var f1 = (n) => n.toFixed(1);
  function brush(pts, w, rand, shake = 0.35, step = 1.7, slow = 1) {
    const p = Pen.smooth(pts, step), n = p.length, h1 = rand() * 6.3, h2 = rand() * 6.3, h3 = rand() * 6.3, l = [], r = [];
    if (n < 2) return "";
    const heavy = 0.25 + rand() * 0.5;
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], q = p[i], k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (n - 1);
      const nx = -(b[1] - a[1]) / k, ny = (b[0] - a[0]) / k, o = Math.sin(i * 0.55 * slow + h1) * shake + Math.sin(i * 1.7 * slow + h3) * shake * 0.35;
      const press = (0.62 + 0.55 * Math.exp(-(((t - heavy) / 0.35) ** 2))) * (0.88 + 0.2 * Math.sin(i * 1.1 + h2)) * Math.min(1, 0.45 + Math.min(t, 1 - t) * 5), d = w * press / 2;
      l.push(f1(q[0] + nx * (o + d)) + " " + f1(q[1] + ny * (o + d)));
      r.push(f1(q[0] + nx * (o - d)) + " " + f1(q[1] + ny * (o - d)));
    }
    return "M" + l.join("L") + "L" + r.reverse().join("L") + "Z";
  }
  function loop(pts, w, rand, turns = 1.08, grow = 0, shake = 0.5) {
    const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, start = Math.floor(rand() * n), total = Math.round(n * turns), drift = 0.5 + rand();
    const q = Array.from({ length: total + 1 }, (_, i) => {
      const [x, y] = pts[(start + i) % n], d = Math.hypot(x - cx, y - cy) || 1, g = grow + drift * (i / total * 2 - 1);
      return [x + (x - cx) / d * g, y + (y - cy) / d * g];
    });
    return brush(q, w, rand, shake, 2.6, 0.45);
  }
  var L = (...n) => Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2], n[i * 2 + 1]]);
  var ART = {
    // 交差した剣：刃・つば・握り
    fight: {
      fill: [{ c: SKIN.steel, p: L(3, 3, 6.5, 4, 16.5, 14.5, 14.5, 16.5, 4, 6.5) }, { c: SKIN.steel, p: L(21, 3, 17.5, 4, 7.5, 14.5, 9.5, 16.5, 20, 6.5) }],
      line: [{ p: L(20.8, 3, 14, 10.2, 8, 16), w: 2.1 }, { p: L(3.2, 3, 10, 10, 16, 16), w: 2.1 }, { p: L(12.6, 18.6, 15.8, 16, 18.6, 12.6), w: 2 }, { p: L(5.4, 12.6, 8, 16, 11.4, 18.8), w: 2 }, { p: L(16.4, 16.4, 20.6, 20.8), w: 2.9 }, { p: L(7.6, 16.4, 3.4, 20.8), w: 2.9 }]
    },
    // 帯と錠のついた木の箱。ふたは少し開きかけ
    chest: {
      fill: [{ c: SKIN.wood, p: L(3.5, 11, 20.5, 11.6, 20, 20, 4, 19.6) }, { c: SKIN.woodLight, p: L(3.2, 10.6, 5, 5.6, 12, 4, 19, 5.8, 20.8, 11) }, { c: SKIN.gold, p: L(10, 10, 14.2, 10, 14, 14.6, 10.2, 14.6) }],
      line: [{ p: L(3.4, 11.2, 4, 7.4, 7, 4.8, 12, 4.2, 17, 4.9, 20.2, 7.6, 20.8, 11.4), w: 1.8 }, { p: L(2.6, 11, 12, 11.5, 21.4, 11.2), w: 1.9 }, { p: L(3.7, 11.4, 4.1, 19.8), w: 1.8 }, { p: L(20.4, 11.4, 20, 20), w: 1.8 }, { p: L(3.4, 19.8, 12, 20.4, 20.8, 19.7), w: 2 }, { p: L(7.6, 5.2, 7.4, 10.8), w: 1 }, { p: L(16.4, 5.2, 16.7, 10.8), w: 1 }, { p: L(10, 10.4, 10.2, 14.8, 14, 14.8, 14.2, 10.4), w: 1.3 }]
    },
    // たき火：外の炎・中の炎・組んだまき
    rest: {
      fill: [{ c: SKIN.fire, p: L(12.4, 2.6, 15.6, 7.6, 18, 11.4, 16.6, 16, 12, 17.6, 7.4, 16, 6, 11.8, 8.8, 8, 10.4, 7.4) }, { c: SKIN.gold, p: L(12.2, 9.6, 14.4, 13, 12.2, 16.8, 9.8, 13.6) }],
      line: [{ p: L(9.6, 16.6, 6.4, 13.6, 7, 9.6, 9.4, 7, 10.6, 9, 11.4, 5.6, 12.6, 2.4), w: 1.7 }, { p: L(12.6, 2.4, 14, 6, 17, 9, 17.8, 13, 14.8, 16.6), w: 1.8 }, { p: L(11.2, 16, 10.4, 13.4, 12.2, 10.4, 13.8, 13.4, 13, 16), w: 1.1 }, { p: L(4, 17.4, 12, 19.6, 20, 21.4), w: 2.5 }, { p: L(20, 17.2, 12.4, 19.4, 4.2, 21.6), w: 2.5 }]
    },
    // 床から突き出たとげ。片側に影の線
    trap: {
      fill: [{ c: SKIN.stone, p: L(2.6, 19.4, 6.4, 7, 9.4, 19) }, { c: SKIN.stone, p: L(8.4, 19.2, 12.4, 3.4, 16, 19) }, { c: SKIN.stone, p: L(15, 19, 18.4, 8, 21.6, 19.4) }],
      line: [{ p: L(3, 19, 5, 12.6, 6.6, 6.8), w: 1.7 }, { p: L(6.6, 6.8, 8, 13, 9, 18.6), w: 1.7 }, { p: L(8.8, 18.8, 10.8, 10, 12.4, 3.2), w: 1.8 }, { p: L(12.4, 3.2, 14.4, 11, 15.6, 18.8), w: 1.8 }, { p: L(15.4, 18.8, 17.2, 12.6, 18.4, 7.8), w: 1.7 }, { p: L(18.4, 7.8, 20, 13.6, 21.2, 18.8), w: 1.7 }, { p: L(1.8, 20, 8, 19.6, 15, 20.4, 22.4, 19.8), w: 2 }, { p: L(12.8, 9, 13.2, 17), w: 0.9 }, { p: L(6.9, 12, 7.1, 17.4), w: 0.8 }, { p: L(18.7, 12.4, 19, 17.4), w: 0.8 }]
    },
    // 大きく書きなぐった「？」
    mystery: { line: [{ p: L(6.8, 8.4, 8, 4.8, 12, 3, 16.4, 4.6, 17, 8.4, 14.2, 11.4, 12.2, 13.4, 11.9, 16.2), w: 2.9 }, { p: L(11.2, 19.6, 12.4, 20.2, 12.9, 21.2), w: 3.2 }] },
    // 口をしばった金袋と、こぼれた硬貨
    shop: {
      fill: [{ c: SKIN.woodLight, p: L(8.6, 9.6, 13.6, 9.6, 17.2, 14, 17.6, 18.4, 15, 21, 6.4, 21, 3.4, 18.4, 4.6, 13.6) }, { c: SKIN.woodLight, p: L(9, 8, 6.4, 2.6, 11, 4, 16, 2.6, 13.4, 8) }, { c: SKIN.gold, p: L(17.4, 16, 20.6, 15.2, 22.8, 17.6, 21.6, 20.8, 18.2, 21.2, 16.4, 19) }],
      line: [{ p: L(8.8, 9.4, 4.6, 13.2, 2.8, 17.6, 5, 21, 10, 21.6, 15, 21.2), w: 2.3 }, { p: L(13.6, 9.4, 16.6, 12.2, 17.6, 14.6), w: 2.3 }, { p: L(7, 9.2, 11.2, 8.4, 15.6, 9.4), w: 2.6 }, { p: L(8.8, 8.2, 5.6, 2.4), w: 2 }, { p: L(5.8, 2.6, 8.6, 3.8, 11.2, 2.2, 13.8, 3.8, 16.8, 2.4), w: 1.9 }, { p: L(16.6, 2.6, 13.8, 8.2), w: 2 }, { p: L(16.6, 19, 16.8, 16.4, 19.4, 15, 22, 16.6, 22.2, 19.6, 19.8, 21.4, 17, 20.2), w: 1.8 }, { p: L(8, 13, 7, 16.8), w: 1.2 }]
    },
    // 牙のある頭の骨
    boss: {
      fill: [{ c: SKIN.ink, p: L(4.6, 10, 6, 5, 12, 2.8, 18, 5, 19.4, 10, 17.6, 15, 15.6, 18, 8.4, 18, 6.4, 15) }],
      line: [{ p: L(7.6, 16.2, 4.6, 13.4, 4.2, 8.6, 7.2, 4.4, 12, 2.8, 16.8, 4.4, 19.8, 8.6, 19.4, 13.4, 16.4, 16.2), w: 1.9 }, { p: L(7.6, 16, 8, 21.4, 9.8, 18, 11, 20.2, 12, 18, 13.2, 20.2, 14.4, 18, 16, 21.4, 16.4, 16), w: 1.6 }, { p: L(7.4, 10.6, 9.2, 9.4, 10.4, 11, 9, 12.4, 7.8, 11.2), w: 2.3 }, { p: L(16.6, 10.6, 14.8, 9.4, 13.6, 11, 15, 12.4, 16.2, 11.2), w: 2.3 }, { p: L(12, 13, 11.4, 14.8), w: 1.3 }, { p: L(13.4, 3.4, 12.6, 5.4, 13.8, 6.8), w: 0.9 }]
    },
    // 済み（安全）：勢いよく払ったチェック
    safe: { line: [{ p: L(4.6, 12.4, 7.4, 14.6, 9.6, 18.8), w: 2.7 }, { p: L(9.4, 18.8, 13, 11.4, 20.6, 4.2), w: 2.6 }] },
    danger: { line: [{ p: L(12.4, 3.4, 7.6, 11.6, 3, 19.8), w: 1.9 }, { p: L(2.8, 19.6, 12, 20.4, 21.4, 19.8), w: 2 }, { p: L(21, 20, 16.8, 11.4, 12, 3.2), w: 1.9 }, { p: L(12.3, 8.2, 12.1, 11, 12, 14.8), w: 2.5 }, { p: L(11.2, 17, 12, 17.5, 13, 17.4), w: 2.6 }] },
    // 旗。布が風でたわむ
    rally: {
      fill: [{ c: SKIN.gold, p: L(7, 4, 12, 5.4, 19.8, 4.6, 17, 8.6, 19.6, 12.6, 12, 12.2, 7.2, 12.6) }],
      line: [{ p: L(6.6, 2.6, 7, 12, 6.4, 21.6), w: 2.3 }, { p: L(7, 4, 12, 5.6, 20.2, 4.4), w: 1.7 }, { p: L(20, 4.4, 16.8, 8.6, 19.8, 12.8), w: 1.6 }, { p: L(19.8, 12.8, 13, 12, 7, 12.8), w: 1.7 }]
    },
    avoid: { line: [{ p: L(15.6, 4, 9, 3.6, 4, 8.6, 4.2, 15.6, 9.4, 20.4, 16, 19.6, 20.4, 14.4, 19.6, 8, 14.6, 3.6, 11, 3.2), w: 2.2 }, { p: L(5.6, 5.8, 12, 12, 18.8, 18.4), w: 2.2 }] }
  };
  var cache = /* @__PURE__ */ new Map();
  var VARIANTS = 6;
  function markSvg(m, size, seed = 0, plain = false) {
    const v = seed % VARIANTS, key = m + v + plain;
    let body = cache.get(key);
    if (body === void 0) {
      const art = ART[m], rand = seeded(m.length, m.charCodeAt(0), m.charCodeAt(1), v), j = () => (rand() - 0.5) * 1.1;
      const wash = plain ? "" : (art?.fill ?? []).map(({ c, p }) => {
        const dx = j(), dy = j();
        return '<path d="M' + Pen.smooth([...p, p[0]], 2.5).map(([x, y]) => f1(x + dx + j() * 0.3) + " " + f1(y + dy + j() * 0.3)).join("L") + 'Z" fill="' + c + '" opacity="' + (m === "boss" ? ".28" : ".55") + '"/>';
      }).join("");
      const ink = (art?.line ?? []).map(({ p, w }) => '<path d="' + brush(p.map(([x, y]) => [x + j() * 0.5, y + j() * 0.5]), w ?? 1.7, rand) + '"/>').join("");
      body = '<g transform="rotate(' + f1((rand() - 0.5) * 13) + ' 12 12)">' + wash + '<g fill="' + SKIN.ink + '">' + ink + "</g></g>";
      cache.set(key, body);
    }
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" style="display:block;pointer-events:none;overflow:visible">' + body + "</svg>";
  }
  function pawnMark(color) {
    const key = "pawn" + color, kept = cache.get(key);
    if (kept !== void 0) return kept;
    const rand = seeded(color.charCodeAt(1), color.charCodeAt(3), 61), head = L(0.6, -22.4, 4, -20.8, 5.2, -17.4, 3, -13.6), body = L(3, -13.6, 4.2, -8, 7.6, -1.4, 3, 0.6, -3.4, 0.4, -7.6, -1.2, -4.6, -7.6, -3, -13.4), back = L(-3, -13.4, -5.4, -16.8, -4.2, -20.8, 0.6, -22.4);
    const shape2 = "M" + Pen.smooth([...head, ...body.slice(1), ...back.slice(1)], 1.6).map(([x, y]) => f1(x) + " " + f1(y)).join("L") + "Z";
    const s = '<ellipse cx="1" cy="0.4" rx="8.5" ry="2.4" fill="' + SKIN.dark + '" opacity=".55"/><path d="' + shape2 + '" fill="' + color + '"/><g fill="' + SKIN.dark + '">' + [head, body, back].map((p) => '<path d="' + brush(p, 2.6, rand, 0.25, 1.6) + '"/>').join("") + '</g><g fill="' + SKIN.onColor + '" opacity=".75"><path d="' + brush(L(-1.6, -19.4, -2.4, -17), 1.5, rand, 0.1, 1) + '"/><path d="' + brush(L(-1.4, -11, -2.6, -6, -4, -2.8), 1.5, rand, 0.2, 1.4) + '"/></g>';
    cache.set(key, s);
    return s;
  }

  // src/client/mapsheet.ts
  var DENSITY = 2;
  var WINDOW = { x: 154, y: 66, w: 492, h: 336 };
  var CX = WINDOW.x + WINDOW.w / 2;
  var CY = WINDOW.y + WINDOW.h / 2;
  var NOISE = 4;
  function newCanvas(w = SIZE.stageW, h = SIZE.stageH, density = DENSITY) {
    const cv = document.createElement("canvas");
    cv.width = w * density;
    cv.height = h * density;
    const ctx2 = cv.getContext("2d");
    if (!ctx2) throw new Error("この端末では地図を描けない");
    ctx2.scale(density, density);
    return [cv, ctx2];
  }
  var rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  function cloud(rand) {
    const N = 64, v = Array.from({ length: N * N }, rand), g = (x, y) => v[(y % N + N) % N * N + (x % N + N) % N];
    const one = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
      return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w;
    };
    return (x, y) => one(x, y) * 0.5 + one(x * 2.3 + 9, y * 2.3 + 4) * 0.28 + one(x * 5.7 + 3, y * 5.7 + 8) * 0.22;
  }
  function paper(ctx2, tint, rand) {
    const w = SIZE.stageW * DENSITY / NOISE, h = SIZE.stageH * DENSITY / NOISE, [cv, c2] = newCanvas(w, h, 1), im = c2.createImageData(w, h);
    const lo = rgb(MAP2.paper[0]), hi = rgb(MAP2.paper[1]), big = cloud(rand), k = NOISE / DENSITY;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = big(x * k / 74, y * k / 74), fiber = big(x * k / 30, y * k / 4), t = Math.max(0, Math.min(1, (n - 0.5) * 1.7 + 0.5 + (fiber - 0.5) * 0.35)), i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) im.data[i + c] = lo[c] + (hi[c] - lo[c]) * t;
      im.data[i + 3] = 255;
    }
    c2.putImageData(im, 0, 0);
    ctx2.imageSmoothingQuality = "high";
    ctx2.drawImage(cv, 0, 0, SIZE.stageW, SIZE.stageH);
    ctx2.globalCompositeOperation = "soft-light";
    ctx2.globalAlpha = 0.3;
    ctx2.fillStyle = tint;
    ctx2.fillRect(0, 0, SIZE.stageW, SIZE.stageH);
    ctx2.globalCompositeOperation = "source-over";
    ctx2.globalAlpha = 1;
    const pen = new Pen(ctx2, MAP2.line, rand);
    for (let i = 0; i < 420; i++) {
      const x = rand() * SIZE.stageW, y = rand() * SIZE.stageH, l = 3 + rand() * 12, a = (rand() - 0.5) * 0.7;
      pen.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 0.5, 0.05 + rand() * 0.1, 0);
    }
    for (let i = 0; i < 6; i++) {
      const x = WINDOW.x + rand() * WINDOW.w, y = WINDOW.y + rand() * WINDOW.h, r = 14 + rand() * 30, ring2 = new Path2D(closedPath(Array.from({ length: 11 }, (_, k2) => {
        const g = k2 / 11 * Math.PI * 2, d = r * (0.82 + rand() * 0.36);
        return [x + Math.cos(g) * d, y + Math.sin(g) * d];
      })));
      ctx2.fillStyle = ctx2.strokeStyle = SKIN.dark;
      ctx2.globalAlpha = 0.03;
      ctx2.fill(ring2);
      ctx2.save();
      ctx2.clip(ring2);
      ctx2.globalAlpha = 0.045;
      for (const lw of [2, 5, 10]) {
        ctx2.lineWidth = lw;
        ctx2.stroke(ring2);
      }
      ctx2.restore();
    }
    ctx2.globalAlpha = 1;
    for (const [x0, y0, x1, y1] of [[WINDOW.x, 0, WINDOW.x + 46, 0], [WINDOW.x + WINDOW.w, 0, WINDOW.x + WINDOW.w - 46, 0], [0, WINDOW.y, 0, WINDOW.y + 46], [0, WINDOW.y + WINDOW.h, 0, WINDOW.y + WINDOW.h - 46]]) {
      const g = ctx2.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, SKIN.dark + "78");
      g.addColorStop(0.4, SKIN.dark + "26");
      g.addColorStop(1, SKIN.dark + "00");
      ctx2.fillStyle = g;
      ctx2.fillRect(0, 0, SIZE.stageW, SIZE.stageH);
    }
    for (const [a, b] of [[[CX - 82, 0], [CX - 80, SIZE.stageH]], [[CX + 84, 0], [CX + 81, SIZE.stageH]], [[0, CY + 3], [SIZE.stageW, CY - 2]]]) {
      const v = a[0] !== 0, o = v ? 1.2 : 0, q = v ? 0 : 1.2;
      ctx2.lineWidth = 1.6;
      ctx2.globalAlpha = 0.3;
      ctx2.strokeStyle = SKIN.dark;
      ctx2.beginPath();
      ctx2.moveTo(a[0], a[1]);
      ctx2.lineTo(b[0], b[1]);
      ctx2.stroke();
      ctx2.lineWidth = 1;
      ctx2.globalAlpha = 0.22;
      ctx2.strokeStyle = MAP2.paper[1];
      ctx2.beginPath();
      ctx2.moveTo(a[0] + o, a[1] + q);
      ctx2.lineTo(b[0] + o, b[1] + q);
      ctx2.stroke();
    }
    ctx2.globalAlpha = 1;
  }
  var arc = (cx, cy, rx, ry, from, to, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (from + (to - from) * i / n) * Math.PI / 180;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  var poly = (corners) => corners.flatMap((p, i) => {
    const q = corners[(i + 1) % corners.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4));
    return Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]);
  });
  function ribbon(center, w0, w1) {
    const p = Pen.smooth(center, 6), l = [], r = [];
    p.forEach((q, i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (w0 + (w1 - w0) * i / Math.max(1, p.length - 1)) / 2;
      const nx = -(b[1] - a[1]) / k * w, ny = (b[0] - a[0]) / k * w;
      l.push([q[0] + nx, q[1] + ny]);
      r.push([q[0] - nx, q[1] - ny]);
    });
    return [...r, ...l.reverse()];
  }
  function gate(p, tint, a) {
    const { rand } = p, base = CY + 118, rows = 13, bh = 17;
    for (let r = 0; r < rows + 3; r++) for (let x = WINDOW.x - 20 + r % 2 * 17; x < WINDOW.x + WINDOW.w + 20; x += 34) {
      const y = base - (r + 1) * bh, bx = x + 17, by = y + bh / 2, inArch = Math.hypot((bx - CX) / 200, (by - base) / 214) < 1.04;
      if (inArch || rand() < 0.3) continue;
      const j = () => (rand() - 0.5) * 2, q = [[x + 1 + j(), y + 1 + j()], [x + 17, y + 1 + j()], [x + 32 + j(), y + 1 + j()], [x + 32 + j(), y + bh - 1 + j()], [x + 16, y + bh - 1 + j()], [x + 1 + j(), y + bh - 1 + j()]];
      p.outline(q, 0.8, a * (0.35 + rand() * 0.35), 0.5);
      if (rand() < 0.4) p.hatch(q, 0.9, 3.2, 0.5, a * 0.4);
    }
    const stones = 15;
    for (let i = 0; i < stones; i++) {
      const s = 180 + 180 * i / stones + 0.3, e = 180 + 180 * (i + 1) / stones - 0.3, out = 188 + rand() * 9, inn = 147 + rand() * 3;
      const q = poly([...arc(CX, base, out, out * 1.08, s, e, 3), ...arc(CX, base, inn, inn * 1.08, e, s, 3)]);
      p.wash(q, tint, a * 0.1);
      p.outline(q, 1.5, a * 0.95, 0.12);
      p.hatch(q, 0.7 + rand() * 0.3, 3.6, 0.6, a * 0.55, [i < stones / 2 ? -0.3 : 0.9, 0.5]);
    }
    p.line(arc(CX, base, 142, 153, 180, 360, 30), 0.8, a * 0.7, 0.3);
    for (let i = 0; i < 9; i++) {
      const t = 197 + i * 18.2, [x, y] = arc(CX, base, 146, 158, t, t, 0)[0], big = i % 2 ? 0.7 : 1, len = (30 + rand() * 12) * big;
      const q = ribbon([[x, y - 2], [x + (CX - x) * 0.03, y + len * 0.5], [x + (CX - x) * 0.08, y + len]], 17 * big, 0.6);
      p.wash(q, tint, a * 0.16);
      p.outline(q, 1.4, a, 0.08);
      p.hatch(q, 1.25, 2.6, 0.6, a * 0.7, [1, 0]);
    }
    for (let i = 0; i < 7; i++) {
      const x = CX - 114 + i * 38 + (rand() - 0.5) * 8, len = 20 + rand() * 14;
      const q = ribbon([[x, base + 3], [x + 1, base - len * 0.5], [x + (rand() - 0.5) * 5, base - len]], 17, 0.6);
      p.wash(q, tint, a * 0.16);
      p.outline(q, 1.4, a, 0.08);
      p.hatch(q, 1.9, 2.6, 0.6, a * 0.7, [1, 0]);
    }
    for (let i = 0; i < 4; i++) p.line(arc(CX, base - 6 * i, 100 - i * 20, 108 - i * 20, 180, 360, 20), 0.8 - i * 0.12, a * (0.55 - i * 0.1), 0.35);
    for (let r = 0; r < 4; r++) {
      const y = base + 4 + r * 13 + r * r;
      p.line([[WINDOW.x, y + rand() * 3], [CX - 90, y + rand() * 3], [CX + 90, y + rand() * 3], [WINDOW.x + WINDOW.w, y + rand() * 3]], 1, a * 0.7, 0.4);
      for (let i = -9; i <= 9; i++) {
        const x = CX + (i + r % 2 * 0.5) * (30 + r * 4);
        p.line([[x, y + 1], [x + i * 0.9, y + 13 + r]], 0.8, a * 0.6, 0.3);
      }
    }
  }
  function bones(p, tint, a) {
    const { rand } = p, L3 = WINDOW.x - 14, spine = Pen.smooth([[L3, CY + 40], [L3 + 120, CY + 6], [L3 + 250, CY - 6], [L3 + 350, CY + 2], [L3 + 412, CY - 2]], 1);
    const n = 15, spot = (i) => spine[Math.round(i / n * (spine.length - 1))];
    for (const up of [-1, 1]) for (let i = 1; i < n; i++) {
      const [x, y] = spot(i), k = Math.sin(Math.min(1, i / n * 1.12) * Math.PI) ** 0.6, len = 136 * k + 14, back = 40 + 14 * k;
      const q = ribbon([[x, y + up * 6], [x + 10, y + up * len * 0.42], [x - back * 0.12, y + up * len * 0.8], [x - back, y + up * len]], 9.5, 3.5);
      p.wash(q, tint, a * 0.14);
      p.outline(q, 1.4, a, 0.12);
      p.hatch(q, 0.5 * up, 3.4, 0.6, a * 0.65, [-1, 0]);
    }
    for (let i = 0; i <= n; i++) {
      const [x, y] = spot(i), r = 9 - Math.abs(i - 8) * 0.25, q = arc(x, y, r + 1.5, r, 0, 330, 7).map(([u, v]) => [u + (rand() - 0.5) * 2, v + (rand() - 0.5) * 2]);
      p.wash(q, tint, a * 0.22);
      p.outline(q, 1.4, a, 0.05);
      p.hatch(q, 0.8, 2.8, 0.6, a * 0.7, [0.3, 1]);
      p.line([[x - 4, y], [x + 4, y + 1]], 0.7, a * 0.7, 0);
    }
    const sx = L3 + 440, sy = CY - 4, skull = Pen.smooth([[sx - 26, sy + 4], [sx - 24, sy - 26], [sx + 2, sy - 40], [sx + 30, sy - 30], [sx + 42, sy - 6], [sx + 58, sy + 8], [sx + 54, sy + 22], [sx + 24, sy + 26], [sx - 6, sy + 30], [sx - 26, sy + 4]], 5);
    p.wash(skull, tint, a * 0.2);
    p.outline(skull, 1.8, a, 0.05);
    p.hatch(skull, 0.7, 3.4, 0.6, a * 0.7, [-0.2, 1]);
    const eye = Pen.smooth(arc(sx + 18, sy - 4, 13, 10, 0, 360, 10), 4);
    p.hatch(eye, 0.4, 1.5, 1, a);
    p.outline(eye, 1.4, a, 0);
    for (let i = 0; i < 6; i++) p.line([[sx + 22 + i * 6, sy + 22], [sx + 23 + i * 6, sy + 30 - i * 0.6]], 1, a * 0.8, 0);
    for (let i = 0; i < 26; i++) {
      const x = WINDOW.x + rand() * WINDOW.w, y = WINDOW.y + rand() * WINDOW.h, l = 18 + rand() * 44;
      p.line([[x, y], [x + l * 0.3, y - 3 - rand() * 3], [x + l * 0.7, y - 1], [x + l, y + 2]], 0.8, a * 0.45, 0.4);
    }
  }
  function heart(p, tint, a) {
    const { rand } = p, x = CX + 6, y = CY + 4;
    const vessel = (from, ang, w, len, deep) => {
      const pts = [from];
      let [vx, vy] = from, g = ang;
      for (let i = 0; i < 4; i++) {
        g += (rand() - 0.5) * 0.7;
        vx += Math.cos(g) * len / 4;
        vy += Math.sin(g) * len / 4;
        pts.push([vx, vy]);
      }
      const w1 = w * 0.62;
      if (w > 3) {
        const q = ribbon(pts, w, w1);
        p.wash(q, tint, a * 0.2);
        p.outline(q, Math.min(1.5, 0.6 + w * 0.08), a * 0.95, 0.1);
        p.hatch(q, g + 1.2, 3.2, 0.5, a * 0.5, [0.3, 1]);
      } else p.line(pts, w * 0.55, a * 0.8, 0.15);
      if (deep <= 0) return;
      vessel([vx, vy], g + 0.35 + rand() * 0.45, w1 * 0.9, len * 0.8, deep - 1);
      vessel([vx, vy], g - 0.35 - rand() * 0.45, w1 * 0.75, len * 0.74, deep - 1);
      if (rand() < 0.6) vessel(pts[2], g + (rand() < 0.5 ? 0.9 : -0.9), w1 * 0.4, len * 0.55, Math.min(1, deep - 1));
    };
    for (const [dx, dy, g, w] of [[-73, -34, 3.45, 17], [74, -34, -0.35, 18], [-64, 28, 2.75, 13], [62, 30, 0.42, 14], [-22, -78, -1.95, 15], [30, -86, -1.15, 17], [-8, 91, 1.85, 9], [10, 90, 1.25, 8]])
      vessel([x + dx, y + dy], g, w, 74, 3);
    const body = Pen.smooth([[x - 4, y - 70], [x + 34, y - 80], [x + 72, y - 50], [x + 78, y - 6], [x + 52, y + 44], [x + 12, y + 90], [x - 6, y + 92], [x - 44, y + 58], [x - 72, y + 14], [x - 74, y - 34], [x - 44, y - 66], [x - 4, y - 70]], 6);
    p.ctx.save();
    p.ctx.globalAlpha = 1;
    p.wash(body, tint, a * 0.3);
    p.ctx.restore();
    p.outline(body, 2.2, a, 0.04);
    p.hatch(body, 0.75, 4.2, 0.8, a * 0.65, [0.8, 0.6]);
    p.hatch(body, -0.5, 5, 0.6, a * 0.45, [0.9, 0.5]);
    const vein = (from, g, len, w, deep) => {
      const e = [from[0] + Math.cos(g) * len, from[1] + Math.sin(g) * len];
      p.line([from, [(from[0] + e[0]) / 2 + (rand() - 0.5) * 8, (from[1] + e[1]) / 2 + (rand() - 0.5) * 8], e], w, a, 0.03);
      if (deep > 0) {
        vein(e, g + 0.5 + rand() * 0.3, len * 0.72, w * 0.7, deep - 1);
        vein(e, g - 0.4 - rand() * 0.3, len * 0.72, w * 0.7, deep - 1);
      }
    };
    vein([x + 8, y - 66], 1.75, 42, 2.4, 3);
    vein([x + 46, y - 60], 1.2, 30, 1.8, 2);
    vein([x - 50, y - 44], 1.2, 30, 1.8, 2);
    for (const [dx, dy, r] of [[-22, -76, 11], [30, -84, 13]]) {
      const q = Pen.smooth(arc(x + dx, y + dy, r, r * 0.6, 0, 360, 9), 3);
      p.wash(q, tint, a * 0.3);
      p.outline(q, 1.5, a, 0);
    }
  }
  function frame(p, a) {
    const { x, y, w, h } = WINDOW, { rand } = p, j = () => (rand() - 0.5) * 1.4;
    for (const [o, lw] of [[4, 1.8], [10, 0.8]])
      for (const [s, e] of [[[x + o, y + o], [x + w - o, y + o]], [[x + w - o, y + o], [x + w - o, y + h - o]], [[x + w - o, y + h - o], [x + o, y + h - o]], [[x + o, y + h - o], [x + o, y + o]]])
        p.line([[s[0] + j(), s[1] + j()], [(s[0] + e[0]) / 2 + j(), (s[1] + e[1]) / 2 + j()], [e[0] + j(), e[1] + j()]], lw, a, 0.1, false);
    const tick = (n, len, put) => {
      for (let i = 0; i < n; i++) if (i % 2) for (let s = 5.4; s < 9.2; s += 1.1) {
        const [u, v] = put(10 + len * i / n, s);
        p.line([u, v], 1.1, a * 0.6, 0, false);
      }
    };
    tick(24, w - 20, (t, s) => [[x + t, y + s], [x + t + (w - 20) / 24, y + s]]);
    tick(24, w - 20, (t, s) => [[x + t, y + h - s], [x + t + (w - 20) / 24, y + h - s]]);
    tick(16, h - 20, (t, s) => [[x + s, y + t], [x + s, y + t + (h - 20) / 16]]);
    tick(16, h - 20, (t, s) => [[x + w - s, y + t], [x + w - s, y + t + (h - 20) / 16]]);
    const cx = x + w - 44, cy = y + h - 44;
    p.outline(Pen.smooth(arc(cx, cy, 20, 20, 0, 360, 14), 4), 1, a, 0.1);
    p.outline(Pen.smooth(arc(cx, cy, 16.5, 16.5, 0, 360, 14), 4), 0.6, a * 0.8, 0.2);
    for (let i = 0; i < 8; i++) {
      const g = i * Math.PI / 4 - Math.PI / 2, len = i % 2 ? 13 : i ? 25 : 31, s = i % 2 ? 2.6 : 4.4, tip = [cx + Math.cos(g) * len, cy + Math.sin(g) * len];
      const l = [cx + Math.cos(g + 0.78) * s, cy + Math.sin(g + 0.78) * s], r = [cx + Math.cos(g - 0.78) * s, cy + Math.sin(g - 0.78) * s];
      p.line([l, tip], 1.1, a, 0, false);
      p.line([r, tip], 1.1, a, 0, false);
      p.line([[cx, cy], tip], 0.8, a, 0, false);
      for (let k = 0.15; k < 0.9; k += 0.14) p.line([[l[0] + (tip[0] - l[0]) * k, l[1] + (tip[1] - l[1]) * k], [cx + (tip[0] - cx) * k, cy + (tip[1] - cy) * k]], 0.9, a, 0, false);
    }
  }
  function tear(ctx2, edge, rand) {
    const { x, y, w, h } = WINDOW, rim = [], n = 46, m = 32, lean = () => (rand() - 0.5) * 2.4;
    const c = [[x + lean(), y + lean()], [x + w + lean(), y + lean()], [x + w + lean(), y + h + lean()], [x + lean(), y + h + lean()]];
    c.forEach((p, i) => {
      const q = c[(i + 1) % 4], k = i % 2 ? m : n;
      for (let j = 0; j < k; j++) {
        const t = j / k, bite = rand() < 0.07 ? 2.6 : 0, o = rand() * 1.8 + bite, dx = i === 1 ? -o : i === 3 ? o : 0, dy = i === 0 ? o : i === 2 ? -o : 0;
        rim.push([p[0] + (q[0] - p[0]) * t + dx, p[1] + (q[1] - p[1]) * t + dy]);
      }
    });
    const path = new Path2D("M" + rim.map(([a, b]) => a.toFixed(1) + " " + b.toFixed(1)).join("L") + "Z"), out = new Path2D();
    out.rect(0, 0, SIZE.stageW, SIZE.stageH);
    out.addPath(path);
    for (const g of [ctx2, edge]) {
      g.save();
      if (g === edge) g.globalCompositeOperation = "destination-out";
      g.fillStyle = SKIN.paper;
      g.fill(out, "evenodd");
      g.restore();
    }
    edge.save();
    edge.lineJoin = "round";
    edge.strokeStyle = MAP2.frame;
    edge.globalAlpha = 0.75;
    edge.lineWidth = 1.1;
    edge.stroke(path);
    edge.restore();
    c.forEach(([cx, cy], i) => {
      const a = (i % 2 ? 1 : -1) * Math.PI / 4 + (rand() - 0.5) * 0.3, len = 21, half = 6.5, ux = Math.cos(a), uy = Math.sin(a), ix = cx + (i === 0 || i === 3 ? 7 : -7), iy = cy + (i < 2 ? 7 : -7);
      const zig = (s) => Array.from({ length: 6 }, (_, k) => {
        const v = (k / 5 * 2 - 1) * half * s, u = s * (len + (k % 2 ? 1.8 : -0.6));
        return [ix + ux * u - uy * v, iy + uy * u + ux * v];
      });
      const tape = new Path2D("M" + [...zig(1), ...zig(-1)].map(([p, q]) => p.toFixed(1) + " " + q.toFixed(1)).join("L") + "Z");
      edge.save();
      edge.fillStyle = SKIN.dark;
      edge.globalAlpha = 0.35;
      edge.translate(0.8, 1.4);
      edge.fill(tape);
      edge.translate(-0.8, -1.4);
      edge.globalAlpha = 0.62;
      edge.fillStyle = MAP2.frame;
      edge.fill(tape);
      edge.clip(tape);
      const pen = new Pen(edge, SKIN.wood, rand);
      for (let k = 0; k < 9; k++) {
        const v = (rand() * 2 - 1) * half;
        pen.line([[ix - ux * len - uy * v, iy - uy * len + ux * v], [ix + ux * len - uy * v, iy + uy * len + ux * v]], 0.7, 0.28, 0.4);
      }
      edge.restore();
    });
  }
  var ART2 = [gate, bones, heart];
  function drawSheet(floorIndex) {
    const n = Math.min(floorIndex, ART2.length - 1), tint = MAP_TINT[n], [sheet2, ctx2] = newCanvas(), [border, c2] = newCanvas();
    paper(ctx2, tint, seeded(n, 11));
    ART2[n](new Pen(ctx2, MAP2.line, seeded(n, 12)), tint, MAP2.art);
    frame(new Pen(c2, MAP2.frame, seeded(n, 13)), 0.8);
    tear(ctx2, c2, seeded(n, 14));
    return { sheet: sheet2, border };
  }

  // src/client/mapview.ts
  var REACH = { light: 2.3, open: 1.12, peek: 0.72 };
  var canvas = null;
  var ctx = null;
  var drawn = "";
  var placed = "";
  var sheet = null;
  function mountMap(scene) {
    const box = document.getElementById("mapart");
    if (!box || !scene) return;
    if (!canvas || !ctx) [canvas, ctx] = newCanvas();
    if (sheet?.floor !== scene.floorIndex) sheet = { floor: scene.floorIndex, ...drawSheet(scene.floorIndex) };
    const place = [scene.floorIndex, scene.shape.ts, ...scene.shape.spots[0]?.pts[0] ?? []].join();
    if (placed !== place) {
      stamps.clear();
      placed = place;
    }
    const key = JSON.stringify([scene.floorIndex, scene.shape.ts, scene.shape.spots.map((s) => [s.x, s.y, s.known]), scene.shape.halls.length, scene.colors, scene.me]);
    if (drawn !== key) {
      compose(ctx, scene, sheet);
      drawn = key;
    }
    box.appendChild(canvas);
  }
  var stamps = /* @__PURE__ */ new Map();
  function stamp(c, key, x, y, half, draw) {
    const h = Math.ceil(half), left = Math.round(x) - h, top = Math.round(y) - h;
    let cv = stamps.get(key);
    if (!cv) {
      const [made, g] = newCanvas(h * 2, h * 2);
      g.translate(-left, -top);
      g.lineJoin = "round";
      g.lineCap = "round";
      draw(g);
      stamps.set(key, cv = made);
    }
    c.drawImage(cv, left, top, h * 2, h * 2);
  }
  function compose(c, scene, s) {
    const { shape: shape2, floorIndex } = scene, W = SIZE.stageW, H = SIZE.stageH;
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.drawImage(s.sheet, 0, 0, W, H);
    c.drawImage(darkness(shape2), 0, 0, W, H);
    c.globalAlpha = 0.9;
    c.drawImage(s.border, 0, 0, W, H);
    c.globalAlpha = 1;
    around(c, shape2, floorIndex);
    rooms(c, scene);
    const [mx, my] = scene.me, r = shape2.ts * REACH.light, g = c.createRadialGradient(mx, my, 0, mx, my, r);
    g.addColorStop(0, SKIN.gold + "4a");
    g.addColorStop(0.45, SKIN.gold + "1e");
    g.addColorStop(1, SKIN.gold + "00");
    c.globalCompositeOperation = "soft-light";
    c.fillStyle = g;
    c.fillRect(mx - r, my - r, r * 2, r * 2);
    c.fillRect(mx - r, my - r, r * 2, r * 2);
    c.globalCompositeOperation = "source-over";
  }
  function darkness(shape2) {
    const [cv, c] = newCanvas(), { x, y, w, h } = WINDOW;
    const slash = (g, cx, cy, len, tilt, lw, a) => {
      const dx = Math.cos(tilt) * len / 2, dy = Math.sin(tilt) * len / 2;
      g.globalAlpha = a;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(cx - dx, cy - dy);
      g.quadraticCurveTo(cx + dy * 0.12, cy - dx * 0.12, cx + dx, cy + dy);
      g.stroke();
    };
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    stamp(c, "coal", x + w / 2, y + h / 2, w / 2 + 2, (g) => {
      const coal = seeded(7, 23);
      g.globalAlpha = MAP2.night;
      g.fillStyle = SKIN.dark;
      g.fillRect(x, y, w, h);
      g.strokeStyle = MAP2.paper[1];
      for (let i = 0; i < 620; i++) slash(g, x + coal() * w, y + coal() * h, 22 + coal() * 46, -0.85 + (coal() - 0.5) * 0.22, 0.7 + coal() * 1.1, 0.05 + coal() * 0.1);
    });
    c.globalCompositeOperation = "destination-out";
    for (const s of shape2.spots) stamp(c, "open" + s.x + "," + s.y + s.known, s.cx, s.cy, shape2.ts * 1.75, (g) => {
      const rand = seeded(s.x, s.y, 21), reach2 = shape2.ts * (s.known ? REACH.open : REACH.peek), n = s.known ? 60 : 18;
      const f = g.createRadialGradient(s.cx, s.cy, reach2 * 0.2, s.cx, s.cy, reach2 * 1.15);
      f.addColorStop(0, SKIN.dark + "b8");
      f.addColorStop(1, SKIN.dark + "00");
      g.fillStyle = f;
      g.fillRect(s.cx - reach2 * 1.2, s.cy - reach2 * 1.2, reach2 * 2.4, reach2 * 2.4);
      g.strokeStyle = SKIN.dark;
      for (let i = 0; i < n; i++) {
        const a = rand() * 6.3, d = Math.sqrt(rand()) * reach2;
        slash(g, s.cx + Math.cos(a) * d, s.cy + Math.sin(a) * d, shape2.ts * (0.35 + rand() * 0.5), -0.75 + (rand() - 0.5) * 0.7, 3 + rand() * 6, 0.16 + rand() * 0.28);
      }
    });
    return cv;
  }
  function around(c, shape2, floorIndex) {
    const step = 6.5, reach2 = shape2.ts * 0.24, x1 = WINDOW.x + WINDOW.w, y1 = WINDOW.y + WINDOW.h;
    for (let gy = WINDOW.y; gy < y1; gy += step) for (let gx = WINDOW.x; gx < x1; gx += step) {
      const rand = seeded(gx * 2, gy * 2, 31), x = gx + rand() * step, y = gy + rand() * step, d = wallDistance(shape2, x, y);
      if (d < 0.5 || d > reach2 * (0.75 + rand() * 0.5)) continue;
      const pen = new Pen(c, SKIN.ink, rand), a = 0.75 * (1 - d / (reach2 * 1.35));
      if (floorIndex === 0) {
        const g = rand() * Math.PI, ux = Math.cos(g), uy = Math.sin(g), l = 3.6 + rand() * 1.4;
        for (let k = -1; k <= 1; k++) pen.flick([x - ux * l - uy * k * 2.3, y - uy * l + ux * k * 2.3], [x + ux * l - uy * k * 2.3, y + uy * l + ux * k * 2.3], 0.8, a);
      } else {
        const e = 0.6, nx = wallDistance(shape2, x + e, y) - d, ny = wallDistance(shape2, x, y + e) - d, k = Math.hypot(nx, ny) || 1, ux = nx / k, uy = ny / k;
        if (floorIndex === 1) {
          if (rand() < 0.45) {
            c.globalAlpha = a;
            c.fillStyle = SKIN.ink;
            c.beginPath();
            c.ellipse(x, y, 0.6 + rand() * 0.7, 0.5 + rand() * 0.5, rand() * 3, 0, 7);
            c.fill();
            c.globalAlpha = 1;
          } else pen.line([[x - uy * 4.4 - ux, y + ux * 4.4 - uy], [x + ux * 1.2, y + uy * 1.2], [x + uy * 4.4 - ux, y - ux * 4.4 - uy]], 0.9, a, 0);
        } else {
          const l = 4 + rand() * 4, s = (rand() - 0.5) * 5;
          pen.flick([x, y], [x + ux * l - uy * s, y + uy * l + ux * s], 0.9, a, 3);
        }
      }
    }
  }
  function fade(c, h, color) {
    if (!h.open) return color;
    const g = c.createLinearGradient(h.a[0], h.a[1], h.b[0], h.b[1]);
    g.addColorStop(0, color);
    g.addColorStop(0.52, color);
    g.addColorStop(0.96, color + "00");
    return g;
  }
  var mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  function rooms(c, scene) {
    const { shape: shape2, colors, floorIndex } = scene, { spots, halls } = shape2;
    const spotPaths = spots.map((s) => new Path2D(closedPath(s.pts))), hallPaths = halls.map((h) => new Path2D(closedPath(h.pts))), rims = spots.map((s) => closedPoints(s.pts));
    const around2 = (pts, rand, grow) => {
      const n = pts.length, k = Math.floor(rand() * n), h1 = rand() * 6.3, h2 = rand() * 6.3, cx = pts.reduce((v, p) => v + p[0], 0) / n, cy = pts.reduce((v, p) => v + p[1], 0) / n;
      return Array.from({ length: n + 4 }, (_, i) => {
        const [x, y] = pts[(k + i) % n], d = Math.hypot(x - cx, y - cy) || 1, g = grow + Math.sin(i / n * 12.6 + h1) * 0.7 + Math.sin(i / n * 31 + h2) * 0.35;
        return [x + (x - cx) / d * g, y + (y - cy) / d * g];
      });
    };
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    c.globalAlpha = 0.3;
    c.strokeStyle = SKIN.dark;
    c.lineWidth = 8;
    for (const p of [...spotPaths, ...hallPaths.filter((_, i) => !halls[i].open)]) c.stroke(p);
    c.globalAlpha = 1;
    const hallStamp = (h, part, draw) => stamp(c, part + h.a.join() + ">" + h.b.join() + h.open, (h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2, shape2.ts * 0.62 + 6, draw);
    const spotStamp = (s, part, draw) => stamp(c, part + s.x + "," + s.y + s.known + (colors[s.x + "," + s.y] ?? ""), s.cx, s.cy, s.r * 1.45 + 8, draw);
    halls.forEach((h) => hallStamp(h, "wall", (g) => {
      const pen = new Pen(g, fade(g, h, SKIN.ink), seeded(h.a[0], h.b[1], 43)), n = h.pts.length / 2;
      for (const side of [h.pts.slice(0, n), h.pts.slice(n)]) {
        pen.line(side, 4.6, 1, 0, false);
        if (h.a[0] < h.b[0]) pen.line(side.map(([x, y]) => [x + 0.8, y - 0.9]), 1.4, 0.6, 0.4, false);
      }
    }));
    spots.forEach((s, i) => spotStamp(s, "rim", (g) => {
      const rand = seeded(s.x, s.y, 41), pen = new Pen(g, SKIN.ink, rand), a = s.known ? 1 : 0.6;
      pen.line(around2(rims[i], rand, 0.2), 4.4, a, 0, false);
      pen.line(around2(rims[i], rand, 2.4), 0.9, a * 0.7, 0.35, false);
    }));
    halls.forEach((h, i) => hallStamp(h, "floor", (g) => {
      g.fillStyle = fade(g, h, SKIN.tile);
      g.fill(hallPaths[i]);
      if (!h.open) new Pen(g, mix(SKIN.tile, SKIN.ink, 0.35), seeded(h.a[0], h.b[1], 44)).hatch(closedPoints(h.pts), -0.8, 3.4, 1, 0.5);
    }));
    spots.forEach((s, i) => spotStamp(s, "fill", (g) => {
      const p = spotPaths[i], rim = rims[i], rand = seeded(s.x, s.y, 42), color = s.known ? colors[s.x + "," + s.y] ?? SKIN.tile : SKIN.dark, tilt = -0.75 + (rand() - 0.5) * 0.5;
      g.fillStyle = color;
      g.fill(p);
      if (s.known) {
        new Pen(g, mix(color, SKIN.ink, 0.3), rand).hatch(rim, tilt, 2.7, 1.9, 0.5);
        new Pen(g, mix(color, SKIN.ink, 0.16), rand).hatch(rim, tilt + 0.5, 4.2, 1.5, 0.45);
      }
      new Pen(g, SKIN.dark, rand).hatch(rim, tilt + 1.4, 2.6, 1, s.known ? 0.6 : 0.4, [0.55, 0.83]);
      if (s.known) {
        g.save();
        g.clip(p);
        floorMarks(new Pen(g, SKIN.ink, rand), s, floorIndex);
        g.restore();
      }
      new Pen(g, SKIN.dark, rand).line(around2(rim, rand, -1.6), 1.2, 0.6, 0.3, false);
    }));
    c.restore();
  }
  function floorMarks(p, s, floorIndex) {
    const { rand } = p, a = 0.2;
    for (let i = 0; i < 5; i++) {
      const g = rand() * Math.PI * 2, d = s.r * (0.72 + rand() * 0.25), x = s.cx + Math.cos(g) * d, y = s.cy + Math.sin(g) * d, l = s.r * 0.3;
      if (floorIndex === 0) {
        p.line([[x - l, y], [x + l, y + (rand() - 0.5) * 2]], 0.7, a, 0.2);
        p.line([[x, y], [x + 1, y + l]], 0.7, a, 0.2);
      } else if (floorIndex === 1) p.line([[x - l * 0.7, y], [x, y - 2], [x + l * 0.7, y + 1]], 0.8, a, 0.1);
      else p.line([[x, y], [x - Math.cos(g + 0.5) * l, y - Math.sin(g + 0.5) * l], [x - Math.cos(g - 0.2) * l * 1.9, y - Math.sin(g - 0.2) * l * 1.9]], 0.9, a, 0);
    }
  }

  // Tools/style-samples/settings-look/art.ts
  var L2 = (...n) => Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2], n[i * 2 + 1]]);
  var teeth = (r0, r1, n) => Array.from({ length: n }, (_, i) => i).flatMap((i) => [[-0.32, r0], [-0.2, r1], [0.2, r1], [0.32, r0]].map(([o, r]) => {
    const a = (i + o) / n * Math.PI * 2 - Math.PI / 2;
    return [12 + Math.cos(a) * r, 12 + Math.sin(a) * r];
  }));
  var ring = (cx, cy, rx, ry, n = 12) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(i / n * 6.283 - 1) * rx, cy + Math.sin(i / n * 6.283 - 1) * ry]);
  var ART3 = {
    // 角笛：口から先へ太くなる曲がった角。金の輪と、鳴っている印
    horn: {
      fill: [{ c: SKIN.woodLight, p: L2(3, 5.4, 4.2, 10.6, 7.6, 15.6, 12.6, 18.4, 18.4, 18, 22, 14.4, 16.6, 8.4, 15, 11.6, 12, 12.4, 8.8, 10.4, 6, 4.8) }, { c: SKIN.gold, p: L2(3, 5.4, 3.6, 8, 7, 7, 6, 4.8), a: 0.9 }, { c: SKIN.dark, p: L2(16.6, 8.4, 19.6, 9.8, 22, 14.4, 19.2, 13.4), a: 0.8 }],
      line: [{ p: L2(3, 5.4, 4.2, 10.6, 7.6, 15.6, 12.6, 18.4, 18.4, 18, 22, 14.4), w: 2.1 }, { p: L2(6, 4.8, 8.8, 10.4, 12, 12.4, 15, 11.6, 16.6, 8.4), w: 1.7 }, { p: L2(16.6, 8.4, 19.8, 9.6, 22, 14.4), w: 1.8 }, { p: L2(16.6, 8.4, 18.4, 12.4, 22, 14.4), w: 1.5 }, { p: L2(2.8, 5.6, 4.4, 4.4, 6.2, 4.7), w: 1.8 }, { p: L2(3.7, 8.3, 5.4, 7.9, 7.2, 7), w: 1.4 }, { p: L2(9.4, 16.6, 10.4, 14, 11.6, 12.4), w: 1.3 }, { p: L2(20, 6.6, 21.2, 4.2), w: 1.6 }, { p: L2(22, 8.4, 23.8, 7.4), w: 1.6 }, { p: L2(17.4, 5.4, 17.4, 2.8), w: 1.6 }]
    },
    // ランタン：つり輪・かさ・ガラス・中の火
    lantern: {
      fill: [{ c: SKIN.gold, p: L2(8, 8.4, 16, 8.4, 17.6, 18.4, 6.4, 18.4), a: 0.42 }, { c: SKIN.wood, p: L2(9.6, 4.6, 14.4, 4.6, 17, 8.2, 7, 8.2), a: 0.9 }, { c: SKIN.wood, p: L2(6, 18.4, 18, 18.4, 18.6, 21.2, 5.4, 21.2), a: 0.9 }, { c: SKIN.fire, p: L2(12.2, 9.8, 14.4, 13.4, 13.8, 16.6, 12, 17.6, 10.2, 16.6, 9.8, 13.6), a: 1 }, { c: SKIN.gold, p: L2(12.1, 12.6, 13.2, 15, 12, 17, 10.9, 15), a: 1 }],
      line: [{ p: L2(9.6, 4.4, 9.4, 2.2, 12, 1, 14.6, 2.2, 14.4, 4.4), w: 1.5 }, { p: L2(9.4, 4.6, 14.6, 4.6), w: 1.8 }, { p: L2(9.4, 4.6, 6.6, 8.2, 12, 8.8, 17.4, 8.2, 14.6, 4.6), w: 1.7 }, { p: L2(7.8, 8.6, 6.4, 18.2), w: 1.8 }, { p: L2(16.2, 8.6, 17.6, 18.2), w: 1.8 }, { p: L2(5.4, 18.4, 12, 18.9, 18.8, 18.3), w: 1.9 }, { p: L2(5.4, 18.6, 5.2, 21.4, 12, 21.9, 18.8, 21.3, 18.6, 18.5), w: 1.9 }, { p: L2(12.2, 9.8, 14.3, 13.4, 13.7, 16.7, 12, 17.7, 10.3, 16.7, 9.9, 13.6, 12.2, 9.8), w: 1 }]
    },
    // 指さす革の手袋
    hand: {
      fill: [{ c: SKIN.woodLight, p: L2(8.8, 13, 8.8, 4.2, 10.2, 2.8, 11.8, 4.2, 12, 10, 13.8, 9.4, 15.2, 10.4, 16.8, 10.4, 17.8, 11.6, 19.2, 12.2, 19.4, 16, 17.4, 19.6, 10, 19.6, 5, 14.8, 5.6, 13, 7.2, 13), a: 0.75 }, { c: SKIN.atk, p: L2(9.4, 19.4, 17.8, 19.4, 18.4, 22.6, 9, 22.6), a: 0.85 }],
      line: [{ p: L2(9, 14.6, 8.8, 9, 8.8, 4.4, 10.3, 2.7, 11.8, 4.4, 12, 11.4), w: 1.9 }, { p: L2(12, 11, 13.6, 9.5, 15.2, 10.6, 15.2, 13), w: 1.6 }, { p: L2(15.2, 11.2, 16.6, 10.3, 18, 11.8, 17.8, 13.6), w: 1.6 }, { p: L2(18, 12.6, 19.4, 12.4, 19.6, 15.8, 17.6, 19.4), w: 1.9 }, { p: L2(9, 14.6, 7, 12.9, 5.2, 13.6, 5.6, 15.6, 9.8, 19.6), w: 1.9 }, { p: L2(9.2, 19.4, 13.4, 19.9, 18, 19.3), w: 1.8 }, { p: L2(9.2, 19.4, 8.8, 22.6, 13.6, 23.1, 18.6, 22.5, 18, 19.3), w: 1.8 }]
    },
    // 開いた巻物
    scroll: {
      fill: [{ c: SKIN.ink, p: L2(5.4, 5, 18.6, 5, 18.2, 12, 18.8, 19, 5.4, 19, 5.8, 12), a: 0.3 }, { c: SKIN.woodLight, p: L2(3.2, 3.2, 20.8, 3.2, 20.8, 6, 3.2, 6), a: 0.9 }, { c: SKIN.woodLight, p: L2(3.2, 18.2, 20.8, 18.2, 20.8, 21, 3.2, 21), a: 0.9 }],
      line: [{ p: L2(3, 3.4, 12, 3, 21, 3.4), w: 1.8 }, { p: L2(3, 6.2, 12, 6.6, 21, 6.1), w: 1.8 }, { p: ring(2.8, 4.8, 1.2, 1.6), w: 1.3 }, { p: ring(21.2, 4.8, 1.2, 1.6), w: 1.3 }, { p: L2(5.4, 6.4, 5.9, 12, 5.3, 18.2), w: 1.7 }, { p: L2(18.6, 6.4, 18.1, 12, 18.8, 18.2), w: 1.7 }, { p: L2(3, 18.2, 12, 17.8, 21, 18.2), w: 1.8 }, { p: L2(3, 21.2, 12, 21.6, 21, 21.1), w: 1.8 }, { p: ring(2.8, 19.7, 1.2, 1.6), w: 1.3 }, { p: ring(21.2, 19.7, 1.2, 1.6), w: 1.3 }, { p: L2(8, 9.4, 12, 9.1, 16, 9.5), w: 1.4 }, { p: L2(8.2, 12.3, 12, 12.1, 15, 12.4), w: 1.4 }, { p: L2(8, 15.1, 11, 14.9, 13.4, 15.2), w: 1.4 }]
    },
    // 燃えるたき火（案5の場面）。地図の休憩のマーク（rest）より、火の色を濃くする
    fire: {
      fill: [{ c: SKIN.wood, p: L2(3, 16.6, 12, 18.6, 21, 21, 20.4, 22.6, 11.6, 20.8, 3, 18.4), a: 1 }, { c: SKIN.woodLight, p: L2(21, 16.6, 12, 18.6, 3, 21, 3.6, 22.8, 12.4, 20.8, 21, 18.4), a: 1 }, { c: SKIN.atk, p: L2(12.4, 0.4, 15, 5, 17.6, 6.6, 18.8, 11.6, 17.4, 16.4, 12, 18.6, 6.8, 16.4, 5.2, 11.4, 7.4, 6.8, 9.8, 5.6), a: 0.85 }, { c: SKIN.fire, p: L2(12.3, 4, 14.4, 8.4, 16.8, 11.6, 15.6, 16, 12, 17.8, 8.4, 16, 7.2, 11.8, 9.8, 8.6), a: 1 }, { c: SKIN.gold, p: L2(12.2, 8.6, 14.4, 12.6, 13.6, 16.2, 12, 17.4, 10.2, 16.2, 9.6, 12.8), a: 1 }, { c: SKIN.text, p: L2(12, 12.6, 13, 15, 12, 17, 11, 15), a: 0.9 }],
      line: [{ p: L2(3, 16.8, 12, 18.9, 21, 21.4), w: 1.3 }, { p: L2(21, 16.8, 12, 18.9, 3, 21.4), w: 1.3 }, { p: L2(3.4, 19.4, 7.4, 20.2), w: 0.9 }, { p: L2(20.4, 19.4, 16.6, 20.2), w: 0.9 }]
    },
    // 歯車（設定を開くボタン）
    gear: {
      fill: [{ c: SKIN.steel, p: teeth(7.2, 10.2, 8), a: 0.45 }],
      line: [{ p: [...teeth(7.2, 10.2, 8), teeth(7.2, 10.2, 8)[0]], w: 1.7 }, { p: ring(12, 12, 3.2, 3.2), w: 1.7 }]
    },
    // 牙のある門（出口）
    gate: {
      fill: [{ c: SKIN.gold, p: L2(6.6, 21, 6.6, 11.6, 9, 7.6, 12, 6.4, 15, 7.6, 17.4, 11.6, 17.4, 21), a: 0.5 }, { c: SKIN.stone, p: L2(3, 21, 3, 11, 6, 5, 12, 2.4, 18, 5, 21, 11, 21, 21, 17.4, 21, 17.4, 11.6, 15, 7.6, 12, 6.4, 9, 7.6, 6.6, 11.6, 6.6, 21), a: 0.5 }],
      line: [{ p: L2(3, 21.4, 2.8, 11.4, 6, 5, 12, 2.3, 18, 5, 21.2, 11.4, 21, 21.4), w: 2 }, { p: L2(6.7, 21.2, 6.6, 12, 9, 7.7, 12, 6.4, 15, 7.7, 17.4, 12, 17.3, 21.2), w: 1.7 }, { p: L2(8.6, 8.4, 9.4, 11.8, 10.4, 7.2), w: 1.5 }, { p: L2(11, 6.9, 12, 10.6, 13, 6.9), w: 1.5 }, { p: L2(13.6, 7.2, 14.6, 11.8, 15.4, 8.4), w: 1.5 }, { p: L2(1.6, 21.6, 12, 21.9, 22.4, 21.5), w: 2 }]
    }
  };
  function icon(name, size, seed = 0, thin = 1) {
    const art = ART3[name];
    if (!art) return markSvg(name, size, seed);
    const rand = seeded(name.length, name.charCodeAt(0), seed, 9), j = () => (rand() - 0.5) * 0.5;
    const wash = art.fill.map(({ c, p, a }) => {
      const dx = j() * 1.2, dy = j() * 1.2;
      return '<path d="' + closedPath(p.map(([x, y]) => [x + dx, y + dy])) + '" fill="' + c + '" opacity="' + (a ?? 0.55) + '"/>';
    }).join("");
    const ink = art.line.map(({ p, w }) => '<path d="' + brush(p.map(([x, y]) => [x + j() * 0.6, y + j() * 0.6]), (w ?? 1.7) * thin, rand, 0.3 * thin, 1.7 * Math.max(0.5, thin)) + '"/>').join("");
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" style="display:block;pointer-events:none;overflow:visible">' + wash + '<g fill="' + SKIN.ink + '">' + ink + "</g></svg>";
  }
  var ROOMS = [["sound", 0, 1, SKIN.tileChest], ["view", 1, 0, SKIN.tileRest], ["control", 1, 1, SKIN.tileTrap], ["play", 2, 1, SKIN.tileMystery], ["party", 3, 1, SKIN.tileShop], ["exit", 2, 2, SKIN.tileFight]];
  var TS = 106;
  var GX = 188;
  var GY = 74;
  var tiles = Array.from({ length: 3 }, (_, y) => Array.from({ length: 4 }, (_2, x) => ({ type: ROOMS.some((r) => r[1] === x && r[2] === y) ? "chest" : "wall", seen: true, cleared: false })));
  var shape = mapShape({ map: { w: 4, h: 3, start: [0, 0], boss: [9, 9], tiles }, players: [], pos: {} }, 0, GX, GY, TS);
  var rooms2 = Object.fromEntries(ROOMS.map(([id, x, y]) => {
    const s = shape.spots.find((q) => q.x === x && q.y === y);
    return [id, { cx: s.cx - 154, cy: s.cy - 66, r: s.r, pts: s.pts.map(([a, b]) => [a - 154, b - 66]) }];
  }));
  Object.assign(globalThis, { PEN: { SKIN, MAP: MAP2, brush, loop, seeded, smooth: Pen.smooth, closedPath, closedPoints, pawnMark, markSvg, icon, rooms: rooms2, drawRooms: () => mountMap({ floorIndex: 0, shape, colors: Object.fromEntries(ROOMS.map(([, x, y, c]) => [x + "," + y, c])), me: [396, 236] }) } });
})();
