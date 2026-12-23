// 明かり・床の影・カメラ。1体ずつ描いて、2D の絵に写す
import * as T from "three";
import { Doll, sample, type V3 } from "./body";
import { KINDS, type Move } from "./moves";

const S = new T.Scene(); S.add(new T.HemisphereLight("#ffffff", "#8a7f78", 1.7)); const sun = new T.DirectionalLight("#fff4e2", 2.4); sun.position.set(-2, 4, 4); S.add(sun);
const cam = new T.PerspectiveCamera(14, 1, 0.1, 50), R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }), doll = new Doll(); S.add(doll.g);
const blob = document.createElement("canvas"); blob.width = blob.height = 64; { const g = blob.getContext("2d") as CanvasRenderingContext2D, q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "rgba(30,24,40,.5)"); q.addColorStop(1, "rgba(30,24,40,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
const tex = new T.CanvasTexture(blob), shade = ["hip", "head", "Rankle", "Lankle"].map(() => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; S.add(m); return m; });
/** 描いて、キャンバスを返す。shadow＝床の影を付ける（人が見る用。AI に渡す見本には付けない） */
export function shoot(m: Move, t: number, w: number, h: number, cx: number, shadow: boolean): HTMLCanvasElement
{
    doll.trails = shadow; const { J } = doll.set(sample(m.clip, t)); doll.trails = false; if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
    cam.aspect = w / h; cam.position.set(cx, 1.35, 9.6); cam.lookAt(cx, 0.93, 0); cam.updateProjectionMatrix(); R.setClearColor("#ffffff", 0);
    ["hip", "head", "Rankle", "Lankle"].forEach((k, i) => { const o = shade[i] as T.Mesh, p = J[k] as T.Vector3, s = (i < 2 ? 0.75 : 0.42) * (1 + p.y * 0.25); o.visible = shadow; o.position.set(p.x, 0.002 + i * 0.001, p.z); o.scale.set(s, s, 1); (o.material as T.MeshBasicMaterial).opacity = Math.max(0, (i < 2 ? 0.95 : 0.8) - p.y * (i < 2 ? 0.6 : 1.4)); });
    R.render(S, cam); return R.domElement;
}
/** 画像AIに渡す見本：影なし。3連撃の見本（../kiri-combo）と同じカメラなので、キャラの大きさがそろう。体が枠の真ん中に来るように、カメラを横へ動かす。fov＝写す広さ（小さいほど大きく写る）。aim＝刃の向きだけを変えて描く（度。回っている刃は切り離して回すので、重ならない向きにしてよい） */
export function plain(m: Move, t: number, w: number, h: number, fov = 16, cy = 1.12, aim?: Partial<Record<"R" | "L", number>>): HTMLCanvasElement
{
    const p = sample(m.clip, t); for (const s of ["R", "L"] as const) { const a = aim?.[s]; if (a !== undefined) p[`${s}k`] = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180), 0]; }
    const { J } = doll.set(p), X = Object.values(J).map(q => q.x), x = (Math.min(...X) + Math.max(...X)) / 2; R.setSize(w, h, false); for (const o of shade) o.visible = false;
    cam.fov = fov; cam.aspect = w / h; cam.position.set(x, 1.3, 9.6); cam.lookAt(x, cy, 0); cam.updateProjectionMatrix(); R.setClearColor("#ececec", 1); R.render(S, cam); cam.fov = 14; return R.domElement;
}
/** 待機の構えのまま、体ごと敵の方へ回して描く。yaw＝体の向き、head＝顔の向き（0＝見る人の方、90＝真横）。fov＝写す広さ、cx・cy＝枠の真ん中に来る場所（m） */
export function turned(yaw: number, head: number, w: number, h: number, fov = 16.4, cx = 0.045, cy = 0.93): HTMLCanvasElement
{
    const p = sample((KINDS[2] as typeof KINDS[0]).moves[4]!.clip, 0), d = yaw - p.py; p.hy = head - d; doll.set(p); R.setSize(w, h, false); for (const o of shade) o.visible = false; doll.g.rotation.y = d * Math.PI / 180;
    cam.fov = fov; cam.aspect = w / h; cam.position.set(cx, 1.3, 9.6); cam.lookAt(cx, cy, 0); cam.updateProjectionMatrix(); R.setClearColor("#ececec", 1); R.render(S, cam); doll.g.rotation.y = 0; return R.domElement;
}
/** 場所 p が、絵の中のどこか（0〜1） */
export const where = (p: V3): [number, number] => { const v = new T.Vector3(...p).project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
/** 当たった瞬間の印 */
export function burst(g: CanvasRenderingContext2D, m: Move, t: number, x: number, y: number, size: number): void
{
    if (!m.fx) return; const a = (t - m.fx[0]) / 0.14; if (a < 0 || a > 1) return; const [u, v] = where(m.fx[1] as V3), n = 9; g.save(); g.translate(x + u * size, y + v * size); g.globalAlpha = 1 - a * a; g.strokeStyle = "#e0523f"; g.lineCap = "round"; g.lineWidth = size * 0.011 * (1.2 - a);
    for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2 + 0.3, r0 = size * (0.02 + a * 0.05), r1 = size * (0.05 + a * 0.06) * (i % 2 ? 0.8 : 1.1); g.beginPath(); g.moveTo(Math.cos(q) * r0, Math.sin(q) * r0); g.lineTo(Math.cos(q) * r1, Math.sin(q) * r1); g.stroke(); } g.restore();
}
/** 点検：床へのめりこみ、床に置いた手のずれ、ひじ・ひざが急に飛ばないか、1コマの手の動き */
export function inspect(m: Move): string[]
{
    const out: string[] = [], n = Math.round(m.clip.len * 60); let low = 9, at = "", over = 0, oat = "", fast = 0, fat = 0, jump = 0, jat = "", thin = 0, nat = ""; let prev: Record<string, T.Vector3> | undefined;
    for (let i = 0; i <= n; i++)
    {
        const p = sample(m.clip, i / 60), { J, over: o } = doll.set(p); const R0: Record<string, number> = { Rhand: 0.046, Lhand: 0.046, Relbow: 0.043, Lelbow: 0.043, Rknee: 0.057, Lknee: 0.057, Rtoe: 0.03, Ltoe: 0.03, Rheel: 0.037, Lheel: 0.037, head: 0.095, chest: 0.12, hip: 0.112 };
        for (const [k, r] of Object.entries(R0)) { const y = (J[k] as T.Vector3).y - r; if (y < low) { low = y; at = `${k} ${(i / 60).toFixed(2)}秒`; } }
        for (const [k, v] of Object.entries(o)) if (v > over) { over = v; oat = `${k} ${(i / 60).toFixed(2)}秒`; }
        if (prev) for (const k of ["Rhand", "Lhand"]) { const d = (J[k] as T.Vector3).distanceTo(prev[k] as T.Vector3); if (d > fast) { fast = d; fat = i / 60; } }
        for (const s of ["R", "L"]) { const d = 0.4 - (J[s + "knee"] as T.Vector3).distanceTo(J[s + "ankle"] as T.Vector3); if (Math.abs(d) > thin) { thin = Math.abs(d); nat = `${s} ${(i / 60).toFixed(2)}秒`; } }
        if (prev) for (const k of ["Rknee", "Lknee", "Relbow", "Lelbow"]) { const d = (J[k] as T.Vector3).clone().sub(J.hip as T.Vector3).distanceTo((prev[k] as T.Vector3).clone().sub(prev.hip as T.Vector3)); if (d > jump) { jump = d; jat = `${k} ${(i / 60).toFixed(2)}秒`; } } prev = J;
    }
    out.push(`${low < -0.03 ? "注意" : "OK"} 床 ${(low * 100).toFixed(1)}cm（${at}）`, `${over > 0.06 ? "注意" : "OK"} 届かない ${(over * 100).toFixed(1)}cm（${oat}）`, `${jump > 0.16 ? "注意" : "OK"} 関節の飛び ${(jump * 100).toFixed(0)}cm（${jat}）`, `${thin > 0.05 ? "注意" : "OK"} すねの伸び縮み ${(thin * 100).toFixed(0)}cm（${nat}）`, `手の最速 ${(fast * 100).toFixed(0)}cm/コマ（${fat.toFixed(2)}秒）`); return out;
}
export { KINDS };
