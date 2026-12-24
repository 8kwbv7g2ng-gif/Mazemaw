// ユーザーが選んだ動き（待機3・防御1・ダメージ1・死亡5・攻撃1）を、「剣を肩にかつぐ」構えから始まる形にそろえる
import { SETS } from "./base.mjs"; import { MOTIONS } from "./attack.mjs";
const SH = SETS.idle[2].keys[0], { name: _n, at: _a, e: _e, ...B } = SH, stand = (at, name = "構え") => ({ ...B, at, name, e: "io" });
const swap = (m, back) => ({ ...m, keys: m.keys.map((q, i) => i === 0 ? stand(0) : back && i === m.keys.length - 1 ? stand(m.len, "") : { ...q, RF: q.RF[0] === -.42 ? B.RF : q.RF }) });
const DX = .14, mv = p => [p[0] + DX, ...p.slice(1)], A = MOTIONS[0];
const attack = { name: A.name, len: 1.62, hit: null, keys: [stand(0), ...A.keys.slice(1).map(q => ({ ...B, hp: 4, hy: 72, ...q, sd: 0, zd: 0, hip: mv(q.hip), RF: [B.RF[0], 0, .16, 40], LF: mv(q.LF), RH: mv(q.RH), LH: mv(q.LH) })), stand(1.62, "")] };
attack.keys[1].LF = B.LF; const back = attack.keys.find(q => q.name === "引き"); Object.assign(back, { at: 1.26, RH: [-.12, 1.22, .42], RK: [-.35, .92, 0] });
export const SEL = { attack: { ...attack, title: "攻撃", counts: [8, 12, 16, 24] }, idle: { ...SETS.idle[2], title: "待機", counts: [4, 8] }, guard: { ...swap(SETS.guard[0], true), title: "防御", counts: [4, 8, 12] }, hurt: { ...swap(SETS.hurt[0], true), title: "ダメージ", counts: [4, 8, 12] }, death: { ...swap(SETS.death[4], false), title: "死亡", counts: [4, 8, 12, 16] } };
for (const [m, n] of [["guard", "戻る"], ["hurt", "立て直す"]]) Object.assign(SEL[m].keys.find(q => q.name === n), { RH: [-.36, 1.02, .38], RK: [-.95, .15, 0] });
