// 敵の強みを、画面の言葉にする。足もとの札（traitHtml）と、起きたことの知らせ（newsOf。敵の上に浮かぶ短い言葉と、下の帯の1文）。
// 文字列を作るだけで、画面（document）にはさわらない。見た目と言葉は仮（2026-12-26）
import { type Battle, foeDef, foeHp, type News, type TraitView } from "../core";
import { esc } from "./text";

/** 文字の幅（全角を1とする）。数字や記号は、およそ半分 */
const wide = (s: string): number => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? 0.55 : 1), 0);
/** 敵が並んでいるとき、札に入る幅（12px の文字で、敵1体の幅 96 に収まる長さ） */
const NARROW = 7;
/** 強みの札。narrow＝敵が並んでいて、せまいとき。名前と数が入りきらなければ、数だけにする（くわしいことは、敵をさわると出る）。数だけでは何のことか分からない強みは、短い言い方（brief）を使う */
export function traitHtml(t: TraitView, narrow: boolean): string
{
    const both = !t.count || !narrow || wide(t.name + t.count) <= NARROW;
    return '<span class="trait' + (t.hot ? " hot" : "") + '">' + (both ? esc(t.name) : "") + (t.count ? "<b>" + esc(both ? t.count : t.brief ?? t.count) + "</b>" : "") + "</span>";
}

/** 通せんぼする敵（かみしめ扉）がいるとき、後ろの敵をねらおうとした人に見せる文 */
export const WALL_NOTE = "かみしめ扉が立っている間は、後ろの敵をねらえない";

/** 起きたこと1つ。i＝敵の番号、float＝その敵の上に浮かべる短い言葉、line＝下の帯の1文、good＝遊ぶ人にとって、よいことか（文字の色を変える）、hurt＝そのとき、人が受けたダメージ（自分の上に、数を浮かべる）、must＝次にすることが変わる、大事な知らせ */
export interface Tell { i: number; float: string; line: string; good: boolean; hurt?: number; must?: boolean }
/** 強みが起こしたことを、言葉にする。whoOf＝人の番号から呼び名（自分なら「あなた」） */
export function newsOf(b: Battle, x: News, whoOf: (p: number) => string): Tell
{
    const f = foeHp(b, x.i), name = f.name, tr = foeDef(f.id)?.trait, n = x.n ?? 0, who = x.p === undefined ? "" : whoOf(x.p);
    const tell = (float: string, line: string, good = false): Tell => ({ i: x.i, float, line, good });
    switch (x.k)
    {
        case "dodge": return tell("ひらり", name + "は、ひらりとかわした");
        case "bite": return { ...tell("がぶっ", "口に手を出して、" + who + "は " + n + " ダメージを受けた"), hurt: n };
        case "wake": return tell("目を覚ました", name + "が、目を覚ました");
        case "split": return tell("分かれた", "こけ玉が、2体に分かれた");
        case "join": return tell("くっついた", "歯ころが、くっついて1体になった");
        case "open": return tell("錠が外れた", name + "の錠が外れた。受けるダメージが、もとにもどった", true);
        case "shell": return tell("こもった", name + "が、からにこもって、守り" + (tr?.g ?? 0) + "を得た");
        case "burst": return { ...tell("はじけた", name + "がはじけて、その場のみんなに " + n + " ダメージ"), hurt: x.lost ?? n };
        case "free": return tell("放した", name + "が、" + who + "を放した", true);
        case "grab": return { ...tell("つかんだ", name + "が、" + who + "をつかんだ。" + n + "ダメージを与えると放す"), must: true };
        case "out": return tell("火が消えた", name + "の火が、1つ消えた", true);
        case "eat": return tell("ぺろり", name + "が、" + who + "のカードを1枚飲みこんだ");
        case "back": return tell("返ってきた", "飲みこまれたカードが、" + n + "枚もどってきた", true);
        case "junk": return tell("くすくす", who + "の山札に、じゃまな札「くすくす」がまざった");
        case "key": return { ...tell("鍵をかけた", who + "のカード1枚に、鍵がかかった。この番は使えない"), must: true };
        case "light": return { ...tell("火がともった", name + "に、火がともった。次の番、2回行動する"), must: true };
        case "ring": return tell("ゴーン", "鐘が鳴った。この番の攻撃が、強くなる");
        case "mend": return tell("＋" + n, name + "の傷が、" + n + " なおった");
        case "melt": return tell("－" + n, name + "が、" + n + " とけた", true);
        case "sweep": return tell("はき清めた", "敵の毒・出血・弱体が消え、あなたの守りが減った");
        case "heal": return tell("＋" + n, name + "の体力が、" + n + " 回復した");
        case "return": return tr?.k === "rebuild" ? tell("起き上がった", name + "が、半分の体力で起き上がった") : tell("もどった", name + "が、もどってきた");
        case "drop": return tell("歯が落ちた", "折れた歯が、歯ころになって落ちてきた");
        case "half": return tr?.k === "jaw" ? tell("歯が折れた", name + "の歯が折れた", true) : tr?.k === "duo" ? tell("命令が2つに", "首が怒って、命令が2つずつになった")
            : tr?.k === "cage" ? { ...tell("怒った", "大あばらが怒った。次からは、2人ずつ閉じこめる"), must: true } : tr?.k === "beat" ? { ...tell("速くなった", "指揮が速くなった。次の番から、休みが無くなる"), must: true } : tell("床が燃える", "床が熱くなった。カードを1枚出すたびに、1ダメージを受ける");
        case "floor": return { ...tell("", "床が熱くて、" + who + "は " + n + " ダメージを受けた"), hurt: n };
        case "smoke": return tell("けむり", "けむりで、敵の次の行動が見えない");
        case "cap": return tell("かさね瓦", name + "は、この番、もう体力が減らない");
        // ---- 2階の敵 ----
        case "win": return tell("勝った！", "じゃんけんに勝った。この番、" + name + "に与えるダメージが1.5倍", true);
        case "heap": return { ...tell("くずれた", "骨の山になった。" + (f.t?.lv ?? 0) + "番あとに起き上がる。その前に、もう1度こわそう", true), must: true };
        case "loose": return tell("ほどけた", name + "がほどけて、攻撃がはじめの強さにもどった", true);
        case "scrap": return tell("つぎ足した", name + "が、骨をつぎ足して強くなった");
        case "note": return tell("音" + n, "笛の音が、" + n + "つたまった");
        case "hush": return tell("音が消えた", "笛の音が、1つ消えた", true);
        case "lull": return { ...tell("眠りの音", "笛の音がそろった。この番は、カードを1枚しか出せない"), must: true };
        case "sprout": return tell("生えた", "小さなきのこが生えて、菌糸でつながった");
        case "pass": return tell("すりぬけた", "小さいダメージは、" + name + "をすりぬける");
        case "puff": return tell(n > 0 ? "わた" + n : "わたが無い", n > 0 ? "わたが1つ取れた。残り" + n : "わたが全部取れて、ダメージがまるごと当たる", true);
        case "plant": return tell("わた" + n, name + "のわたが、" + n + "にもどった");
        case "sip": return tell("吸われた", "使い残したエネルギー" + n + "を吸って、" + name + "が強くなった");
        case "suckup": return tell("＋" + n, name + "が、吸った分だけ、体力を" + n + "増やした");
        case "tie": return { ...tell("糸でつないだ", who + "の手札の2枚がつながった。片方を使うと、もう片方は捨て札へ行く"), must: true };
        case "cut": return tell("", "つながっていたもう1枚は、捨て札へ行った");
        case "hatch": return { ...tell("羽化した", "まゆがやぶれて、大蛾になった"), must: true };
        case "grow": return tell("玉" + n, "骨玉の大きさが、" + n + "になった");
        case "care": return tell("＋" + n, name + "の体力が、薬で" + n + "回復した");
        case "lost": return tell("迷わせた", who + "のいちばん強いカードが、山札の底へもどった。かわりに1枚引いた");
        case "slash": return n > 0 ? { ...tell("切り返し", who + "は切り返されて、" + n + "ダメージを受けた"), hurt: n } : tell("切り返し", "切り返しを、守りで防いだ");
        case "name": return { ...tell("名を刻んだ", "この番は、名前を刻まれたカードを使えない"), must: true };
        case "spawn": return tell("出てきた", "棺の中から、小骨が出てきた");
        case "raise": return tell("起こされた", name + "が、半分の体力で起き上がった");
        case "chain": return n > 0 ? { ...tell("痛みの鎖", who + "にも、" + n + "ダメージが返ってきた"), hurt: n } : tell("痛みの鎖", "返ってきた痛みを、守りで防いだ");
        case "trip": return { ...tell("ころんだ", name + "がころんだ。この番は、攻撃してこない", true), must: true };
        case "steal": return tell("ぬすんだ", who + "のコインが、" + n + "枚ぬすまれた");
        case "flee": return tell("逃げた", name + "が、飛んで逃げた");
        case "loot": return tell("＋" + n, "ぬすまれたコインが、2倍の" + n + "枚になってもどった", true);
        case "stand": return tell("灯が消えた", name + "は、灯を1つ消して立ち上がった。残り" + n);
        case "cage": return { ...tell("閉じこめた", who + "が、骨のおりに入れられた。" + (b.ps.length > 1 ? "外の人が合計" : "") + n + "ダメージ当てると開く"), must: true };
        case "uncage": return tell("開いた", "骨のおりが開いた", true);
        case "shut": return tell("", who + "はおりの中なので、仲間の守りは届かない");
        case "step": return tell("1歩", "行列が1歩進んだ。墓まで、あと" + n + "歩");
        case "grave": return tell("墓に着いた", "行列が、墓に着いた");
        case "rise": return { ...tell("目をさました", "棺の主が、起き上がった"), must: true };
        case "tune": return { ...tell("ぴったり", "数がぴったり合った。この番、" + name + "に与えるダメージが1.5倍", true), must: true };
    }
}
