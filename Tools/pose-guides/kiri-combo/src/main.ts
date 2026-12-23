// キリの3連撃の12姿勢を、斜め前を向いたマネキンで描く。姿勢は Tools/prototype-kiri-motion/combo.ts の数値をそのまま使う（動きを直せば、見本も同じ形になる）
import * as T from "three";
import { COMBO, SCENES } from "../../../prototype-kiri-motion/combo";
import type { Pose } from "../../../../src/client/rig";

/** 体・顔・腕の向き（度）。0＝正面、90＝真横（右）。帯の留め金の位置から測ると、体は、元の絵が約15、横向きすぎた12枚が約35。顔は両目が見える向きにする */
const BODY = 20, FACE = 34, ARM = 72;
const D = Math.PI / 180, V = (x: number, y: number, z: number): T.Vector3 => new T.Vector3(x, y, z), UP = V(0, 1, 0), UNIT = 0.0062;      // UNIT＝絵の座標1つ分の長さ（m）
const wood = (c: string): T.Material => new T.MeshStandardMaterial({ color: c, roughness: 0.62 });
const M = { body: wood("#d9b98c"), R: wood("#d98a5a"), L: wood("#6f94b8"), joint: wood("#5b4636"), blade: new T.MeshStandardMaterial({ color: "#59606b", roughness: 0.35, metalness: 0.2, flatShading: true }), grip: wood("#3a2a22"), gold: wood("#c79a4e"), strap: wood("#8a4a2c") };

const ball = (g: T.Group, p: T.Vector3, r: number, m: T.Material): void => { const o = new T.Mesh(new T.SphereGeometry(r, 28, 20), m); o.position.copy(p); g.add(o); };
const limb = (g: T.Group, a: T.Vector3, b: T.Vector3, r1: number, r2: number, m: T.Material): void =>
{
    const d = b.clone().sub(a), c = new T.Mesh(new T.CylinderGeometry(r2, r1, d.length(), 28), m);
    c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(UP, d.normalize()); g.add(c); ball(g, a, r1, m); ball(g, b, r2, m);
};
/** 横の向き a（度）と、上下の軸から、部品の向きを決める */
const face = (a: number): T.Vector3 => V(Math.sin(a * D), 0, Math.cos(a * D)), right = (a: number): T.Vector3 => V(-Math.cos(a * D), 0, Math.sin(a * D));
const egg = (g: T.Group, p: T.Vector3, up: T.Vector3, a: number, s: [number, number, number], m: T.Material): void =>
{
    const o = new T.Mesh(new T.SphereGeometry(1, 32, 24), m), r0 = right(a), r = r0.addScaledVector(up, -r0.dot(up)).normalize();
    o.position.copy(p); o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(r, up, r.clone().cross(up))); o.scale.set(...s); g.add(o);
};
function ik(a: T.Vector3, t: T.Vector3, l1: number, l2: number, pole: T.Vector3): [T.Vector3, T.Vector3]
{
    const d = t.clone().sub(a), L = Math.min(d.length(), (l1 + l2) * 0.995); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return [a.clone().addScaledVector(d, c).addScaledVector(p, h), a.clone().addScaledVector(d, L)];
}
function kunai(g: T.Group, at: T.Vector3, k: T.Vector3): void
{
    const o = new T.Group(), add = (geo: T.BufferGeometry, m: T.Material, y: number, z = 1): void => { const q = new T.Mesh(geo, m); q.position.y = y; q.scale.z = z; o.add(q); };
    add(new T.CylinderGeometry(0.013, 0.013, 0.19, 12), M.grip, 0); add(new T.TorusGeometry(0.024, 0.008, 10, 24), M.grip, -0.115);
    add(new T.CylinderGeometry(0.036, 0.012, 0.06, 4), M.blade, 0.12, 0.45); add(new T.ConeGeometry(0.036, 0.19, 4), M.blade, 0.245, 0.45);
    o.position.copy(at); o.quaternion.setFromUnitVectors(UP, k); g.add(o);
}

function figure(p: Pose, scene: number): T.Group
{
    const J: Record<string, T.Vector3> = {};      // 関節の場所（コマ数を数える道具 ../kiri-moves/src/count.ts が読む）
    const g = new T.Group(), hip = V(p.hx * UNIT, 0.115 + (129 - p.hy) * UNIT, 0), chestTo = BODY + p.twist * 26, lean = p.lean * 1.05 * D;
    const up = V(0, Math.cos(lean), 0).addScaledVector(face(66), Math.sin(lean)).normalize(), chest = hip.clone().addScaledVector(up, 0.37), neck = hip.clone().addScaledVector(up, 0.54);
    const side = right(chestTo), cr = side.addScaledVector(up, -side.dot(up)).normalize(), cf = cr.clone().cross(up).negate(); if (cf.dot(face(chestTo)) < 0) cf.negate();
    egg(g, hip.clone().addScaledVector(up, 0.02), UP, BODY, [0.155, 0.125, 0.115], M.body); ball(g, hip.clone().addScaledVector(up, 0.14), 0.098, M.joint); egg(g, chest, up, chestTo, [0.185, 0.205, 0.122], M.body);
    // 体の正面が分かるように、帯の留め金と、胸の革ひもを付ける
    const buckle = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.03, 28), M.gold); buckle.position.copy(hip).addScaledVector(up, 0.06).addScaledVector(face(BODY), 0.118); buckle.quaternion.setFromUnitVectors(UP, face(BODY)); g.add(buckle);
    const on = (x: number, y: number): T.Vector3 => chest.clone().addScaledVector(cr, x).addScaledVector(up, y).addScaledVector(cf, 0.126 * Math.sqrt(Math.max(0, 1 - (x / 0.185) ** 2 - (y / 0.205) ** 2)));
    for (let i = 0; i < 12; i++) limb(g, on(0.1 - i * 0.0165, 0.145 - i * 0.024), on(0.1 - (i + 1) * 0.0165, 0.145 - (i + 1) * 0.024), 0.012, 0.012, M.strap);
    limb(g, neck.clone().addScaledVector(up, -0.02), neck.clone().addScaledVector(up, 0.08), 0.045, 0.043, M.joint);
    const hf = face(FACE + p.twist * 6).addScaledVector(UP, -0.07 - Math.max(0, p.lean) * 0.004).normalize(), hu = UP.clone().addScaledVector(hf, -hf.y).normalize(), hr = hu.clone().cross(hf).normalize(), hc = neck.clone().addScaledVector(up, 0.1).add(V(0, 0.1, 0)).addScaledVector(hf, 0.02);
    const hd = new T.Mesh(new T.SphereGeometry(1, 32, 24), M.body); hd.position.copy(hc); hd.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(hr, hu, hf)); hd.scale.set(0.095, 0.125, 0.108); g.add(hd);
    const nose = new T.Mesh(new T.ConeGeometry(0.018, 0.05, 16), M.joint); nose.position.copy(hc).addScaledVector(hf, 0.115).addScaledVector(hu, -0.012); nose.quaternion.setFromUnitVectors(UP, hf); g.add(nose);
    Object.assign(J, { P: hip.clone(), N: neck.clone(), H: hc.clone(), chest: chest.clone(), chestFront: chest.clone().addScaledVector(cf, 0.122), nose: hc.clone().addScaledVector(hf, 0.115), buckle: hip.clone().addScaledVector(up, 0.06).addScaledVector(face(BODY), 0.118) }); g.userData.J = J;
    for (const s of [-1, 1]) ball(g, hc.clone().addScaledVector(hf, 0.094).addScaledVector(hr, s * 0.036).addScaledVector(hu, 0.022), 0.013, M.joint);
    // 腕：絵の中での角度（0＝敵の方、90＝真下）を、少し手前へ向けた面の上に起こす
    for (const [s, a1, bend, wrist, m] of [[1, p.af, p.afe, p.afw, M.R], [-1, p.ab, p.abe, p.abw, M.L]] as const)
    {
        const u = 90 + a1 + p.lean * 0.5, f = u + bend, out = s > 0 ? 0.22 : -0.12, dir = (a: number, z: number): T.Vector3 => face(ARM).multiplyScalar(Math.cos(a * D)).add(V(0, -Math.sin(a * D), z)).normalize();
        const sh = chest.clone().addScaledVector(up, 0.115).addScaledVector(cr, s * 0.205), el = sh.clone().addScaledVector(dir(u, out), 0.285), fd = dir(f, s > 0 ? 0.1 : -0.02), wr = el.clone().addScaledVector(fd, 0.26), hand = wr.clone().addScaledVector(fd, 0.055);
        ball(g, sh, 0.062, M.joint); limb(g, sh.clone().lerp(el, 0.12), el.clone().lerp(sh, 0.1), 0.05, 0.041, m); ball(g, el, 0.043, M.joint); limb(g, el.clone().lerp(wr, 0.1), wr, 0.04, 0.029, m); ball(g, wr, 0.031, M.joint); ball(g, hand, 0.046, m);
        const held = p.held > 0.5, q = s > 0 ? "R" : "L"; Object.assign(J, { ["S" + q]: sh, ["E" + q]: el, ["W" + q]: hand, ["T" + q]: held ? hand.clone().addScaledVector(dir(f + wrist, 0.05), 0.34) : hip.clone().addScaledVector(right(BODY), s * 0.17).add(V(0, 0.055, 0)).addScaledVector(face(BODY), 0.045).addScaledVector(right(BODY).multiplyScalar(s * 0.22).add(V(0, -1, 0)).addScaledVector(face(BODY), -0.12).normalize(), 0.34) }); if (held) (g.userData.held ??= {})[q] = true;
        if (held) kunai(g, hand, dir(f + wrist, 0.05)); else if (s > 0 || scene > 0) kunai(g, hand, dir(s > 0 ? 112 : 84, 0));      // しまっている間は、腰のくないの握りに手を添える
        else kunai(g, hip.clone().addScaledVector(right(BODY), -0.17).add(V(0, 0.055, 0)).addScaledVector(face(BODY), 0.045), right(BODY).multiplyScalar(-0.22).add(V(0, -1, 0)).addScaledVector(face(BODY), -0.12).normalize());      // 手を離している間も、腰に差しておく
    }
    for (const [s, x, y, a, turn, m] of [[1, p.ffx - 31, p.ffy, p.ffa, 22, M.R], [-1, p.bfx + 19, p.bfy, p.bfa, 52, M.L]] as const)
    {
        const hj = hip.clone().addScaledVector(right(BODY), s * 0.092).add(V(0, -0.03, 0)), yd = face(turn), an = V(x * UNIT, 0.085 - y * UNIT + Math.sin(Math.max(0, a) * D) * 0.05, s * 0.1);
        const [kn, ak] = ik(hj, an, 0.41, 0.4, yd.clone().add(V(0.25, 0.1, 0)));
        ball(g, hj, 0.075, M.joint); limb(g, hj.clone().lerp(kn, 0.1), kn.clone().lerp(hj, 0.08), 0.078, 0.055, m); ball(g, kn, 0.057, M.joint); limb(g, kn.clone().lerp(ak, 0.1), ak.clone().lerp(kn, 0.05), 0.052, 0.034, m); ball(g, ak, 0.037, M.joint);
        const td = yd.clone().multiplyScalar(Math.cos(a * D)).add(V(0, -Math.sin(a * D), 0)), q = s > 0 ? "R" : "L"; Object.assign(J, { ["L" + q]: hj, ["K" + q]: kn, ["A" + q]: ak, ["O" + q]: ak.clone().addScaledVector(td, 0.165).add(V(0, -0.055, 0)) });
        limb(g, ak.clone().addScaledVector(td, -0.035).add(V(0, -0.048, 0)), ak.clone().addScaledVector(td, 0.165).add(V(0, -0.055, 0)), 0.037, 0.03, m);
    }
    return g;
}

const scene = new T.Scene(); scene.add(new T.HemisphereLight("#ffffff", "#8a7f78", 1.7)); const sun = new T.DirectionalLight("#fff4e2", 2.4); sun.position.set(-2, 4, 4); scene.add(sun);
const cam = new T.PerspectiveCamera(16, 1, 0.1, 50), R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const poses = SCENES.map(([t]) => { const q = COMBO.motions.attack?.keys.find(k => k.t === t)?.p ?? {}, b = COMBO.base; return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v + (q[k as keyof Pose] ?? 0)])) as unknown as Pose; });
// 立体にすると手前の腕が顔にかかる2つの姿勢だけ、ひじを下げて、顔の右側へ手を出す
for (const [i, af, afe] of [[3, 12, -10], [4, 34, -44]] as const) { const p = poses[i] as Pose; p.af += af; p.afe += afe; }
// 1つ目（構え）は、待機の1人目と同じなので描かない。代わりに、斬り下ろしから振りかぶるまでの間が大きいので、途中の姿勢（12番の次）を足す
const half = (a: Pose, b: Pose, f: number): Pose => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v + (b[k as keyof Pose] - v) * f])) as unknown as Pose;
poses.push({ ...half(poses[6] as Pose, poses[7] as Pose, 0.52), af: -42, afe: -38, ab: -132, abe: -12, held: 1 });      // 両腕が重ならないように、左手（青）を先に上げる
/** 12枚の間も含めた、t 秒の姿勢。つなぎ方は src/client/rig.ts と同じ式 */
const soft = (x: number): number => 1 - (1 - x) ** 3, EASE = { in: (x: number) => x ** 3, out: soft, both: (x: number) => x * x * (3 - 2 * x), line: (x: number) => x, snap: soft }, MID = 0.217;      // MID＝斬り下ろし（0.51秒）から振りかぶり（0.65秒）までのうち、途中の姿勢（12番の次）になる所。0.54秒
/** 始まりと終わりの構え。combo.ts の構えは待機（../../kiri-moves の BASE）と左手が30cmほど違うので、待機に合わせた形 */
const STAND: Pose = { ...COMBO.base, ab: 9.5, abe: -112.7, af: 47.7, afe: -91.4, ffx: -16.5, bfx: 6.7, ffa: -4.5, bfa: -4.4, lean: 5, twist: 0.1, hy: 6.3, hx: -8 };
const track: { t: number; ease: (x: number) => number; p: Pose }[] = [{ t: 0, ease: EASE.line, p: STAND }, ...(COMBO.motions.attack?.keys ?? []).map(k => { const i = SCENES.findIndex(s => s[0] === k.t); return { t: k.t, ease: i === 7 ? (x: number) => (soft(MID + (1 - MID) * x) - soft(MID)) / (1 - soft(MID)) : EASE[k.ease], p: k.t === COMBO.motions.attack?.len ? STAND : i > 0 ? poses[i] as Pose : Object.fromEntries(Object.entries(COMBO.base).map(([n, v]) => [n, v + (k.p[n as keyof Pose] ?? 0)])) as unknown as Pose }; }), { t: 0.51 + 0.14 * MID, ease: (x: number) => soft(MID * x) / soft(MID), p: poses[12] as Pose }].sort((a, b) => a.t - b.t);
const poseAt = (t: number): Pose => { const i = Math.max(1, track.findIndex(k => k.t >= t)), a = track[i - 1] as typeof track[0], b = track[i] as typeof track[0], f = b.ease((t - a.t) / (b.t - a.t)); return { ...half(a.p, b.p, f), held: f > 0.5 ? b.p.held : a.p.held }; };
Object.assign(window, {
    /** t 秒の姿勢のマネキン。userData.J に関節の場所が入る */
    comboFigure: (t: number, p: Partial<Pose> = {}): T.Group => figure({ ...poseAt(t), ...p }, t > 0.05 && t < 1.1 ? 1 : 0),
    names: [...SCENES.map(s => s[1]), "振り上げる途中"],
    /** i 番目の姿勢を描く。体が枠の真ん中に来るように、カメラを横へ動かす */
    shot(i: number, w: number, h: number): string
    {
        const p = poses[i] as Pose, x = (p.hx * 0.5 + (p.ffx + p.bfx - 12) * 0.25) * UNIT + 0.1; cam.position.set(x, 1.3, 9.6); cam.lookAt(x, 1.12, 0); cam.aspect = w / h; cam.updateProjectionMatrix();
        R.setSize(w, h, false); R.setClearColor("#ececec"); const g = figure(p, i); scene.add(g); R.render(scene, cam); scene.remove(g); return R.domElement.toDataURL("image/png");
    },
});
