// 部品に分けた立ち絵を、マネキンと同じ動きで動かす人形（WebGL）。
// 動きの数字は Tools/puppet/bake.mjs が、ユーザーが選んだマネキンの動き（Tools/pose-guides/all20）から作る。ここでは、部品の絵を骨の線（bones.ts）に沿って曲げ、布・毛束・かばんを物理で遅れてついてこさせ、息と、服のシワを足す。
// キャラごとの部品の付け方と、技の光は、acts/ に書く。座標は、立ち絵と同じ 260×380 の枠（右・下が＋）。角度は度で、＋が時計回り
import { add, angle, clamp, follow, joint, len, type Line, limb, locate, mix, near, rot, smooth, spine, type Spot, sub, trackAt, type V, way } from "./bones";
import { type Comer, type Ghost, Lamp, M, type P3, type Pet, type Prop } from "./lamp";
import { Zoo } from "./pets";
import { Relight } from "./relight";

export interface PartImage { n: string; x: number; y: number; w: number; h: number; uv: number[] }
/** 部品の絵の一覧（tools/make-rig-art.py が作る）。scale・at＝立ち絵の画素から、枠の座標への直し方 */
export interface Sheet { scale: number; at: number[]; parts: PartImage[] }
/** 1つの動き。tracks＝項目ごとの [こまの番号（1/120秒）, 値, …]。書いていない項目は、構えのまま。hit＝相手に当たる（受ける動きなら、受ける）秒、every＝待っている間、何秒に1回するか、loop＝待っている間、切れ目なくくり返す、foe＝マネキンの的の場所（m）、
 *  at＝敵の攻撃を受ける場所（盾や武器。m。無ければ体）、take＝敵の攻撃を受ける秒（受けてから返す特技だけ。hit は、返した攻撃が当たる秒）、down＝倒れきって、動かなくなる秒（蘇生だけ） */
export interface Move { len: number; hit?: number; at?: number[]; take?: number; down?: number; every?: number; loop?: number; foe?: number; tracks: Record<string, number[]> }
/** キャラ1人の動き（Tools/puppet/bake.mjs が作る art/<名前>_moves.json の中身）。per＝マネキンの1m が枠でいくつか、tip＝マネキンの持ち物の先までの長さ（m）、bones＝立ち絵の関節、rest＝構え */
export interface Moves { id: string; per: number; tip: Record<string, number>; bones: Record<string, number[] | number[][]>; rest: Pose; moves: Record<string, Move> }
/** 敵の攻撃を受ける動きの用意。sec＝始めてから、受けるまでの秒数、down＝始めてから、倒れきるまでの秒数（倒れない動きは 0）、at＝受ける場所（枠の座標。盾や武器。体で受けるなら無し） */
export interface Take { sec: number; down: number; at?: V }
/** いまの動き（音を合わせるため。sfx.ts）。name＝動きの名前（何もしていなければ空）、n＝何回めの動きか（同じ動きを続けて出したとき、音も始めから鳴らす）、t＝動きの中の秒、stop＝倒れたまま止まる秒 */
export interface Moment { name: string; n: number; t: number; stop: number }
/** 1つの瞬間の、関節の数字（項目の名前は bake.mjs） */
export type Pose = Record<string, number>;
type Arm = "R" | "L";
export type Leg = "fR" | "fL";
type Item = "item" | "item2";

/** 揺れる物（布・毛束・かばん・手にさげた物）。a・b＝根元と先（立ち絵の画素）、from＝どこに付くか、points＝曲がる所の数（1 なら、曲がらずに振れる）、down＝いつも真下へ垂れる、keep＝体の前へ回り込まない、limit＝1か所で曲がってよい角度。
 *  push＝足に押されて動く布（足の名前と、ももが上がった角度の何割だけ付いていくか）、late＝風の当たるずれ（秒）、flat＝横の線を回さずにずらす（上着のすそのように、幅の広い布）
 *  via＝立ち絵で曲がっている布の、途中の点（points は、via の数＋1 にする）
 *  grow＝長さが変わる布（巻物からほどけて垂れる地図）。書いた名前の動きの数字（0〜1）が、長さの割合。名前の前に - を付けると、1から引いた数（keys に書いていない動きでは 0 になるので、ふだん出ている布は、こちらで書く）
 *  grab＝[腕, 姿勢の項目]。項目が 1 の間は、はしをその手がつかんでいて、根元から手まで張る
 *  lay＝体が寝たとき、床へ落ちて、うしろへ寝る布（風に流れている長いえり巻き。体といっしょに回すだけだと、寝たときに真上へ立ってしまう）
 *  swing＝手からぶら下がって、ふりこのように揺れる物（ランタン。points は 1）。書いた名前の動きの数字（度。0＝真下、＋＝前）があれば、その向きへ強く振る（ランタンでなぐるとき） */
export interface Drape { from: "body" | "hip" | "head" | "handR" | "handL" | Item; a: V; b: V; via?: V[]; points: number; stiff: number; drag: number; wind: number; flutter?: number; down?: boolean; keep?: boolean; limit?: number; push?: [Leg, number]; late?: number; flat?: boolean; swing?: string; grow?: string; lay?: boolean; grab?: [Arm, string] }
/** 部品の付け方。on＝付く骨（legs＝両足の間に張る布。ローブや長いスカートのすそ。帽子・水晶玉・びんなど、手や頭から離れて動く物は { free: 名前, at: 立ち絵での場所（回るときの軸）, from: どこから数えるか }。動きの数字の <名前>_x・_y＝立ち絵からのずれ、_a＝向き、_s＝大きさ、_f＝左右の返り、_h＝縦だけの大きさ、_q＝縦の線だけをさらに回す角度（ななめから見た紙）。肩よろいは { tilt: 腕, at: 肩の場所, k: 腕が上がった分の何割だけ傾くか, slip: 肩が前後に動いた分の何割だけ付いていくか }）、as＝腕の絵が2通りあるときの、もとの絵の関節の名前、seg＝腕や足の線の何番目の区間か（曲がりの深い絵を分けたとき）、fabric＝服のふくらみの大きさ（書いた部品には、シワも出る）、sleeve＝広いそでの、腕の下がわの布が、どれだけ重さで真下へ垂れるか（0〜1）、hang＝前へ上げた腕の、広いそで（0〜1）。腕の上の側はうすく、下の側は重さでふくらみ、そで口はまっすぐ垂れる（トモエ）、wrap＝ひざ丈の布の、前の側を、足が深く曲がったときに、どれだけ足の向きに合わせて回すか（0〜1）、bare＝服の中の人（カルロの骨）。服がくずれ落ちても付いていかず、服を着せていくときは、まだ服の無い所にだけ見える、flip＝持ち物のうち、軸まわりに返すと裏返る所（大鎌の刃）、when＝いつ見せるか（q＝動きの数字、s＝いまの形） */
export interface Fix { on: "body" | "hip" | "head" | "legs" | Arm | Leg | "handR" | "handL" | Item | Drape | Free | Veil | { tilt: Arm; at: V; k: number; slip?: number }; as?: string; seg?: number; fabric?: number; sleeve?: number; hang?: number; wrap?: number; flip?: boolean; bare?: boolean; when?: (q: Pose, s: Skeleton) => boolean }
/** 片方の肩と、もう片方の手の間に張って、下へ広げる布（ヨハンの外套）。a・b＝上のふちの左右のはし、foot＝下のふちの高さ（立ち絵の画素）、hang＝[どちらの肩, どちらの手]、long＝広げきったときの長さ（m）。
 *  動きの数字の <名前>（0〜1）＝どれだけ広げているか */
export interface Veil { veil: string; a: V; b: V; foot: number; hang: [Arm, Arm]; long: number }
/** 体から離れて動く物の、付け方 */
export interface Free { free: string; at: V; from: "head" | "handR" | "handL" | "hip" | "body" | "world" }
/** 技の光を書くときに使う、いまの体の場所（メートル。lamp.ts と同じ）。手・頭・持ち物の場所は、体に付いた場所なので、敵の所へは移らない */
export interface Body
{
    /** この人の大きさ（身長170cm が 1） */
    s: number;
    /** 体の大きさに合わせた場所（マネキンの動きと同じ数字） */
    at(x: number, y: number, z?: number): P3;
    /** 手のひら。x・y＝そこからのずれ */
    hand(k: Arm, x?: number, y?: number): P3;
    /** 前腕の上の場所。u＝ひじ 0 〜 手首 1。y＝そこからの高さ */
    fore(k: Arm, u: number, y?: number): P3;
    /** 持ち物の上の場所。y＝にぎった所からの長さ（マネキンの武器での m。先までの長さは Moves の tip） */
    item(y: number, k?: Item): P3;
    /** 頭のまん中から、前へ x、上へ y */
    head(x?: number, y?: number): P3;
    /** 腰・胸のまん中からのずれ */
    hip(x?: number, y?: number): P3;
    chest(x?: number, y?: number): P3;
    /** ひざ */
    knee(k: Leg): P3;
    /** 体の目じるし（Cast の marks） */
    mark(name: string): P3;
    /** 体から離れて動く物（部品の名前）の、軸の場所。x・y＝そこから、その物の向きでのずれ。揺れる物（手にさげたランタンなど）なら、先の場所と、そこからの右・上へのずれ */
    thing(part: string, x?: number, y?: number): P3;
    /** 体から離れて動く物が、sec 秒前にあった場所（飛んでいく物の、尾を引く光） */
    ago(part: string, sec: number): P3;
    /** 動きの数字を、そのまま読む */
    now: Pose;
}
/** 当てる敵の場所（枠の座標）。y＝当てる高さ、foot＝足もと、half＝はばの半分 */
export interface Foe { x: number; y: number; foot: number; half: number }
/** 武器の軌跡。item＝どちらの持ち物、f＝持ち物のどこからどこまで（にぎった所が 0、先が 1）、n＝長さ（1/160秒の数）、t＝出す時間 */
export interface Trail { item: Item; f: [number, number]; n: number; c: string; t?: [number, number]; a?: number }
/** 画面の揺れ。t＝始まる秒、px＝大きさ（舞台の値）、sec＝続く秒 */
export interface Shake { t: number; px: number; sec: number }
/** 動きに付ける物。wide＝敵まで届く光や、大きな移動があるので、描く範囲を広げる。hits＝当たった印の星 [秒, 場所, 大きさ, 色] */
export interface Act { wide?: boolean; shake?: Shake[]; trail?: Trail[]; hits?: [number, P3, number?, string?][]; light?: (f: Lamp, b: Body) => void }
export interface Cast
{
    parts: [string, Fix][];                          // [絵の名前, 付け方] を、奥から手前へ
    tall: [number, number];                          // 頭のてっぺんと、足の裏の高さ（光を当てるときに使う）
    round: { arm: number; leg: number; foot: number };          // ひじ・ひざ・足首の、角の丸め
    marks: Record<string, V>;                        // 頭に付いた目じるし（立ち絵の画素）
    // 息の大きさ。[息, 少し遅れた息, 左右の足への重心の移り]。hx・hy＝腰、pa・ca＝腰と胸の向き、ha＝頭、puff＝胸のふくらみ、Ru・Rf・Rh（Lu・Lf・Lh）＝二の腕・ひじから先・手
    sway: Partial<Record<"hx" | "hy" | "pa" | "ca" | "ha" | "puff" | "Ru" | "Rf" | "Rh" | "Lu" | "Lf" | "Lh", readonly [number, number, number]>>;
    acts: Record<string, Act>;
    always?: (f: Lamp, b: Body) => void;             // 動きの間も、待っている間も、いつも出ている光（水晶玉・灯火・びんのけむり）
}

const RAD = Math.PI / 180, FPS = 120, CELL = 6, BLINK_SEC = 0.15, MIX_SEC = 0.1, LOOP_REST = 0.4, CLOTH = 24, SAG = 56, SLEEVE = 8, DRESS = 2.2, EDGE = 10.8;      // LOOP_REST＝ほかの動きが終わってから、くり返す待機（コイントスなど）に戻るまで、ひと息つく秒数、SLEEVE＝そでの中の、腕の太さの半分（ここより下の布だけが垂れる）、EDGE＝部品の絵の、まわりの余白（tools/make-rig-art.py の PAD と、ぼけたふち）
/** 枠を置く場所と大きさ（hero.ts の PLACE と同じ）。描く範囲は、舞台の整数の場所にする（ブラウザが、絵の枠を整数に丸めるため、半端だと立ち絵からずれる） */
const PLACE = { left: 166, top: 62, k: 111 / 260 }, NEAR = [90, 10, 290, 230] as const, WIDE = [0, 0, 800, 264] as const;
const PX = 3;                                      // 舞台の1px を、何画素で描くか
const turning = (k: string): boolean => /^(pa|ca|ha|Ra|La|itema|item2a|fRa|fLa|.+_a)$/.test(k);

/** 骨組みの、1つの瞬間の形。腕は s＝肩、e＝ひじ、w＝手首、g＝手のひら、a＝手の向き、bend＝ひじから先が、二の腕の向きから何度回っているか（−なら、手を上げる側） */
export interface Skeleton { spine: Line; hip: V; pa: number; ca: number; head: V; ha: number; hf: number; puff: number; arm: Record<Arm, { s: V; e: V; w: V; g: V; a: number; bend: number }>; leg: Record<Leg, { h: V; k: V; a: V; t: V }>; item: Record<Item, { p: V; a: number; k: number; f: number }>; lines: Map<string, Line>; now: Pose }
interface Part { n: string; fix: Fix; im: PartImage; first: number; count: number; from: number; spots: Spot[]; line: string; cloth: Cloth | null; half: number; legs: LegSpot[] | null }
/** 両足の間に張る布の、点ごとの付き方。R・L＝手前と奥の足の線に対する場所、a・b＝そこでの、もとの線の向き、k＝どれだけ奥の足に付くか、h＝どれだけ足に付くか（腰に近いほど 0） */
interface LegSpot { R: Spot; L: Spot; a: number; b: number; k: number; h: number; q: Spot }
/** 広いそでの垂れ方。a＝腕の向きから何度ずれて垂れているか、w＝その速さ */
interface Sag { a: number; w: number; x: number | null; v: number }
/** 服のたるみ。体の速さに遅れてついてくる、ばね1つ分の状態 */
interface Slack { o: V; v: V; was: V | null }

/** つながった点を、元の形へ戻る力・空気の抵抗・風で動かす布 */
class Cloth
{
    private pts: { p: V; v: V }[] = [];
    private was: V | null = null;
    private base = 0;
    private a = 0;                                   // ふりこ（swing）の角度（ラジアン。0＝真下、＋＝前）と、その速さ、手の横の速さ
    private w = 0;
    private vx = 0;
    private readonly seg: V[];                       // 立ち絵での、点から点まで
    private readonly L: number[];
    private readonly most: number;                    // ふりこの、いちばん大きく振れる角度（ラジアン）
    private readonly round: number[];
    /** knots＝立ち絵での点（根元から先へ） */
    constructor(readonly d: Drape, readonly knots: V[], private late: number)
    {
        this.seg = knots.slice(1).map((q, i) => sub(q, knots[i] as V)); this.L = this.seg.map(len);
        this.round = this.L.slice(1).map((l, i) => Math.min(l, this.L[i] as number) * 0.48); this.most = d.swing !== undefined && d.limit !== undefined ? d.limit * RAD : 1.75;
    }
    /** ふりこ。揺れ方は、マネキンの Swing（soft.mjs）と同じ。lead＝振る向き（度。0 なら、重さにまかせる） */
    hang(dt: number, at: V, lead: number, floor: number): void
    {
        const L = this.L[0] as number, long = L / M, vx = this.was ? (at[0] - this.was[0]) / M / dt : 0, ax = this.was ? clamp((vx - this.vx) / dt, -120, 120) : 0, k = Math.min(1, Math.abs(lead) / 30);
        this.vx = vx; this.was = [at[0], at[1]];
        this.w += ((-9.8 * Math.sin(this.a) - ax * Math.cos(this.a)) / long * (1 - k) - this.w * (2.6 + 60 * k) + (lead * RAD - this.a) * 2600 * k) * dt;
        this.w = clamp(this.w, -14 - 40 * k, 14 + 40 * k); this.a = clamp(this.a + this.w * dt, -this.most, this.most);
        const p = add(at, [Math.sin(this.a) * L, Math.cos(this.a) * L]);
        this.pts = [{ p: [at[0], at[1]], v: [0, 0] }, { p: [p[0], Math.min(p[1], floor)], v: [0, 0] }];
    }
    /** at＝根元の場所、base＝体の回り（度）、push＝足に押された角度、floor＝床の高さ、side＝頭を左右に返した分（髪）、blow＝前から吹く風の強さ（0＝いつもの風）、grow＝長さの割合、lie＝床へ落ちる度合い（lay の布だけ） */
    step(dt: number, at: V, base: number, time: number, push: number, keep: boolean, floor: number, side: number, blow = 0, grow = 1, lie = 0): void
    {
        this.base = base;
        const d = this.d, n = this.L.length, t = time + this.late, turn = d.down ? 0 : base + push, limit = (d.limit ?? 180) * RAD, most = this.L.reduce((x, l) => x + l, 0) / n;
        if (!this.pts.length) for (const q of this.knots) this.pts.push({ p: add(at, rot(sub(q, this.knots[0] as V), turn)), v: [0, 0] });
        const own: V = this.was ? [(at[0] - this.was[0]) / dt, (at[1] - this.was[1]) / dt] : [0, 0];      // 根元の速さ。布は体にある程度ついていく
        this.was = [at[0], at[1]]; (this.pts[0] as { p: V }).p = [at[0], at[1]];
        for (let i = 1; i <= n; i++)
        {
            const s0 = this.seg[i - 1] as V, L = (this.L[i - 1] as number) * grow, o = mix(rot([s0[0] * side * grow, s0[1] * grow], turn), [-0.8 * L, 0.6 * L], lie), q = this.pts[i] as { p: V; v: V }, prev = (this.pts[i - 1] as { p: V }).p, k = d.stiff * (1 - 0.55 * i / n), gust = d.wind * (0.6 + 0.4 * Math.sin(t * 0.9)) * Math.sin(t * 3.1 - i * 0.95);
            for (const a of [0, 1] as const)
            {
                q.v[a] += ((prev[a] + o[a] - q.p[a]) * k - (q.v[a] - own[a] * (a === 0 && own[0] < 0 ? 1 : 0.35)) * d.drag + gust * (a ? 1 : 0.45) - blow * d.wind * (a ? 0.9 : 3.2) * (0.8 + 0.2 * Math.sin(t * 7 - i))) * dt;
                q.p[a] += q.v[a] * dt;
            }
            const r = sub(q.p, prev), l = len(r) || 1;                                      // 布は伸びない
            q.p = add(prev, r, L / l);
            if (limit < 3)                                                                  // 曲がりすぎたら、限度の角度で止める
            {
                const a = Math.atan2(q.p[1] - prev[1], q.p[0] - prev[0]), was = i > 1 ? (this.pts[i - 2] as { p: V }).p : null, from = was ? Math.atan2(prev[1] - was[1], prev[0] - was[0]) + (way(this.seg[i - 1] as V) - way(this.seg[i - 2] as V)) * RAD * (1 - lie) : Math.atan2(o[1], o[0]);
                const off = Math.atan2(Math.sin(a - from), Math.cos(a - from)), ok = limit * Math.tanh(off / limit);
                q.p = [prev[0] + Math.cos(from + ok) * L, prev[1] + Math.sin(from + ok) * L];
                if (Math.abs(off) > limit) q.v = [q.v[0] * 0.8, q.v[1] * 0.8];
            }
            const edge = at[0] - i * most * 0.22;                                           // 背中の布は、体の前へ回り込まない
            if (keep && q.p[0] > edge) { q.p[0] += (edge - q.p[0]) * Math.min(1, dt * CLOTH); q.v[0] = Math.min(0, q.v[0]); }
            if (q.p[1] > floor) { q.p[1] = floor; q.v[1] = Math.min(0, q.v[1]); }           // 床より下へは行かない
        }
    }
    /** はしを手（to）がつかんでいる：根元から手まで、少したるませて張る。k＝つかんでいる度合い */
    pull(at: V, to: V, k: number): void
    {
        const n = this.L.length, sag = 0.07 * len(sub(to, at));
        for (let i = 1; i <= n; i++) { const q = this.pts[i] as { p: V; v: V }, u = i / n; q.p = mix(q.p, add(mix(at, to, u), [0, sag * 4 * u * (1 - u)]), k); q.v = [q.v[0] * (1 - k), q.v[1] * (1 - k)]; }
    }
    line(): Line { return limb(this.pts.map(q => q.p), this.L, this.round); }
    /** 立ち絵のままの形を、p に置いて、turn 度だけ回した線 */
    still(p: V, turn: number): Line { return limb(this.knots.map(q => add(p, rot(sub(q, this.knots[0] as V), turn))), this.L, this.round); }
    /** 横の線の向き（flat の布だけ） */
    get across(): number | undefined { return this.d.flat ? way(sub(this.knots[this.knots.length - 1] as V, this.knots[0] as V)) + this.base : undefined; }
}

const VERT = "attribute vec2 p;attribute vec2 q;attribute vec4 m;uniform vec4 view;varying vec2 v;varying vec4 k;varying float y;void main(){v=q;k=m;y=p.y;gl_Position=vec4((p.x-view.x)/view.z*2.-1.,1.-(p.y-view.y)/view.w*2.,0.,1.);}";
// k＝（根元からの距離, 中心線からの距離, 縮んだ度合い, たるみの向きと強さ）。服でない部品は、根元からの距離が -900 より小さい。cut＝描く高さの、上と下（影に沈むときは、床より下を描かない。服を着せていくときは、線の上と下を分ける）
// もとの絵のシワ（線）は、絵を読む所を少しずらして流す。曲げて縮んだ所と、たるんだ所には、新しいシワの線を足す
const FRAG = `precision highp float;varying vec2 v;varying vec4 k;varying float y;uniform sampler2D tex;uniform float t;uniform vec2 cut,px;
float crease(float x,float w){return smoothstep(1.-w,1.,sin(x));}
void main(){
  if(y<cut.x||y>cut.y)discard;
  if(k.x<-900.){gl_FragColor=texture2D(tex,v);return;}
  vec2 w=vec2(sin(k.x*.19+t*1.7+k.w*.8)+.6*sin(k.y*.33-t*1.1),.7*sin(k.y*.27+k.x*.11+t*1.3+k.w*.6))*(.45+.4*min(abs(k.w),2.5));
  vec4 c=texture2D(tex,v+w*px);
  if(c.a<.01){gl_FragColor=vec4(0.);return;}
  float cloth=(1.-smoothstep(.12,.2,(c.r-c.b)/max(c.a,.01)));
  float wob=sin(k.y*.21+k.x*.07)*.9+sin(k.x*.13-k.y*.1)*.6,patch_=smoothstep(-.1,.7,sin(k.x*.17+k.y*.13+k.w*.4)*sin(k.y*.24-k.x*.09+1.7));
  float a=k.x*.85+k.y*.35+wob+k.w*.5,f=smoothstep(.1,.5,k.z);
  float b=k.y*.5-k.x*.27+wob+k.w*.7+sin(t*2.1)*.4,s=patch_*smoothstep(.35,2.6,abs(k.w));
  c.rgb*=1.-cloth*(.72*f*crease(a,.3)+.42*s*crease(b,.09));
  c.rgb+=c.a*cloth*vec3(.10,.085,.075)*(f*crease(a-1.3,.35)+.4*s*crease(b-.7,.12));
  gl_FragColor=c;
}`;
/** 体から離れて飛ぶ、部品の絵（投げた札・びんなど） */
const SPRITE = "precision mediump float;varying vec2 v;uniform sampler2D tex;uniform vec4 color;void main(){vec4 c=texture2D(tex,v)*color.a;gl_FragColor=vec4(c.rgb*color.rgb,c.a);}";
/** 残像・分身：形だけを、1色で塗る */
const FLAT = "precision mediump float;varying vec2 v;varying float y;uniform sampler2D tex;uniform vec4 color;uniform float sink;void main(){if(y>sink||texture2D(tex,v).a<.5)discard;gl_FragColor=color;}";

/** 1つの画面（WebGL）で、人形どうしが分け合う物。人を切りかえるたびに、作り直さない */
const programs = new WeakMap<WebGLRenderingContext, Map<string, WebGLProgram>>(), lights = new WeakMap<WebGLRenderingContext, Relight>();

/** WebGL のプログラムを作る（同じ画面で2回目からは、前に作った物を返す） */
export function link(g: WebGLRenderingContext, vert: string, frag: string): WebGLProgram
{
    const own = programs.get(g) ?? new Map<string, WebGLProgram>(), old = own.get(vert + frag);
    if (old) return old;
    programs.set(g, own);
    const pr = g.createProgram() as WebGLProgram;
    for (const [type, src] of [[g.VERTEX_SHADER, vert], [g.FRAGMENT_SHADER, frag]] as const)
    {
        const s = g.createShader(type) as WebGLShader;
        g.shaderSource(s, src); g.compileShader(s); g.attachShader(pr, s);
    }
    g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error("描画の準備に失敗した：" + (g.getProgramInfoLog(pr) ?? ""));
    own.set(vert + frag, pr);
    return pr;
}

export class Puppet
{
    private gl: WebGLRenderingContext;
    private relight: Relight;                        // 背景の光を当てる
    private lamp: Lamp;
    private prog: WebGLProgram;
    private flat: WebGLProgram;
    private sprite: WebGLProgram;
    private images: Record<string, PartImage>;
    private tex: WebGLTexture;
    private parts: Part[];
    private verts: Float32Array;
    private mat: Float32Array;
    private shadow: Float32Array;                    // 残像の頂点
    private buf: Record<"q" | "p" | "m" | "s" | "i", WebGLBuffer | null>;
    private cloths: Cloth[];
    private slack = new Map<Part, Slack>();
    private sag = new Map<Part, Sag>();
    private bone: Record<string, V[]>;               // 立ち絵の関節（枠の座標）
    private px: (q: V) => V;                         // 立ち絵の画素 → 枠の座標
    private spine0: Line;
    private shoulder: Record<Arm, Spot>;
    private hold: Record<Arm, number>;               // 手首から、手のひらまで
    private floor: number;
    private time = 0;
    private name = "";
    private mt = 0;
    private rested = 0;                              // 何もしていない秒数（待っている間の動きを、ときどき入れるため）
    private from: Pose | null = null;                // 動きの途中で次の動きに入ったときの、始まりの姿勢
    private stop = Infinity;                         // 動きを、この秒で止める（倒れたまま）
    private count = 0;                               // 何回、動きを始めたか
    private pose: Pose;
    private sk: Skeleton;
    private view: [number, number, number, number] = [0, 0, 260, 380];
    private wide: boolean | null = null;
    private marks: Record<string, V>;
    private body: Body;
    private zoo: Zoo | null = null;                  // 呼び出す獣（マリン）。初めて出るときに作る
    private foes: Foe[] = [];                        // 当てる敵（メートル。lamp.ts と同じ）
    /** 足の裏の場所（右・下が＋）と、床からの高さ。足もとの影を付けるために使う */
    feet: [number, number, number][] = [];
    /** 動きの名前ごとの、当たるまでの秒数 */
    readonly hits: Record<string, number>;

    constructor(readonly canvas: HTMLCanvasElement, private cast: Cast, private sheet: Sheet, private data: Moves, image: TexImageSource)
    {
        const g = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true, stencil: true });
        if (!g) throw new Error("WebGL が使えない");
        this.gl = g;
        const px = this.px = (q: V): V => [(sheet.at[0] as number) + q[0] * sheet.scale, (sheet.at[1] as number) + q[1] * sheet.scale];
        this.bone = Object.fromEntries(Object.entries(data.bones).map(([k, q]) => [k, (typeof q[0] === "number" ? [q] : q) as V[]]));
        this.marks = Object.fromEntries(Object.entries(cast.marks).map(([k, q]) => [k, px(q)]));
        const b = this.bone, one = (k: string): V => (b[k] as V[])[0] as V, at = (k: string, i: number): V => (b[k] as V[])[i] as V;
        this.spine0 = spine(one("hip"), one("neck"), sub(one("neck"), one("hip")), 0, 0);
        this.shoulder = { R: locate(this.spine0, at("R", 0)), L: locate(this.spine0, at("L", 0)) };
        this.hold = { R: len(sub(at("R", 3), at("R", 2))), L: len(sub(at("L", 3), at("L", 2))) };
        this.floor = cast.tall[1]; this.pose = { ...data.rest };
        this.hits = Object.fromEntries(Object.entries(data.moves).filter(([, m]) => !m.every).map(([k, m]) => [k, m.hit ?? 0]));
        this.sk = this.shape(this.pose, null);
        // 部品の網
        const uv: number[] = [], idx: number[] = [], drapes = new Map<Drape, Cloth>();      // 同じ布に付く部品は、1つの布を分け合う
        this.parts = cast.parts.map(([n, fix], i) =>
        {
            const im = sheet.parts.find(p => p.n === n);
            if (!im) throw new Error("部品の絵が無い：" + n);
            const on = fix.on, drape = typeof on === "string" || "free" in on || "tilt" in on || "veil" in on ? null : on;
            if (drape && !drapes.has(drape))
            {
                const a = px(drape.a), b = px(drape.b), knots = drape.via ? [a, ...drape.via.map(px), b] : Array.from({ length: drape.points + 1 }, (_, j) => mix(a, b, j / drape.points));
                drapes.set(drape, new Cloth(drape, knots, drape.late ?? i * 0.7));
            }
            const cloth = drape ? drapes.get(drape) as Cloth : null, line = cloth ? "" : this.lineName(fix), l = cloth ? cloth.still(cloth.knots[0] as V, 0) : this.restLine(line);
            const cols = clamp(Math.round(im.w / CELL), 4, 20), rows = clamp(Math.round(im.h / CELL), 4, 36), base = uv.length / 2, from = idx.length, spots: Spot[] = [], seg = fix.seg === undefined || !l ? null : this.range(fix, fix.seg);
            for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++)
            {
                const q: V = [im.x + im.w * c / cols, im.y + im.h * r / rows];
                spots.push(l ? locate(l, q, seg?.[0], seg?.[1]) : [q[0], q[1], 0]);
                uv.push((im.uv[0] as number) + (im.uv[2] as number) * c / cols, (im.uv[1] as number) + (im.uv[3] as number) * r / rows);
                if (r < rows && c < cols) { const j = base + r * (cols + 1) + c; idx.push(j, j + 1, j + cols + 1, j + 1, j + cols + 2, j + cols + 1); }
            }
            return { n, fix, im, first: base, count: idx.length - from, from, spots, line, cloth, half: Math.max(8, Math.min(im.w, im.h) * 0.28), legs: on === "legs" ? this.between(spots) : null };
        });
        this.cloths = [...drapes.values()];
        this.verts = new Float32Array(uv.length); this.shadow = new Float32Array(uv.length); this.mat = new Float32Array(uv.length * 2);
        this.prog = link(g, VERT, FRAG); this.flat = link(g, VERT, FLAT); this.sprite = link(g, VERT, SPRITE); this.images = Object.fromEntries(sheet.parts.map(q => [q.n, q]));
        this.relight = lights.get(g) ?? new Relight(g, () => canvas.offsetWidth, [0, 1]); lights.set(g, this.relight);
        this.lamp = new Lamp(g, (v, f) => link(g, v, f), [this.origin, this.floor]);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        this.tex = g.createTexture() as WebGLTexture;
        g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
        for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, k, v);
        this.buf = { q: g.createBuffer(), p: g.createBuffer(), m: g.createBuffer(), s: g.createBuffer(), i: g.createBuffer() };
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.q); g.bufferData(g.ARRAY_BUFFER, new Float32Array(uv), g.STATIC_DRAW);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.p); g.bufferData(g.ARRAY_BUFFER, this.verts, g.DYNAMIC_DRAW);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.m); g.bufferData(g.ARRAY_BUFFER, this.mat, g.DYNAMIC_DRAW);
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.buf.i); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW);
        this.body = this.makeBody();
        this.frame(false);
        this.rested = -Infinity;                                  // 用意の間は、待機の動きを始めない（始めると、まだ用意できていない Doll の play が呼ばれて、人形が作れない）
        for (let i = 0; i < 360; i++) this.step(1 / 90);          // 布が落ち着いた所から始める
        this.rested = 0;
    }

    /** 画面を、次の人にゆずるとき：この人の絵と頂点を片づける（このあとは使わない） */
    dispose(): void
    {
        const g = this.gl;
        for (let i = 0; i < 8; i++) g.disableVertexAttribArray(i);      // 消した頂点を指したままだと、次の人が描けない
        g.deleteTexture(this.tex); this.lamp.dispose();
        for (const b of Object.values(this.buf)) g.deleteBuffer(b);
    }
    /** いましている動きの、画面の揺れ */
    get quake(): Shake[] { return (this.cast.acts[this.name]?.shake ?? []).flatMap(q => q.t >= this.mt && q.t < this.stop ? [{ ...q, t: q.t - this.mt }] : []); }
    /** 技の光をもらう仲間の、左の行の場所（800×450 の画面の中の [左, 上, 幅, 高さ]） */
    set rows(list: readonly (readonly [number, number, number, number])[])
    {
        const k = PLACE.k * M;
        this.lamp.rows = list.map(([x, y, w, h]) => [(x + w / 2 - PLACE.left) / k - this.origin / M, this.floor / M - (y + h / 2 - PLACE.top) / k, w / 2 / k, h / 2 / k]);
    }
    /** 敵に攻撃されている所か（キリの特技の、赤い刃を出すか） */
    set raid(on: boolean) { this.lamp.raid = on; }
    /** 番の終わりに来る獣（マリン。動き herd のときだけ） */
    set herd(list: readonly Comer[]) { this.lamp.herd = list; }
    get herd(): readonly Comer[] { return this.lamp.herd; }

    /** メートルの原点（マネキンが立っている場所のまん中）の、枠での横の場所 */
    private get origin(): number { const hip = this.bone.hip?.[0] as V; return hip[0]; }

    // ---- 骨の線 ----
    private lineName(fix: Fix): string { const on = fix.on; return typeof on !== "string" || on === "hip" || on === "head" || on === "legs" || on.startsWith("hand") || on.startsWith("item") ? "" : on === "body" || !fix.as ? on : on + "<" + fix.as; }
    /** 線の名前から、もとの絵の関節の名前だけを取り出す（"L<R"＝奥の腕を、手前の腕の絵で描く） */
    private drawn(name: string): string { return name.split("<").pop() as string; }
    /** もとの絵での、関節から関節までの長さ */
    private sizes(name: string): number[] { const q = this.bone[this.drawn(name)] as V[], n = name.startsWith("f") ? 3 : 2; return Array.from({ length: n }, (_, i) => len(sub(q[i + 1] as V, q[i] as V))); }
    private range(fix: Fix, seg: number): [number, number] { const s = this.sizes(this.lineName(fix)), a = s.slice(0, seg).reduce((n, v) => n + v, 0); return [a, a + (s[seg] as number)]; }
    private bend(name: string, joints: V[]): Line { const r = this.cast.round; return limb(joints, this.sizes(name), name.startsWith("f") ? [r.leg, r.foot] : [r.arm]); }
    private restLine(name: string): Line | null { return name === "" ? null : name === "body" ? this.spine0 : this.bend(name, (this.bone[this.drawn(name)] as V[]).slice(0, name.startsWith("f") ? 4 : 3)); }

    /** 両足の間に張る布の、点ごとの付き方 */
    private between(spots: Spot[]): LegSpot[]
    {
        const R = this.restLine("fR") as Line, L = this.restLine("fL") as Line, hip = (this.bone.hip?.[0] as V)[1], size = this.floor - hip;
        return spots.map(q =>
        {
            const at: V = [q[0], q[1]], r = locate(R, at), l = locate(L, at), k = Math.abs(r[2] - l[2]) < 0.5 ? 0.5 : clamp(r[2] / (r[2] - l[2]));
            return { R: r, L: l, a: angle(R, r[0]), b: angle(L, l[0]), k: smooth(k), h: smooth((q[1] - hip) / (size * 0.4)), q };
        });
    }

    /** 数字から、骨組みの形を出す。sway＝息（なければ null） */
    private shape(o: Pose, sway: ((k: keyof Cast["sway"]) => number) | null): Skeleton
    {
        const b = this.bone, one = (k: string): V => b[k]?.[0] as V, v = (k: string): number => o[k] ?? 0, w = sway ?? ((): number => 0), back = sub(one("neck"), one("hip"));
        const trunk = (hx: number, hy: number, pa: number, ca: number): { hip: V; neck: V; line: Line } => { const hip: V = [hx, hy], neck = add(hip, rot(back, (pa + ca) / 2), v("long")); return { hip, neck, line: spine(hip, neck, back, pa, ca) }; };
        const pa = v("pa") + w("pa"), ca = v("ca") + w("ca"), ha = v("ha") + w("ha"), t = trunk(v("hx") + w("hx"), v("hy") + w("hy"), pa, ca), t0 = sway ? trunk(v("hx"), v("hy"), v("pa"), v("ca")) : t;
        const head = add(add(t.neck, rot(sub(one("pivot"), one("neck")), ca)), [v("jx"), v("jy")]), arm = {} as Skeleton["arm"], leg = {} as Skeleton["leg"], item = {} as Skeleton["item"];
        for (const k of ["R", "L"] as const)
        {
            // 息で肩が動いた分だけ、腕も動かす。ひじから先は、少し多めに回す
            const off: V = [v(k + "sx"), v(k + "sy")], s0 = add(follow(t0.line, this.shoulder[k]), off), s = add(follow(t.line, this.shoulder[k]), off), e0: V = [v(k + "ex"), v(k + "ey")], w0: V = [v(k + "wx"), v(k + "wy")], u = w(k === "R" ? "Ru" : "Lu"), f = u + w(k === "R" ? "Rf" : "Lf");
            const e = add(s, rot(sub(e0, s0), u)), hand = add(e, rot(sub(w0, e0), f)), a = v(k + "a") + f + w(k === "R" ? "Rh" : "Lh");
            arm[k] = { s, e, w: hand, g: add(hand, rot([this.hold[k], 0], a)), a, bend: near(way(sub(hand, e)) - way(sub(e, s)), 0) };
        }
        for (const k of ["fR", "fL"] as const)
        {
            const q = b[k] as V[], at = (t1: { hip: V }, p: number): V => add(add(t1.hip, rot(sub(q[0] as V, one("hip")), p)), [v(k + "hx"), v(k + "hy")]), h0 = at(t0, v("pa")), h = at(t, pa), n: V = [v(k + "kx"), v(k + "ky")], a: V = [v(k + "ax"), v(k + "ay")], l1 = len(sub(n, h0)), l2 = len(sub(a, n));
            const u = sub(n, h0), d = sub(a, h0), side = u[0] * d[1] - u[1] * d[0] >= 0 ? -1 : 1;      // 腰が息で動いた分だけ、ひざの場所を直す
            leg[k] = { h, k: sway ? joint(h, a, l1, l2, side, 1.05) : n, a, t: add(a, rot(sub(q[3] as V, q[2] as V), v(k + "a"))) };
        }
        for (const [k, side] of [["item", this.main], ["item2", this.main === "R" ? "L" : "R"]] as const)
        {
            const h = arm[side], extra = h.a - v(side + "a");
            item[k] = { p: add(h.g, rot([v(k + "x"), v(k + "y")], extra)), a: v(k + "a") + extra, k: v(k + "k") || 1, f: v(k + "f") || 1 };
        }
        return { spine: t.line, hip: t.hip, pa, ca, head, ha, hf: v("hf") || 1, puff: 1 + w("puff"), arm, leg, item, lines: new Map([["body", t.line]]), now: o };
    }
    /** 1つ目の持ち物を持つ手 */
    private get main(): Arm { return this.data.rest.main === 1 ? "L" : "R"; }
    private lineOf(name: string, s: Skeleton): Line
    {
        let l = s.lines.get(name);
        if (!l)
        {
            if (name.startsWith("f")) { const q = s.leg[name as Leg]; l = this.bend(name, [q.h, q.k, q.a, q.t]); }
            else { const q = s.arm[name[0] as Arm]; l = this.bend(name, [q.s, q.e, q.w]); }
            s.lines.set(name, l);
        }
        return l;
    }
    /** 曲がらない部品の、いまの場所 */
    private rigid(fix: Fix, s: Skeleton): (q: Spot) => V
    {
        const b = this.bone, on = fix.on, move = (o: V, p: V, a: number, wide = 1, high = 1, skew = 0): ((q: Spot) => V) => { const c = Math.cos(a * RAD), n = Math.sin(a * RAD), c2 = Math.cos((a + skew) * RAD), n2 = Math.sin((a + skew) * RAD); return q => { const x = (q[0] - o[0]) * wide, y = (q[1] - o[1]) * high; return [p[0] + x * c - y * n2, p[1] + x * n + y * c2]; }; };
        if (typeof on !== "string" && "tilt" in on)
        {
            // 肩よろい：胸に付いて、腕を上げた分だけ、少し傾く。真うしろを向いたときに向きが飛ばないように、sin で丸める。k が 1 なら、腕といっしょにぐるりと回る（腕がいつも、よろいの口から出る。向きが飛ぶことは無い）
            const a = s.arm[on.tilt], q = b[on.tilt] as V[], o = this.px(on.at), slip = sub(a.s, follow(s.spine, this.shoulder[on.tilt])), turn = way(sub(a.e, a.s)) - way(sub(q[1] as V, q[0] as V)) - s.ca;
            return move(o, add(follow(s.spine, locate(this.spine0, o)), slip, on.slip ?? 1), s.ca + (on.k === 1 ? turn : Math.sin(turn * RAD) / RAD * on.k));
        }
        if (typeof on !== "string" && "free" in on)
        {
            const n = on.free + "_", o = this.px(on.at), v = (k: string, d: number): number => s.now[n + k] ?? d, size = v("s", 1), turn = on.from === "head" ? s.ha : on.from === "hip" ? s.pa : on.from === "body" ? s.ca : 0;
            return move(o, add(this.base(on.from, o, s), [v("x", 0), v("y", 0)]), turn + v("a", 0), v("f", 1) * size * (on.from === "head" ? s.hf : 1), v("h", 1) * size, v("q", 0));
        }
        if (typeof on !== "string" && "veil" in on)
        {
            // 上のふちは、肩から手へまっすぐ張る。下へ行くほど、大きく波うつ
            const a = this.px(on.a), b = this.px(on.b), foot = this.px([0, on.foot])[1], u = this.data.per, from = add(s.arm[on.hang[0]].s, [-0.1 * u, -0.06 * u]), to = add(s.arm[on.hang[1]].g, [0.05 * u, -0.02 * u]), k = (s.now[on.veil] ?? 0) * on.long * u, t = this.time;
            return q =>
            {
                const w = (q[0] - a[0]) / (b[0] - a[0]), v = Math.max(0, (q[1] - a[1]) / (foot - a[1])), p = mix(from, to, w), top = Math.min(0, q[1] - a[1]) * u * on.long / (foot - a[1]);
                return [p[0] + (0.05 * Math.sin(w * 8 + v * 3 + t * 9) * v - 0.06 * v * w) * u, Math.min(this.floor, p[1] + v * k * (0.93 + 0.07 * Math.sin(w * 9 + t * 5)) + top)];
            };
        }
        if (typeof on !== "string") throw new Error("布は、ここへは来ない");
        if (on === "hip") return move(b.hip?.[0] as V, s.hip, s.pa);
        if (on === "head") return move(b.pivot?.[0] as V, s.head, s.ha, s.hf);
        if (on === "handR" || on === "handL") { const k = on.slice(4) as Arm, h = s.arm[k], q0 = b[fix.as ?? k] as V[]; return move(q0[2] as V, h.w, h.a - way(sub(q0[3] as V, q0[2] as V))); }
        const k = on as Item, g = s.item[k], q0 = b[k] as V[], o = q0[0] as V, a0 = way(sub(q0[1] as V, o)), c0 = Math.cos(a0 * RAD), n0 = Math.sin(a0 * RAD), c = Math.cos(g.a * RAD), n = Math.sin(g.a * RAD);      // 手前へ向けた武器は、短く見える
        return q => { const x = q[0] - o[0], y = q[1] - o[1], u = (x * c0 + y * n0) * g.k, v = (y * c0 - x * n0) * (fix.flip ? g.f : 1); return [g.p[0] + u * c - v * n, g.p[1] + u * n + v * c]; };
    }

    /** 頭・手・腰・胸に付いた点の、いまの場所。手は、場所だけに付いていく（回りは、物のほうで決める） */
    private base(from: Free["from"], q: V, s: Skeleton): V
    {
        if (from === "world") return q;
        if (from === "body") return follow(s.spine, locate(this.spine0, q));
        if (from === "head" || from === "hip") return this.rigid({ on: from }, s)([q[0], q[1], 0]);
        const k = from.slice(4) as Arm;
        return add(s.arm[k].g, sub(q, this.bone[k]?.[3] as V));
    }

    // ---- 動き ----
    get busy(): boolean { return this.name !== "" && this.mt < this.stop; }
    get moment(): Moment { return { name: this.name, n: this.count, t: this.mt, stop: this.stop }; }
    /** 倒れている、または、倒れる所（起き上がらせるまで、そのまま） */
    get down(): boolean { return this.name !== "" && this.stop < Infinity; }
    has(name: string): boolean { return name in this.data.moves; }
    /** 動きの長さ（秒） */
    long(name: string): number { return this.data.moves[name]?.len ?? 0; }
    reset(): void { this.name = ""; this.from = null; this.stop = Infinity; this.rested = 0; this.frame(false); }
    /** 倒れる：蘇生の動きの、倒れきった所で止める。now＝倒れる所は見せずに、もう倒れている。倒れきるまでの秒数を返す（倒れる動きが無い人は 0） */
    fall(now = false): number
    {
        const sec = this.data.moves.revive?.down ?? 0;
        if (!sec) return 0;
        this.play("revive"); this.stop = sec;
        if (now) for (let i = 0; i < sec * 120 + 60; i++) this.step(1 / 120);      // 60＝布が落ち着くまで（0.5秒）
        return sec;
    }
    /** 倒れた所から、起き上がる */
    rise(): void
    {
        if (!this.down) return;
        if (this.mt >= this.stop) this.lamp.past = this.stop;
        this.stop = Infinity; this.lamp.rest = 0; this.frame(this.cast.acts.revive?.wide ?? false);
    }
    /** 敵の攻撃を受ける動きの用意（画面の側が、敵の攻撃と合わせる） */
    take(name: string): Take
    {
        const m = this.data.moves[name], at = m?.at;
        return { sec: m?.take ?? m?.hit ?? 0, down: m?.down ?? 0, ...(at ? { at: [this.origin + (at[0] as number) * M, this.floor - (at[1] as number) * M] as V } : {}) };
    }
    /** 動きを始める。foes＝当てる敵の場所（枠の座標） */
    play(name: string, foes: readonly Foe[] = []): void
    {
        if (!this.data.moves[name]) return;
        this.from = this.name ? { ...this.pose } : null; this.name = name; this.count++; this.mt = 0; this.stop = Infinity; this.rested = 0; this.lamp.rest = this.lamp.past = 0;
        this.foes = foes.map(f => ({ x: (f.x - this.origin) / M, y: (this.floor - f.y) / M, foot: (this.floor - f.foot) / M, half: f.half / M }));
        this.frame(this.cast.acts[name]?.wide ?? false);
    }
    private at(m: Move, sec: number): Pose
    {
        const o: Pose = { ...this.data.rest };
        for (const [k, t] of Object.entries(m.tracks)) o[k] = trackAt(t, sec * FPS);
        return o;
    }
    private now(): Pose
    {
        const m = this.data.moves[this.name];
        if (!m) return { ...this.data.rest };
        const o = this.at(m, this.mt), f = this.from;
        if (f && this.mt < MIX_SEC) { const k = smooth(this.mt / MIX_SEC); for (const n of Object.keys(o)) { const to = o[n] as number, a = turning(n) ? near(f[n] ?? to, to) : f[n] ?? to; o[n] = a + (to - a) * k; } }
        return o;
    }
    private sway(): (k: keyof Cast["sway"]) => number
    {
        const t = this.time, w = [Math.sin(t * 2.1), Math.sin(t * 2.1 - 0.7), Math.sin(t * 1.05)] as const;      // 息を吸うと胸が上がり、肩→腕→頭の順に少し遅れて動く。重心は左右の足へゆっくり移る
        return k => { const s = this.cast.sway[k]; return s ? s[0] * w[0] + s[1] * w[1] + s[2] * w[2] : 0; };
    }

    step(dt: number): void
    {
        this.time += dt;
        const m = this.data.moves[this.name];
        if (m)
        {
            this.mt = Math.min(this.stop, this.mt + dt);
            if (this.mt >= this.stop) { this.lamp.rest += dt; this.frame(false); }      // 倒れたら、体のまわりだけを描く（軽くする）
            if (this.mt >= m.len)
            {
                if (m.loop) this.mt -= m.len;
                else { this.name = ""; this.from = null; this.frame(false); }
            }
        }
        else
        {
            this.rested += dt;
            const idle = this.data.moves.idle;
            if (idle && this.rested > (idle.every ?? (idle.loop ? LOOP_REST : Infinity))) this.play("idle");
        }
        this.pose = this.now();
        const s = this.sk = this.shape(this.pose, this.sway()), lie = Math.abs(s.ca) > 50;
        for (const c of this.cloths)
        {
            const d = c.d, r = d.push ? s.leg[d.push[0]] : null, q0 = d.push ? this.bone[d.push[0]] as V[] : null, push = r && q0 && d.push ? (near(way(sub(r.k, r.h)), 90) - way(sub(q0[1] as V, q0[0] as V)) - s.pa * smooth((Math.abs(s.pa) - 30) / 40)) * d.push[1] : 0;      // 寝たときは、体ごと回った分を引く（引かないと、布が2倍回って、上へつき出る）
            const [p, base] = this.root(d, c.knots[0] as V, s);
            if (d.swing !== undefined) { c.hang(dt, p, s.now[d.swing] ?? 0, this.floor - 1); continue; }
            c.step(dt, p, base, this.time, push, (d.keep ?? false) && !lie, this.floor - 1, d.from === "head" ? s.hf : 1, (s.now.wind ?? 1) - 1, d.grow ? Math.max(0.03, d.grow.startsWith("-") ? 1 - (s.now[d.grow.slice(1)] ?? 0) : s.now[d.grow] ?? 1) : 1, d.lay ? smooth((Math.abs(s.ca) - 40) / 35) : 0);
            const hold = d.grab ? s.now[d.grab[1]] ?? 0 : 0;
            if (d.grab && hold > 0) c.pull(p, s.arm[d.grab[0]].g, hold);
        }
        for (const part of this.parts)
        {
            const gain = part.fix.fabric;
            if (gain === undefined) continue;
            const l = part.cloth ? part.cloth.line() : this.lineOf(part.legs ? "fR" : part.line, s), mid = part.legs ? s.hip : l.p[l.p.length >> 1] as V;
            let q = this.slack.get(part);
            if (!q) this.slack.set(part, q = { o: [0, 0], v: [0, 0], was: null });
            for (const i of [0, 1] as const)
            {
                const speed = q.was ? clamp((mid[i] - q.was[i]) / dt, -900, 900) : 0, breeze = Math.sin(this.time * (1.9 + i * 0.6) + mid[1] * 0.05) * 0.55 * gain;
                q.v[i] += ((clamp(-speed * 0.014, -6, 6) * gain + breeze - q.o[i]) * 260 - q.v[i] * 15) * dt;
                q.o[i] += q.v[i] * dt;
            }
            q.was = [mid[0], mid[1]];
        }
        for (const part of this.parts)
        {
            const k = part.fix.sleeve;
            if (k === undefined || part.cloth) continue;
            // そでの布は、腕が回っても、重さで真下へ垂れようとする。腕の向きにそろいすぎると、布がつぶれて見えるので、ずれは SAG 度まで。手を横へ振ると、布が遅れてついてくる
            const l = this.lineOf(part.line, s), own = this.bone[this.drawn(part.line)] as V[], mid = own[2] as V, far = own[1] as V, turn = near((l.a[l.a.length - 1] as number) - way(sub(mid, far)), 0), x = (l.p[l.p.length - 1] as V)[0];
            let q = this.sag.get(part);
            if (!q) this.sag.set(part, q = { a: clamp(-turn * k, -SAG, SAG), w: 0, x: null, v: 0 });
            const v = q.x === null ? 0 : (x - q.x) / dt, kick = clamp((v - q.v) / dt * 0.012, -90, 90); q.v = v; q.x = x;
            q.w += ((clamp(-turn * k, -SAG, SAG) + kick + Math.sin(this.time * 1.7) * 1.6 - q.a) * 150 - q.w * 13) * dt; q.a = clamp(q.a + q.w * dt, -SAG - 12, SAG + 12);
        }
        this.feet = (["fR", "fL"] as const).map(k => { const q = s.leg[k], rest = this.bone[k] as V[], sole = (rest[3] as V)[0] - (rest[2] as V)[0]; return [q.a[0] + sole * 0.7, this.floor, Math.max(0, (rest[2] as V)[1] - q.a[1] - 4)]; });
    }
    /** 揺れる物の、根元の場所と向き */
    private root(d: Drape, a: V, s: Skeleton): [V, number]
    {
        if (d.from === "head") return [this.rigid({ on: "head" }, s)([a[0], a[1], 0]), s.ha];
        if (d.from === "hip") return [this.rigid({ on: "hip" }, s)([a[0], a[1], 0]), s.pa * 0.8];
        if (d.from === "handR" || d.from === "handL") return [this.base(d.from, a, s), 0];
        if (d.from === "item" || d.from === "item2") return [this.rigid({ on: d.from }, s)([a[0], a[1], 0]), 0];      // 持ち物の先からさがる物（ユノのしずく）
        return [follow(s.spine, locate(this.spine0, a)), s.ca * (Math.abs(s.ca) > 50 ? 1 : 0.5)];
    }

    // ---- 描く ----
    /** 描く範囲を決める。広い範囲は、敵まで届く光のある間だけ（ふだんは、体のまわりだけにして軽くする） */
    private frame(wide: boolean): void
    {
        if (this.wide === wide) return;
        const [x, y, w, h] = wide ? WIDE : NEAR, k = PLACE.k, c = this.canvas, half = c.dataset.small ? 0.5 : 1;
        this.wide = wide; this.view = [(x - PLACE.left) / k, (y - PLACE.top) / k, w / k, h / k];
        c.width = Math.round(w * PX * half); c.height = Math.round(h * PX * half);
        c.style.cssText = "position:absolute;left:" + (x - PLACE.left) + "px;top:" + (y - PLACE.top) + "px;width:" + w + "px;height:" + h + "px;max-width:none";
        if (c.parentElement) this.mounted(c.parentElement);
        this.relight.body = [(this.cast.tall[0] - this.view[1]) / this.view[3], (this.cast.tall[1] - this.view[1]) / this.view[3]];
    }
    /** 敵に当たる光は、敵（2まで）の手前に出す。上の帯と、左の仲間の行（.pl は 4）よりは、うしろ（変更前は 6 で、技の間、仲間の名前と体力に、武器と光が重なった） */
    mounted(box: HTMLElement): void { box.style.zIndex = this.wide ? "3" : ""; }

    /** 骨の形に合わせて、すべての頂点の場所を決める。live＝いまの体（布は物理のとおり・シワも出す）。残像では、布は構えの形のまま動かす */
    private place(s: Skeleton, o: Pose, out: Float32Array, live: boolean): void
    {
        const shut = (o.shut ?? 0) > 0.5 || this.time % 3.7 < BLINK_SEC || (this.time + 0.4) % 11.1 < BLINK_SEC;      // まばたき。ときどき2回続ける
        for (const part of this.parts)
        {
            const { fix, cloth, spots } = part, hide = (part.n === "lids" && !(live && shut)) || (fix.when !== undefined && !fix.when(o, s));
            let i = part.first * 2, j = part.first * 4;
            if (hide) { for (const _ of spots) { out[i++] = -9999; out[i++] = -9999; } continue; }
            // 布は、床より下へは行かない。足は、立ち絵の靴の底まで（ひざをついたときに、ズボンが床へめり込まないように）
            const deep = cloth || fix.sleeve !== undefined ? this.floor : fix.on === "fR" || fix.on === "fL" ? Math.max(this.floor, part.im.y + part.im.h - 10) : 9999;      // 10＝絵のまわりの余白（make-rig-art.py の PAD）
            const l = cloth ? live ? cloth.line() : this.still(cloth, s) : part.line ? this.lineOf(part.line, s) : null, solid = l || part.legs ? null : this.rigid(fix, s), across = live ? cloth?.across : undefined, flutter = cloth?.d.flutter ?? 0, slack = live ? this.slack.get(part) : undefined;
            if (part.legs) { this.robe(part, s, out, live); this.crumple(part, s, o, out); continue; }
            const n = l ? l.a.length - 1 : 1, wide = fix.on === "body" ? s.puff : 1, late = this.parts.indexOf(part) * 1.7, sag = live ? this.sag.get(part)?.a ?? 0 : 0;
            // 前へ上げた腕の広いそで：腕の上の側は、腕に乗ってうすく、そで口は腕とまっすぐに。下の側は、重さで下へふくらむ（そのまま回すと、そで口の長い側が上に来て、そでを裏返しに付けたように見える）
            const lift = l && fix.hang ? Math.max(0, Math.cos((l.a[l.a.length - 1] as number) * RAD)) * fix.hang : 0;
            for (const own of spots)
            {
                const q: Spot = lift ? [own[0] - (own[2] < 0 ? 0.85 * own[2] * lift : 0), own[1], own[2] * (own[2] < 0 ? 1 - 0.6 * lift : 1 + 0.35 * lift)] : own;
                const r = l ? follow(l, wide === 1 ? q : [q[0], q[1], q[2] * wide], across) : (solid as (q: Spot) => V)(q);
                if (sag && l && q[2] > SLEEVE)      // 広いそで：腕より下の布は、根元（肩の側）ほど腕についたまま、先ほど垂れる向きへ回す
                {
                    const a = angle(l, q[0]) + 90, k = smooth(clamp(q[0] / l.size) * 1.6), p = rot([q[2] - SLEEVE, 0], a), to = rot([q[2] - SLEEVE, 0], a + sag * k);
                    r[0] += to[0] - p[0]; r[1] += to[1] - p[1];
                }
                let squeeze = 0, push = 0;
                if (l && live)
                {
                    const far = clamp(q[0] / l.size);
                    if (flutter) { const f = Math.sin(this.time * 6.2 - far * 5 + late) * flutter * far; r[0] += f; r[1] += f * 0.5; push = f * 0.35; }      // 布の先ほど細かくはためく
                    if (slack)
                    {
                        // 服は、両端（肩・手首など）では体についたまま、間の布だけがふくらむ。中心線より、ふちの方がよく動く
                        const f = Math.sin(far * Math.PI) * (0.35 + 0.65 * clamp(Math.abs(q[2]) / part.half)), a = clamp(Math.round(far * n) - 3, 0, n - 7), turn = ((l.a[a + 7] as number) - (l.a[a] as number)) * RAD / (l.size / n * 7);
                        r[0] += slack.o[0] * f; r[1] += slack.o[1] * f;
                        squeeze = clamp(turn * q[2]) * (fix.hang ? 0.25 : 1);                     // 曲げた内側ほど、布が縮んでシワが寄る（たっぷりした広いそでは、うすく。こいと、白い布に黒いよごれのように見える）
                        push = (slack.o[0] + slack.o[1] * 0.6) * f;
                    }
                }
                if (r[1] > deep) r[1] = deep;
                out[i++] = r[0]; out[i++] = r[1];
                if (live) { this.mat[j++] = l && (slack || flutter) ? q[0] : -9999; this.mat[j++] = q[2]; this.mat[j++] = squeeze; this.mat[j++] = push; }
            }
            this.crumple(part, s, o, out);
        }
    }
    /** 中の人がばらばらになって、床へくずれ落ちる服（動きの数字の heap。0〜1） */
    private crumple(part: Part, s: Skeleton, o: Pose, out: Float32Array): void
    {
        const k = (o.dress ?? 0) > 0.01 ? 0 : o.heap ?? 0;
        if (k <= 0.01 || part.fix.bare || part.fix.on === "item" || part.fix.on === "item2") return;
        for (let i = part.first * 2; i < (part.first + part.spots.length) * 2; i += 2) { out[i] = s.hip[0] + ((out[i] as number) - s.hip[0]) * (1 + 0.42 * k); out[i + 1] = this.floor - (this.floor - (out[i + 1] as number)) * (1 - 0.865 * k); }
    }
    /** ローブや長いスカート：腰の近くは腰に、すそは両足に付ける。足を開くと、すそも広がる。横の向きは変えないので、すそは床と平らなまま（寝たときだけ、体といっしょに回す） */
    private robe(part: Part, s: Skeleton, out: Float32Array, live: boolean): void
    {
        const R = this.lineOf("fR", s), L = this.lineOf("fL", s), hip = this.rigid({ on: "hip" }, s), turn = s.pa * smooth((Math.abs(s.pa) - 25) / 40), slack = live ? this.slack.get(part) : undefined, t = this.time;
        // 床まで届くすそは、ひざをつくと、足に付いていかずに、腰から床まで、つり鐘の形にたまる（足に付けたままだと、折れたひざといっしょに、板のようにつぶれる）
        const h0 = this.bone.hip?.[0] as V, lie = smooth((Math.abs(s.pa) - 45) / 35), long = part.im.y + part.im.h > this.floor - 30, bent = (["fR", "fL"] as const).map(k => { const q = s.leg[k], r = this.bone[k] as V[]; return smooth((0.9 - len(sub(q.a, q.h)) / len(sub(r[2] as V, r[0] as V))) / 0.3); }) as [number, number];
        // 足を前へ出してすわったときは、布を足の向きに回して、足の上にかける（回さないと、床にうすくつぶれる）
        const ankle = (at: (k: Leg) => V): V => mix(at("fR"), at("fL"), 0.5), ahead = near(way(sub(ankle(k => s.leg[k].a), s.hip)) - way(sub(ankle(k => (this.bone[k] as V[])[2] as V), h0)), 0), sit = long ? smooth((-ahead - 38) / 34) * (1 - lie) : 0, turned = turn * (1 - sit) + ahead * sit;
        const fold = long ? (bent[0] + bent[1]) / 2 * (1 - lie) * (1 - sit) : 0, sum = (at: (k: Leg) => V[]): number => (["fR", "fL"] as const).reduce((n, k) => at(k).reduce((m, q) => m + q[0] / 4, n), 0);
        const lead = fold ? clamp(sum(k => [s.leg[k].k, s.leg[k].a]) - s.hip[0] - sum(k => (this.bone[k] as V[]).slice(1, 3)) + h0[0], -36, 36) : 0, flat = long ? 1 - 0.38 * Math.max(lie, sit) : 1;
        // ひざ丈の布は、足が大きく曲がったら、前の側だけを足の向きに合わせて回す（横にずらすだけだと、上げたひざが布の外へ出る。後ろの側は、足の下へ垂れたまま）
        const w = part.fix.wrap ?? 0, wrap = (l: Line, [at, , side]: Spot, a: number): number => { if (!w || side > 0) return a + turned; const d = near(angle(l, at) - a - turned, 0); return a + turned + d * w * smooth((Math.abs(d) - 12) / 34); };
        let i = part.first * 2, j = part.first * 4;
        for (const q of part.legs as LegSpot[])
        {
            const p = mix(hip(q.q), mix(follow(R, q.R, wrap(R, q.R, q.a)), follow(L, q.L, wrap(L, q.L, q.b)), q.k), q.h), far = q.h * q.h, wave = live ? Math.sin(t * 1.9 - q.q[1] * 0.03 + q.q[0] * 0.02) * far : 0;
            if (fold > 0.01) { const f = fold * Math.min(1, q.h * 3); p[0] += (s.hip[0] + (q.q[0] - h0[0]) * 1.08 + lead * q.h - p[0]) * f; p[1] += (s.hip[1] + (q.q[1] - h0[1]) * (this.floor - s.hip[1]) / (this.floor - h0[1]) - p[1]) * f; }
            if (flat < 1) p[1] = this.floor - (this.floor - p[1]) * (1 - (1 - flat) * q.h);      // 寝たときは、重さで平たくなる
            if (slack) { p[0] += slack.o[0] * 1.6 * far; p[1] += slack.o[1] * 0.5 * far; }
            p[0] += wave * 1.1;
            out[i++] = p[0]; out[i++] = Math.min(p[1], this.floor);
            if (live) { this.mat[j++] = slack ? q.q[1] : -9999; this.mat[j++] = q.q[0]; this.mat[j++] = 0; this.mat[j++] = slack ? (slack.o[0] + slack.o[1] * 0.6) * q.h : 0; }
        }
    }
    /** 布を、立ち絵のままの形で体に付ける（残像用） */
    private still(c: Cloth, s: Skeleton): Line { const [p, base] = this.root(c.d, c.knots[0] as V, s); return c.still(p, base); }

    private attr(prog: WebGLProgram, name: string, buf: WebGLBuffer | null, size: number): void
    {
        const g = this.gl, l = g.getAttribLocation(prog, name);
        if (l < 0) return;
        g.bindBuffer(g.ARRAY_BUFFER, buf); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, 0, 0);
    }
    private use(pr: WebGLProgram, verts: Float32Array): void
    {
        const g = this.gl;
        g.useProgram(pr); g.bindTexture(g.TEXTURE_2D, this.tex);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.p); g.bufferSubData(g.ARRAY_BUFFER, 0, verts);
        this.attr(pr, "q", this.buf.q, 2); this.attr(pr, "m", this.buf.m, 4); this.attr(pr, "p", this.buf.p, 2);
        g.uniform4fv(g.getUniformLocation(pr, "view"), this.view);
    }
    /** 残像・分身。手足が重なった所も、同じ濃さにする（型ぬきの機能を使う） */
    private drawGhosts(list: Ghost[]): void
    {
        const g = this.gl;
        if (!list.length) return;
        g.enable(g.STENCIL_TEST); g.stencilOp(g.KEEP, g.KEEP, g.REPLACE);
        list.forEach((h, i) =>
        {
            const m = this.data.moves[h.move ?? this.name];
            if (!m) return;
            const o = this.at(m, Math.min(h.sec, m.len)), s = this.shape(o, null);
            this.place(s, o, this.shadow, false);
            const dx = h.dx * M + (o.ox ?? 0), dy = (o.oy ?? 0) - h.dy * M;
            for (let j = 0; j < this.shadow.length; j += 2) { this.shadow[j] = (this.shadow[j] as number) + dx; this.shadow[j + 1] = (this.shadow[j + 1] as number) + dy; }
            this.use(this.flat, this.shadow);
            const n = parseInt(h.color.slice(1), 16), a = Math.min(1, h.alpha);
            g.uniform4f(g.getUniformLocation(this.flat, "color"), (n >> 16 & 255) / 255 * a, (n >> 8 & 255) / 255 * a, (n & 255) / 255 * a, a);
            g.uniform1f(g.getUniformLocation(this.flat, "sink"), 9999);
            g.stencilFunc(g.NOTEQUAL, i + 1 + (h.front ? 100 : 0), 255);
            g.drawElements(g.TRIANGLES, this.parts.reduce((c, p) => c + p.count, 0), g.UNSIGNED_SHORT, 0);
        });
        g.disable(g.STENCIL_TEST);
    }
    /** 残像・分身の、光る目 */
    private ghostEyes(f: Lamp): void
    {
        const q = this.marks.eye;
        if (!q) return;
        for (const h of f.ghosts)
        {
            const m = this.data.moves[h.move ?? this.name];
            if (!m || !h.eye) continue;
            const o = this.at(m, Math.min(h.sec, m.len)), e = this.rigid({ on: "head" }, this.shape(o, null))([q[0], q[1], 0]);
            f.glow([(e[0] + (o.ox ?? 0) - this.origin) / M + h.dx, (this.floor - e[1] - (o.oy ?? 0)) / M + h.dy, h.front ? 0.3 : -0.3, 1], 0.045, h.eye, Math.min(1, h.alpha * 1.8), true, 1, 9);
        }
    }
    /** 部品の絵を、体から離れた所に描く */
    private drawProps(list: Prop[]): void
    {
        const g = this.gl;
        if (!list.length) return;
        g.useProgram(this.sprite); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform4fv(g.getUniformLocation(this.sprite, "view"), this.view);
        for (const h of list)
        {
            const im = this.images[h.n];
            if (!im) throw new Error("部品の絵が無い：" + h.n);
            const o: V = [this.origin + h.p[0] * M, this.floor - h.p[1] * M], [u, v, w, t] = im.uv as [number, number, number, number], pts: number[] = [];
            if (h.band)
            {
                const at = h.band.p.map((q): V => [this.origin + q[0] * M, this.floor - q[1] * M]), n = at.length, long = im.h - EDGE * 2, eu = w * EDGE / im.w, ev = t * EDGE / im.h;      // 絵のまわりの余白は使わない
                let run = 0;
                at.forEach((q, i) =>
                {
                    const d = rot([1, 0], way(sub(at[Math.min(n - 1, i + 1)] as V, at[Math.max(0, i - 1)] as V))), r = (h.band?.w[i] as number) * M, k = (run += i ? len(sub(q, at[i - 1] as V)) : 0) / long % 2, y = v + ev + (t - ev * 2) * (k < 1 ? k : 2 - k);
                    pts.push(q[0] + d[1] * r, q[1] - d[0] * r, u + eu, y, q[0] - d[1] * r, q[1] + d[0] * r, u + w - eu, y);
                });
            }
            else for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const q = add(o, rot([(i - 0.5) * im.w * h.s * h.sx, (j - 0.5) * im.h * h.s], -h.a)); pts.push(q[0], q[1], u + w * i, v + t * j); }
            g.bindBuffer(g.ARRAY_BUFFER, this.buf.s); g.bufferData(g.ARRAY_BUFFER, new Float32Array(pts), g.STREAM_DRAW);
            for (const [name, from] of [["p", 0], ["q", 8]] as const) { const l = g.getAttribLocation(this.sprite, name); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 16, from); }
            g.uniform4f(g.getUniformLocation(this.sprite, "color"), 1, 1, 1, h.alpha); g.drawArrays(g.TRIANGLE_STRIP, 0, pts.length / 4);
        }
    }
    /** 体まるごとのずれ（影に沈む・上から降りてくる） */
    private get shift(): V { return [this.pose.ox ?? 0, this.pose.oy ?? 0]; }

    private makeBody(): Body
    {
        const size = this.data.per / M, self = this, m = (q: V, x = 0, y = 0): P3 => { const o = this.shift; return [(q[0] + o[0] - this.origin) / M + x * size, (this.floor - q[1] - o[1]) / M + y * size, 0.3, 1]; }, ahead = (o: V, a: number, x: number, y: number): V => add(o, rot([x * this.data.per, -y * this.data.per], a));
        return {
            s: size, at: (x, y, z) => [x * size, y * size, z],
            hand: (k, x, y) => m(this.sk.arm[k].g, x, y),
            fore: (k, u, y = 0) => m(mix(this.sk.arm[k].e, this.sk.arm[k].w, u), 0, y),
            item: (y, k = "item") => { const g = this.sk.item[k], q = this.bone[k] as V[]; return m(add(g.p, rot([len(sub(q[1] as V, q[0] as V)) * g.k * y / (this.data.tip[k] ?? 1), 0], g.a))); },
            head: (x = 0, y = 0) => { const q = this.bone.skull?.[0] as V; return m(ahead(this.rigid({ on: "head" }, this.sk)([q[0], q[1], 0]), this.sk.ha, x, y)); },
            hip: (x = 0, y = 0) => m(ahead(this.sk.hip, this.sk.pa, x, y)),
            chest: (x = 0, y = 0) => m(ahead(this.sk.spine.p[27] as V, this.sk.ca, x, y)),
            knee: k => m(this.sk.leg[k].k),
            thing: (n, x = 0, y = 0) =>
            {
                const all = this.parts.filter(p => p.n === n), part = all.find(p => p.cloth || typeof p.fix?.on === "object" && "free" in p.fix.on) ?? all[0], fix = part?.fix, on = fix?.on;
                if (part?.cloth) { const l = part.cloth.line(); return m(l.p[l.p.length - 1] as V, x, y); }
                if (!fix || typeof on !== "object" || !("free" in on)) throw new Error("離れて動く物でない：" + n);
                const q = this.px(on.at), u = this.data.per;
                return m(this.rigid(fix, this.sk)([q[0] + x * u, q[1] - y * u, 0]));
            },
            ago: (n, sec) =>
            {
                const move = this.data.moves[this.name], sk = this.sk;
                if (!move) return this.body.thing(n);
                this.sk = this.shape(this.at(move, Math.max(0, this.mt - sec)), null);
                const p = this.body.thing(n);
                this.sk = sk;
                return p;
            },
            mark: n => { const q = this.marks[n] as V; return m(this.rigid({ on: "head" }, this.sk)([q[0], q[1], 0])); },
            get now() { return self.pose; },
        };
    }
    /** 武器が通った所に残る、光の帯。動きの数字から、少し前の場所を計算し直す */
    private drawTrail(q: Trail): void
    {
        const m = this.data.moves[this.name], shift = this.shift, from = q.t?.[0] ?? 0, n = q.n * 3, dt = 1 / 480, pts: [V, V][] = [], side = q.item === "item" ? this.main : this.main === "R" ? "L" : "R", rest = this.bone[q.item] as V[], size = len(sub(rest[1] as V, rest[0] as V));
        if (!m || this.mt < from || this.mt > (q.t?.[1] ?? m.len) + 0.12) return;
        const read = (k: string, t: number): number => { const r = m.tracks[k]; return r ? trackAt(r, t * FPS) : this.data.rest[k] ?? 0; };
        let peak = 0;
        for (let i = 0; i <= n; i++)
        {
            const t = this.mt - i * dt;
            if (t < from) break;
            const a = read(side + "a", t), g = add(add([read(side + "wx", t), read(side + "wy", t)], rot([this.hold[side], 0], a)), [read(q.item + "x", t), read(q.item + "y", t)]), u = rot([size * (read(q.item + "k", t) || 1), 0], read(q.item + "a", t)), tip = add(g, u, q.f[1]), was = pts[pts.length - 1];
            if (was) peak = Math.max(peak, len(sub(tip, was[1])) / M / dt);
            pts.push([add(g, u, q.f[0]), tip]);
        }
        const al = clamp((peak - 4.5) / 7) * (q.a ?? 0.8), last = pts.length - 1;
        if (last < 3 || al < 0.04) return;
        const at = (p: V): V => [(p[0] + shift[0] - this.origin) / M, (this.floor - p[1] - shift[1]) / M];
        // 動きの数字は 1/120 秒ごとなので、そのまま結ぶと角ばって見える。前後の点とならして、丸い弧にする（両はしは、そのまま）
        const soft = pts.map((_, i): [V, V] =>
        {
            const r = Math.min(4, i, last - i), sum: [V, V] = [[0, 0], [0, 0]];
            for (let j = i - r; j <= i + r; j++) for (const e of [0, 1] as const) sum[e] = add(sum[e], (pts[j] as [V, V])[e], 1 / (2 * r + 1));
            return sum;
        });
        this.lamp.strip(soft.map(([a, b], i): [V, V] => [at(mix(a, b, i / last * 0.72)), at(b)]), q.c, al);
    }

    draw(): void
    {
        const g = this.gl, c = this.canvas, act = this.cast.acts[this.name], f = this.lamp;
        f.clear();
        if (this.cast.always) { f.t = this.time; f.pass = 0; f.aim = null; this.cast.always(f, this.body); }
        f.t = this.mt;
        if (act)
        {
            const from = this.data.moves[this.name]?.foe, list = from === undefined ? [] : this.foes;
            f.blank = from !== undefined && !list.length ? from : null; f.spots = list;
            act.trail?.forEach(q => this.drawTrail(q));
            for (let i = 0; i < Math.max(1, list.length); i++)      // 敵が何体もいるときは、敵のまわりの光を、1体ずつに描く
            {
                const foe = list[i];
                f.pass = i; f.aim = foe && from !== undefined ? { from, ...foe } : null;
                act.light?.(f, this.body); act.hits?.forEach(q => f.star(...q));
            }
            f.pass = 0; f.aim = f.blank = null; this.ghostEyes(f);
        }
        g.viewport(0, 0, c.width, c.height); g.disable(g.SCISSOR_TEST);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
        this.drawGhosts(f.ghosts.filter(h => !h.front));
        f.draw(false, this.view);
        this.drawProps(f.props.filter(h => !h.front));
        this.place(this.sk, this.pose, this.verts, true);
        const [ox, oy] = this.shift, gone = (this.pose.gone ?? 0) > 0.5;
        if (gone) this.verts.fill(-9999);
        else if (ox || oy) for (let i = 0; i < this.verts.length; i += 2) { this.verts[i] = (this.verts[i] as number) + ox; this.verts[i + 1] = (this.verts[i + 1] as number) + oy; }
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.m); g.bufferSubData(g.ARRAY_BUFFER, 0, this.mat);
        // 光を当てる計算は、体のある所だけで行う
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < this.verts.length; i += 2) { const x = this.verts[i] as number, y = this.verts[i + 1] as number; if (x < -9000) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        if (!gone) this.drawBody(x0, y0, x1, y1);
        this.drawGhosts(f.ghosts.filter(h => h.front));
        this.drawProps(f.props.filter(h => h.front));
        f.draw(true, this.view);
    }
    /** 獣（pets.ts）。体と同じ光が当たるように、drawBody の中で描く */
    private drawPets(list: readonly Pet[]): void
    {
        if (!list.length) return;
        const g = this.gl, zoo = this.zoo ??= new Zoo(this.images, this.sheet.scale, this.sheet.at), m = g.getAttribLocation(this.sprite, "m");
        g.useProgram(this.sprite); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform4fv(g.getUniformLocation(this.sprite, "view"), this.view);
        if (m >= 0) g.disableVertexAttribArray(m);      // 体の網だけの値。頂点の数が違うので、使わない
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.s);
        for (const [name, from] of [["p", 0], ["q", 8]] as const) { const l = g.getAttribLocation(this.sprite, name); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 16, from); }
        for (const h of list) zoo.draw(h.kind, h.q, p => [this.origin + (h.x + p[0]) * M, this.floor - (h.y + p[1]) * M], (tris, shade) =>
        {
            g.bufferData(g.ARRAY_BUFFER, tris, g.STREAM_DRAW);
            g.uniform4f(g.getUniformLocation(this.sprite, "color"), shade, shade, shade, 1); g.drawArrays(g.TRIANGLES, 0, tris.length / 4);
        });
    }
    private drawBody(x0: number, y0: number, x1: number, y1: number): void
    {
        const pets = this.lamp.pets;
        for (const h of pets) { const x = this.origin + h.x * M, y = this.floor - h.y * M; x0 = Math.min(x0, x - M * 1.1); x1 = Math.max(x1, x + M * 1.1); y0 = Math.min(y0, y - M * 2); y1 = Math.max(y1, y + M * 0.6); }
        const g = this.gl, c = this.canvas, im = (this.parts[0] as Part).im, all = this.parts.reduce((n, p) => n + p.count, 0), [vx, vy, vw, vh] = this.view, sx = c.width / vw, sy = c.height / vh, left = Math.floor((x0 - vx) * sx) - 8, low = Math.floor((vy + vh - y1) * sy) - 8;
        g.enable(g.SCISSOR_TEST); g.scissor(left, low, Math.ceil((x1 - x0) * sx) + 16, Math.ceil((y1 - y0) * sy) + 16);
        const lit = this.relight.begin();
        this.drawPets(pets.filter(h => !h.front));
        this.use(this.prog, this.verts);
        const cut = (top: number, low: number): void => { g.uniform2f(g.getUniformLocation(this.prog, "cut"), top, low); }, dress = (this.pose.bn ?? 0) > 0.5 ? this.pose.dress ?? 0 : 0;
        g.uniform1f(g.getUniformLocation(this.prog, "t"), this.time); cut(-9999, this.shift[1] > 1 ? this.floor : 9999);      // 影に沈む間は、床より下を描かない
        g.uniform2f(g.getUniformLocation(this.prog, "px"), (im.uv[2] as number) / im.w, (im.uv[3] as number) / im.h);      // 枠の1あたりの、画像の中での長さ
        if (dress > 0.01)
        {
            // 服を、床から上へ着せていく。線より下は服を着た体、上は骨（骨の部品は、並びの最後にまとめて書いてある）
            const line = this.floor - DRESS * dress * this.data.per, body = this.parts.reduce((n, p) => n + (p.fix.bare ? 0 : p.count), 0);
            cut(line, 9999); g.drawElements(g.TRIANGLES, body, g.UNSIGNED_SHORT, 0);
            cut(-9999, line); g.drawElements(g.TRIANGLES, all - body, g.UNSIGNED_SHORT, body * 2);
        }
        else g.drawElements(g.TRIANGLES, all, g.UNSIGNED_SHORT, 0);
        this.drawPets(pets.filter(h => h.front));
        if (lit) this.relight.end();
        g.disable(g.SCISSOR_TEST);
    }
}
