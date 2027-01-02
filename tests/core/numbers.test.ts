import { describe, expect, it } from "vitest";
import characters from "../../data/characters.json";
import floors from "../../data/floors.json";
import gear from "../../data/gear.json";
import { plainFight } from "./fights";
import {
    type ActExtra, type Card, type CardDef, type EnemySpec, type FoeDef, CARD_DEFS, FAV_DISCOUNT, GearDef, PASSIVES, RELICS, SPIRIT, allFoeDefs, applyAction, bossHpPercent, costOf, doneText, enemyPercent, gearList, isBuffCard, isHealCard, newRun, priceFor, rarityOf, roleCardIds, roundHalfUp, sellPrice, canUpgrade, upgradeText, upgraded, soloHpPercent, startSoloBattle, starterDeck,
} from "../../src/core/index";

/*
 * いまの data/ の数字の確かめ。強さを調整したときに、説明文の直し忘れや、極端な数字に気づくためのもの。
 */
/** 中にある数字を全部集める（入れ子も） */
const numbers = (o: unknown): number[] => (typeof o === "number" ? [Math.abs(o)] : o && typeof o === "object" ? Object.values(o).flatMap(numbers) : []);
/** 文に出てくる数字。「2倍」「2番目」「2回出せる」のような言い回しの数は、効果の数値としては持っていないので見ない */
const inText = (t: string): number[] => (t.replace(/\d+(倍|番目|回出せる)/g, "").match(/\d+/g) ?? []).map(Number);
/** 合成して能力が変わったあとの、カードの中身と文（段ごと）。変わらない項目は、もとのカードのまま */
const steps = (d: CardDef): { n: number; at: CardDef; set: Partial<CardDef> }[] => (d.evolve ?? []).map(({ n, text, set }) => ({ n, at: { ...d, ...set, text, evolve: undefined }, set }));
/** 「強くする」で強くしたあとの、カードの中身と文（攻撃や守りの数字が増えないカードだけにある） */
const upped = (d: CardDef): { at: CardDef; set: Partial<CardDef> }[] => (d.up ? [{ at: { ...d, ...d.up.set, text: d.up.text, evolve: undefined, up: undefined }, set: d.up.set }] : []);
/** 合成・強くしたあとの形を、全部（said＝どの形か） */
const forms = (d: CardDef): { said: string; at: CardDef; set: Partial<CardDef> }[] => [...steps(d).map(s => ({ ...s, said: "合成" + s.n + "回" })), ...upped(d).map(s => ({ ...s, said: "強くした" }))];
/** 強くしたときの伸びが、決まり（1.25倍か＋1）より大きいカードと、その理由 */
const BIGGER: Record<string, string> = { 柳の舞: "主な効果（受け流し）に数字が無く、反撃5の1.25倍（6）では、強くした意味がほとんど無いため" };
/** 強くすると、合成1回では変わらない所が良くなるカードと、その理由。合成すると、その分は無くなる（合成できあがりは、選ぶ前に画面で見える） */
const ASIDE: Record<string, string> = {
    狂戦士の咆哮: "合成は、攻撃が2倍→3倍。間の数（2.5倍）は作らず、失う体力を減らす", 完全回避: "合成は、次の番もつづく。間の数が無いので、コストを下げる", 庇い流し: "合成は、次の番もつづく。間の数が無いので、カードを1枚引く",
    返し技: "合成は、コスト3→2。強くするだけで同じにならないように、カードを1枚引く", いっせいの合図: "合成は、召喚獣が2回行動する。間の数が無いので、引く枚数を増やす",
};
/** 数字がコードの決まりの側にあるもの（id：文に出てもよい数） */
const KNOWN: Record<string, number[]> = { k269: [30] };                              // 賭場の常連の「最大＋30％」

describe("説明文の数字と、効果の数字が合っている", () =>
{
    it("カード：文に出てくる数字は、必ずそのカードの数値にある", () =>
    {
        const bad = CARD_DEFS.flatMap(d =>
        {
            const have = new Set([...numbers({ ...d, up: undefined }), d.g + (d.selfG ?? 0), 1, (d.drawAll ?? 0) + (d.drawSolo ?? 0), (d.energy ?? 0) + (d.giveEnergy ?? 0), ...(d.evolve ? [2] : []), ...(KNOWN[d.id] ?? [])]);   // 1＝「1枚」「1回」など／守りの連鎖の「自分は」と、世話焼き・水晶の覗き見などの「1人なら」は、全員の分との合計／「2回で」は合成の回数
            return inText(d.text).filter(n => !have.has(n)).map(n => d.id + " " + d.name + "：" + n + "「" + d.text + "」");
        });
        expect(bad.join("\n")).toBe("");
    });
    it("カード：文には、攻撃のあるカードだけ {a}、守りのあるカードだけ {g} が1つずつある（数が抜けたり、無い効果が出たりしない）。どの文も「。」で終わる", () =>
    {
        const count = (t: string, k: string): number => t.split(k).length - 1;
        const bad = CARD_DEFS.flatMap(d => [d, ...forms(d).map(s => s.at)])
            .filter(d => count(d.text, "{a}") !== (d.a > 0 ? 1 : 0) || count(d.text, "{g}") !== (d.g > 0 ? 1 : 0) || !d.text.endsWith("。")).map(d => d.id + " " + d.name + "「" + d.text + "」");
        expect(bad.join("\n")).toBe("");
    });
    it("カード：合成したあと・強くしたあとの文も、中身の数字と合っている。変わった数字は、必ず文に出ている（文か中身の、片方だけの直し忘れに気づくため）", () =>
    {
        const bad = CARD_DEFS.flatMap(d => forms(d).flatMap(({ said: form, at, set }) =>
        {
            const have = new Set([...numbers(at), 1, (at.drawAll ?? 0) + (at.drawSolo ?? 0), (at.energy ?? 0) + (at.giveEnergy ?? 0), ...(KNOWN[d.id] ?? [])]), said = inText(at.text), who = d.id + " " + d.name + "（" + form + "）：";
            const { cost, stay, ...shown } = set;                                                             // コストは、カードの左上の玉に出る。「この番と次の番」は、2という数字では書かない
            return [...said.filter(x => !have.has(x)).map(x => who + "文の " + x + " が中身に無い「" + at.text + "」"),
                ...numbers(shown).filter(x => x >= 2 && !(x === 99 && at.text.includes("戦いの間")) && !((at.text.match(/\d+/g) ?? []) as string[]).includes(String(x))).map(x => who + "中身の " + x + " が文に無い「" + at.text + "」"),
                ...(stay === undefined || at.text.includes(stay === 2 ? "この番と次の番" : "この番から" + stay + "番の間") ? [] : [who + "続く番の数が文と違う「" + at.text + "」"])];
        }));
        expect(bad.join("\n")).toBe("");
    });
    it("いま出るカードは、合成すると必ず強くなる：攻撃か守りの数字があるか、合成したあとの中身が決めてある。段が進むほど、どの数字も下がらない（コストと、自分が失う体力だけは、上がらない）", () =>
    {
        expect(CARD_DEFS.filter(d => !d.retired && !d.a && !d.g && !d.evolve).map(d => d.id + " " + d.name)).toEqual([]);      // 特別な合成でしかできないカードも。例外は無い（変更前は、そのうちの9枚と「呪いの囁き」が、まだ強くならなかった）
        const flat = (o: object, path = ""): [string, number][] => Object.entries(o).flatMap(([k, x]) => (typeof x === "number" || typeof x === "boolean" ? [[path + k, Number(x)] as [string, number]] : x && typeof x === "object" ? flat(x as object, path + k + ".") : []));
        const bad = CARD_DEFS.filter(d => !d.retired).flatMap(d =>
        {
            const all = [{ ...d, evolve: undefined, cost: d.cost ?? 1 } as CardDef, ...steps(d).map(s => ({ ...s.at, cost: s.at.cost ?? 1 }) as CardDef)], out: string[] = [];
            expect((d.evolve ?? []).map(s => s.n), d.name).toEqual((d.evolve ?? []).map((_, k) => k + 1));                  // 1回、2回…の順に、抜けなく書いてある
            for (let k = 1; k < all.length; k++)
            {
                const was = new Map(flat(all[k - 1]!)), now = flat(all[k]!); let up = false;
                for (const [key, x] of now)
                {
                    const old = was.get(key) ?? (key === "stay" || key === "each" ? 1 : 0), less = /(^|\.)(cost|hurt)$/.test(key) ? x > old : x < old;
                    if (less) out.push(d.id + " " + d.name + "（合成" + k + "回）：" + key + " " + old + "→" + x);
                    if (x !== old) up = true;
                }
                if (!up) out.push(d.id + " " + d.name + "（合成" + k + "回）：前の段と同じ");
            }
            return out;
        });
        expect(bad.join("\n")).toBe("");
    });
    it("いま出るカードは、どの階の強さで手に入れても、全部「強くする」で強くできる。攻撃か守りの数字が増えるカードには、強くしたときの中身（up）は使わない", () =>
    {
        const now = CARD_DEFS.filter(d => !d.retired), bad = floors.floors.flatMap(({ cardScale: k }) => now.flatMap(d =>
        {
            const c: Card = { a: roundHalfUp(d.a * k), g: roundHalfUp(d.g * k), n: 0, id: d.id }, u = upgraded(c), more = u.a > c.a || u.g > c.g;
            return !canUpgrade(c) || !!u.up === more || (more && upgradeText(c, u) === "") ? [d.id + " " + d.name + "（×" + k + "）"] : [];
        }));
        expect(bad).toEqual([]);
        expect(now.filter(d => d.up && roundHalfUp(d.a * floors.player.mergeRate) > d.a).map(d => d.name)).toEqual([]);      // 数字が増えるカードに up を書いても使われないので、書きまちがい
    });
    it("強くしたときの中身：伸びは、数字のあるカードと同じ1.25倍か、＋1（コストと、自分が失う体力は－1）。「回復 10→13」の書き方（note）も、変わった数字と合っている", () =>
    {
        const flat = (o: object, path = ""): [string, number][] => Object.entries(o).flatMap(([k, x]) => (typeof x === "number" ? [[path + k, x] as [string, number]] : x && typeof x === "object" ? flat(x as object, path + k + ".") : []));
        const bad = CARD_DEFS.filter(d => d.up).flatMap(d =>
        {
            const was = new Map(flat({ ...d, evolve: undefined, up: undefined, cost: d.cost ?? 1 })), up = d.up!, note = up.note.replace(/[＋－倍％]/g, ""), out: string[] = [], seen: string[] = [];
            for (const [key, x] of flat(up.set))
            {
                const old = was.get(key) ?? 0, pair = old + "→" + x, less = /(^|\.)(cost|hurt)$/.test(key); if (x === old) continue;
                if (less ? x !== old - 1 : x !== old + 1 && x !== roundHalfUp(old * floors.player.mergeRate) && !(d.name in BIGGER)) out.push("伸びが決まりと違う：" + key + " " + pair);
                if (!/burst$/.test(key) && !note.split(/[、 ]/).includes(pair)) out.push("note に無い：" + pair);      // 亡霊が去るときのダメージは、2行に入らないので、カードの文だけに出す
                seen.push(pair);
            }
            if (!seen.length) out.push("もとと同じ");
            for (const p of note.match(/\d+→\d+/g) ?? []) if (!seen.includes(p)) out.push("中身に無い note：" + p);
            if (!/^[^、]+ [^、]+(、[^、]+)?$/.test(up.note)) out.push("note の形：" + up.note);
            return out.map(t => d.id + " " + d.name + "：" + t);
        });
        expect(bad.join("\n")).toBe("");
    });
    it("強くした形は、合成1回の形より強くない（合成する意味が無くならないように）。合成1回とは別の所が良くなるカードは、理由を書いた一覧（ASIDE）だけ", () =>
    {
        type Nums = Map<string, number>; const nums = (o: object): Nums => new Map(Object.entries(o).flatMap(([k, x]): [string, number][] => typeof x === "number" ? [[k, x]] : x && typeof x === "object" ? [...nums(x)].map(([q, y]) => [k + "." + q, y]) : []));
        const bad = CARD_DEFS.filter(d => d.up && steps(d).length).flatMap(d =>
        {
            const plain = { ...d, evolve: undefined, up: undefined, cost: d.cost ?? 1 }, [was, up, one] = [plain, { ...plain, ...d.up!.set }, { ...plain, ...steps(d)[0]!.set }].map(nums) as [Nums, Nums, Nums], at = (m: Nums, k: string): number => m.get(k) ?? 0;
            const over = [...up.keys()].filter(k => at(up, k) !== at(was, k) && Math.sign(at(up, k) - at(was, k)) * (at(up, k) - at(one, k)) > 0), left = [...one.keys()].some(k => at(one, k) !== at(up, k));
            return over.length && !(d.name in ASIDE) ? [d.id + " " + d.name + "：合成1回より良い " + over.join("・")] : !over.length && d.name in ASIDE ? [d.name + "：ASIDE に書かなくてよい"] : left ? [] : [d.id + " " + d.name + "：合成1回と同じ"];
        });
        expect(bad.join("\n")).toBe("");
    });
    it("「バフカード」「回復カード」「運まかせ」の印は、補助・回復・運まかせのカードのうち、その仲間に数える物だけに付いている（数え方を変えたら、印も直す）", () =>
    {
        const def = (id: string): CardDef => CARD_DEFS.find(d => d.id === id)!, seen: string[] = [];
        for (const [role, is, mark] of [["support", isBuffCard, "バフカード"], ["heal", isHealCard, "回復カード"], ["luck", (d: CardDef) => !!d.gamble, "運まかせ"]] as const)
        {
            const made = characters.characters.filter(c => c.role === role).flatMap(c => ("build" in c ? c.build : []) as string[]).filter(id => def(id).mergeOnly);
            const mine = [...roleCardIds(role), ...starterDeck(role).flatMap(c => c.id ?? []), ...made]; expect(made.length).toBe(8); seen.push(...mine);
            for (const id of mine) expect(def(id).mark, def(id).name).toBe(is(def(id)) ? mark : undefined);
        }
        for (const d of CARD_DEFS) if (d.mark && !seen.includes(d.id)) expect(d.mark === "回復カード" ? isHealCard(d) : isBuffCard(d), d.name).toBe(true);      // もう出ないカードに残っている印も、合っている
    });
    it("パッシブ：文に出てくる数字と、効果の数値が合っている", () =>
    {
        const words: [RegExp, number][] = [[/半分/, 50], [/1\.5倍/, 150], [/2倍/, 200], [/3倍/, 200], [/4割/, 40], [/3割/, 30], [/3分の1/, 33], [/同じだけ|すべて戻る|コインを失わない|1\.5倍/, 100]];
        const bad = PASSIVES.flatMap(d =>
        {
            const fx = numbers(d.fx), text = d.text.replace(/1\.5倍|[34]分の1|[34]割/g, "").replace("亡霊（攻撃" + SPIRIT.a + "・" + SPIRIT.turns + "番）", ""),      // 墓守の知恵の亡霊の強さは、効果でなく data の spirit にある
                have = new Set([...fx, 0, 1, ...(/2回以上|2倍|2体|3番/.test(text) ? [2, 3] : []), 95, 100]);
            const miss = inText(text).filter(n => !have.has(n)).map(n => d.id + " " + d.name + "：文の " + n + " が効果に無い「" + d.text + "」");
            for (const n of fx) if (n >= 2 && !((d.text.match(/\d+/g) ?? []) as string[]).includes(String(n)) && !words.some(([r, v]) => v === n && r.test(d.text)) && !["tomoe-3C", "jack-2C", "lotta-3B", "jack-3A"].includes(d.id)) miss.push(d.id + " " + d.name + "：効果の " + n + " が文に無い「" + d.text + "」");
            return miss;
        });
        expect(bad.join("\n")).toBe("");
    });
    it("カード以外（パッシブ・道具・レリック・装備の特殊効果）の説明も、カードと同じく「。」で終わる文。かっこの中では、文を切らない", () =>
    {
        const texts = [...PASSIVES, ...RELICS, ...gearList("item")].map(d => [d.name, d.text ?? ""]).concat(Object.entries(gear.effects).flatMap(([k, e]) => [[k, e.short], [k, e.text]]));
        expect(texts.length).toBeGreaterThan(200);
        expect(texts.filter(([, t]) => !/^[^。]+。([^。]+。)*$/.test(t as string) || /（[^）]*。[^）]*）/.test(t as string)).map(x => x.join("："))).toEqual([]);
    });
    it("守りを得られない番に守りカードを出しても、下の帯に {g} などの記号が出ない。どのカードの文でも同じ", () =>
    {
        expect(CARD_DEFS.map(d => doneText(d.text)).filter(t => /[{}]/.test(t) || !t.endsWith("。"))).toEqual([]);
        const run = newRun(5, 1), k8 = CARD_DEFS.find(d => d.id === "k8")!; run.picks = {};
        const s = plainFight(run, 0).st[0]!; s.noBlock = true; s.hand = [{ id: k8.id, a: k8.a, g: k8.g, n: 0 }];      // ザンクの「暴走」の2番目の番と同じ、守りを得られない状態
        const res = applyAction(run, 0, { t: "card", i: 0 });
        expect(res.ok && res.note.msg).toBe("ひと息：守りは得られなかった。カードを1枚引く。");
        s.hand = [{ a: 0, g: 5, n: 0 }];                                                                                    // 効果つきでない、ふつうの「防御」でも、理由を出す
        const plain = applyAction(run, 0, { t: "card", i: 0 });
        expect(plain.ok && plain.note.msg).toBe("守りは得られなかった。");
    });
    it("レリック・道具：文に出てくる数字と、効果の数値が合っている", () =>
    {
        const bad = [...RELICS, ...gearList("item")].flatMap(d =>
        {
            const text = d.text ?? "", said = inText(text.replace(/仲間1人|ちょうど2マス/g, "")), have = [d.amount, (d as { range?: number }).range].filter((n): n is number => n !== undefined);
            const miss = said.filter(n => !have.includes(n)).map(n => d.name + "：文の " + n + " が効果に無い「" + text + "」");
            return miss.concat(have.filter(n => n >= 2 && !inText(text).includes(n) && !(n === 50 && /半分/.test(text))).map(n => d.name + "：効果の " + n + " が文に無い「" + text + "」"));
        });
        expect(bad).toEqual([]);
    });
});

describe("強さが、極端にならない", () =>
{
    it("人数が多いほど、敵の体力は減らない", () =>
    {
        for (const f of [soloHpPercent, bossHpPercent]) for (const n of [2, 3, 4]) expect(f(n)).toBeGreaterThanOrEqual(f(n - 1));
    });
    it("ふつうの敵は、体力だけが人数の表どおりに増え、攻撃は変わらない（1体でも、群れでも）", () =>
    {
        const table = floors.hpPercentByPlayers.solo as Record<string, number>, two = table["2"]!;
        for (const n of [1, 3, 4]) for (const group of [false, true]) for (let seed = 1; seed <= 20; seed++)
        {
            const small = newRun(seed, 2), big = newRun(seed, n); big.rngState = small.rngState;                         // 同じ乱数から始めて、同じ敵を出す
            table["2"] = 100; const a = startSoloBattle(small, 0, group); table["2"] = two;                         // 2人の分を一時だけ100％にして、増やす前の体力を知る
            const b = startSoloBattle(big, 0, group), foesA = [a.enemy, ...(a.mobs ?? [])], foesB = [b.enemy, ...(b.mobs ?? [])];
            expect(foesB.map(f => f.name)).toEqual(foesA.map(f => f.name));
            expect(foesB.map(f => f.max)).toEqual(foesA.map(f => roundHalfUp(f.max * soloHpPercent(n) / 100)));
            expect(foesB.map(f => f.hp)).toEqual(foesB.map(f => f.max)); expect(foesB.map(f => f.pat)).toEqual(foesA.map(f => f.pat));
        }
    });
    it("ふつうの敵の攻撃は、階が長引いて強くなっても、体力が満タンの人を一撃では倒せない。階が進むほど、敵は強くなる", () =>
    {
        const most = enemyPercent(999), top = (s: EnemySpec): number => Math.max(...s.pat.map(x => Number(x[0]) * ((x[2] as ActExtra | undefined)?.n ?? 1)));
        /** 強みで変わる攻撃（鐘が鳴った番・お触れをやぶった番・体力が減ったあと・番ごとに増える分）も入れた、いちばん強い攻撃。増え続ける敵は、出会ってから6番目まで */
        const worst = (e: FoeDef): number => { const t = e.trait; return Math.max(top(e) + (t?.k === "grow" ? 5 * (t.up ?? 0) : t?.k === "melt" ? ((t.turns ?? 1) - 1) * (t.up ?? 0) : 0), t?.k === "flames" ? top(e) * (t.n ?? 1) : 0, t?.k === "swarm" ? top(e) * (t.n ?? 1) : 0, t?.k === "bell" ? t.dmg ?? 0 : 0, t?.ng ?? 0, ...(t?.more ?? []).map(m => m.dmg * m.n)); };
        for (const s of floors.floors.map(f => f.solo)) expect(top(s) * most / 100).toBeLessThan(floors.player.hp);
        for (const e of allFoeDefs()) expect(worst(e) * most / 100, e.name).toBeLessThan(floors.player.hp);
        for (const f of floors.floors) expect(top(f.boss)).toBeLessThan(floors.player.hp);
        for (let i = 1; i < floors.floors.length; i++) for (const k of ["solo", "boss"] as const) { const a = floors.floors[i - 1]![k], b = floors.floors[i]![k]; expect(b.max).toBeGreaterThan(a.max); expect(top(b)).toBeGreaterThan(top(a)); }
    });
    it("何度でも出せるカードで、エネルギーが増え続けることは無い（増えるカードは、出した番のうちは引き直せないので、山札の枚数で止まる）／コスト0で引けるのは1枚まで（代わりに守りかコインを使うカードは除く）", () =>
    {
        for (const d of CARD_DEFS) if ((d.cost ?? 1) === 0 && !d.once && !d.payBlock && !d.payCoin) expect((d.draw ?? 0) + (d.drawAttack ?? 0), d.name).toBeLessThanOrEqual(1);
    });
    it("レアリティは3段階。コストは0〜3", () =>
    {
        for (const d of CARD_DEFS) { expect([1, 2, 3]).toContain(rarityOf(d)); expect([0, 1, 2, 3]).toContain(d.cost ?? 1); }
    });
});

describe("商人の値引き", () =>
{
    it("値引きを全部重ねても、買って半値で売るだけではコインが増えない", () =>
    {
        const off = (d: GearDef): number => (d.effects ?? []).filter(e => e.effect === "shopDiscount").reduce((n, e) => n + e.amount, 0);
        const best = (kind: "weapon" | "armor"): string => [...gearList(kind)].sort((a, b) => off(b) - off(a))[0]!.id;
        const m = { weapon: best("weapon"), armor: best("armor"), items: [], relics: RELICS.filter(r => r.effect === "shopDiscount").map(r => r.id), passives: PASSIVES.filter(p => (p.fx as { shopOff?: number }).shopOff).map(p => p.id) };
        expect(priceFor(m, 100)).toBeLessThanOrEqual(60);                       // 本当に全部のせになっているかの確かめ（いまは55）
        let floor = 0;
        for (const kind of ["weapon", "armor", "item"] as const) for (const d of gearList(kind))
        {
            const price = roundHalfUp(d.price * (100 - FAV_DISCOUNT) / 100), cost = costOf(m, { sid: "x0", kind, id: d.id, price, was: d.price });
            expect(cost, d.name).toBeGreaterThanOrEqual(sellPrice(d)); expect(cost, d.name).toBeLessThanOrEqual(price);
            if (priceFor(m, price) < sellPrice(d)) floor++;
        }
        expect(floor).toBeGreaterThan(0);                                       // 止めないと、もうかる品がある（この止めが要る理由）
    });
});
