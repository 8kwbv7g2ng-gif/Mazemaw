// 敵の絵を作る。背景（make-backdrops.mjs）と同じく、立体を計算で組み立てて、塗りとペンの線をのせる。素材は使わない。
// 敵の一覧は tools/enemy/list.mjs（はじめに作った30体）と floor1.mjs・floor2.mjs（2026-12-26 に作り直した敵とボス。階ごと）。1体ごとに、体を部品（頭・腕・持ち物など）に分けて描き、1枚の紙にまとめる：
//   src/client/art/foe/<id>.webp＝部品の絵、<id>.json＝部品の場所・軸・重ねる順番、index.ts＝その一覧（src/client/foe.ts が組み立てる）
// 使い方：node tools/make-enemies.mjs （playwright が入っている環境で。1体だけなら WHO=s1,s2、階だけなら FLOOR=1）
//   関節の数値だけ直すとき：META=1 を付けると、絵は描かずに、軸（at）と先（end）だけを .json に書き直す
//   ためし：SCALE=1 SS=1 を付けると、粗いけれど速い（動きを作る間の確かめ用。粗い絵は、コミットしない）
//   下書き：DRAFT=場所 SCALE=2 SS=1 を付けると、部品に分けずに、全体の絵だけを書き出す
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { glsl, openPainter, paint3d, paintParts } from "./paint3d/render.mjs";
import { BOSSES1, FLOOR1 } from "./enemy/floor1.mjs";
import { BOSSES2, FLOOR2 } from "./enemy/floor2.mjs";
import { ENEMIES, PARTS } from "./enemy/list.mjs";

const SCALE = Number(process.env.SCALE || 2.5), SS = Number(process.env.SS || 2), DRAFT = process.env.DRAFT, META = !!process.env.META, OUT = process.env.OUT || "src/client/art/foe", QUALITY = 0.84;
// 絵の枠 [左の端（敵のまん中から）, 上の端（舞台の y）, 幅, 高さ]。余白は、書き出すときに切り落とす。ボスは大きいので、枠も広い（高さは、変更前 272。迷宮の大あばらの足先が切れた）
const VIEW = [-168, 6, 336, 218], BOSS = [-232, -46, 464, 290];
const ALL = [...ENEMIES, ...FLOOR1, ...BOSSES1, ...FLOOR2, ...BOSSES2];
// 階ごとの奥の光と灯り。make-backdrops.mjs の glow・lamp に合わせる
const LIGHTS = [{ uGlow: "#b4cdd8", uLamp: "#e08a4a" }, { uGlow: "#8fd6c0", uLamp: "#cf7f45" }, { uGlow: "#fb9aae", uLamp: "#cf7f45" }];

/** 関節の場所を、舞台での場所（x＝敵のまん中から、y＝舞台の上から）に直す。tools/enemy/shape.glsl の目の位置と同じ計算 */
function onStage(e, p)
{
    const [x, y, z] = p.map(v => v * e.size), c = Math.cos(e.turn), s = Math.sin(e.turn), Z = -x * s + z * c + e.at[2] + 6;
    return [(x * c + z * s + e.at[0]) / Z * 520, 118 - (y + e.at[1] - 1.10) / Z * 520];
}
const round = (n, d = 1) => Number(n.toFixed(d));
/** 部品の表を書く。1行に部品1つ（変わった所が差分で見えるように） */
const save = (id, art) => writeFileSync(OUT + "/" + id + ".json", JSON.stringify(art).replace(/,?\{"n":/g, m => (m[0] === "," ? ",\n" : "\n") + '{"n":').replace(/\}\]\}$/, "}\n]}") + "\n");
/** 部品の軸（at）と、先（end。足首や手首。先の無い部品には付けない）。体のまん中の足もとが (0, 0) */
const joints = (def, tip, foot) => ({ at: [round(tip[0] - foot[0]), round(tip[1] - foot[1])], ...(def.b ? { end: [round(tip[2] - foot[0]), round(tip[3] - foot[1])] } : {}) });

/** 動かす部品の一覧（番号の順。使わない番号は null）。部品の名前・親・軸・先は、敵ごとに変えられる（list.mjs の parts と extra、floor1.mjs の parts） */
function partsOf(e)
{
    if (e.defs) return e.defs;
    const defs = PARTS.map(([n, parent, a, b]) => { const o = e.parts?.[n]; return o ? { n: o[0], parent: o[1], a: o[2], b: o[3] } : { n, parent, a: e.joint[a], b: b ? e.joint[b] : null }; });
    return e.extra ? [...defs, { n: e.extra[0], parent: "torso", a: e.extra[1], b: e.extra[2] }] : defs;
}

const want = ALL.filter(e => (!process.env.WHO || process.env.WHO.split(",").includes(e.id)) && (!process.env.FLOOR || e.floor === Number(process.env.FLOOR) - 1));
const shape = glsl("enemy/shape.glsl").replace("//#parts", glsl("enemy/parts.glsl") + "\n" + glsl("enemy/more.glsl")), paint = glsl("enemy/paint.glsl");
mkdirSync(DRAFT || OUT, { recursive: true });
const { browser, page } = META ? { browser: { close() {} }, page: null } : await openPainter();
try
{
    for (const e of want)
    {
        const t0 = Date.now(), [uX, uY, uW, uH] = e.boss ? BOSS : VIEW, { aura = e.aura, ...paints } = e.colors, w = Math.round(uW * SCALE), h = Math.round(uH * SCALE), defs = partsOf(e);
        const names = defs.map(d => d?.n ?? ""), grips = ["itemL", "itemR"].map(n => names.indexOf(n)).filter(k => k >= 0 && /^fore/.test(defs[k].parent)), nameOf = k => k < names.length ? names[k] : names[k - names.length].replace("item", "grip"), keyOf = n => names.indexOf(n.replace("grip", "item"));      // gripL・gripR＝手に隠れた柄
        const tips = defs.map(d => { if (!d) return null; const a = onStage(e, d.a), b = onStage(e, d.b ?? d.a); return [...a, ...b]; });
        const foot = onStage(e, [0, 0, 0]);      // 体のまん中の足もと
        if (META)
        {
            const art = JSON.parse(readFileSync(OUT + "/" + e.id + ".json", "utf-8"));
            art.parts = art.parts.map(({ n, up, at, end, ...rest }) => ({ n, up, ...joints(defs[keyOf(n)], tips[keyOf(n)], foot), ...rest }));
            save(e.id, { ...art, aura, ...(e.ground ? { ground: e.ground } : {}) }); continue;
        }
        const job = {
            shape: shape.replace("//#creature", "#define GAME\nvoid creature(vec3 p)\n{\n" + e.glsl + "\n}"), paint, ints: { uFloor: e.floor, uX, uY, uW, uH, uPart: -1, uWide: e.boss ? 1 : 0 },
            vals: { uJ: [...e.joints.flat(), ...Array(12).fill(0)], uTurn: e.turn, uSize: e.size, uAt: e.at },
            colors: { uCloth: "#4a4038", uCloth2: "#4a4038", uMetal: "#6a6f78", ...paints, ...LIGHTS[e.floor], uBig: e.big, uThroat: e.throat, uJoint: [-9, -9, -9, -9] }, w, h, ss: SS, q: QUALITY,
        };
        const bytes = url => Buffer.from(url.split(",")[1], "base64");
        if (DRAFT)
        {
            const [url] = await paint3d(page, { ...job, shots: [{}] });
            writeFileSync(DRAFT + "/" + e.id + ".webp", bytes(url)); console.log(e.id, e.name, ((Date.now() - t0) / 1000).toFixed(1) + "秒");
            continue;
        }
        const r = await paintParts(page, { ...job, ups: defs.map(d => d ? names.indexOf(d.parent) : -1), grips, rear: Object.entries(e.rear ?? {}).map(([n, dim]) => [names.indexOf(n), dim]), still: names.indexOf("floor"), low: (foot[1] - 14 - uY) / uH, marks: tips.map(t => t && [(t[0] - uX) / uW, (t[1] - uY) / uH, (t[2] - uX) / uW, (t[3] - uY) / uH]) });
        // 場所は、体のまん中の足もとを (0, 0) にする
        const left = p => p.x / SCALE + uX - foot[0], top = p => p.y / SCALE + uY - foot[1], used = r.parts.map(p => p.k);
        const parentOf = d => { let n = d.parent; while (n && !used.includes(names.indexOf(n))) n = defs[names.indexOf(n)]?.parent ?? null; return n ? used.indexOf(names.indexOf(n)) : -1; };
        const parts = r.parts.map(p => ({ n: nameOf(p.k), up: p.k < names.length ? parentOf(defs[p.k]) : used.indexOf(p.k - names.length), ...joints(defs[p.k % names.length], tips[p.k % names.length], foot), x: round(left(p), 2), y: round(top(p), 2), w: p.w, h: p.h, u: p.u, v: p.v }));
        // 絵の範囲。床に散らばった石は、体の大きさに数えない
        const body = r.parts.filter(p => nameOf(p.k) !== "floor"), box = [Math.min(...body.map(left)), Math.min(...body.map(top)), Math.max(...body.map(p => left(p) + p.w / SCALE)), Math.max(...body.map(p => top(p) + p.h / SCALE))].map(v => round(v));
        const data = bytes(r.sheet), [l, rt] = r.ground, ground = e.ground ?? (l < rt ? [l, rt].map(v => round(v / SCALE + uX - foot[0])) : [0.2, 0.8].map(v => round(box[0] + (box[2] - box[0]) * v))); writeFileSync(OUT + "/" + e.id + ".webp", data);      // ground（床に着いている所）は、影の幅になる。ぶら下がった敵など、絵から決めにくいときは、表に書く
        save(e.id, { name: e.name, k: SCALE, aura, box, ground, parts });
        if (process.env.WHOLE) writeFileSync(process.env.WHOLE + "/" + e.id + ".png", bytes(r.whole));
        console.log(e.id, e.name, r.parts.length + "部品", Math.round(data.length / 1024) + "KB", box.join(","), ((Date.now() - t0) / 1000).toFixed(1) + "秒");
    }
}
finally { await browser.close(); }
if (!DRAFT)
{
    const ids = ALL.map(e => e.id).filter(id => existsSync(OUT + "/" + id + ".json") && existsSync(OUT + "/" + id + ".webp"));
    writeFileSync(OUT + "/index.ts", "// tools/make-enemies.mjs が作る一覧。手で直さない\n" + ids.map(id => "import " + id + " from \"./" + id + ".json\";\nimport " + id + "Url from \"./" + id + ".webp\";\n").join("") +
        "\nexport const FOE_ART = {\n" + ids.map(id => "    " + id + ": { ..." + id + ", url: " + id + "Url },\n").join("") + "};\n");
}
