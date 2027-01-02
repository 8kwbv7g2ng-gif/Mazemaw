// マネキンの光の式（three.js 用）を、ゲームの光（lamp.ts）の書き方に直して、acts/<id>.ts を作る：node Tools/puppet/gen.mjs <id,…>
// もとは Tools/puppet/cast/<id>.ts（部品の付け方を手で書いた物。//ACTS// の所に、動きごとの光が入る）。acts/<id>.ts は上書きするので、手で直すなら cast の側か、いちばん最後に。
// 作った後で直す所は、もとの終わりに「//FIX// 直す前 ==> 直した後」と書く（作り直すたびに、直す）。
// kiri・zakuro は、はじめから手で書いた物なので、もとが無い
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { ALL } from "../pose-guides/all20/src/all.mjs";
import { TIPS } from "../pose-guides/all20/src/body.mjs";
const HERE = import.meta.dirname, ROOT = HERE + "/../..", ts = createRequire(ROOT + "/package.json")("typescript"), F = ts.factory, K = ts.SyntaxKind;
const skin = readFileSync(ROOT + "/src/client/skin.ts", "utf8"), at0 = skin.indexOf("    act: {"), names = [...skin.slice(at0, skin.indexOf("paper:", at0)).matchAll(/(\w+): "(#[0-9a-f]{6})"/g)].map(m => [m[1], m[2]]);
const lin = u => u > .04045 ? ((u + .055) / 1.055) ** 2.4 : u / 12.92, lab = h => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const near = h => { const q = lab(h); let best = "", d = 9; for (const [n, c] of names) { const p = lab(c), e = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (e < d) { d = e; best = n; } } return best; };
const MOD = { attack: "zakuro kanna zanku", defense: "dario berta rei", five: "kiri noa vio yuno jack", heal: "carlo marin nero", luck: "tobi lotta noel", support: "kuroe yohan tomoe" }, common = readFileSync(ROOT + "/Tools/pose-guides/all20/src/moves/common.mjs", "utf8");
const colors = id => { const mod = Object.keys(MOD).find(m => MOD[m].split(" ").includes(id)), o = {}; for (const t of [common, readFileSync(`${ROOT}/Tools/pose-guides/all20/src/moves/${mod}.mjs`, "utf8")]) for (const m of t.matchAll(/\b([A-Z]+) = "(#[0-9a-f]{6})"/g)) o[m[1]] = m[2]; return o; };
const n3 = x => String(+x.toFixed(3)), id = x => F.createIdentifier(x), num = x => x < 0 ? F.createPrefixUnaryExpression(K.MinusToken, F.createNumericLiteral(n3(-x))) : F.createNumericLiteral(n3(x)), call = (f, a) => F.createCallExpression(id(f), undefined, a);
const printer = ts.createPrinter({ removeComments: true });

/** モジュールの中の、技の光で使う関数（F を受け取る物） */
const helpers = who => { const mod = Object.keys(MOD).find(m => MOD[m].split(" ").includes(who)), o = {}; for (const text of [common, readFileSync(`${ROOT}/Tools/pose-guides/all20/src/moves/${mod}.mjs`, "utf8")]) { const sf = ts.createSourceFile("m.ts", text, ts.ScriptTarget.Latest, true); for (const s of sf.statements) if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (d.initializer && ts.isIdentifier(d.name) && (ts.isArrowFunction(d.initializer) || ts.isArrayLiteralExpression(d.initializer) && /^\[\s*\[\s*-?[\d.]+\s*,/.test(d.initializer.getText(sf)))) o[d.name.text] = d.initializer.getText(sf); } return o; };
function convert(src, own, warn, help = null, need = new Set(), self = "") {
  const sf = ts.createSourceFile("x.ts", "const x = " + src, ts.ScriptTarget.Latest, true), fn = sf.statements[0].declarationList.declarations[0].initializer, txt = n => n.getText(sf), used = new Set(), lists = new Set(), local = new Set([...src.matchAll(/(?:const|let|,)\s*([A-Za-z_]\w*)\s*=(?![=>])/g)].map(m => m[1]));      // local＝この中で決めた名前（色の名前と同じでも、色にしない）
  const isJ = n => txt(n) === "F.J" || txt(n) === "J", joint = n => ts.isPropertyAccessExpression(n) && isJ(n.expression) ? n.name.text : null;
  const val = n => { const t = txt(n); return /^-?[\d.]+$/.test(t) ? +t : null; }, scale = (n, k) => k === null ? n : (a => a !== null && val(k) !== null ? num(a * val(k)) : F.createBinaryExpression(paren(n), K.AsteriskToken, paren(k)))(n.pos >= 0 ? val(n) : null);
  const paren = n => ts.isBinaryExpression(n) || ts.isConditionalExpression(n) ? F.createParenthesizedExpression(n) : n;
  /** 関節から見た場所の式（v.add の重ね）を読む → { base, add: [[x, y]…], dir: [長さ…] } */
  const place = n => {
    if (ts.isParenthesizedExpression(n)) return place(n.expression);
    const j = joint(n); if (j) return { base: j, add: [], dir: [] };
    if (ts.isCallExpression(n) && txt(n.expression) === "v.add") { const p = place(n.arguments[0]); if (!p) return null; const [, d, k] = n.arguments, dj = joint(d); if (dj === "dir" || dj === "dir2") p.dir.push(k ?? num(1)); else if (dj === "side" || dj === "side2") p.add.push([k ?? num(1), num(0), null]); else if (ts.isArrayLiteralExpression(d)) p.add.push([d.elements[0], d.elements[1], k ?? null]); else return null; return p; }
    if (ts.isCallExpression(n) && txt(n.expression) === "F.headAt") return { base: "head", add: [[n.arguments[0], n.arguments[1], null]], dir: [] };
    return null;
  };
  const sum = a => a.length ? a.reduce((x, y) => F.createBinaryExpression(x, K.PlusToken, y)) : num(0), P = { haR: ["b.hand", "R"], haL: ["b.hand", "L"], head: ["b.head"], chest: ["b.chest"], hip: ["b.hip"] };
  /** 引数に型を付ける：F＝光の台、点として使う物＝P3、文字の色＝string、ほかは数 */
  const param = (n, go) => {
    const nm = ts.isIdentifier(n.name) ? n.name.text : "", body = n.parent.body?.getText(sf) ?? "", str = n.initializer && ts.isStringLiteral(n.initializer), pt = new RegExp(`(?<![\\w.])${nm}\\[[012]\\]|F\\.(glow|coin|star|arc|smoke|poly|dash)\\((lerp\\()?${nm}\\b`).test(body), type = nm === "F" ? "Lamp" : str ? "string" : pt && self ? "P3" : null;
    if (nm === "F" && self) used.add("Lamp"); if (type === "P3") used.add("P3");
    return F.updateParameterDeclaration(n, n.modifiers, n.dotDotDotToken, ts.visitNode(n.name, go), undefined, type ? F.createTypeReferenceNode(type) : F.createKeywordTypeNode(K.NumberKeyword), n.initializer && ts.visitNode(n.initializer, go));
  };
  const tr = ts.transform(fn, [ctx => root => {
    const go = n => {
      if (ts.isIfStatement(n) && /^F\.foe\(/.test(txt(n.thenStatement)) && !n.elseStatement) return undefined;
      if (ts.isExpressionStatement(n) && /^F\.foe\(/.test(txt(n))) return ts.isBlock(n.parent) ? undefined : F.createEmptyStatement();
      if (ts.isVariableStatement(n)) { const l = n.declarationList.declarations.filter(d => !(d.initializer && /^F\.J$/.test(txt(d.initializer)))); if (!l.length) return undefined; if (l.length < n.declarationList.declarations.length) n = F.updateVariableStatement(n, n.modifiers, F.updateVariableDeclarationList(n.declarationList, l)); }
      if (ts.isVariableDeclaration(n) && n.initializer && ts.isArrayLiteralExpression(n.initializer) && !n.initializer.elements.length) { used.add("P3"); return F.updateVariableDeclaration(n, ts.visitNode(n.name, go), undefined, F.createArrayTypeNode(F.createTypeReferenceNode("P3")), n.initializer); }
      if (ts.isVariableDeclaration(n) && !n.type && n.initializer && ts.isArrayLiteralExpression(n.initializer) && [2, 3].includes(n.initializer.elements.length) && ts.isIdentifier(n.name) && !new RegExp("\\b" + n.name.text + "\\.(reduce|map|forEach|some|filter)|of " + n.name.text + "\\b").test(src) && !n.initializer.elements.some(q => ts.isStringLiteral(q) || ts.isArrayLiteralExpression(q) || ts.isIdentifier(q) && own[q.text])) { used.add("P3"); return F.updateVariableDeclaration(n, ts.visitNode(n.name, go), undefined, F.createTypeReferenceNode("P3"), ts.visitNode(n.initializer, go)); }
      const spot = q => ts.isArrayLiteralExpression(q) && [2, 3].includes(q.elements.length) && !q.elements.some(e => ts.isStringLiteral(e) || ts.isArrayLiteralExpression(e));
      if (ts.isVariableDeclaration(n) && !n.type && n.initializer && ts.isConditionalExpression(n.initializer) && spot(n.initializer.whenTrue) && spot(n.initializer.whenFalse)) { used.add("P3"); return F.updateVariableDeclaration(n, ts.visitNode(n.name, go), undefined, F.createTypeReferenceNode("P3"), ts.visitNode(n.initializer, go)); }      // どちらかの場所を選ぶ
      const pts = q => ts.isArrayLiteralExpression(q) && q.elements.length > 0 && q.elements.every(e => ts.isArrayLiteralExpression(e) && [2, 3].includes(e.elements.length) && !e.elements.some(u => ts.isStringLiteral(u) || ts.isArrayLiteralExpression(u)));      // 場所の並び：P3[] にして、番号で引いた所は、無いことがない、と書く
      if (ts.isVariableDeclaration(n) && !n.type && n.initializer && ts.isIdentifier(n.name) && pts(n.initializer)) { used.add("P3"); lists.add(n.name.text); return F.updateVariableDeclaration(n, ts.visitNode(n.name, go), undefined, F.createArrayTypeNode(F.createTypeReferenceNode("P3")), ts.visitNode(n.initializer, go)); }
      if (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && lists.has(n.expression.text)) return F.createParenthesizedExpression(F.createAsExpression(F.updateElementAccessExpression(n, n.expression, ts.visitNode(n.argumentExpression, go)), F.createTypeReferenceNode("P3")));
      if (ts.isStringLiteral(n) && /^#[0-9a-f]{6}$/.test(n.text)) return id("C." + near(n.text));
      if (ts.isIdentifier(n) && own[n.text] && !local.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) return id("C." + near(own[n.text]));
      if (ts.isForOfStatement(n) && ts.isArrayLiteralExpression(n.expression)) return F.updateForOfStatement(n, n.awaitModifier, n.initializer, F.createAsExpression(ts.visitNode(n.expression, go), F.createTypeReferenceNode("const")), ts.visitNode(n.statement, go));
      if (ts.isParameter(n) && !n.type) return param(n, go);
      if (ts.isCallExpression(n)) {
        const e = txt(n.expression);
        if (e === "F.world.poly") return call("f.poly", n.arguments.map(q => ts.visitNode(q, go)));
        if (e === "F.world.ball") { const a = n.arguments; return call("f.ball", [ts.visitNode(a[0], go), ts.visitNode(a[1], go), ts.visitNode(a[2], go), id("C.wisteria")]); }      // 黒い玉
        if (e === "F.card") { const [p, s, ...a] = n.arguments; return call("f.card", [ts.visitNode(p, go), val(s) === null ? F.createBinaryExpression(paren(ts.visitNode(s, go)), K.AsteriskToken, num(.088)) : num(+(val(s) * .088).toFixed(3)), ...a.map(q => ts.visitNode(q, go))]); }      // 札（マネキンの札は、たて 0.13m）
        if (e === "F.item") { const [name, p, d, , , k] = n.arguments, ang = ts.isCallExpression(d) && txt(d.expression) === "dirOf" ? F.createBinaryExpression(ts.visitNode(d.arguments[0], go), K.MinusToken, num(90)) : num(0); return call("f.prop", [name, ts.visitNode(p, go), ang, ...(k ? [ts.visitNode(k, go)] : [])]); }      // 飛んでいく物の絵。マネキンの「上の向き」を、立ち絵からの回りに直す
        if (e === "F.thorn") return call("f.thorn", n.arguments.slice(0, 6).map(q => ts.visitNode(q, go)));
        if (e === "F.w" || (e === "v.add" && place(n))) {
          const a = e === "F.w" ? n.arguments[0] : n; if (ts.isConditionalExpression(a) && joint(a.whenTrue)?.startsWith("ha")) return call("b.hand", [F.createConditionalExpression(ts.visitNode(a.condition, go), undefined, F.createStringLiteral(joint(a.whenTrue)[2]), undefined, F.createStringLiteral(joint(a.whenFalse)[2]))]); if (ts.isArrayLiteralExpression(a)) return call("b.at", a.elements.map(q => ts.visitNode(q, go)));
          const p = place(a); if (p) {
            if (p.base === "item" || p.base === "item2") { const y = p.dir.map(q => q.pos >= 0 ? ts.visitNode(q, go) : q), args = [sum(y)]; if (p.base === "item2") args.push(F.createStringLiteral("item2")); const it = call("b.item", args); if (!p.add.length) return it; used.add("move"); return call("move", [it, sum(p.add.map(([x, , s]) => scale(x.pos >= 0 ? ts.visitNode(x, go) : x, s))), sum(p.add.map(([, y, s]) => scale(y.pos >= 0 ? ts.visitNode(y, go) : y, s)))]); }
            if (P[p.base] && !p.dir.length) { const [f, k] = P[p.base], xs = p.add.map(([x, , s]) => scale(ts.visitNode(x, go), s)), ys = p.add.map(([, y, s]) => scale(ts.visitNode(y, go), s)); return call(f, [...(k ? [F.createStringLiteral(k)] : []), ...(p.add.length ? [sum(xs), sum(ys)] : [])]); }
          }
          if (ts.isCallExpression(a) && txt(a.expression) === "v.lerp" && joint(a.arguments[0]) && joint(a.arguments[1])) { used.add("lerp"); const h = q => call(P[joint(q)][0], P[joint(q)][1] ? [F.createStringLiteral(P[joint(q)][1])] : []); return call("lerp", [h(a.arguments[0]), h(a.arguments[1]), ts.visitNode(a.arguments[2], go)]); }
          if (ts.isIdentifier(a)) return call("b.at", [0, 1, 2].map(i => F.createElementAccessExpression(ts.visitNode(a, go), i)));
          if (txt(n) === "F.w(v.add(F.J.haR, F.P.orb))") return call("b.thing", [F.createStringLiteral("orb")]);      // クロエの水晶玉
          warn.push("場所：" + txt(n)); return call("b.TODO", n.arguments.map(q => ts.visitNode(q, go)));
        }
        if (e === "F.star" && n.arguments[0] && ts.isArrayLiteralExpression(n.arguments[0])) return call("f.star", [...n.arguments[0].elements, ...n.arguments.slice(1)].map(q => ts.visitNode(q, go)));
        if (e === "v.lerp") { used.add("lerp"); return call("lerp", n.arguments.map(q => ts.visitNode(q, go))); }
        if (e === "v.add" && ts.isArrayLiteralExpression(n.arguments[1]) && !n.arguments[2]) { used.add("move"); return call("move", [n.arguments[0], ...n.arguments[1].elements].map(q => ts.visitNode(q, go))); }
        if (e === "clampf" || e === "clamp") { used.add("clamp"); return call("clamp", n.arguments.map(q => ts.visitNode(q, go))); }
        if (e === "smooth") used.add("smooth"); if (e === "rnd") used.add("rnd"); if (e === "mixc") { used.add("blend"); return call("blend", n.arguments.map(q => ts.visitNode(q, go))); }
      }
      if (ts.isPropertyAccessExpression(n)) { const t = txt(n); if (t === "F.s") return id("b.s"); if (t === "F.P") return id("b.now"); if (/^F\.P\.\w+$/.test(t)) { warn.push("こまの項目：" + t); return F.createParenthesizedExpression(id(`b.now.${n.name.text} ?? 0`)); } if (joint(n)) { const p = P[joint(n)]; if (p) return F.createParenthesizedExpression(call(p[0], p[1] ? [F.createStringLiteral(p[1])] : [])); warn.push("関節：" + t); } }
      if (ts.isIdentifier(n) && n.text === "F") return id("f");
      if (ts.isIdentifier(n) && ["b", "f", "C"].includes(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) return id({ b: "bb", f: "ff", C: "cc" }[n.text]);
      if (ts.isIdentifier(n) && help && help[n.text] && n.text !== self) need.add(n.text);
      return ts.visitEachChild(n, go, ctx);
    };
    return ts.visitEachChild(root, go, ctx);
  }]).transformed[0];
  if (self) return { text: printer.printNode(ts.EmitHint.Unspecified, F.updateArrowFunction(tr, undefined, undefined, tr.parameters, F.createKeywordTypeNode(K.VoidKeyword), tr.equalsGreaterThanToken, tr.body), sf).replace(/\s*\n\s*/g, " "), used, need };
  const body = ts.isBlock(tr.body) ? tr.body.statements : [F.createExpressionStatement(tr.body)], one = body.map(q => printer.printNode(ts.EmitHint.Unspecified, q, sf).replace(/\s*\n\s*/g, " ")).filter(Boolean), lines = [];
  for (const q of one) if (lines.length && lines.at(-1).length + q.length < 230) lines[lines.length - 1] += " " + q; else lines.push(q);
  return { lines, used, need };
}

for (const who of process.argv[2].split(",")) {
  const C = ALL.find(c => c.id === who), def = JSON.parse(readFileSync(`${ROOT}/Tools/puppet/${who}.json`, "utf8")), own = colors(who), warn = [], used = new Set(), out = [], help = helpers(who), need = new Set(), done = {}, px = a => Math.max(2, Math.round(a * 4)), p3 = p => `[${n3(p[0])}, ${n3(p[1])}]`;
  const tpl = readFileSync(`${HERE}/cast/${who}.ts`, "utf8"), byHand = new Set([...tpl.matchAll(/^ *\/\/OWN\/\/ (\w+)/gm)].map(m => m[1]));      // //OWN// 動き＝自分で書いた動きは、作らない
  for (const m of C.moves) {
    const name = m.v && def.moves[m.k + m.v] ? m.k + m.v : m.k, mine = def.moves[name]; if (byHand.has(name) || !mine || mine.v && mine.v !== m.v || out.some(q => q.k === name)) continue;
    const a = []; if (m.wide) a.push("wide: true"); if (m.shake) a.push(`shake: [${m.shake.map(([t, q]) => `{ t: ${n3(t)}, px: ${px(q)}, sec: ${n3(.12 + .1 * q)} }`).join(", ")}]`);
    if (m.hits) a.push(`hits: [${m.hits.map(([t, p, n, c]) => "[" + [n3(t), p3(p), n ?? 1, ...(c ? ["C." + near(c)] : [])].join(", ") + "]").join(", ")}]`);
    if (m.trail) a.push(`trail: [${[m.trail].flat().map(q => { const it = q.two ? "item2" : "item", tip = Math.max(.1, ...(TIPS[C[it]] ?? []).map(p => p[1])); return `{ item: "${it}", f: [${n3(q.y0 / tip)}, ${n3(q.y1 / tip)}], n: ${q.n}, c: C.${near(q.c ?? "#fff6e0")}${q.from !== undefined ? `, t: [${n3(q.from)}, ${n3(q.to ?? 99)}]` : ""}${q.a ? ", a: " + q.a : ""} }`; }).join(", ")}]`);
    if (m.fx) { const w = [], r = convert(m.fx.toString(), own, w, help, need); for (const q of w) warn.push(m.k + "　" + q); for (const q of r.used) used.add(q); if (r.lines.length) a.push(r.lines.length === 1 && r.lines[0].length < 200 ? `light: (f, b) => { ${r.lines[0]} }` : `light: (f, b) =>\n            {\n                ${r.lines.join("\n                ")}\n            }`); }
    const say = `        // ${m.name}：${m.say}\n`, flat = a.join(", "); out.push({ k: name, s: say + (!a.length ? `        ${name}: {},` : !flat.includes("\n") && flat.length < 240 ? `        ${name}: { ${flat} },` : `        ${name}: {\n            ${a.join(",\n            ").replace(/,\n {12}(hits|trail)/g, ", $1")},\n        },`) });
  }
  const mine = new Set([...tpl.matchAll(/^(?:const |\/\/SKIP\/\/ )(\w+)/gm)].map(m => m[1]));      // もとに自分で書いた関数と、//SKIP// 名前 と書いた物は、写さない
  for (const q of need) { if (mine.has(q)) continue; if (help[q].startsWith("[")) { done[q] = `const ${q}: [${"number, ".repeat(help[q].slice(2).split("]")[0].split(",").length).slice(0, -2)}][] = ${help[q].replace(/\s+/g, " ")};`; continue; } const w = [], r = convert(help[q], own, w, help, need, q); done[q] = `const ${q} = ${r.text};`; for (const e of w) warn.push(q + "　" + e); for (const e of r.used) used.add(e); }
  let t = tpl.replace(/^ *\/\/(SKIP|OWN)\/\/.*\n/gm, "").replace(/^ *\/\/ACTS\/\/ *$/m, () => out.map(q => q.s).join("\n"));
  const bones = ["clamp", "smooth"].filter(q => used.has(q) && !new RegExp(`import \\{[^}]*\\b${q}\\b[^}]*\\} from "../bones"`).test(t)), lamp = ["blend", "Lamp", "lerp", "move", "P3", "rnd"].filter(q => used.has(q) || new RegExp(`\\b${q}\\b(?!:)`).test(tpl.replace(/^\/\/.*$/gm, ""))).map(q => /^(P3|Lamp)$/.test(q) ? "type " + q : q);
  t = t.replace(/^(export const [A-Z]+: Cast)/m, q => Object.values(done).reverse().map(e => e + "\n").join("") + (Object.keys(done).length ? "\n" : "") + q);
  t = t.replace("//IMPORT//\n", (bones.length ? `import { ${bones.join(", ")} } from "../bones";\n` : "") + (lamp.length ? `import { ${lamp.join(", ")} } from "../lamp";\n` : ""));
  t = t.replace(/\(f, b\) => \{([^\n]*)\} \}/g, (q, body) => /\bb\./.test(body) ? q : q.replace("(f, b)", "f"));
  t = t.split("\n").map(l => /^ *\/\//.test(l) ? l : l.replace(/(?<![\w.\])])\.(\d)/g, "0.$1").replace(/(\d\.\d*?[1-9])0+(?![\d.])/g, "$1").replace(/(\d)\.0+(?![\d])/g, "$1")).join("\n");
  const fixes = [...t.matchAll(/^\/\/FIX\/\/ (.*?) ==> ?(.*)\n/gm)]; t = t.replace(/^\/\/FIX\/\/.*\n/gm, "");
  for (const [, a, b] of fixes) { if (!t.includes(a)) warn.push("直す所が見つからない：" + a); t = t.replaceAll(a, () => b); }
  writeFileSync(`${ROOT}/src/client/acts/${who}.ts`, t); console.log(who, t.length, "字", warn.length ? "\n  手で直す：\n  " + [...new Set(warn)].join("\n  ") : "");
}
